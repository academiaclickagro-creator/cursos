import { NextResponse } from 'next/server';
import { Preference } from 'mercadopago';
import type { PreferenceRequest } from 'mercadopago/dist/clients/preference/commonTypes';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import {
  buildCheckoutBackUrls,
  buildCompactExternalReference,
  getAppUrlStatus,
  getMercadoPagoClient,
  getMercadoPagoStatus,
  loadMercadoPagoSettings,
  MercadoPagoConfigError,
} from '@/lib/mercadopago';
import { normalizeSelectableAgendas, splitSelectedProductIds } from '@/lib/comboProducts';

export const dynamic = 'force-dynamic';

interface PreferenceRequestBody {
  course_id?: string | null;
  combo_id?: string | null;
  selected_course_ids?: string[];
  shipping_data?: {
    dni?: string;
    direccion?: string;
    ciudad?: string;
    provincia?: string;
    cp?: string;
  } | null;
  coupon_code?: string | null;
  user_id?: string | null;
  user_email: string;
  password?: string;
  first_name?: string;
  last_name?: string;
  full_name?: string;
  phone?: string;
}

export async function POST(request: Request) {
  try {
    const body: PreferenceRequestBody = await request.json();
    const {
      course_id,
      combo_id,
      selected_course_ids,
      shipping_data,
      coupon_code,
      user_id,
      user_email,
      password,
      first_name,
      last_name,
      full_name,
      phone,
    } = body;

    // 1. Validaciones iniciales de entrada
    if (!user_email || typeof user_email !== 'string' || !user_email.includes('@')) {
      return NextResponse.json(
        { error: 'El email del comprador (user_email) es obligatorio y debe ser válido.' },
        { status: 400 }
      );
    }

    if (!course_id && !combo_id) {
      return NextResponse.json(
        { error: 'Debe especificar un course_id o un combo_id para procesar el pago.' },
        { status: 400 }
      );
    }

    const buyerEmail = user_email.trim().toLowerCase();
    const cleanFirstName = first_name?.trim() || '';
    const cleanLastName = last_name?.trim() || '';
    const buyerName =
      full_name?.trim() ||
      [cleanFirstName, cleanLastName].filter(Boolean).join(' ') ||
      buyerEmail.split('@')[0];
    const buyerPhone = phone?.trim() || null;

    // 2. Verificar configuración activa de Mercado Pago antes de continuar
    // Sincroniza las credenciales guardadas en site_settings (si las hay).
    await loadMercadoPagoSettings();
    let mpClient;
    try {
      mpClient = getMercadoPagoClient();
    } catch (configErr) {
      if (configErr instanceof MercadoPagoConfigError) {
        console.error('[CHECKOUT_PREFERENCE_CONFIG_ERROR]', configErr.message);
        return NextResponse.json(
          {
            error:
              'La pasarela de Mercado Pago todavía no está configurada en el servidor. Cargá un Access Token válido en Configuración Global › Pagos (Mercado Pago) o definí MP_ACCESS_TOKEN en el servidor.',
            code: configErr.code,
          },
          { status: 503 }
        );
      }
      throw configErr;
    }

    const mpStatus = getMercadoPagoStatus();

    // 3. Resolver user_id autenticado (si existe) o crear cuenta del alumno con su contraseña elegida
    let resolvedUserId: string | null = null;
    let isSessionAuthenticated = false;
    const authHeader = request.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      if (token) {
        const { data: authData } = await supabaseAdmin.auth.getUser(token);
        if (authData?.user?.id) {
          resolvedUserId = authData.user.id;
          isSessionAuthenticated = true;
        }
      }
    }

    // No aceptar user_id arbitrario desde el cliente sin sesión autenticada (Bearer token)

    if (!resolvedUserId) {
      const { data: profileByEmail } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('email', buyerEmail)
        .maybeSingle();
      if (profileByEmail?.id) {
        resolvedUserId = profileByEmail.id;
      }
    }

    const cleanPassword = typeof password === 'string' ? password : '';

    // Si es un alumno nuevo y proveyó contraseña, darlo de alta en Auth (sin matrícula aún hasta que MP apruebe)
    if (!resolvedUserId && cleanPassword.length >= 6) {
      const { data: createdAuth, error: createAuthErr } = await supabaseAdmin.auth.admin.createUser({
        email: buyerEmail,
        password: cleanPassword,
        email_confirm: true,
        user_metadata: {
          first_name: cleanFirstName || null,
          last_name: cleanLastName || null,
          full_name: buyerName,
          phone: buyerPhone,
          role: 'student',
        },
      });

      if (!createAuthErr && createdAuth?.user?.id) {
        resolvedUserId = createdAuth.user.id;
        await supabaseAdmin.from('profiles').upsert(
          {
            id: resolvedUserId,
            email: buyerEmail,
            full_name: buyerName,
            role: 'student',
          },
          { onConflict: 'id' }
        );
      }
    } else if (resolvedUserId && isSessionAuthenticated && cleanPassword.length >= 6) {
      // Solo si el usuario ya estaba autenticado y pidió actualizar su contraseña
      await supabaseAdmin.auth.admin.updateUserById(resolvedUserId, {
        password: cleanPassword,
      });
    }

    let itemTitle = '';
    let rawTitle = '';
    let targetSlug = '';
    let itemDescription = '';
    let originalPrice = 0;
    let itemId = '';

    let validatedSelectedCourseIds: string[] = [];

    // 4. Obtener información y precio oficial del Curso o Combo en Supabase
    if (course_id) {
      const { data: course, error: courseError } = await supabaseAdmin
        .from('courses')
        .select('id, title, slug, description, price, is_published')
        .eq('id', course_id)
        .single();

      if (courseError || !course) {
        return NextResponse.json(
          { error: 'El curso especificado no fue encontrado.' },
          { status: 404 }
        );
      }

      if (!course.is_published) {
        return NextResponse.json(
          { error: 'El curso no se encuentra disponible para la venta.' },
          { status: 400 }
        );
      }

      rawTitle = course.title;
      targetSlug = course.slug || '';
      itemTitle = `Curso: ${course.title}`;
      itemDescription = course.description || 'Acceso completo al curso en Academia Click Agro';
      originalPrice = Number(course.price);
      itemId = course.id;
    } else if (combo_id) {
      let { data: combo, error: comboError } = await supabaseAdmin
        .from('combos')
        .select('id, title, slug, description, price, is_published, is_flexible, max_selectable_courses, selectable_agendas, combo_courses(course_id, courses(slug))')
        .eq('id', combo_id)
        .single();

      if (comboError && comboError.message?.includes('selectable_agendas')) {
        const fallback = await supabaseAdmin
          .from('combos')
          .select('id, title, slug, description, price, is_published, is_flexible, max_selectable_courses, combo_courses(course_id, courses(slug))')
          .eq('id', combo_id)
          .single();
        combo = fallback.data ? { ...fallback.data, selectable_agendas: [] } : null;
        comboError = fallback.error;
      }

      if (comboError || !combo) {
        return NextResponse.json(
          { error: 'El combo especificado no fue encontrado.' },
          { status: 404 }
        );
      }

      if (!combo.is_published) {
        return NextResponse.json(
          { error: 'El combo de cursos no se encuentra disponible para la venta.' },
          { status: 400 }
        );
      }

      rawTitle = combo.title;
      const firstComboCourse: any = (combo as any).combo_courses?.[0]?.courses;
      targetSlug = Array.isArray(firstComboCourse)
        ? firstComboCourse[0]?.slug || ''
        : firstComboCourse?.slug || '';

      if ((combo as any).is_flexible) {
        const requiredCount = Number((combo as any).max_selectable_courses) || 2;
        const { courseIds, agendaIds, allIds } = splitSelectedProductIds(selected_course_ids);

        if (allIds.length !== requiredCount) {
          return NextResponse.json(
            {
              error: `Debes seleccionar exactamente ${requiredCount} ${
                requiredCount === 1 ? 'producto' : 'productos'
              } para este combo.`,
            },
            { status: 400 }
          );
        }

        const allowedCourseIds = ((combo as any).combo_courses || [])
          .map((cc: any) => cc.course_id)
          .filter(Boolean);
        const allowedAgendas = normalizeSelectableAgendas((combo as any).selectable_agendas);
        const hasRestrictedPool = allowedCourseIds.length > 0 || allowedAgendas.length > 0;

        if (hasRestrictedPool) {
          const invalidCourse = courseIds.some((id) => !allowedCourseIds.includes(id));
          const invalidAgenda = agendaIds.some((id) => !allowedAgendas.includes(id));
          if (invalidCourse || invalidAgenda) {
            return NextResponse.json(
              { error: 'Alguno de los productos seleccionados no pertenece a este combo.' },
              { status: 400 }
            );
          }
        } else if (agendaIds.length > 0) {
          return NextResponse.json(
            { error: 'Este combo no incluye agendas como opción seleccionable.' },
            { status: 400 }
          );
        }

        let validCourseIds: string[] = [];
        if (courseIds.length > 0) {
          const { data: validCourses, error: validErr } = await supabaseAdmin
            .from('courses')
            .select('id, slug')
            .in('id', courseIds)
            .eq('is_published', true);

          if (validErr || !validCourses || validCourses.length !== courseIds.length) {
            return NextResponse.json(
              { error: 'Alguno de los cursos seleccionados no está disponible.' },
              { status: 400 }
            );
          }
          validCourseIds = validCourses.map((vc) => vc.id);
          targetSlug = validCourses[0]?.slug || '';
        } else {
          // Solo eligió agenda(s), no redirigir a un curso específico
          targetSlug = '';
        }

        validatedSelectedCourseIds = [...validCourseIds, ...agendaIds];
      }

      itemTitle = `Combo: ${combo.title}`;
      itemDescription =
        combo.description || 'Acceso completo al paquete de cursos en Academia Click Agro';
      originalPrice = Number(combo.price);
      itemId = combo.id;
    }

    // 5. Validación y cálculo de cupón de descuento
    originalPrice = Math.round((Number(originalPrice) || 0) * 100) / 100;
    let finalPrice = originalPrice;
    let appliedCouponId: string | null = null;
    let discountAmount = 0;

    if (coupon_code && coupon_code.trim() !== '') {
      const cleanCode = coupon_code.trim().replace(/\s+/g, '');

      const { data: coupon, error: couponError } = await supabaseAdmin
        .from('coupons')
        .select('*')
        .ilike('code', cleanCode)
        .maybeSingle();

      if (couponError || !coupon) {
        return NextResponse.json(
          { error: `El cupón '${cleanCode.toUpperCase()}' no es válido o no existe.` },
          { status: 400 }
        );
      }

      if (!coupon.is_active) {
        return NextResponse.json(
          { error: `El cupón '${cleanCode.toUpperCase()}' se encuentra inactivo.` },
          { status: 400 }
        );
      }

      const expiryDate = coupon.valid_until || coupon.expires_at;
      if (expiryDate && new Date(expiryDate) < new Date()) {
        return NextResponse.json(
          { error: `El cupón '${cleanCode.toUpperCase()}' ha expirado.` },
          { status: 400 }
        );
      }

      if (coupon.max_uses !== null && coupon.uses_count >= coupon.max_uses) {
        return NextResponse.json(
          { error: `El cupón '${cleanCode.toUpperCase()}' ha alcanzado el límite máximo de usos.` },
          { status: 400 }
        );
      }

      appliedCouponId = coupon.id;
      if (Number(coupon.discount_percent || 0) > 0) {
        discountAmount = (originalPrice * Number(coupon.discount_percent)) / 100;
      } else if (Number(coupon.discount_amount || 0) > 0) {
        discountAmount = Number(coupon.discount_amount);
      } else if (coupon.discount_type === 'percentage') {
        discountAmount = (originalPrice * Number(coupon.discount_value || 0)) / 100;
      } else if (coupon.discount_value) {
        discountAmount = Number(coupon.discount_value);
      }

      discountAmount = Math.round(discountAmount * 100) / 100;
      finalPrice = Math.max(0, originalPrice - discountAmount);
    }

    // Garantizar siempre unit_price numérico finito redondeado a 2 decimales (requisito SDK v2)
    finalPrice = Number(finalPrice.toFixed(2));

    // Mercado Pago requiere monto > 0
    if (!Number.isFinite(finalPrice) || finalPrice <= 0) {
      return NextResponse.json(
        {
          error:
            'El monto final es $0.00. Si este contenido es gratuito o cubierto al 100% por cupón, debe registrarse directamente sin pasar por Mercado Pago.',
          is_free: true,
          coupon_id: appliedCouponId,
        },
        { status: 400 }
      );
    }

    // 6. Configurar URLs de retorno absolutas y Webhook según entorno (localhost vs HTTPS público)
    const appUrlStatus = getAppUrlStatus(request);
    const baseUrl = appUrlStatus.appUrl;
    const isPublicHttps = appUrlStatus.isPublicHttps;
    const notificationUrl = `${baseUrl}/api/webhooks/mercadopago`;

    const backUrls = buildCheckoutBackUrls(baseUrl, {
      slug: targetSlug,
      title: rawTitle,
      buyerName,
    });

    // 7. Crear la Preferencia de Pago en Mercado Pago (tipado estricto SDK v2)
    const preferenceInstance = new Preference(mpClient);

    const cleanPhoneDigits = buyerPhone ? buyerPhone.replace(/\D/g, '') : '';
    const externalReference = buildCompactExternalReference({
      user_id: resolvedUserId,
      course_id: course_id || null,
      combo_id: combo_id || null,
      coupon_id: appliedCouponId,
      buyer_email: buyerEmail,
    });

    const metadataPayload = {
      user_id: resolvedUserId,
      course_id: course_id || null,
      combo_id: combo_id || null,
      selected_course_ids: validatedSelectedCourseIds.length > 0 ? validatedSelectedCourseIds : null,
      shipping_data: validatedSelectedCourseIds.includes('agenda_fisica') && shipping_data
        ? shipping_data
        : null,
      coupon_id: appliedCouponId,
      buyer_name: buyerName,
      buyer_email: buyerEmail,
      buyer_phone: buyerPhone,
      // Campos retrocompatibles para lectores previos
      user_email: buyerEmail,
      first_name: cleanFirstName || null,
      last_name: cleanLastName || null,
      full_name: buyerName,
      phone: buyerPhone,
      original_price: originalPrice,
      amount_paid: finalPrice,
    };

    const preferenceBody: PreferenceRequest = {
      items: [
        {
          id: String(itemId),
          title: itemTitle.trim().slice(0, 250),
          description: itemDescription.trim().slice(0, 250),
          quantity: 1,
          unit_price: finalPrice,
          currency_id: 'ARS',
        },
      ],
      payer: {
        email: buyerEmail,
        name: (cleanFirstName || buyerName).slice(0, 120),
        surname: cleanLastName ? cleanLastName.slice(0, 120) : undefined,
        phone: cleanPhoneDigits.length >= 6 ? { number: cleanPhoneDigits } : undefined,
      },
      metadata: metadataPayload,
      external_reference: externalReference,
      back_urls: backUrls,
      statement_descriptor: 'CLICK AGRO',
    };

    // Mercado Pago rechaza auto_return y notification_url sobre http://localhost o 127.0.0.1.
    // Solo se incluyen cuando baseUrl es HTTPS pública (producción o túnel HTTPS).
    if (isPublicHttps) {
      preferenceBody.auto_return = 'approved';
      preferenceBody.notification_url = notificationUrl;
    }

    const preferenceResult = await preferenceInstance.create({
      body: preferenceBody,
    });

    const checkoutUrl = mpStatus.isSandbox
      ? preferenceResult.sandbox_init_point || preferenceResult.init_point
      : preferenceResult.init_point;

    // Log estructurado en servidor (sin exponer secretos ni tokens)
    console.info(
      '[CHECKOUT_PREFERENCE_CREATED]',
      JSON.stringify({
        preference_id: preferenceResult.id || null,
        mode: mpStatus.mode,
        baseUrl,
        isPublicHttps,
        back_urls: backUrls,
        auto_return: preferenceBody.auto_return || null,
        notification_url: preferenceBody.notification_url || null,
        item: {
          id: String(itemId),
          quantity: 1,
          unit_price: finalPrice,
          currency_id: 'ARS',
        },
        external_reference_length: externalReference.length,
        has_init_point: Boolean(preferenceResult.init_point),
        has_sandbox_init_point: Boolean(preferenceResult.sandbox_init_point),
      })
    );

    return NextResponse.json({
      preference_id: preferenceResult.id,
      init_point: preferenceResult.init_point,
      sandbox_init_point: preferenceResult.sandbox_init_point,
      checkout_url: checkoutUrl,
      mode: mpStatus.mode,
      auto_return_enabled: isPublicHttps,
      notification_url_enabled: isPublicHttps,
      original_price: originalPrice,
      discount_applied: discountAmount,
      final_price: finalPrice,
    });
  } catch (error: any) {
    console.error('[CHECKOUT_PREFERENCE_ERROR]', error);
    const mpStatus = error?.status || error?.statusCode;
    const isAuthError = mpStatus === 401 || mpStatus === 403;
    const friendlyError = isAuthError
      ? 'Mercado Pago rechazó el MP_ACCESS_TOKEN configurado. Verificá que el token de prueba (TEST-...) o producción (APP_USR-...) sea válido y esté activo.'
      : 'Error al generar la preferencia de pago en Mercado Pago.';

    return NextResponse.json(
      {
        error: friendlyError,
        code: isAuthError ? 'MP_INVALID_TOKEN' : 'MP_PREFERENCE_ERROR',
      },
      { status: isAuthError ? 502 : 500 }
    );
  }
}
