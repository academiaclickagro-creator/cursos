import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { isValidMercadoPagoCredential } from '@/lib/mercadopago';
import { getOptionalAuth, requireAdmin } from '@/lib/serverAuth';

export const dynamic = 'force-dynamic';

interface SiteSettingItem {
  id?: string;
  key: string;
  value: string;
  description?: string;
  updated_at?: string;
}

// Configuración semilla por defecto (requerida por negocio)
const DEFAULT_SITE_SETTINGS: Record<string, { value: string; description: string; isSecret?: boolean }> = {
  whatsapp_number: {
    value: '5491100000000',
    description: 'Número oficial de WhatsApp para soporte y consultas (formato internacional sin +)',
  },
  support_email: {
    value: 'contacto@clickagro.com.ar',
    description: 'Correo electrónico de atención al cliente y soporte',
  },
  teacher_alert_email: {
    value: 'profesores@clickagro.com.ar',
    description: 'Bandeja de correo destino para alertas de preguntas formuladas por alumnos',
  },
  resend_from_email: {
    value: 'Academia Click Agro <notificaciones@academiaclickagro.com.ar>',
    description: 'Remitente oficial de correos transaccionales',
  },
  resend_api_key: {
    value: '',
    description: 'API Key de Resend (re_...). Si está vacía se utiliza RESEND_API_KEY del servidor',
    isSecret: true,
  },
  mp_public_key: {
    value: '',
    description:
      'Public Key de Mercado Pago (TEST-... o APP_USR-...). Si está vacía se utiliza NEXT_PUBLIC_MP_PUBLIC_KEY del servidor',
  },
  mp_access_token: {
    value: '',
    description:
      'Access Token de Mercado Pago (TEST-... o APP_USR-...). Si está vacío se utiliza MP_ACCESS_TOKEN del servidor',
    isSecret: true,
  },
  mp_webhook_secret: {
    value: '',
    description:
      'Secreto de firma HMAC de webhooks de Mercado Pago (x-signature). Si está vacío se utiliza MP_WEBHOOK_SECRET del servidor',
    isSecret: true,
  },
  is_maintenance_mode: {
    value: 'false',
    description: 'Activa o desactiva la pantalla global de mantenimiento (true o false)',
  },
  pending_payment_message: {
    value:
      'Si abonaste mediante Pago Fácil, Rapipago o Red Link, la acreditación puede demorar entre unas horas y 1 día hábil. Tan pronto como Mercado Pago nos notifique, se habilitará tu acceso de manera 100% automática.',
    description: 'Leyenda informativa desplegada en la pantalla de pago pendiente (/checkout/pending)',
  },
  maintenance_notice_message: {
    value:
      'Estamos realizando mejoras técnicas en nuestra plataforma para brindarte una mejor experiencia de aprendizaje. Volvemos en breve.',
    description: 'Mensaje visible para los visitantes cuando el sitio está en mantenimiento',
  },
};

/**
 * GET /api/settings
 * Endpoint público y accesible para que el frontend (WhatsAppButton, Footer, Checkout)
 * consuma las variables operativas en tiempo real.
 * Por seguridad, las claves sensibles (isSecret) solo se devuelven a administradores.
 */
const SECRET_SETTING_KEYS = new Set(
  Object.entries(DEFAULT_SITE_SETTINGS)
    .filter(([, item]) => item.isSecret)
    .map(([key]) => key)
);
export async function GET(req: NextRequest) {
  try {
    const auth = await getOptionalAuth(req);
    const isAdmin = Boolean(auth?.isAdmin);

    // Intentar leer de la tabla site_settings
    const { data, error } = await supabaseAdmin
      .from('site_settings')
      .select('id, key, value, description, updated_at');

    if (error) {
      const isMissingTable = error.code === 'PGRST205' || error.message?.includes('schema cache');
      
      const defaultMap: Record<string, string> = {};
      const defaultList: SiteSettingItem[] = [];

      Object.entries(DEFAULT_SITE_SETTINGS).forEach(([k, item]) => {
        // Ocultar valor sensible si no es admin
        const val = item.isSecret && !isAdmin ? '' : item.value;
        defaultMap[k] = val;
        defaultList.push({
          key: k,
          value: val,
          description: item.description,
          updated_at: new Date().toISOString(),
        });
      });

      return NextResponse.json({
        success: true,
        source: 'default_fallback',
        tableExists: !isMissingTable,
        settings: defaultMap,
        raw: defaultList,
      }, {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
        },
      });
    }

    // Convertir a mapa key -> value
    const settingsMap: Record<string, string> = {};
    const rawList: SiteSettingItem[] = data || [];

    // Combinar con defaults para claves faltantes
    Object.entries(DEFAULT_SITE_SETTINGS).forEach(([k, item]) => {
      settingsMap[k] = item.isSecret && !isAdmin ? '' : item.value;
    });

    rawList.forEach((row) => {
      if (row.key) {
        if (SECRET_SETTING_KEYS.has(row.key) && !isAdmin) {
          settingsMap[row.key] = ''; // Protegido contra consultas no autorizadas
        } else {
          settingsMap[row.key] = row.value;
        }
      }
    });

    const sanitizedRawList = rawList.map((row) => ({
      ...row,
      value: SECRET_SETTING_KEYS.has(row.key) && !isAdmin ? '' : row.value,
    }));

    return NextResponse.json({
      success: true,
      source: 'database',
      tableExists: true,
      settings: settingsMap,
      raw: sanitizedRawList,
    }, {
      headers: {
        'Cache-Control': isAdmin
          ? 'private, no-store, max-age=0'
          : 'public, s-maxage=10, stale-while-revalidate=60',
      },
    });
  } catch (err: any) {
    console.error('Error al obtener site_settings:', err);
    
    const fallbackMap: Record<string, string> = {};
    Object.entries(DEFAULT_SITE_SETTINGS).forEach(([k, item]) => {
      if (!item.isSecret) {
        fallbackMap[k] = item.value;
      }
    });

    return NextResponse.json({
      success: true,
      source: 'emergency_fallback',
      tableExists: false,
      settings: fallbackMap,
      error: err?.message,
    }, { status: 200 });
  }
}

