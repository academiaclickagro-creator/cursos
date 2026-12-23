import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { Payment } from 'mercadopago';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import {
  getMercadoPagoClient,
  getMercadoPagoWebhookSecret,
  loadMercadoPagoSettings,
  MercadoPagoConfigError,
  resolveAppBaseUrl,
  verifyMercadoPagoWebhookSignature,
} from '@/lib/mercadopago';
import { sendWelcomeStudentEmail } from '@/lib/resend';
import { splitSelectedProductIds, type AgendaProductId } from '@/lib/comboProducts';
import { fulfillComboAgendas } from '@/lib/agendaFulfillment';

export const dynamic = 'force-dynamic';

const PAYMENT_EVENT_PREFIXES = ['payment', 'payment.created', 'payment.updated'];

function isPaymentEvent(eventType?: string | null): boolean {
  if (!eventType) return true; // IPN legacy puede venir solo con id
  const normalized = eventType.trim().toLowerCase();
  return PAYMENT_EVENT_PREFIXES.some((prefix) => normalized === prefix || normalized.startsWith('payment.'));
}

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const searchParams = url.searchParams;

    // Mercado Pago envía el ID en query params (IPN / Webhooks v2) o en el body
    const topic = searchParams.get('topic') || searchParams.get('type');
    const queryDataId = searchParams.get('data.id') || searchParams.get('id');

    let body: any = {};
    try {
      const rawText = await request.text();
      if (rawText && rawText.trim().length > 0) {
        body = JSON.parse(rawText);
      }
    } catch {
      // El body puede venir vacío o no-JSON en notificaciones tipo IPN tradicional
      body = {};
    }

    const paymentId = queryDataId || body?.data?.id || body?.id || null;
    const eventType = topic || body?.type || body?.action || null;

    console.log(
      `[WEBHOOK_MP] Evento recibido: ${eventType || 'sin_tipo'}, Payment ID: ${paymentId || 'ninguno'}`
    );

    // Ignorar eventos no relacionados con pagos o sin identificador de pago
    if (!paymentId) {
      console.warn('[WEBHOOK_MP] Notificación sin identificador de pago. Ignorada.');
      return NextResponse.json({ received: true, ignored: true }, { status: 200 });
    }

    if (!isPaymentEvent(eventType)) {
      console.log(`[WEBHOOK_MP] Evento '${eventType}' no corresponde a pagos. Ignorado.`);
      return NextResponse.json({ received: true, ignored: true, event: eventType }, { status: 200 });
    }

    const isProduction = process.env.NODE_ENV === 'production';
    const isDevSimulation = false; // Desactivado para pruebas de seguridad

    // 1. Validación de formato de paymentId (previene ataques DoS y llamadas API innecesarias)
    if (!/^[a-zA-Z0-9_-]{10,}$/.test(String(paymentId))) {
      console.warn(`[WEBHOOK_MP] paymentId inválido: ${paymentId}. Ignorando.`);
      return NextResponse.json(
        { received: true, ignored: true, reason: 'invalid_payment_id_format' },
        { status: 200 }
      );
    }

    // 2. Sincronizar credenciales y validar configuración en producción
    await loadMercadoPagoSettings();

    // 2.1 Verificar que el webhook secret esté configurado en producción
    if (isProduction) {
      const webhookSecret = getMercadoPagoWebhookSecret();
      if (!webhookSecret) {
        console.error('[WEBHOOK_MP_PRODUCTION] MP_WEBHOOK_SECRET no está configurado. Los pagos no pueden procesarse en producción sin este secreto.');
        return NextResponse.json(
          {
            error: 'Error de configuración: El webhook secret de Mercado Pago no está configurado. Contacta al administrador.',
            code: 'MP_WEBHOOK_SECRET_REQUIRED'
          },
          { status: 503 }
        );
      }
    }

    // 3. Validación de firma HMAC (obligatoria en producción)
    const xSignature = request.headers.get('x-signature');
    const xRequestId = request.headers.get('x-request-id');

    const sigResult = verifyMercadoPagoWebhookSignature({
      xSignature,
      xRequestId,
      dataId: String(queryDataId || paymentId),
    });

    if (sigResult.skipped) {
      // En producción, esto no debería ocurrir porque ya se verificó que el secreto existe
      if (isProduction) {
        console.error(
          `[WEBHOOK_MP_SECURITY] CRÍTICO: El webhook secret parece no estar disponible en producción para paymentId=${paymentId}.`
        );
        return NextResponse.json(
          { error: 'Error de configuración: El webhook secret no está disponible.', reason: 'webhook_secret_missing' },
          { status: 503 }
        );
      }
      console.warn(
        '[WEBHOOK_MP] MP_WEBHOOK_SECRET no configurado: se omite validación HMAC y se verifica el pago contra la API oficial de Mercado Pago.'
      );
    } else if (!sigResult.valid) {
      console.error(
        `[WEBHOOK_MP_SECURITY] Firma HMAC inválida para paymentId=${paymentId} (motivo: ${sigResult.reason}).`
      );
      return NextResponse.json(
        { error: 'Firma de webhook inválida.', reason: sigResult.reason },
        { status: 401 }
      );
    } else {
      console.log(`[WEBHOOK_MP] Firma HMAC verificada correctamente para paymentId=${paymentId}.`);
    }

    // 4. Consultar el estado oficial del pago contra la API de Mercado Pago
    let paymentData: any;

    let mpClient;
    try {
      mpClient = getMercadoPagoClient();
    } catch (configErr) {
      if (configErr instanceof MercadoPagoConfigError) {
        console.error('[WEBHOOK_MP_CONFIG_ERROR]', configErr.message);
        return NextResponse.json(
          { error: configErr.message, code: configErr.code },
          { status: 503 }
        );
      }
      throw configErr;
    }

    const paymentInstance = new Payment(mpClient);
    try {
      paymentData = await paymentInstance.get({ id: String(paymentId) });
    } catch (mpErr: any) {
      const statusCode = mpErr?.status || mpErr?.statusCode;
      console.error(
        `[WEBHOOK_MP] Error al consultar pago ${paymentId} en Mercado Pago (status=${statusCode})`
      );
      if (statusCode === 401 || statusCode === 403) {
        return NextResponse.json(
          {
            error:
              'Mercado Pago rechazó el MP_ACCESS_TOKEN al consultar el pago. Verificá que el token en el servidor sea válido.',
            code: 'MP_INVALID_TOKEN',
          },
          { status: 502 }
        );
      }
      // Si Mercado Pago devuelve 404 (pago inexistente), responder 200 para evitar reintentos infinitos.
      // Si es error de red o 5xx, devolver 500 para que Mercado Pago reintente.
      if (statusCode === 404) {
        return NextResponse.json(
          { received: true, ignored: true, reason: 'payment_not_found' },
          { status: 200 }
        );
      }
      return NextResponse.json(
        { error: 'Error transitorio consultando pago en Mercado Pago' },
        { status: 500 }
      );
    }

    const paymentStatus = paymentData?.status;
    const paymentIdStr = paymentData?.id?.toString() || String(paymentId);

    // 5. Manejo de revocación por reembolso, contracargo o cancelación
    if (
      paymentStatus === 'refunded' ||
      paymentStatus === 'charged_back' ||
      paymentStatus === 'cancelled'
    ) {
      const revokedStatus = paymentStatus === 'refunded' ? 'refunded' : 'rejected';
      console.warn(
        `[WEBHOOK_MP] Pago ${paymentIdStr} en estado '${paymentStatus}'. Revocando acceso en enrollments -> '${revokedStatus}'.`
      );
      const { error: revokeErr } = await supabaseAdmin
        .from('enrollments')
        .update({ payment_status: revokedStatus })
        .eq('payment_id', paymentIdStr);

      if (revokeErr) {
        console.error('[WEBHOOK_MP] Error al revocar matrícula:', revokeErr);
        return NextResponse.json({ error: 'Error revocando matrícula' }, { status: 500 });
      }

      return NextResponse.json(
        {
          received: true,
          status: paymentStatus,
          action: 'access_revoked',
        },
        { status: 200 }
      );
    }

    // 6. Validación estricta: pending / in_process / authorized / rejected NUNCA otorgan acceso
    if (
      paymentStatus === 'pending' ||
      paymentStatus === 'in_process' ||
      paymentStatus === 'authorized'
    ) {
      console.log(
        `[WEBHOOK_MP] Pago ${paymentIdStr} pendiente/en proceso ('${paymentStatus}'). No se otorga acceso aún.`
      );
      return NextResponse.json(
        { received: true, status: paymentStatus, granted: false },
        { status: 200 }
      );
    }

    if (paymentStatus === 'rejected') {
      console.warn(
        `[WEBHOOK_MP] Pago ${paymentIdStr} rechazado (${paymentData?.status_detail || 'sin detalle'}). No se crea usuario ni matrícula.`
      );
      return NextResponse.json(
        { received: true, status: 'rejected', granted: false },
        { status: 200 }
      );
    }

    if (paymentStatus !== 'approved') {
      console.log(
        `[WEBHOOK_MP] Pago ${paymentIdStr} en estado no aprobatorio: '${paymentStatus}'. Sin acción.`
      );
      return NextResponse.json(
        { received: true, status: paymentStatus, granted: false },
        { status: 200 }
      );
    }

    // 7. Control de Idempotencia: verificar si este payment_id ya fue procesado
    const { data: existingEnrollment, error: idempErr } = await supabaseAdmin
      .from('enrollments')
      .select('id')
      .eq('payment_id', paymentIdStr)
      .limit(1);

    if (idempErr) {
      console.error('[WEBHOOK_MP] Error consultando idempotencia:', idempErr);
      return NextResponse.json({ error: 'Error verificando idempotencia' }, { status: 500 });
    }

    if (existingEnrollment && existingEnrollment.length > 0) {
      console.log(`[WEBHOOK_MP] El pago ${paymentIdStr} ya fue procesado previamente.`);
      return NextResponse.json({ received: true, already_processed: true }, { status: 200 });
    }

    // 8. Extraer metadata y external_reference del pago verificado
    const metadata = paymentData.metadata || {};
    let externalRefData: Record<string, any> = {};
    if (paymentData.external_reference) {
      try {
        externalRefData = JSON.parse(paymentData.external_reference);
      } catch {
        externalRefData = {};
      }
    }

    const buyerEmail = (
      metadata.buyer_email ||
      metadata.user_email ||
      externalRefData.buyer_email ||
      externalRefData.user_email ||
      paymentData.payer?.email
    )
      ?.trim()
      .toLowerCase();

    const metadataUserId = metadata.user_id || externalRefData.user_id || null;
    const courseId = metadata.course_id || externalRefData.course_id || null;
    const comboId = metadata.combo_id || externalRefData.combo_id || null;
    const couponId = metadata.coupon_id || externalRefData.coupon_id || null;
    const amountPaid = Number(paymentData.transaction_amount || metadata.amount_paid || 0);

    const currencyId = String(paymentData.currency_id || '').toUpperCase();
    if (currencyId && currencyId !== 'ARS') {
      console.error(
        `[WEBHOOK_MP_SECURITY] Moneda inesperada para pago ${paymentIdStr}: ${currencyId}. No se otorga acceso.`
      );
      return NextResponse.json(
        { received: true, error: 'Moneda de pago no soportada' },
        { status: 200 }
      );
    }

    const expectedAmount = Number(metadata.amount_paid || 0);
    if (Number.isFinite(expectedAmount) && expectedAmount > 0 && amountPaid + 0.01 < expectedAmount) {
      console.error(
        `[WEBHOOK_MP_SECURITY] Monto pagado (${amountPaid}) menor al esperado (${expectedAmount}) para pago ${paymentIdStr}. No se otorga acceso.`
      );
      return NextResponse.json(
        { received: true, error: 'El monto abonado no coincide con el esperado' },
        { status: 200 }
      );
    }

    if (!buyerEmail) {
      console.error(
        '[WEBHOOK_MP] No se pudo determinar el email del comprador para el pago:',
        paymentIdStr
      );
      return NextResponse.json(
        { received: true, error: 'Falta email del comprador' },
        { status: 200 }
      );
    }

    if (!courseId && !comboId) {
      console.error(
        `[WEBHOOK_MP] Pago ${paymentIdStr} aprobado sin course_id ni combo_id en metadata/external_reference.`
      );
      return NextResponse.json(
        { received: true, error: 'Falta identificador de curso o combo' },
        { status: 200 }
      );
    }

    console.log(
      `[WEBHOOK_MP] Procesando aprobación para ${buyerEmail} (Curso: ${courseId}, Combo: ${comboId}, Monto: ${amountPaid})`
    );

    // 7. Buscar o crear usuario y perfil en Supabase preservando user_metadata previo
    const firstName =
      metadata.first_name ||
      externalRefData.first_name ||
      paymentData.payer?.first_name ||
      '';
    const lastName =
      metadata.last_name ||
      externalRefData.last_name ||
      paymentData.payer?.last_name ||
      '';
    const buyerPhone =
      metadata.buyer_phone ||
      metadata.phone ||
      externalRefData.buyer_phone ||
      externalRefData.phone ||
      paymentData.payer?.phone?.number ||
      '';
    const buyerName =
      metadata.buyer_name ||
      metadata.full_name ||
      externalRefData.buyer_name ||
      externalRefData.full_name ||
      [firstName, lastName].filter(Boolean).join(' ') ||
      [paymentData.payer?.first_name, paymentData.payer?.last_name].filter(Boolean).join(' ') ||
      buyerEmail.split('@')[0];

    let existingProfile: { id: string; email: string; full_name: string | null; role: string } | null =
      null;

    if (metadataUserId) {
      const { data: profileById } = await supabaseAdmin
        .from('profiles')
        .select('id, email, full_name, role')
        .eq('id', metadataUserId)
        .maybeSingle();
      if (profileById) {
        existingProfile = profileById;
      }
    }

    if (!existingProfile) {
      const { data: profileByEmail } = await supabaseAdmin
        .from('profiles')
        .select('id, email, full_name, role')
        .eq('email', buyerEmail)
        .maybeSingle();
      if (profileByEmail) {
        existingProfile = profileByEmail;
      }
    }

    let userId: string;
    let generatedPasswordForNewUser: string | undefined;

    if (existingProfile) {
      userId = existingProfile.id;
      console.log(`[WEBHOOK_MP] Usuario existente encontrado: ${userId}`);

      // Preservar user_metadata existente (por ejemplo courses_progress)
      let currentMeta: Record<string, any> = {};
      try {
        const { data: authUserRes } = await supabaseAdmin.auth.admin.getUserById(userId);
        currentMeta = authUserRes?.user?.user_metadata || {};
      } catch (metaErr) {
        console.warn('[WEBHOOK_MP] No se pudo leer user_metadata previo:', metaErr);
      }

      await supabaseAdmin.auth.admin.updateUserById(userId, {
        user_metadata: {
          ...currentMeta,
          first_name: firstName || currentMeta.first_name || undefined,
          last_name: lastName || currentMeta.last_name || undefined,
          full_name: buyerName || currentMeta.full_name,
          phone: buyerPhone || currentMeta.phone || undefined,
          role: existingProfile.role || currentMeta.role || 'student',
        },
      });

      await supabaseAdmin
        .from('profiles')
        .update({
          full_name: buyerName || existingProfile.full_name,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);
    } else {
      console.log(`[WEBHOOK_MP] Usuario ${buyerEmail} no existe en Supabase. Creando cuenta...`);

      const randomToken = crypto.randomBytes(8).toString('base64url');
      generatedPasswordForNewUser = `Agro${randomToken}!`;

      const { data: newUser, error: createUserError } = await supabaseAdmin.auth.admin.createUser({
        email: buyerEmail,
        password: generatedPasswordForNewUser,
        email_confirm: true,
        user_metadata: {
          first_name: firstName || null,
          last_name: lastName || null,
          full_name: buyerName,
          phone: buyerPhone || null,
          role: 'student',
        },
      });

      if (createUserError || !newUser?.user) {
        console.error('[WEBHOOK_MP] Error al crear usuario en Supabase Auth:', createUserError);
        throw new Error(`Fallo al crear usuario: ${createUserError?.message}`);
      }

      userId = newUser.user.id;
      console.log(`[WEBHOOK_MP] Usuario creado exitosamente con ID: ${userId}`);

      await supabaseAdmin.from('profiles').upsert(
        {
          id: userId,
          email: buyerEmail,
          full_name: buyerName,
          role: 'student',
        },
        { onConflict: 'id' }
      );
    }

    // 8. Registrar inscripciones (enrollments) para curso o combo
    if (comboId) {
      console.log(
        `[WEBHOOK_MP] Registrando inscripción de combo ${comboId} para usuario ${userId}`
      );

      const { error: comboEnrollErr } = await supabaseAdmin.from('enrollments').insert({
        user_id: userId,
        combo_id: comboId,
        course_id: null,
        payment_id: paymentIdStr,
        payment_status: 'approved',
        amount_paid: amountPaid,
        coupon_id: couponId,
      });

      if (comboEnrollErr) {
        console.error('[WEBHOOK_MP] Error al registrar enrollment del combo:', comboEnrollErr);
        throw comboEnrollErr;
      }

      // b) Si el combo es flexible, usar selected_course_ids de metadata; sino los cursos fijos de combo_courses
      const rawSelectedIds = metadata.selected_course_ids || externalRefData.selected_course_ids;
      const { courseIds: selectedCourseIds, agendaIds: selectedAgendaIds } =
        splitSelectedProductIds(rawSelectedIds);
      let targetCourseIds: string[] = selectedCourseIds;

      if (targetCourseIds.length === 0 && selectedAgendaIds.length === 0) {
        const { data: comboCourses, error: ccErr } = await supabaseAdmin
          .from('combo_courses')
          .select('course_id')
          .eq('combo_id', comboId);

        if (ccErr) {
          console.error('[WEBHOOK_MP] Error al consultar cursos del combo:', ccErr);
        } else if (comboCourses && comboCourses.length > 0) {
          targetCourseIds = comboCourses.map((cc) => cc.course_id);
        }
      }

      if (targetCourseIds.length > 0) {
        const individualEnrollments = targetCourseIds.map((cId) => ({
          user_id: userId,
          course_id: cId,
          combo_id: comboId,
          payment_id: paymentIdStr,
          payment_status: 'approved',
          amount_paid: 0.0,
          coupon_id: couponId,
        }));

        const { error: batchErr } = await supabaseAdmin
          .from('enrollments')
          .insert(individualEnrollments);

        if (batchErr) {
          console.error('[WEBHOOK_MP] Error al registrar los cursos del combo:', batchErr);
          throw batchErr;
        } else {
          console.log(
            `[WEBHOOK_MP] ${individualEnrollments.length} cursos del combo vinculados al usuario con éxito.`
          );
        }
      }
    } else if (courseId) {
      console.log(
        `[WEBHOOK_MP] Registrando inscripción directa al curso ${courseId} para usuario ${userId}`
      );

      const { error: courseEnrollErr } = await supabaseAdmin.from('enrollments').insert({
        user_id: userId,
        course_id: courseId,
        combo_id: null,
        payment_id: paymentIdStr,
        payment_status: 'approved',
        amount_paid: amountPaid,
        coupon_id: couponId,
      });

      if (courseEnrollErr) {
        console.error('[WEBHOOK_MP] Error al registrar enrollment del curso:', courseEnrollErr);
        throw courseEnrollErr;
      }
    }

    // 9. Incrementar contador de usos del cupón si aplica
    if (couponId) {
      console.log(`[WEBHOOK_MP] Incrementando contador de uso para el cupón ID: ${couponId}`);

      const { data: couponData } = await supabaseAdmin
        .from('coupons')
        .select('uses_count')
        .eq('id', couponId)
        .maybeSingle();

      if (couponData) {
        const currentUses = couponData.uses_count || 0;
        await supabaseAdmin
          .from('coupons')
          .update({ uses_count: currentUses + 1 })
          .eq('id', couponId);
      }
    }

    // 10. Enviar email transaccional de bienvenida con Resend
    try {
      const appBaseUrl = resolveAppBaseUrl(request);
      let productTitle = 'Programa en Academia Click Agro';
      let classroomUrl = `${appBaseUrl}/dashboard`;

      let includesAgendaDigital = false;

      if (courseId) {
        const { data: cData } = await supabaseAdmin
          .from('courses')
          .select('title, slug')
          .eq('id', courseId)
          .maybeSingle();
        if (cData) {
          productTitle = cData.title;
          classroomUrl = `${appBaseUrl}/dashboard/cursos/${cData.slug}`;
        }
      } else if (comboId) {
        const { data: cbData } = await supabaseAdmin
          .from('combos')
          .select('title, includes_agenda_digital')
          .eq('id', comboId)
          .maybeSingle();
        if (cbData) {
          productTitle = `Combo Especial: ${cbData.title}`;
          includesAgendaDigital = Boolean(cbData.includes_agenda_digital);
        }
      }

      await sendWelcomeStudentEmail({
        email: buyerEmail,
        fullName: buyerName,
        courseOrComboTitle: productTitle,
        classroomUrl,
        temporaryPassword: generatedPasswordForNewUser,
      });

      const rawSelectedIdsForAgendas =
        metadata.selected_course_ids || externalRefData.selected_course_ids;
      const { agendaIds: selectedAgendaIds } = splitSelectedProductIds(rawSelectedIdsForAgendas);

      if (comboId && (includesAgendaDigital || selectedAgendaIds.length > 0)) {
        await fulfillComboAgendas({
          agendaIds: selectedAgendaIds as AgendaProductId[],
          includesGiftDigitalAgenda: includesAgendaDigital,
          buyerName,
          buyerEmail,
          buyerPhone,
          amountPaid,
          paymentId: paymentIdStr,
          comboTitle: productTitle,
          appBaseUrl,
          shippingData: metadata.shipping_data || null,
        });
      }
    } catch (mailErr) {
      console.error('[WEBHOOK_MP] Error al enviar email transaccional:', mailErr);
    }

    console.log(`[WEBHOOK_MP] Pago ${paymentIdStr} procesado e inscripciones confirmadas.`);

    return NextResponse.json(
      { success: true, received: true, message: 'Pago procesado exitosamente' },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('[WEBHOOK_MP_CRITICAL_ERROR]', error);
    return NextResponse.json(
      { error: 'Error interno en el webhook' },
      { status: 500 }
    );
  }
}
