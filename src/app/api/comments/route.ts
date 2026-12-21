import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { sendNewQuestionNotificationEmail } from '@/lib/resend';
import { requireAuth } from '@/lib/serverAuth';

export const dynamic = 'force-dynamic';

/**
 * GET /api/comments?lesson_id=...
 * Obtiene todas las preguntas y respuestas de una clase específica
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const lessonId = searchParams.get('lesson_id');

    if (!lessonId) {
      return NextResponse.json({ error: 'Falta lesson_id' }, { status: 400 });
    }

    // 1. Obtener preguntas principales (parent_id IS NULL)
    const { data: mainComments, error: mainErr } = await supabaseAdmin
      .from('comments')
      .select('id, lesson_id, user_id, content, parent_id, created_at, profiles(id, full_name, avatar_url, role)')
      .eq('lesson_id', lessonId)
      .is('parent_id', null)
      .order('created_at', { ascending: false });

    if (mainErr) {
      console.error('[API_COMMENTS_GET_MAIN_ERROR]', mainErr);
      return NextResponse.json({ error: mainErr.message }, { status: 500 });
    }

    // 2. Obtener respuestas a esas preguntas (parent_id IS NOT NULL)
    const { data: replies, error: repErr } = await supabaseAdmin
      .from('comments')
      .select('id, lesson_id, user_id, content, parent_id, created_at, profiles(id, full_name, avatar_url, role)')
      .eq('lesson_id', lessonId)
      .not('parent_id', 'is', null)
      .order('created_at', { ascending: true });

    if (repErr) {
      console.error('[API_COMMENTS_GET_REPLIES_ERROR]', repErr);
    }

    // 3. Anidar respuestas dentro de cada pregunta principal
    const commentsWithReplies = (mainComments || []).map((q: any) => ({
      ...q,
      replies: (replies || []).filter((r: any) => r.parent_id === q.id),
    }));

    return NextResponse.json({
      success: true,
      comments: commentsWithReplies,
    });
  } catch (err: any) {
    console.error('[API_COMMENTS_GET_EXCEPTION]', err);
    return NextResponse.json({ error: err.message || 'Error al obtener consultas' }, { status: 500 });
  }
}

/**
 * POST /api/comments
 * Registra una consulta de un alumno o una respuesta del docente
 */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { lesson_id, content, parent_id = null } = body;
    const user_id = auth.context.user.id;

    if (!lesson_id || !content || !content.trim()) {
      return NextResponse.json({ error: 'Faltan parámetros requeridos (lesson_id, content)' }, { status: 400 });
    }

    // 1. Insertar comentario en la tabla
    const payload = {
      lesson_id,
      user_id,
      content: content.trim(),
      parent_id: parent_id || null,
      created_at: new Date().toISOString(),
    };

    const { data: insertedComment, error: insErr } = await supabaseAdmin
      .from('comments')
      .insert(payload)
      .select('id, lesson_id, user_id, content, parent_id, created_at, profiles(id, full_name, avatar_url, role)')
      .single();

    if (insErr) {
      console.error('[API_COMMENTS_POST_ERROR]', insErr);
      return NextResponse.json({ error: insErr.message }, { status: 500 });
    }

    // 2. Si es una consulta nueva del alumno (parent_id IS NULL), notificar por correo al docente
    if (!parent_id) {
      try {
        const { data: lesson } = await supabaseAdmin
          .from('lessons')
          .select('id, title, course_id, courses(id, title)')
          .eq('id', lesson_id)
          .maybeSingle();

        const courseTitle = (lesson?.courses as any)?.title || 'Curso Click Agro';
        const lessonTitle = lesson?.title || 'Clase';
        const studentName = (insertedComment as any)?.profiles?.full_name || 'Alumno';

        const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://clickagro.com.ar';
        const adminUrl = `${appUrl}/admin/preguntas`;

        let teacherAlertEmail = process.env.ADMIN_ALERT_EMAIL || 'profesores@clickagro.com.ar';
        const { data: settingRow } = await supabaseAdmin
          .from('site_settings')
          .select('value')
          .eq('key', 'teacher_alert_email')
          .maybeSingle();

        if (settingRow?.value) {
          teacherAlertEmail = settingRow.value;
        }

        await sendNewQuestionNotificationEmail({
          teacherEmail: teacherAlertEmail,
          studentName,
          courseTitle,
          lessonTitle,
          questionContent: content.trim(),
          adminUrl,
        }).catch((e) => console.warn('No se pudo enviar email de notificación:', e));
      } catch (notifyErr) {
        console.warn('Error en notificación de nueva pregunta:', notifyErr);
      }
    }

    return NextResponse.json({
      success: true,
      comment: {
        ...insertedComment,
        replies: [],
      },
    });
  } catch (err: any) {
    console.error('[API_COMMENTS_POST_EXCEPTION]', err);
    return NextResponse.json({ error: err.message || 'Error al guardar consulta' }, { status: 500 });
  }
}

/**
 * DELETE /api/comments?id=...
 * Elimina una consulta o respuesta
 */
export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Falta ID' }, { status: 400 });
    }

    if (!auth.context.isAdmin && !auth.context.isTeacher) {
      const { data: existing } = await supabaseAdmin
        .from('comments')
        .select('user_id')
        .eq('id', id)
        .maybeSingle();

      if (!existing || existing.user_id !== auth.context.user.id) {
        return NextResponse.json(
          { error: 'No tienes permiso para eliminar este comentario.' },
          { status: 403 }
        );
      }
    }

    const { error } = await supabaseAdmin
      .from('comments')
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
