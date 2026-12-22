import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireAdmin } from '@/lib/serverAuth';

export const dynamic = 'force-dynamic';

const ARGENTINA_TZ = 'America/Argentina/Buenos_Aires';

function formatArgentinaDate(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  const datePart = new Intl.DateTimeFormat('es-AR', {
    timeZone: ARGENTINA_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);

  const timePart = new Intl.DateTimeFormat('es-AR', {
    timeZone: ARGENTINA_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return `${datePart} · ${timePart} hs`;
}

/**
 * GET /api/admin/students
 * Retorna el listado completo de alumnos con sus datos personales, cursos adquiridos
 * (directos y por combos) y fechas de finalización / vencimiento (4 meses desde primer acceso).
 */
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req, { allowTeacher: true });
  if (!auth.ok) return auth.response;

  try {
    // 1. Perfiles de alumnos
    const { data: profilesList, error: profErr } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name, role, created_at')
      .eq('role', 'student')
      .order('created_at', { ascending: false });

    if (profErr) {
      throw profErr;
    }

    // 2. Metadata de Supabase Auth (first_name, last_name, phone)
    const authUsersMap = new Map<string, any>();
    try {
      const { data: usersData } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      (usersData?.users || []).forEach((u) => {
        authUsersMap.set(u.id, u);
      });
    } catch (authErr) {
      console.warn('[ADMIN_STUDENTS_AUTH_LIST_WARN]', authErr);
    }

    // 3. Matrículas aprobadas con cursos y combos
    const { data: enrollmentsData, error: enrollErr } = await supabaseAdmin
      .from('enrollments')
      .select(
        'id, user_id, course_id, combo_id, payment_id, payment_status, amount_paid, created_at, courses(id, title, slug), combos(id, title, combo_courses(course_id, courses(id, title, slug)))'
      )
      .eq('payment_status', 'approved')
      .order('created_at', { ascending: false });

    if (enrollErr) {
      console.error('[ADMIN_STUDENTS_ENROLLMENTS_ERROR]', enrollErr);
    }

    // 4. Seguimiento de vigencia (course_access_tracking)
    const { data: trackingsData, error: trackErr } = await supabaseAdmin
      .from('course_access_tracking')
      .select('user_id, course_id, first_accessed_at, expires_at');

    if (trackErr) {
      console.warn('[ADMIN_STUDENTS_TRACKING_WARN]', trackErr.message);
    }

    const trackingMap = new Map<string, { first_accessed_at: string | null; expires_at: string | null }>();
    (trackingsData || []).forEach((t: any) => {
      trackingMap.set(`${t.user_id}:${t.course_id}`, {
        first_accessed_at: t.first_accessed_at || null,
        expires_at: t.expires_at || null,
      });
    });

    const nowMs = Date.now();

    const students = (profilesList || []).map((prof: any) => {
      const authUser = authUsersMap.get(prof.id);
      const meta = authUser?.user_metadata || {};

      const fullName =
        prof.full_name ||
        [meta.first_name, meta.last_name].filter(Boolean).join(' ') ||
        meta.full_name ||
        'Sin nombre registrado';

      const nameParts = fullName.trim().split(/\s+/);
      const firstName = meta.first_name || nameParts[0] || '';
      const lastName = meta.last_name || nameParts.slice(1).join(' ') || '';
      const dni = meta.dni || '';
      const phone = meta.phone || '';
      const email = prof.email || authUser?.email || '';

      // Consolidar cursos adquiridos únicos por course_id
      const coursesMap = new Map<string, any>();
      const userEnrollments = (enrollmentsData || []).filter((e: any) => e.user_id === prof.id);

      const addCourseEntry = (courseObj: any, enrolledAt: string, viaCombo?: string | null) => {
        if (!courseObj?.id) return;
        if (coursesMap.has(courseObj.id)) return;

        const tracking = trackingMap.get(`${prof.id}:${courseObj.id}`);
        const firstAccessedAt = tracking?.first_accessed_at || null;
        let expiresAt = tracking?.expires_at || null;

        if (firstAccessedAt && !expiresAt) {
          const d = new Date(firstAccessedAt);
          d.setMonth(d.getMonth() + 4);
          expiresAt = d.toISOString();
        }

        let status: 'not_started' | 'active' | 'expiring_soon' | 'expired' = 'not_started';
        let daysRemaining: number | null = null;

        if (firstAccessedAt && expiresAt) {
          const expMs = new Date(expiresAt).getTime();
          const diffMs = expMs - nowMs;
          daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
          if (diffMs <= 0) {
            status = 'expired';
          } else if (daysRemaining <= 15) {
            status = 'expiring_soon';
          } else {
            status = 'active';
          }
        }

        coursesMap.set(courseObj.id, {
          course_id: courseObj.id,
          title: courseObj.title,
          slug: courseObj.slug,
          enrolled_at: enrolledAt,
          enrolled_at_formatted: formatArgentinaDate(enrolledAt),
          via_combo: viaCombo || null,
          first_accessed_at: firstAccessedAt,
          first_accessed_formatted: formatArgentinaDate(firstAccessedAt),
          expires_at: expiresAt,
          expires_at_formatted: formatArgentinaDate(expiresAt),
          days_remaining: daysRemaining,
          status,
        });
      };

      userEnrollments.forEach((enr: any) => {
        if (enr.courses) {
          const cObj = Array.isArray(enr.courses) ? enr.courses[0] : enr.courses;
          addCourseEntry(cObj, enr.created_at, enr.combos?.title || null);
        }
        if (enr.combos?.combo_courses) {
          enr.combos.combo_courses.forEach((cc: any) => {
            const cObj = Array.isArray(cc.courses) ? cc.courses[0] : cc.courses;
            addCourseEntry(cObj, enr.created_at, enr.combos?.title || null);
          });
        }
      });

      return {
        id: prof.id,
        email,
        first_name: firstName,
        last_name: lastName,
        full_name: fullName,
        dni,
        phone,
        role: prof.role,
        created_at: prof.created_at,
        created_at_formatted: formatArgentinaDate(prof.created_at),
        courses: Array.from(coursesMap.values()),
      };
    });

    return NextResponse.json({
      success: true,
      students,
    });
  } catch (err: any) {
    console.error('[API_ADMIN_STUDENTS_GET_ERROR]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Error al obtener el listado de alumnos.' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/students
 * Actualiza datos personales (nombre, apellido, teléfono, email) y opcionalmente la contraseña de ingreso de un alumno.
 */
export async function PATCH(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { id, first_name, last_name, dni, phone, email, password } = body;

    if (!id || typeof id !== 'string') {
      return NextResponse.json({ error: 'Falta el ID del alumno.' }, { status: 400 });
    }

    const cleanFirstName = (first_name || '').trim();
    const cleanLastName = (last_name || '').trim();
    const hasDniField = dni !== undefined;
    const cleanDni = hasDniField ? String(dni || '').replace(/\D/g, '') : '';
    const cleanPhone = (phone || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const newPassword = typeof password === 'string' ? password : '';

    if (!cleanFirstName) {
      return NextResponse.json({ error: 'El nombre del alumno es obligatorio.' }, { status: 400 });
    }

    if (!cleanLastName) {
      return NextResponse.json({ error: 'El apellido del alumno es obligatorio.' }, { status: 400 });
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      return NextResponse.json({ error: 'El correo electrónico no es válido.' }, { status: 400 });
    }

    if (newPassword.length > 0 && newPassword.length < 6) {
      return NextResponse.json(
        { error: 'La nueva contraseña debe tener al menos 6 caracteres.' },
        { status: 400 }
      );
    }

    if (hasDniField && cleanDni.length > 0 && (cleanDni.length < 7 || cleanDni.length > 10)) {
      return NextResponse.json(
        { error: 'El DNI debe contener entre 7 y 10 dígitos.' },
        { status: 400 }
      );
    }

    const fullName = `${cleanFirstName} ${cleanLastName}`.trim();

    // Proteger cuentas de administrador/docente: no permitir editarlas desde la gestión de alumnos
    const { data: targetProfile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', id)
      .maybeSingle();

    if (targetProfile && targetProfile.role !== 'student') {
      return NextResponse.json(
        { error: 'No se pueden modificar cuentas administrativas o docentes desde este módulo.' },
        { status: 403 }
      );
    }

    // Preservar user_metadata previo (como courses_progress)
    let currentMeta: Record<string, any> = {};
    try {
      const { data: existingAuth } = await supabaseAdmin.auth.admin.getUserById(id);
      currentMeta = existingAuth?.user?.user_metadata || {};
    } catch {
      currentMeta = {};
    }

    const authUpdatePayload: Record<string, any> = {
      email: cleanEmail,
      email_confirm: true,
      user_metadata: {
        ...currentMeta,
        first_name: cleanFirstName,
        last_name: cleanLastName,
        full_name: fullName,
        dni: hasDniField ? (cleanDni || null) : (currentMeta.dni || null),
        phone: cleanPhone || null,
        role: currentMeta.role || 'student',
      },
    };

    if (newPassword.length >= 6) {
      authUpdatePayload.password = newPassword;
    }

    const { error: authUpdErr } = await supabaseAdmin.auth.admin.updateUserById(
      id,
      authUpdatePayload
    );

    if (authUpdErr) {
      console.error('[ADMIN_STUDENTS_AUTH_UPDATE_ERROR]', authUpdErr);
      return NextResponse.json(
        { error: `Error al actualizar cuenta en Auth: ${authUpdErr.message}` },
        { status: 500 }
      );
    }

    const { error: profUpdErr } = await supabaseAdmin
      .from('profiles')
      .update({
        email: cleanEmail,
        full_name: fullName,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (profUpdErr) {
      console.error('[ADMIN_STUDENTS_PROFILE_UPDATE_ERROR]', profUpdErr);
      return NextResponse.json(
        { error: `Error al actualizar perfil: ${profUpdErr.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: newPassword
        ? 'Datos personales y contraseña actualizados correctamente.'
        : 'Datos personales del alumno actualizados correctamente.',
    });
  } catch (err: any) {
    console.error('[API_ADMIN_STUDENTS_PATCH_ERROR]', err);
    return NextResponse.json(
      { error: err?.message || 'Error interno al actualizar alumno.' },
      { status: 500 }
    );
  }
}