/**
 * PUT /api/settings
 * Actualiza configuraciones clave en la base de datos.
 * Exclusivo para administradores.
 */
export async function PUT(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (!auth.ok) return auth.response;

    const body = await req.json();
    const { settings } = body;

    if (!settings || typeof settings !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Formato de configuración inválido' },
        { status: 400 }
      );
    }

    // Validaciones de negocio:
    // 1. WhatsApp: Solo números, longitud mínima
    if (settings.whatsapp_number) {
      const cleanPhone = settings.whatsapp_number.replace(/\D/g, '');
      if (cleanPhone.length < 8 || cleanPhone.length > 16) {
        return NextResponse.json(
          { success: false, error: 'El número de WhatsApp debe contener entre 8 y 16 dígitos numéricos (ej. 5491100000000).' },
          { status: 400 }
        );
      }
    }

    // 2. Emails: Validación de formato
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (settings.support_email && !emailRegex.test(settings.support_email.trim())) {
      return NextResponse.json(
        { success: false, error: 'El correo de Atención al Cliente no tiene un formato válido.' },
        { status: 400 }
      );
    }

    if (settings.teacher_alert_email && !emailRegex.test(settings.teacher_alert_email.trim())) {
      return NextResponse.json(
        { success: false, error: 'El correo de Alertas Docentes no tiene un formato válido.' },
        { status: 400 }
      );
    }

    // 3. Mercado Pago: Access Token y Public Key deben tener el prefijo oficial
    if (settings.mp_access_token && !isValidMercadoPagoCredential(String(settings.mp_access_token))) {
      return NextResponse.json(
        {
          success: false,
          error:
            'El Access Token de Mercado Pago debe comenzar con "TEST-" (sandbox) o "APP_USR-" (producción) y tener al menos 20 caracteres.',
        },
        { status: 400 }
      );
    }

    if (settings.mp_public_key && !isValidMercadoPagoCredential(String(settings.mp_public_key))) {
      return NextResponse.json(
        {
          success: false,
          error:
            'La Public Key de Mercado Pago debe comenzar con "TEST-" o "APP_USR-" y tener al menos 20 caracteres.',
        },
        { status: 400 }
      );
    }

    // 4. Mercado Pago: secreto HMAC del webhook (opcional)
    if (settings.mp_webhook_secret) {
      const secret = String(settings.mp_webhook_secret).trim();
      if (secret.length < 16 || /placeholder|tu_webhook|cambiar/i.test(secret)) {
        return NextResponse.json(
          {
            success: false,
            error:
              'El secreto de firma del webhook debe tener al menos 16 caracteres y no puede ser un valor de plantilla.',
          },
          { status: 400 }
        );
      }
    }

    // Preparar filas para upsert en site_settings
    const rowsToUpsert = Object.entries(settings).map(([key, val]) => {
      const stringValue = typeof val === 'boolean' ? String(val) : String(val ?? '');
      const description = DEFAULT_SITE_SETTINGS[key]?.description || 'Configuración operativa';
      return {
        key,
        value: stringValue,
        description,
        updated_at: new Date().toISOString(),
      };
    });

    const { data, error } = await supabaseAdmin
      .from('site_settings')
      .upsert(rowsToUpsert, { onConflict: 'key' })
      .select('*');

    if (error) {
      const isMissingTable = error.code === 'PGRST205' || error.message?.includes('schema cache');
      if (isMissingTable) {
        return NextResponse.json({
          success: false,
          needsMigration: true,
          error: 'La tabla site_settings aún no está creada en Supabase. Por favor ejecuta el script de migración supabase/3_site_settings.sql en el SQL Editor de Supabase.',
        }, { status: 409 });
      }
      throw error;
    }

    // Refresca la caché de credenciales de Mercado Pago para que los próximos
    // requests (checkout, webhooks, diagnóstico) utilicen los valores recién guardados.
    if ('mp_access_token' in settings || 'mp_webhook_secret' in settings || 'mp_public_key' in settings) {
      const { invalidateMercadoPagoSettings } = await import('@/lib/mercadopago');
      invalidateMercadoPagoSettings();
    }

    return NextResponse.json({
      success: true,
      message: 'Configuraciones guardadas exitosamente en la base de datos',
      data,
    });
  } catch (err: any) {
    console.error('Error al actualizar site_settings:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Error interno al guardar la configuración' },
      { status: 500 }
    );
  }
}
