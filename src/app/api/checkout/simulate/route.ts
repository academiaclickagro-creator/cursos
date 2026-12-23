import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { resolveAppBaseUrl } from '@/lib/mercadopago';
import { sendWelcomeStudentEmail } from '@/lib/resend';
import { isMasterAdminEmail } from '@/lib/adminConfig';
import {
  normalizeSelectableAgendas,
  splitSelectedProductIds,
  type AgendaProductId,
} from '@/lib/comboProducts';
import { fulfillComboAgendas } from '@/lib/agendaFulfillment';

export const dynamic = 'force-dynamic';

/**
 * Autoriza la simulación únicamente en entornos no productivos
 * o cuando la solicitud está autenticada como administrador.
 */
async function authorizeSimulationRequest(req: NextRequest): Promise<{
  allowed: boolean;
  reason?: string;
}> {
  if (process.env.NODE_ENV !== 'production') {
    return { allowed: true };
  }

  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      allowed: false,
      reason:
        'La simulación de pagos está restringida en producción. Iniciá sesión con una cuenta de administrador para realizar pruebas.',
    };
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return {
      allowed: false,
      reason: 'Token de autorización vacío.',
    };
  }

  const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
  if (authErr || !authData?.user) {
    return {
      allowed: false,
      reason: 'Sesión inválida o expirada para ejecutar simulación de pagos.',
    };
  }

  const requester = authData.user;
  if (isMasterAdminEmail(requester.email)) {
    return { allowed: true };
  }

  const { data: requesterProfile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', requester.id)
    .maybeSingle();

  if (requesterProfile?.role === 'admin') {
    return { allowed: true };
  }

  return {
    allowed: false,
    reason:
      'Acceso denegado. Solo administradores autorizados pueden ejecutar compras simuladas en producción.',
  };
}

