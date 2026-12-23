import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireAdmin } from '@/lib/serverAuth';
import { normalizeSelectableAgendas } from '@/lib/comboProducts';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/combos
 * Retorna todos los combos con la lista completa de cursos incluidos
 * usando permisos administrativos (bypasseando RLS).
 */
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req, { allowTeacher: true });
  if (!auth.ok) return auth.response;

  try {
    const { data: combos, error } = await supabaseAdmin
      .from('combos')
      .select('*, combo_courses(course_id, courses(id, title))')
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true, combos: combos || [] });
  } catch (err: any) {
    console.error('[API_ADMIN_COMBOS_GET_ERROR]', err);
    return NextResponse.json({ error: err.message || 'Error al obtener combos' }, { status: 500 });
  }
}

/**
 * POST /api/admin/combos
 * Crea o actualiza un combo de cursos y sus vínculos en combo_courses con permisos de servicio
 */
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const {
      id,
      title,
      slug,
      description,
      price,
      image_url,
      is_published,
      includes_agenda_digital,
      is_flexible,
      max_selectable_courses,
      selectable_agendas = [],
      selectedCourseIds = [],
    } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'El título del combo es obligatorio.' }, { status: 400 });
    }

    const isFlexibleCombo = Boolean(is_flexible);
    const maxSelectable = Math.max(1, Math.min(10, Number(max_selectable_courses) || 2));
    const cleanCourseIds = Array.isArray(selectedCourseIds)
      ? Array.from(new Set(selectedCourseIds.map((c: any) => String(c || '').trim()).filter(Boolean)))
      : [];
    const cleanAgendas = normalizeSelectableAgendas(selectable_agendas);

    if (!isFlexibleCombo && cleanCourseIds.length < 2) {
      return NextResponse.json({ error: 'Un combo fijo debe incluir al menos 2 cursos.' }, { status: 400 });
    }

    const totalPoolCount = cleanCourseIds.length + cleanAgendas.length;
    if (isFlexibleCombo && totalPoolCount > 0 && totalPoolCount < maxSelectable) {
      return NextResponse.json(
        {
          error: `Seleccionaste ${totalPoolCount} producto(s) habilitado(s), pero el alumno debe elegir ${maxSelectable}. Marcá al menos ${maxSelectable} productos o reducí la cantidad a elegir.`,
        },
        { status: 400 }
      );
    }

    const cleanSlug = (slug || title)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const includeAgenda = Boolean(includes_agenda_digital);
    const comboPayload: Record<string, any> = {
      title: title.trim(),
      slug: cleanSlug,
      description: description || null,
      price: Number(price) || 0,
      cover_image: image_url || null,
      is_published: Boolean(is_published),
      includes_agenda_digital: includeAgenda,
      is_flexible: isFlexibleCombo,
      max_selectable_courses: maxSelectable,
      selectable_agendas: isFlexibleCombo ? cleanAgendas : [],
    };

    let comboId = id ? String(id) : '';

    if (comboId) {
      let { error: updErr } = await supabaseAdmin
        .from('combos')
        .update(comboPayload)
        .eq('id', comboId);

      if (
        updErr &&
        (updErr.message?.includes('includes_agenda_digital') ||
          updErr.message?.includes('is_flexible') ||
          updErr.message?.includes('max_selectable_courses') ||
          updErr.message?.includes('selectable_agendas'))
      ) {
        if (includeAgenda || isFlexibleCombo || cleanAgendas.length > 0) {
          return NextResponse.json(
            {
              error:
                'Falta ejecutar las migraciones SQL de combos (add_includes_agenda_to_combos.sql, add_flexible_combo_to_combos.sql y add_selectable_agendas_to_combos.sql) en Supabase.',
            },
            { status: 409 }
          );
        }
        const {
          includes_agenda_digital: _omitAgenda,
          is_flexible: _omitFlex,
          max_selectable_courses: _omitMax,
          selectable_agendas: _omitSelectableAgendas,
          ...legacyPayload
        } = comboPayload;
        const retryUpd = await supabaseAdmin
          .from('combos')
          .update(legacyPayload)
          .eq('id', comboId);
        updErr = retryUpd.error;
      }

      if (updErr) {
        console.error('[COMBOS_UPDATE_ERROR]', updErr);
        return NextResponse.json({ error: `Error al actualizar combo: ${updErr.message}` }, { status: 500 });
      }

      // Sincronizar cursos fijos asociados
      await supabaseAdmin.from('combo_courses').delete().eq('combo_id', comboId);
    } else {
      let { data: newCombo, error: comboErr } = await supabaseAdmin
        .from('combos')
        .insert({
          ...comboPayload,
          created_at: new Date().toISOString(),
        })
        .select('id')
        .single();

      if (
        comboErr &&
        (comboErr.message?.includes('includes_agenda_digital') ||
          comboErr.message?.includes('is_flexible') ||
          comboErr.message?.includes('max_selectable_courses') ||
          comboErr.message?.includes('selectable_agendas'))
      ) {
        if (includeAgenda || isFlexibleCombo || cleanAgendas.length > 0) {
          return NextResponse.json(
            {
              error:
                'Falta ejecutar las migraciones SQL de combos (add_includes_agenda_to_combos.sql, add_flexible_combo_to_combos.sql y add_selectable_agendas_to_combos.sql) en Supabase.',
            },
            { status: 409 }
          );
        }
        const {
          includes_agenda_digital: _omitAgenda,
          is_flexible: _omitFlex,
          max_selectable_courses: _omitMax,
          selectable_agendas: _omitSelectableAgendas,
          ...legacyPayload
        } = comboPayload;
        const retryCombo = await supabaseAdmin
          .from('combos')
          .insert({
            ...legacyPayload,
            created_at: new Date().toISOString(),
          })
          .select('id')
          .single();
        newCombo = retryCombo.data;
        comboErr = retryCombo.error;
      }

      if (comboErr || !newCombo) {
        console.error('[COMBOS_CREATE_ERROR]', comboErr);
        return NextResponse.json({ error: `Error al crear combo: ${comboErr?.message || 'Error desconocido'}` }, { status: 500 });
      }

      comboId = newCombo.id;
    }

    // Vincular en tabla intermedia combo_courses (para combos fijos o pool específico de combos flexibles)
    if (cleanCourseIds.length > 0) {
      const comboCoursesData = cleanCourseIds.map((cId: string) => ({
        combo_id: comboId,
        course_id: cId,
      }));

      const { error: linkErr } = await supabaseAdmin
        .from('combo_courses')
        .insert(comboCoursesData);

      if (linkErr) {
        console.error('[COMBO_COURSES_LINK_ERROR]', linkErr);
        return NextResponse.json({ error: `Error al vincular cursos al combo: ${linkErr.message}` }, { status: 500 });
      }
    }

    return NextResponse.json({ success: true, comboId });
  } catch (err: any) {
    console.error('[COMBOS_API_EXCEPTION]', err);
    return NextResponse.json({ error: err.message || 'Error interno del servidor.' }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/combos
 * Alterna el estado de publicación de un combo
 */
export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    const { id, is_published } = await req.json();
    if (!id) {
      return NextResponse.json({ error: 'Falta el ID del combo.' }, { status: 400 });
    }

    const { error } = await supabaseAdmin
      .from('combos')
      .update({ is_published: Boolean(is_published) })
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/combos?id=...
 * Elimina un combo
 */
export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Falta el ID del combo a eliminar.' }, { status: 400 });
    }

    const { error } = await supabaseAdmin
      .from('combos')
      .delete()
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
