import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireAuth } from '@/lib/serverAuth';

export const dynamic = 'force-dynamic';

/**
 * Función utilitaria para calcular la vigencia de 4 meses
 */
function calculateVigencia(firstAccessedAt?: string | null, expiresAt?: string | null) {
  if (!firstAccessedAt) {
    return {
      is_started: false,
      is_expired: false,
      first_accessed_at: null,
      expires_at: null,
      days_remaining: 120, // 4 meses nominales
      status: 'not_started' as const,
      message: 'Vigencia de 4 meses (inicia al ingresar a la primera clase)',
    };
  }

  const now = new Date();
  const start = new Date(firstAccessedAt);
  // 4 meses exactos a partir de la fecha de inicio
  const exp = expiresAt ? new Date(expiresAt) : new Date(new Date(start).setMonth(start.getMonth() + 4));

  const diffMs = exp.getTime() - now.getTime();
  const daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  const isExpired = diffMs <= 0;

  let status: 'not_started' | 'active' | 'expiring_soon' | 'expired' = 'active';
  if (isExpired) {
    status = 'expired';
  } else if (daysRemaining <= 15) {
    status = 'expiring_soon';
  }

  const formattedExpDate = exp.toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return {
    is_started: true,
    is_expired: isExpired,
    first_accessed_at: start.toISOString(),
    expires_at: exp.toISOString(),
    days_remaining: daysRemaining,
    formatted_expires_at: formattedExpDate,
    status,
    message: isExpired
      ? `Vigencia finalizada el ${formattedExpDate}`
      : `Vence el ${formattedExpDate} (${daysRemaining} ${daysRemaining === 1 ? 'día restante' : 'días restantes'})`,
  };
}

/**
 * GET /api/courses/validity?course_id=...&user_id=...
 * Consulta el estado de vigencia sin registrar nuevo acceso
 */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get('course_id');
    const requestedUserId = searchParams.get('user_id');
    const userId =
      requestedUserId && (auth.context.isAdmin || auth.context.isTeacher)
        ? requestedUserId
        : auth.context.user.id;

    if (!courseId) {
      return NextResponse.json({ error: 'Falta parámetro course_id' }, { status: 400 });
    }

    // Verificar rol de admin/docente (acceso permanente sin vencimiento)
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle();

    if (profile?.role === 'admin' || profile?.role === 'teacher') {
      return NextResponse.json({
        success: true,
        validity: {
          is_started: true,
          is_expired: false,
          is_admin: true,
          days_remaining: 9999,
          status: 'unlimited',
          message: 'Acceso Docente / Administrativo (Permanente)',
        },
      });
    }

    const { data: tracking } = await supabaseAdmin
      .from('course_access_tracking')
      .select('*')
      .eq('user_id', userId)
      .eq('course_id', courseId)
      .maybeSingle();

    const validity = calculateVigencia(tracking?.first_accessed_at, tracking?.expires_at);

    return NextResponse.json({ success: true, validity });
  } catch (err: any) {
    console.error('[API_VALIDITY_GET_ERROR]', err);
    return NextResponse.json({ error: err.message || 'Error al consultar vigencia' }, { status: 500 });
  }
}

/**
 * POST /api/courses/validity
 * Registra el primer ingreso del alumno a la clase si aún no había ingresado,
 * activando la vigencia de 4 meses desde ese instante.
 */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { course_id } = body;
    const user_id = auth.context.user.id;

    if (!course_id) {
      return NextResponse.json({ error: 'Falta parámetro course_id' }, { status: 400 });
    }

    // Si es docente o admin, no se aplica límite de tiempo
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', user_id)
      .maybeSingle();

    if (profile?.role === 'admin' || profile?.role === 'teacher') {
      return NextResponse.json({
        success: true,
        validity: {
          is_started: true,
          is_expired: false,
          is_admin: true,
          days_remaining: 9999,
          status: 'unlimited',
          message: 'Acceso Docente / Administrativo (Permanente)',
        },
      });
    }

    // Buscar si ya existe tracking para este alumno en este curso
    const { data: existing } = await supabaseAdmin
      .from('course_access_tracking')
      .select('*')
      .eq('user_id', user_id)
      .eq('course_id', course_id)
      .maybeSingle();

    const now = new Date();

    if (!existing) {
      // PRIMER INGRESO A LA PRIMERA CLASE: Activar los 4 meses exactos a partir de ahora
      const expiresAt = new Date(now);
      expiresAt.setMonth(expiresAt.getMonth() + 4);

      const { data: inserted, error: insErr } = await supabaseAdmin
        .from('course_access_tracking')
        .insert({
          user_id,
          course_id,
          first_accessed_at: now.toISOString(),
          expires_at: expiresAt.toISOString(),
        })
        .select('*')
        .single();

      if (insErr) {
        console.error('[API_VALIDITY_INSERT_ERROR]', insErr);
      }

      const validity = calculateVigencia(inserted?.first_accessed_at || now.toISOString(), inserted?.expires_at || expiresAt.toISOString());
      return NextResponse.json({ success: true, validity, just_started: true });
    } else if (!existing.first_accessed_at) {
      // Tenía registro pero sin fecha de primer ingreso
      const expiresAt = new Date(now);
      expiresAt.setMonth(expiresAt.getMonth() + 4);

      const { data: updated } = await supabaseAdmin
        .from('course_access_tracking')
        .update({
          first_accessed_at: now.toISOString(),
          expires_at: expiresAt.toISOString(),
        })
        .eq('id', existing.id)
        .select('*')
        .single();

      const validity = calculateVigencia(updated?.first_accessed_at || now.toISOString(), updated?.expires_at || expiresAt.toISOString());
      return NextResponse.json({ success: true, validity, just_started: true });
    }

    // Ya estaba iniciado, devolver el cálculo de vigencia
    const validity = calculateVigencia(existing.first_accessed_at, existing.expires_at);
    return NextResponse.json({ success: true, validity, just_started: false });
  } catch (err: any) {
    console.error('[API_VALIDITY_POST_ERROR]', err);
    return NextResponse.json({ error: err.message || 'Error al registrar acceso' }, { status: 500 });
  }
}