export async function POST(req: NextRequest) {
  try {
    // 0. Guardia de seguridad en producción
    const authCheck = await authorizeSimulationRequest(req);
    if (!authCheck.allowed) {
      console.warn('[CHECKOUT_SIMULATE_BLOCKED]', authCheck.reason);
      return NextResponse.json(
        { error: authCheck.reason || 'Simulación no autorizada.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      course_id,
      combo_id,
      selected_course_ids,
      shipping_data,
      coupon_code,
      user_email,
      password,
      first_name,
      last_name,
      full_name,
      phone,
    } = body;

    if (!user_email || !user_email.includes('@')) {
      return NextResponse.json(
        { error: 'Debes proporcionar un correo electrónico válido.' },
        { status: 400 }
      );
    }

    if (!course_id && !combo_id) {
      return NextResponse.json(
        { error: 'Debe especificarse un curso o un combo para simular la compra.' },
        { status: 400 }
      );
    }

    const cleanEmail = user_email.trim().toLowerCase();
    const buyerName =
      full_name?.trim() ||
      [first_name, last_name].filter(Boolean).join(' ').trim() ||
      cleanEmail.split('@')[0];
    const buyerPhone = phone?.trim() || null;

    // 1. Obtener datos del Curso o Combo
    let targetTitle = '';
    let targetSlug = '';
    let originalPrice = 0;

    let includesAgendaDigital = false;
    let isFlexibleCombo = false;
    let validatedSelectedCourseIds: string[] = [];
    let validatedSelectedAgendaIds: AgendaProductId[] = [];

    if (course_id) {
      const { data: c, error: cErr } = await supabaseAdmin
        .from('courses')
        .select('id, title, slug, price, is_published')
        .eq('id', course_id)
        .maybeSingle();

      if (cErr || !c) {
        return NextResponse.json({ error: 'El curso especificado no existe.' }, { status: 404 });
      }

      targetTitle = c.title;
      targetSlug = c.slug;
      originalPrice = Number(c.price) || 0;
    } else if (combo_id) {
      let { data: cb, error: cbErr } = await supabaseAdmin
        .from('combos')
        .select('id, title, slug, price, is_published, includes_agenda_digital, is_flexible, max_selectable_courses, selectable_agendas, combo_courses(course_id)')
        .eq('id', combo_id)
        .maybeSingle();

      if (cbErr && cbErr.message?.includes('selectable_agendas')) {
        const fallback = await supabaseAdmin
          .from('combos')
          .select('id, title, slug, price, is_published, includes_agenda_digital, is_flexible, max_selectable_courses, combo_courses(course_id)')
          .eq('id', combo_id)
          .maybeSingle();
        cb = fallback.data ? { ...fallback.data, selectable_agendas: [] } : null;
        cbErr = fallback.error;
      }

      if (cbErr || !cb) {
        return NextResponse.json({ error: 'El combo especificado no existe.' }, { status: 404 });
      }

      targetTitle = cb.title;
      targetSlug = cb.slug;
      originalPrice = Number(cb.price) || 0;
      includesAgendaDigital = Boolean((cb as any).includes_agenda_digital);
      isFlexibleCombo = Boolean((cb as any).is_flexible);

      if (isFlexibleCombo) {
        const requiredCount = Number((cb as any).max_selectable_courses) || 2;
        const { courseIds, agendaIds, allIds } = splitSelectedProductIds(selected_course_ids);

        if (allIds.length !== requiredCount) {
          return NextResponse.json(
            {
              error: `Debes elegir exactamente ${requiredCount} ${
                requiredCount === 1 ? 'producto' : 'productos'
              } para este combo.`,
            },
            { status: 400 }
          );
        }

        const allowedCourseIds = ((cb as any).combo_courses || [])
          .map((cc: any) => cc.course_id)
          .filter(Boolean);
        const allowedAgendas = normalizeSelectableAgendas((cb as any).selectable_agendas);
        const hasRestrictedPool = allowedCourseIds.length > 0 || allowedAgendas.length > 0;

        if (hasRestrictedPool) {
          const invalidCourse = courseIds.some((id) => !allowedCourseIds.includes(id));
          const invalidAgenda = agendaIds.some((id) => !allowedAgendas.includes(id));
          if (invalidCourse || invalidAgenda) {
            return NextResponse.json(
              { error: 'Alguno de los productos elegidos no pertenece a este combo.' },
              { status: 400 }
            );
          }
        } else if (agendaIds.length > 0) {
          return NextResponse.json(
            { error: 'Este combo no incluye agendas como opción seleccionable.' },
            { status: 400 }
          );
        }

        if (courseIds.length > 0) {
          const { data: validCourses } = await supabaseAdmin
            .from('courses')
            .select('id, slug')
            .in('id', courseIds)
            .eq('is_published', true);

          if (!validCourses || validCourses.length !== courseIds.length) {
            return NextResponse.json(
              { error: 'Alguno de los cursos elegidos no está disponible.' },
              { status: 400 }
            );
          }

          validatedSelectedCourseIds = validCourses.map((vc) => vc.id);
          targetSlug = validCourses[0]?.slug || '';
        } else {
          targetSlug = '';
        }

        validatedSelectedAgendaIds = agendaIds;
      }
    }

    // 2. Procesar cupón si existe
    let finalPrice = originalPrice;
    let appliedCouponId: string | null = null;

    if (coupon_code && coupon_code.trim()) {
      const cleanCoupon = coupon_code.trim().replace(/\s+/g, '');
      const { data: coupon } = await supabaseAdmin
        .from('coupons')
        .select('*')
        .ilike('code', cleanCoupon)
        .maybeSingle();

      const expiryDate = coupon?.valid_until || coupon?.expires_at;
      const isNotExpired = !expiryDate || new Date(expiryDate) >= new Date();
      const hasUsesAvailable =
        coupon && (coupon.max_uses === null || (coupon.uses_count || 0) < coupon.max_uses);

      if (coupon && coupon.is_active && isNotExpired && hasUsesAvailable) {
        appliedCouponId = coupon.id;
        if (Number(coupon.discount_percent || 0) > 0) {
          finalPrice = originalPrice - (originalPrice * Number(coupon.discount_percent)) / 100;
        } else if (Number(coupon.discount_amount || 0) > 0) {
          finalPrice = originalPrice - Number(coupon.discount_amount);
        } else if (coupon.discount_type === 'percentage') {
          finalPrice = originalPrice - (originalPrice * Number(coupon.discount_value || 0)) / 100;
        } else if (coupon.discount_value) {
          finalPrice = originalPrice - Number(coupon.discount_value);
        }
        finalPrice = Math.max(0, Math.round(finalPrice * 100) / 100);

        await supabaseAdmin
          .from('coupons')
          .update({ uses_count: (coupon.uses_count || 0) + 1 })
          .eq('id', coupon.id);
      }
    }

    // 3. Obtener o crear cuenta del usuario en Supabase Auth
    let userId: string;
    let createdTempPassword: string | undefined;
    const chosenPassword = typeof password === 'string' && password.length >= 6 ? password : '';

    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('id, email, full_name, role')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (existingProfile) {
      userId = existingProfile.id;

      // Preservar user_metadata previo (como courses_progress)
      let currentMeta: Record<string, any> = {};
      try {
        const { data: authUserRes } = await supabaseAdmin.auth.admin.getUserById(userId);
        currentMeta = authUserRes?.user?.user_metadata || {};
      } catch {
        currentMeta = {};
      }

      const updatePayload: Record<string, any> = {
        user_metadata: {
          ...currentMeta,
          first_name: first_name?.trim() || currentMeta.first_name || null,
          last_name: last_name?.trim() || currentMeta.last_name || null,
          full_name: buyerName || currentMeta.full_name,
          phone: buyerPhone || currentMeta.phone || null,
          role: existingProfile.role || currentMeta.role || 'student',
        },
      };

      if (chosenPassword) {
        updatePayload.password = chosenPassword;
        createdTempPassword = chosenPassword;
      }

      await supabaseAdmin.auth.admin.updateUserById(userId, updatePayload);

      await supabaseAdmin
        .from('profiles')
        .update({
          full_name: buyerName || existingProfile.full_name,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);
    } else {
      createdTempPassword = chosenPassword || `Sim_${crypto.randomBytes(6).toString('base64url')}!`;

      const { data: authCreated, error: createAuthErr } = await supabaseAdmin.auth.admin.createUser(
        {
          email: cleanEmail,
          password: createdTempPassword,
          email_confirm: true,
          user_metadata: {
            first_name: first_name?.trim() || null,
            last_name: last_name?.trim() || null,
            full_name: buyerName,
            phone: buyerPhone,
            role: 'student',
          },
        }
      );

      if (createAuthErr || !authCreated?.user) {
        console.error('[SIMULATION_AUTH_ERROR]', createAuthErr);
        return NextResponse.json(
          { error: `Error al registrar usuario en Supabase: ${createAuthErr?.message}` },
          { status: 500 }
        );
      }

      userId = authCreated.user.id;

      await supabaseAdmin.from('profiles').upsert(
        {
          id: userId,
          email: cleanEmail,
          full_name: buyerName,
          role: 'student',
        },
        { onConflict: 'id' }
      );
    }

    // 4. Crear la matrícula aprobada en la base de datos
    const simulatedPaymentId = `SIMULADO_MP_${Date.now()}`;

    if (combo_id) {
      await supabaseAdmin.from('enrollments').insert({
        user_id: userId,
        combo_id: combo_id,
        course_id: null,
        payment_id: simulatedPaymentId,
        payment_status: 'approved',
        amount_paid: finalPrice,
        coupon_id: appliedCouponId,
        created_at: new Date().toISOString(),
      });

      if (isFlexibleCombo) {
        if (validatedSelectedCourseIds.length > 0) {
          const batch = validatedSelectedCourseIds.map((cId) => ({
            user_id: userId,
            course_id: cId,
            combo_id: combo_id,
            payment_id: simulatedPaymentId,
            payment_status: 'approved',
            amount_paid: 0.0,
            coupon_id: appliedCouponId,
            created_at: new Date().toISOString(),
          }));
          await supabaseAdmin.from('enrollments').insert(batch);
        }
      } else {
        const { data: comboCourses } = await supabaseAdmin
          .from('combo_courses')
          .select('course_id, courses(slug)')
          .eq('combo_id', combo_id);

        if (comboCourses && comboCourses.length > 0) {
          const batch = comboCourses.map((cc: any) => ({
            user_id: userId,
            course_id: cc.course_id,
            combo_id: combo_id,
            payment_id: simulatedPaymentId,
            payment_status: 'approved',
            amount_paid: 0.0,
            coupon_id: appliedCouponId,
            created_at: new Date().toISOString(),
          }));

          await supabaseAdmin.from('enrollments').insert(batch);

          const firstCourse: any = comboCourses[0]?.courses;
          if (firstCourse) {
            targetSlug = Array.isArray(firstCourse)
              ? firstCourse[0]?.slug || ''
              : firstCourse?.slug || '';
          }
        }
      }
    } else {
      const { error: enrollErr } = await supabaseAdmin.from('enrollments').insert({
        user_id: userId,
        course_id: course_id,
        combo_id: null,
        payment_id: simulatedPaymentId,
        payment_status: 'approved',
        amount_paid: finalPrice,
        coupon_id: appliedCouponId,
        created_at: new Date().toISOString(),
      });

      if (enrollErr) {
        console.error('[SIMULATION_ENROLL_ERROR]', enrollErr);
        return NextResponse.json(
          { error: `Error al registrar matrícula: ${enrollErr.message}` },
          { status: 500 }
        );
      }
    }

    const appUrl = resolveAppBaseUrl(req);
    const directClassroomUrl = targetSlug
      ? `${appUrl}/dashboard/cursos/${targetSlug}`
      : `${appUrl}/dashboard`;

    try {
      await sendWelcomeStudentEmail({
        email: cleanEmail,
        fullName: buyerName,
        courseOrComboTitle: targetTitle,
        classroomUrl: directClassroomUrl,
        temporaryPassword: createdTempPassword,
      });

      if (combo_id && (includesAgendaDigital || validatedSelectedAgendaIds.length > 0)) {
        await fulfillComboAgendas({
          agendaIds: validatedSelectedAgendaIds,
          includesGiftDigitalAgenda: includesAgendaDigital,
          buyerName,
          buyerEmail: cleanEmail,
          buyerPhone,
          amountPaid: finalPrice,
          paymentId: simulatedPaymentId,
          comboTitle: targetTitle,
          appBaseUrl: appUrl,
          shippingData: shipping_data || null,
        });
      }
    } catch (mailErr) {
      console.warn(
        '[SIMULATION_EMAIL_NOTICE] No se pudo enviar el correo o Resend no está configurado:',
        mailErr
      );
    }

    const redirectUrl = `/checkout/success?simulated=true&slug=${encodeURIComponent(
      targetSlug
    )}&title=${encodeURIComponent(targetTitle)}&buyer_name=${encodeURIComponent(buyerName)}`;

    return NextResponse.json({
      success: true,
      simulated: true,
      email: cleanEmail,
      temp_password: createdTempPassword,
      course_slug: targetSlug,
      course_title: targetTitle,
      redirect_url: redirectUrl,
    });
  } catch (err: any) {
    console.error('[CHECKOUT_SIMULATE_EXCEPTION]', err);
    return NextResponse.json(
      { error: err?.message || 'Error interno al simular el pago.' },
      { status: 500 }
    );
  }
}
