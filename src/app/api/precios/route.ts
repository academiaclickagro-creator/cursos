import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { requireAdmin } from '@/lib/serverAuth';

export const dynamic = 'force-dynamic';

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0, must-revalidate',
};

const DEFAULT_PRICES = {
  fisica: {
    id: 'fisica',
    nombre: 'Agenda Agro 2027 – Edición Física Anillada',
    precio: 150000,
    cuotasMax: 3,
    etiqueta: 'Envío Gratuito a Domicilio',
    activo: true,
    updatedAt: null as string | null,
    updatedBy: 'sistema',
  },
  digital: {
    id: 'digital',
    nombre: 'Agenda Agro 2027 – Edición Digital Editable (PDF)',
    precio: 50000,
    cuotasMax: 2,
    etiqueta: 'Entrega Inmediata · PDF',
    activo: true,
    updatedAt: null as string | null,
    updatedBy: 'sistema',
  },
};

function normalizeRow(key: 'fisica' | 'digital', raw: any) {
  const base = DEFAULT_PRICES[key];
  if (!raw || typeof raw !== 'object') return { ...base };
  const precioNum = Number(raw.precio);
  const cuotasNum = parseInt(String(raw.cuotasMax ?? raw.cuotas_max ?? ''), 10);
  return {
    id: key,
    nombre: typeof raw.nombre === 'string' && raw.nombre.trim() ? raw.nombre.trim() : base.nombre,
    precio: Number.isFinite(precioNum) && precioNum > 0 ? Math.round(precioNum) : base.precio,
    cuotasMax: Number.isInteger(cuotasNum) && cuotasNum >= 1 && cuotasNum <= 24 ? cuotasNum : base.cuotasMax,
    etiqueta: typeof raw.etiqueta === 'string' ? raw.etiqueta.trim() : base.etiqueta,
    activo: raw.activo !== undefined ? Boolean(raw.activo) : true,
    updatedAt: raw.updatedAt || raw.updated_at || null,
    updatedBy: raw.updatedBy || raw.updated_by || base.updatedBy,
  };
}

/**
 * GET /api/precios
 * Retorna los precios vigentes de Agenda Agro 2027 (física y digital)
 * directamente desde Supabase sin caché para evitar precios desactualizados.
 */
export async function GET() {
  try {
    const { data, error } = await supabaseAdmin
      .from('productos_precios')
      .select('id,nombre,precio,cuotas_max,etiqueta,activo,updated_at,updated_by');

    if (error) {
      return NextResponse.json(
        {
          success: true,
          source: 'default_fallback',
          data: DEFAULT_PRICES,
          warning: error.message,
        },
        { headers: NO_CACHE_HEADERS }
      );
    }

    const result = {
      fisica: { ...DEFAULT_PRICES.fisica },
      digital: { ...DEFAULT_PRICES.digital },
    };

    for (const row of data || []) {
      if (row.id === 'fisica') result.fisica = normalizeRow('fisica', row);
      if (row.id === 'digital') result.digital = normalizeRow('digital', row);
    }

    return NextResponse.json(
      {
        success: true,
        source: (data || []).length > 0 ? 'supabase' : 'default_fallback',
        data: result,
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Error al obtener precios.' },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}

/**
 * POST /api/precios
 * Actualiza los precios vigentes de Agenda Agro 2027 en Supabase con service_role
 * (requiere sesión de administrador).
 */
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const fisica = normalizeRow('fisica', body?.fisica);
    const digital = normalizeRow('digital', body?.digital);

    if (!Number.isFinite(fisica.precio) || fisica.precio <= 0 || !Number.isFinite(digital.precio) || digital.precio <= 0) {
      return NextResponse.json(
        { success: false, error: 'Los precios deben ser mayores a 0.' },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }

    const nowIso = new Date().toISOString();
    const updatedBy = String(body?.updatedBy || auth.context.user.email || 'admin');

    const dbRows = [
      {
        id: 'fisica',
        nombre: fisica.nombre,
        precio: fisica.precio,
        cuotas_max: fisica.cuotasMax,
        etiqueta: fisica.etiqueta,
        activo: fisica.activo,
        updated_at: nowIso,
        updated_by: updatedBy,
      },
      {
        id: 'digital',
        nombre: digital.nombre,
        precio: digital.precio,
        cuotas_max: digital.cuotasMax,
        etiqueta: digital.etiqueta,
        activo: digital.activo,
        updated_at: nowIso,
        updated_by: updatedBy,
      },
    ];

    const { error } = await supabaseAdmin
      .from('productos_precios')
      .upsert(dbRows, { onConflict: 'id' });

    if (error) {
      return NextResponse.json(
        {
          success: false,
          syncedToSupabase: false,
          error: `No se pudo guardar en Supabase: ${error.message}`,
        },
        { status: 500, headers: NO_CACHE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        syncedToSupabase: true,
        data: {
          fisica: { ...fisica, updatedAt: nowIso, updatedBy },
          digital: { ...digital, updatedAt: nowIso, updatedBy },
        },
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Error al guardar precios.' },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
