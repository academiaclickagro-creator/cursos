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
    
    // Obtener información del combo con sus cursos asociados (por ID o por SLUG)
    const { data: combo, error: comboError } = await supabaseAdmin
      .from('combos')
      .select('*, combo_courses(course_id, courses(id, title, description, price, is_published))')
      .or(`id.eq.${comboId},slug.eq.${comboId}`)
      .maybeSingle();

    if (comboError || !combo) {
      return NextResponse.json({ error: 'Combo no encontrado' }, { status: 404 });
    }

    // Los cursos disponibles son SIEMPRE los asociados al combo en combo_courses,
    // ya sea un combo fijo o un combo flexible con un pool limitado de opciones.
    const associatedCourses = combo.combo_courses || [];
    let availableCourses = associatedCourses.map((cc: any) => ({
      id: cc.courses.id,
      title: cc.courses.title,
      description: cc.courses.description,
      price: cc.courses.price,
      is_published: cc.courses.is_published,
    })).filter((course: any) => course.is_published);

    // Si no se encontraron cursos asociados al combo, mostramos un error claro
    if (availableCourses.length === 0) {
      return NextResponse.json({ 
        error: `El combo "${combo.title || comboId}" no tiene cursos habilitados. Por favor, el administrador debe configurar los cursos en la tabla combo_courses.` 
      }, { status: 400 });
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