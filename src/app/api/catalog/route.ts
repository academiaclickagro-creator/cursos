import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // 1. Cursos publicados
    const { data: courses, error: coursesError } = await supabaseAdmin
      .from('courses')
      .select('id, title, slug, description, cover_image, price, is_published, created_at')
      .eq('is_published', true)
      .order('created_at', { ascending: false });

    // 2. Combos publicados
    let { data: combos, error: combosError } = await supabaseAdmin
      .from('combos')
      .select('id, title, slug, description, cover_image, price, is_published, includes_agenda_digital, is_flexible, max_selectable_courses, selectable_agendas, created_at, combo_courses(course_id, courses(id, title, slug, description, cover_image, price, is_published))')
      .eq('is_published', true)
      .order('created_at', { ascending: false });

    if (combosError && combosError.message?.includes('selectable_agendas')) {
      const fallbackCombos = await supabaseAdmin
        .from('combos')
        .select('id, title, slug, description, cover_image, price, is_published, includes_agenda_digital, is_flexible, max_selectable_courses, created_at, combo_courses(course_id, courses(id, title, slug, description, cover_image, price, is_published))')
        .eq('is_published', true)
        .order('created_at', { ascending: false });
      combos = (fallbackCombos.data || []).map((cb: any) => ({
        ...cb,
        selectable_agendas: [],
      }));
    }

    // Mapear cover_image a image_url para compatibilidad uniforme en el frontend
    const mappedCourses = (courses || []).map((c) => ({
      ...c,
      image_url: c.cover_image || null,
    }));

    const mappedCombos = (combos || []).map((cb) => ({
      ...cb,
      image_url: cb.cover_image || null,
    }));

    return NextResponse.json(
      {
        courses: mappedCourses,
        combos: mappedCombos,
      },
      {
        headers: {
          'Cache-Control': 'no-store, max-age=0, must-revalidate',
        },
      }
    );
  } catch (error: any) {
    console.error('[API_CATALOG_ERROR]', error);
    return NextResponse.json(
      { courses: [], combos: [], error: error?.message || 'Error al obtener catálogo' },
      { status: 500 }
    );
  }
}
