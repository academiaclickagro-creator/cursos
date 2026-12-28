import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireAdmin } from '@/lib/serverAuth';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/combos/[id]/courses
 * Retorna los cursos disponibles para un combo específico
 * - Para combos fijos: cursos asociados en combo_courses
 * - Para combos flexibles: todos los cursos publicados (o el pool específico si existe)
 */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAdmin(req, { allowTeacher: true });
  if (!auth.ok) return auth.response;

  try {
    const comboId = params.id;
    
    // Obtener información del combo
    const { data: combo, error: comboError } = await supabaseAdmin
      .from('combos')
      .select('*, combo_courses(course_id, courses(id, title, description, price, is_published))')
      .eq('id', comboId)
      .maybeSingle();

    if (comboError || !combo) {
      return NextResponse.json({ error: 'Combo no encontrado' }, { status: 404 });
    }

    let availableCourses: any[] = [];

    if (combo.is_flexible) {
      // Para combos flexibles, obtener todos los cursos publicados
      const { data: allCourses, error: coursesError } = await supabaseAdmin
        .from('courses')
        .select('id, title, description, price, is_published')
        .eq('is_published', true)
        .order('created_at', { ascending: false });

      if (coursesError) {
        throw coursesError;
      }

      availableCourses = allCourses || [];
    } else {
      // Para combos fijos, obtener cursos asociados en combo_courses
      const associatedCourses = combo.combo_courses || [];
      availableCourses = associatedCourses.map((cc: any) => ({
        id: cc.courses.id,
        title: cc.courses.title,
        description: cc.courses.description,
        price: cc.courses.price,
        is_published: cc.courses.is_published,
      })).filter((course: any) => course.is_published);
    }

    return NextResponse.json({
      success: true,
      combo,
      availableCourses,
      isFlexible: combo.is_flexible,
      maxSelectableCourses: combo.max_selectable_courses || 1,
      includesAgenda: combo.includes_agenda_digital,
    });
  } catch (err: any) {
    console.error('[API_ADMIN_COMBO_COURSES_GET_ERROR]', err);
    return NextResponse.json({ error: err.message || 'Error al obtener cursos del combo' }, { status: 500 });
  }
}