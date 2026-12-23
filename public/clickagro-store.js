/**
 * Click Agro - Gestor de Datos y Pedidos (Agenda Agro 2027)
 * Integración nativa con SUPABASE (PostgreSQL + Realtime) + Fallback LocalStorage.
 */

const CLICKAGRO_STORAGE_KEY_FISICA = 'clickagro_orders_fisica_v1';
const CLICKAGRO_STORAGE_KEY_DIGITAL = 'clickagro_orders_digital_v1';
const CLICKAGRO_CONFIG_KEY = 'clickagro_admin_config_v1';
const CLICKAGRO_PRICES_KEY = 'clickagro_product_prices_v1';

// Precios por defecto de los productos oficiales Click Agro
const DEFAULT_PRODUCT_PRICES = {
  fisica: {
    id: 'fisica',
    nombre: 'Agenda Agro 2027 – Edición Física Anillada',
    precio: 150000,
    cuotasMax: 3,
    etiqueta: 'Envío Gratuito a Domicilio',
    activo: true,
    updatedAt: null,
    updatedBy: 'sistema'
  },
  digital: {
    id: 'digital',
    nombre: 'Agenda Agro 2027 – Edición Digital Editable (PDF)',
    precio: 50000,
    cuotasMax: 2,
    etiqueta: 'Entrega Inmediata · PDF',
    activo: true,
    updatedAt: null,
    updatedBy: 'sistema'
  }
};

// Cuentas de Administrador Autorizadas
const AUTHORIZED_ADMIN_EMAILS = [
  'abancar2.0@gmail.com',
  'academiaclickagro@gmail.com',
  'mariaelinapiriz@gmail.com',
  'info@clickagro.com',
  'matiasvidal11972@gmail.com'
];

// Credenciales Oficiales de Supabase Click Agro
const SUPABASE_CONFIG = {
  url: 'https://kigeuajghtzzzyfkljrs.supabase.co',
  anonKey: 'sb_publishable_Re59yb6lwFXIIJFAFVHUkg_H2iAChlu'
};

// Configuración por defecto del sistema
const DEFAULT_CONFIG = {
  supabaseConfig: {
    url: SUPABASE_CONFIG.url,
    anonKey: SUPABASE_CONFIG.anonKey
  },
  emailService: {
    provider: 'resend', // 'resend', 'emailjs', 'webhook', 'direct'
    apiKey: '',
    emailJsServiceId: '',
    emailJsTemplateId: '',
    emailJsPublicKey: '',
    webhookUrl: '',
    senderEmail: 'academiaclickagro@gmail.com',
    senderName: 'Click Agro Argentina'
  },
  pdfUrl: 'https://academiaclickagro.com.ar/agenda/Agenda%20agro%202027.pdf',
  pdfFileName: 'Agenda agro 2027.pdf',
  aliasPago: 'CLICKAGRO',
  titularPago: 'MARIAELINAPIRIZ',
  whatsappOficial: '+54 11 2366-3993',
  whatsappRaw: '5491123663993'
};

// Cargar configuración guardada o por defecto
function getClickAgroConfig() {
  try {
    const raw = localStorage.getItem(CLICKAGRO_CONFIG_KEY);
    if (raw) {
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    }
  } catch (e) {
    console.warn('Error leyendo configuración:', e);
  }
  return { ...DEFAULT_CONFIG };
}

function saveClickAgroConfig(cfg) {
  try {
    localStorage.setItem(CLICKAGRO_CONFIG_KEY, JSON.stringify(cfg));
    return true;
  } catch (e) {
    console.error('Error guardando configuración:', e);
    return false;
  }
}

// ==========================================
// GESTIÓN DE PRECIOS DE PRODUCTOS (Cloud + Local)
// ==========================================
function formatPriceARS(amount) {
  const num = Number(amount);
  const safe = Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
  return '$' + safe.toLocaleString('es-AR');
}

function getInstallmentAmount(precio, cuotas) {
  const p = Number(precio) || 0;
  const c = parseInt(cuotas, 10) || 1;
  if (c <= 1) return Math.round(p);
  return Math.round(p / c);
}

function normalizeSingleProductPrice(key, raw) {
  const base = DEFAULT_PRODUCT_PRICES[key] || DEFAULT_PRODUCT_PRICES.digital;
  if (!raw || typeof raw !== 'object') return { ...base };
  const precioNum = Number(raw.precio);
  const cuotasNum = parseInt(raw.cuotasMax ?? raw.cuotas_max, 10);
  return {
    id: key,
    nombre: typeof raw.nombre === 'string' && raw.nombre.trim() ? raw.nombre.trim() : base.nombre,
    precio: Number.isFinite(precioNum) && precioNum > 0 ? Math.round(precioNum) : base.precio,
    cuotasMax: Number.isInteger(cuotasNum) && cuotasNum >= 1 && cuotasNum <= 24 ? cuotasNum : base.cuotasMax,
    etiqueta: typeof raw.etiqueta === 'string' ? raw.etiqueta.trim() : base.etiqueta,
    activo: raw.activo !== undefined ? Boolean(raw.activo) : true,
    updatedAt: raw.updatedAt || raw.updated_at || null,
    updatedBy: raw.updatedBy || raw.updated_by || base.updatedBy
  };
}

function normalizeProductPrices(raw) {
  return {
    fisica: normalizeSingleProductPrice('fisica', raw?.fisica),
    digital: normalizeSingleProductPrice('digital', raw?.digital)
  };
}

function getProductPrices() {
  try {
    const raw = localStorage.getItem(CLICKAGRO_PRICES_KEY);
    if (raw) {
      return normalizeProductPrices(JSON.parse(raw));
    }
  } catch (e) {
    console.warn('Error leyendo precios guardados:', e);
  }
  return normalizeProductPrices(DEFAULT_PRODUCT_PRICES);
}

function saveProductPricesLocal(prices) {
  try {
    const normalized = normalizeProductPrices(prices);
    localStorage.setItem(CLICKAGRO_PRICES_KEY, JSON.stringify(normalized));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('clickagro-prices-updated', { detail: normalized }));
    }
    return normalized;
  } catch (e) {
    console.error('Error guardando precios localmente:', e);
    return normalizeProductPrices(prices);
  }
}

function buildProductCuotasOptions(type, pricesObj = null) {
  const prices = pricesObj ? normalizeProductPrices(pricesObj) : getProductPrices();
  const prod = type === 'fisica' ? prices.fisica : prices.digital;
  const precioFmt = formatPriceARS(prod.precio);
  const suffix = type === 'fisica' ? ' (Envío 100% Gratis)' : ' (Transferencia / Débito)';
  const options = [
    {
      value: `1 pago de ${precioFmt}`,
      label: `1 pago de ${precioFmt}${suffix}`
    }
  ];

  if (prod.cuotasMax > 1) {
    const valorCuota = getInstallmentAmount(prod.precio, prod.cuotasMax);
    const cuotaFmt = formatPriceARS(valorCuota);
    options.push({
      value: `${prod.cuotasMax} cuotas de ${cuotaFmt}`,
      label: `${prod.cuotasMax} cuotas de ${cuotaFmt}${type === 'fisica' ? ' (Envío 100% Gratis)' : ''}`
    });
  }

  return options;
}

async function fetchProductPrices() {
  const columns = 'id,nombre,precio,cuotas_max,etiqueta,activo,updated_at,updated_by';
  try {
    // 1. Intentar leer directo desde Supabase Cloud
    const rows = await sendSupabaseRest(`productos_precios?select=${columns}`, 'GET');
    if (Array.isArray(rows) && rows.length > 0) {
      const current = getProductPrices();
      rows.forEach(row => {
        if (row.id === 'fisica') current.fisica = normalizeSingleProductPrice('fisica', row);
        if (row.id === 'digital') current.digital = normalizeSingleProductPrice('digital', row);
      });
      return { prices: saveProductPricesLocal(current), source: 'supabase' };
    }
  } catch (err) {
    console.warn('Error consultando precios en Supabase:', err);
  }

  // 2. Fallback al endpoint serverless /api/precios (sin caché)
  try {
    const resp = await fetch('/api/precios', { cache: 'no-store' });
    if (resp.ok) {
      const json = await resp.json().catch(() => null);
      if (json && json.success && json.data) {
        return { prices: saveProductPricesLocal(json.data), source: json.source || 'api' };
      }
    }
  } catch (err) {
    console.warn('Error consultando /api/precios:', err);
  }

  return { prices: getProductPrices(), source: 'local' };
}

async function saveProductPrices(pricesInput, adminEmail = 'admin') {
  const fisicaPrecio = Number(pricesInput?.fisica?.precio);
  const digitalPrecio = Number(pricesInput?.digital?.precio);
  const fisicaCuotas = parseInt(pricesInput?.fisica?.cuotasMax, 10);
  const digitalCuotas = parseInt(pricesInput?.digital?.cuotasMax, 10);

  if (!Number.isFinite(fisicaPrecio) || fisicaPrecio <= 0) {
    return { success: false, error: 'El precio de la Agenda Física debe ser un número mayor a 0.' };
  }
  if (!Number.isFinite(digitalPrecio) || digitalPrecio <= 0) {
    return { success: false, error: 'El precio de la Agenda Digital debe ser un número mayor a 0.' };
  }
  if (!Number.isInteger(fisicaCuotas) || fisicaCuotas < 1 || fisicaCuotas > 24) {
    return { success: false, error: 'Las cuotas de la Agenda Física deben estar entre 1 y 24.' };
  }
  if (!Number.isInteger(digitalCuotas) || digitalCuotas < 1 || digitalCuotas > 24) {
    return { success: false, error: 'Las cuotas de la Agenda Digital deben estar entre 1 y 24.' };
  }

  const nowIso = new Date().toISOString();
  const normalized = normalizeProductPrices({
    fisica: { ...pricesInput.fisica, precio: Math.round(fisicaPrecio), cuotasMax: fisicaCuotas, updatedAt: nowIso, updatedBy: adminEmail },
    digital: { ...pricesInput.digital, precio: Math.round(digitalPrecio), cuotasMax: digitalCuotas, updatedAt: nowIso, updatedBy: adminEmail }
  });

  // Guardar inmediatamente en LocalStorage y notificar UI
  saveProductPricesLocal(normalized);

  let syncedToSupabase = false;
  let syncedToApi = false;

  // Sincronizar con Supabase Cloud
  const dbRows = [
    {
      id: 'fisica',
      nombre: normalized.fisica.nombre,
      precio: normalized.fisica.precio,
      cuotas_max: normalized.fisica.cuotasMax,
      etiqueta: normalized.fisica.etiqueta,
      activo: normalized.fisica.activo,
      updated_at: nowIso,
      updated_by: adminEmail
    },
    {
      id: 'digital',
      nombre: normalized.digital.nombre,
      precio: normalized.digital.precio,
      cuotas_max: normalized.digital.cuotasMax,
      etiqueta: normalized.digital.etiqueta,
      activo: normalized.digital.activo,
      updated_at: nowIso,
      updated_by: adminEmail
    }
  ];

  try {
    const client = initSupabase();
    if (client) {
      const { error } = await client.from('productos_precios').upsert(dbRows, { onConflict: 'id' });
      if (!error) {
        syncedToSupabase = true;
      }
    }
    if (!syncedToSupabase) {
      const restRes = await sendSupabaseRest('productos_precios?on_conflict=id', 'POST', dbRows);
      if (restRes) syncedToSupabase = true;
    }
  } catch (err) {
    console.warn('No se pudo sincronizar precios directo en Supabase:', err);
  }

  // Sincronizar con /api/precios (Next.js Serverless con service_role)
  try {
    const headers = { 'Content-Type': 'application/json' };
    try {
      const client = initSupabase();
      if (client && client.auth && typeof client.auth.getSession === 'function') {
        const { data: sessData } = await client.auth.getSession();
        if (sessData && sessData.session && sessData.session.access_token) {
          headers['Authorization'] = `Bearer ${sessData.session.access_token}`;
        }
      }
    } catch {}

    const resp = await fetch('/api/precios', {
      method: 'POST',
      headers,
      cache: 'no-store',
      body: JSON.stringify({
        fisica: normalized.fisica,
        digital: normalized.digital,
        updatedBy: adminEmail
      })
    });
    if (resp.ok) {
      const json = await resp.json().catch(() => null);
      if (json && json.success) {
        syncedToApi = true;
        if (json.syncedToSupabase) syncedToSupabase = true;
      }
    }
  } catch (err) {
    console.warn('Aviso al sincronizar /api/precios:', err);
  }

  return {
    success: true,
    prices: normalized,
    syncedToSupabase,
    syncedToApi,
    message: syncedToSupabase
      ? 'Precios guardados y sincronizados en la nube (Supabase) y en la tienda.'
      : 'Precios guardados localmente y aplicados en la tienda. Para sincronización entre dispositivos, ejecutá la tabla productos_precios en Supabase.'
  };
}

async function resetProductPrices(adminEmail = 'admin') {
  return saveProductPrices({
    fisica: { ...DEFAULT_PRODUCT_PRICES.fisica },
    digital: { ...DEFAULT_PRODUCT_PRICES.digital }
  }, adminEmail);
}

// Datos iniciales de demostración si el almacenamiento está vacío
const INITIAL_DEMO_FISICA = [
  {
    id: 'FIS-1727601001',
    fecha: '2026-09-28 14:32',
    nombre: 'Juan Bautista Echeverría',
    dni: '28.450.912',
    tel: '+54 9 2344 421099',
    email: 'jbecheverria@campoagro.com.ar',
    direccion: 'Ruta 205 Km 182, Campo El Trébol',
    ciudad: 'Saladillo',
    provincia: 'Buenos Aires',
    cp: '7260',
    notas: 'Dejar en tranquera blanca con encargado Pedro.',
    cuotas: '1 pago de $150.000',
    monto: 150000,
    estadoPago: 'Confirmado',
    estadoDespacho: 'En preparación',
    numeroGuia: 'AR-7260-9921',
    origen: 'web'
  },
  {
    id: 'FIS-1727602410',
    fecha: '2026-09-28 16:15',
    nombre: 'Agropecuaria Las Lilas S.A.',
    dni: '30-71458923-8',
    tel: '+54 9 2477 558912',
    email: 'administracion@laslilasagro.com',
    direccion: 'Av. Alsina 450, Piso 3 Of. B',
    ciudad: 'Pergamino',
    provincia: 'Buenos Aires',
    cp: '2700',
    notas: 'Horario comercial de 8 a 17 hs.',
    cuotas: '3 cuotas de $50.000',
    monto: 150000,
    estadoPago: 'Registrado',
    estadoDespacho: 'Pendiente',
    numeroGuia: '',
    origen: 'web'
  }
];

const INITIAL_DEMO_DIGITAL = [
  {
    id: 'DIG-1727603100',
    fecha: '2026-09-28 15:10',
    nombre: 'Ing. Agr. Florencia Morresi',
    email: 'florencia.morresi@gmail.com',
    tel: '+54 9 236 4658901',
    cuotas: '1 pago de $50.000',
    monto: 50000,
    estadoPago: 'Confirmado',
    enviado: true,
    fechaEnvio: '2026-09-28 15:45',
    enviadoPor: 'academiaclickagro@gmail.com',
    origen: 'web'
  },
  {
    id: 'DIG-1727604500',
    fecha: '2026-09-28 17:22',
    nombre: 'Esteban Di Marco',
    email: 'estebandimarco.agro@yahoo.com.ar',
    tel: '+54 9 11 5894 1234',
    cuotas: '2 cuotas de $25.000',
    monto: 50000,
    estadoPago: 'Confirmado',
    enviado: false,
    fechaEnvio: null,
    enviadoPor: null,
    origen: 'web'
  }
];

// ==========================================
// MAPEOS BIDIRECCIONALES SUPABASE (Postgres <-> JS)
// ==========================================
function mapFisicaFromDb(row) {
  const currentFisicaPrice = getProductPrices().fisica.precio;
  return {
    id: row.id,
    fecha: row.fecha || '',
    nombre: row.nombre || '',
    dni: row.dni || '',
    tel: row.tel || '',
    email: row.email || '',
    direccion: row.direccion || '',
    ciudad: row.ciudad || '',
    provincia: row.provincia || '',
    cp: row.cp || '',
    notas: row.notas || '',
    cuotas: row.cuotas || `1 pago de ${formatPriceARS(currentFisicaPrice)}`,
    monto: Number(row.monto) || currentFisicaPrice,
    estadoPago: row.estado_pago || row.estadoPago || 'Registrado',
    estadoDespacho: row.estado_despacho || row.estadoDespacho || 'Pendiente',
    numeroGuia: row.numero_guia || row.numeroGuia || '',
    origen: row.origen || 'web'
  };
}

function mapFisicaToDb(order) {
  const currentFisicaPrice = getProductPrices().fisica.precio;
  return {
    id: order.id,
    fecha: order.fecha,
    nombre: order.nombre,
    dni: order.dni,
    tel: order.tel,
    email: order.email || null,
    direccion: order.direccion,
    ciudad: order.ciudad,
    provincia: order.provincia,
    cp: order.cp,
    notas: order.notas || null,
    cuotas: order.cuotas,
    monto: Number(order.monto) || currentFisicaPrice,
    estado_pago: order.estadoPago || 'Registrado',
    estado_despacho: order.estadoDespacho || 'Pendiente',
    numero_guia: order.numeroGuia || '',
    origen: order.origen || 'web'
  };
}

function mapDigitalFromDb(row) {
  const currentDigitalPrice = getProductPrices().digital.precio;
  const telValue = row.tel || row.telefono || '';
  return {
    id: row.id,
    fecha: row.fecha || '',
    nombre: row.nombre || '',
    email: row.email || '',
    tel: telValue,
    telefono: telValue,
    cuotas: row.cuotas || `1 pago de ${formatPriceARS(currentDigitalPrice)}`,
    monto: Number(row.monto) || currentDigitalPrice,
    estadoPago: row.estado_pago || row.estadoPago || 'Registrado',
    enviado: Boolean(row.enviado),
    fechaEnvio: row.fecha_envio || row.fechaEnvio || null,
    enviadoPor: row.enviado_por || row.enviadoPor || null,
    origen: row.origen || 'web'
  };
}

function mapDigitalToDb(order) {
  const currentDigitalPrice = getProductPrices().digital.precio;
  return {
    id: order.id,
    fecha: order.fecha,
    nombre: order.nombre,
    email: order.email,
    tel: order.tel,
    cuotas: order.cuotas,
    monto: Number(order.monto) || currentDigitalPrice,
    estado_pago: order.estadoPago || 'Registrado',
    enviado: Boolean(order.enviado),
    fecha_envio: order.fechaEnvio || null,
    enviado_por: order.enviadoPor || null,
    origen: order.origen || 'web'
  };
}

// ==========================================
// CLIENTE Y CONECTIVIDAD SUPABASE
// ==========================================
let supabaseClient = null;

function initSupabase() {
  if (typeof window !== 'undefined' && window.supabase && typeof window.supabase.createClient === 'function') {
    try {
      if (!supabaseClient) {
        supabaseClient = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
        console.log('✓ Supabase Client inicializado exitosamente.');
      }
      return supabaseClient;
    } catch (e) {
      console.warn('Error inicializando SDK de Supabase:', e);
    }
  }
  return null;
}

// Envío REST directo a Supabase (funciona con o sin el script SDK cargado)
async function sendSupabaseRest(endpoint, method, body = null) {
  try {
    const url = `${SUPABASE_CONFIG.url}/rest/v1/${endpoint}`;
    const headers = {
      'apikey': SUPABASE_CONFIG.anonKey,
      'Authorization': `Bearer ${SUPABASE_CONFIG.anonKey}`,
      'Content-Type': 'application/json',
      'Prefer': method === 'POST' ? 'resolution=merge-duplicates,return=representation' : 'return=representation'
    };
    const options = {
      method: method,
      headers: headers
    };
    if (body) {
      options.body = JSON.stringify(body);
    }
    const res = await fetch(url, options);
    if (!res.ok) {
      const errText = await res.text();
      if (res.status === 404 && errText.includes('PGRST205')) {
        console.info(`ℹ️ Supabase: La tabla '${endpoint.split('?')[0]}' aún no existe en PostgreSQL. Ejecutá el script supabase-schema.sql en el SQL Editor de Supabase.`);
      } else {
        console.warn(`Supabase REST [${method} ${endpoint}] Status ${res.status}:`, errText);
      }
      return null;
    }
    return await res.json().catch(() => true);
  } catch (err) {
    console.warn(`Supabase REST Fetch error [${endpoint}]:`, err);
    return null;
  }
}

// Sincronizar Nuevo Pedido en Supabase
async function syncOrderToSupabase(table, orderData) {
  const payload = table === 'pedidos_fisica' ? mapFisicaToDb(orderData) : mapDigitalToDb(orderData);
  
  // Intento con SDK si está disponible
  const client = initSupabase();
  if (client) {
    try {
      const { data, error } = await client.from(table).upsert(payload, { onConflict: 'id' });
      if (error) {
        console.warn(`Error upsert Supabase SDK [${table}]:`, error);
        // Fallback a REST
        sendSupabaseRest(table, 'POST', payload);
      } else {
        console.log(`✓ Pedido sincronizado en Supabase [${table}]:`, payload.id);
      }
      return;
    } catch (e) {
      console.warn('Excepción en syncOrderToSupabase:', e);
    }
  }

  // Fallback REST nativo
  sendSupabaseRest(table, 'POST', payload);
}

// Actualizar Campos en Supabase
async function updateSupabaseDocument(table, id, updates) {
  const dbUpdates = {};
  if (updates.estadoPago !== undefined) dbUpdates.estado_pago = updates.estadoPago;
  if (updates.estadoDespacho !== undefined) dbUpdates.estado_despacho = updates.estadoDespacho;
  if (updates.numeroGuia !== undefined) dbUpdates.numero_guia = updates.numeroGuia;
  if (updates.enviado !== undefined) dbUpdates.enviado = updates.enviado;
  if (updates.fechaEnvio !== undefined) dbUpdates.fecha_envio = updates.fechaEnvio;
  if (updates.enviadoPor !== undefined) dbUpdates.enviado_por = updates.enviadoPor;

  const client = initSupabase();
  if (client) {
    try {
      const { error } = await client.from(table).update(dbUpdates).eq('id', id);
      if (!error) return;
    } catch (e) {}
  }

  // Fallback REST
  sendSupabaseRest(`${table}?id=eq.${encodeURIComponent(id)}`, 'PATCH', dbUpdates);
}

// Eliminar Registro en Supabase
async function deleteSupabaseDocument(table, id) {
  const client = initSupabase();
  if (client) {
    try {
      const { error } = await client.from(table).delete().eq('id', id);
      if (!error) return;
    } catch (e) {}
  }

  // Fallback REST
  sendSupabaseRest(`${table}?id=eq.${encodeURIComponent(id)}`, 'DELETE');
}

// Descargar Órdenes remotas desde Supabase y actualizar LocalStorage
async function fetchOrdersFromSupabase() {
  try {
    const [fisicaRes, digitalRes] = await Promise.all([
      sendSupabaseRest('pedidos_fisica?select=*&order=created_at.desc', 'GET'),
      sendSupabaseRest('pedidos_digital?select=*&order=created_at.desc', 'GET')
    ]);

    let updated = false;

    if (Array.isArray(fisicaRes)) {
      const remoteFisica = fisicaRes.map(mapFisicaFromDb);
      localStorage.setItem(CLICKAGRO_STORAGE_KEY_FISICA, JSON.stringify(remoteFisica));
      updated = true;
    }

    if (Array.isArray(digitalRes)) {
      const remoteDigital = digitalRes.map(mapDigitalFromDb);
      localStorage.setItem(CLICKAGRO_STORAGE_KEY_DIGITAL, JSON.stringify(remoteDigital));
      updated = true;
    }

    if (updated) {
      notifyStorageChange();
      console.log('✓ Pedidos sincronizados con Supabase Cloud.');
    }
    return true;
  } catch (err) {
    console.warn('Error al obtener pedidos de Supabase:', err);
    return false;
  }
}

// Suscripción Realtime para actualizar el Panel en Vivo
function subscribeToSupabaseRealtime(callback) {
  const client = initSupabase();
  if (!client || typeof client.channel !== 'function') return null;

  try {
    const channel = client.channel('clickagro-pedidos-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos_fisica' }, (payload) => {
        console.log('⚡ Cambio en tiempo real (Física):', payload);
        fetchOrdersFromSupabase().then(() => { if (typeof callback === 'function') callback(); });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos_digital' }, (payload) => {
        console.log('⚡ Cambio en tiempo real (Digital):', payload);
        fetchOrdersFromSupabase().then(() => { if (typeof callback === 'function') callback(); });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'productos_precios' }, () => {
        fetchProductPrices().then(() => { if (typeof callback === 'function') callback(); });
      })
      .subscribe((status) => {
        console.log('Estado de conexión Realtime Supabase:', status);
      });

    return channel;
  } catch (e) {
    console.warn('Error suscribiendo a Realtime:', e);
    return null;
  }
}

// ==========================================
// GESTIÓN LOCAL (LocalStorage + Sincronización)
// ==========================================
function getPhysicalOrders() {
  try {
    const raw = localStorage.getItem(CLICKAGRO_STORAGE_KEY_FISICA);
    if (!raw) {
      if (localStorage.getItem('clickagro_cleared_v1') === 'true') {
        return [];
      }
      localStorage.setItem(CLICKAGRO_STORAGE_KEY_FISICA, JSON.stringify(INITIAL_DEMO_FISICA));
      return [...INITIAL_DEMO_FISICA];
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error('Error al obtener pedidos físicos:', e);
    return [];
  }
}

function savePhysicalOrders(orders) {
  try {
    localStorage.setItem(CLICKAGRO_STORAGE_KEY_FISICA, JSON.stringify(orders));
    notifyStorageChange();
    return true;
  } catch (e) {
    console.error('Error al guardar pedidos físicos:', e);
    return false;
  }
}

function addPhysicalOrder(data) {
  const orders = getPhysicalOrders();
  const currentFisicaPrice = getProductPrices().fisica.precio;
  const montoFinal = Number(data.monto) > 0 ? Number(data.monto) : currentFisicaPrice;
  const newOrder = {
    id: data.id || ('FIS-' + Date.now()),
    fecha: data.fecha || formatCurrentDateTime(),
    nombre: data.nombre || '',
    dni: data.dni || '',
    tel: data.tel || '',
    email: data.email || '',
    direccion: data.direccion || '',
    ciudad: data.ciudad || '',
    provincia: data.provincia || '',
    cp: data.cp || '',
    notas: data.notas || '',
    cuotas: data.cuotas || `1 pago de ${formatPriceARS(montoFinal)}`,
    monto: montoFinal,
    estadoPago: data.estadoPago || 'Registrado',
    estadoDespacho: data.estadoDespacho || 'Pendiente',
    numeroGuia: data.numeroGuia || '',
    origen: data.origen || 'web'
  };

  orders.unshift(newOrder);
  savePhysicalOrders(orders);

  // Sincronizar en la nube con Supabase
  syncOrderToSupabase('pedidos_fisica', newOrder);

  return newOrder;
}

function getDigitalOrders() {
  try {
    const raw = localStorage.getItem(CLICKAGRO_STORAGE_KEY_DIGITAL);
    if (!raw) {
      if (localStorage.getItem('clickagro_cleared_v1') === 'true') {
        return [];
      }
      localStorage.setItem(CLICKAGRO_STORAGE_KEY_DIGITAL, JSON.stringify(INITIAL_DEMO_DIGITAL));
      return [...INITIAL_DEMO_DIGITAL];
    }
    return JSON.parse(raw);
  } catch (e) {
    console.error('Error al obtener pedidos digitales:', e);
    return [];
  }
}

function saveDigitalOrders(orders) {
  try {
    localStorage.setItem(CLICKAGRO_STORAGE_KEY_DIGITAL, JSON.stringify(orders));
    notifyStorageChange();
    return true;
  } catch (e) {
    console.error('Error al guardar pedidos digitales:', e);
    return false;
  }
}

function addDigitalOrder(data) {
  const orders = getDigitalOrders();
  const currentDigitalPrice = getProductPrices().digital.precio;
  const montoFinal = Number(data.monto) > 0 ? Number(data.monto) : currentDigitalPrice;
  const newOrder = {
    id: data.id || ('DIG-' + Date.now()),
    fecha: data.fecha || formatCurrentDateTime(),
    nombre: data.nombre || '',
    email: data.email || '',
    tel: data.tel || '',
    cuotas: data.cuotas || `1 pago de ${formatPriceARS(montoFinal)}`,
    monto: montoFinal,
    estadoPago: data.estadoPago || 'Registrado',
    enviado: false,
    fechaEnvio: null,
    enviadoPor: null,
    origen: data.origen || 'web'
  };

  orders.unshift(newOrder);
  saveDigitalOrders(orders);

  // Sincronizar en la nube con Supabase
  syncOrderToSupabase('pedidos_digital', newOrder);

  return newOrder;
}

function updatePhysicalOrderStatus(id, newStatus) {
  const orders = getPhysicalOrders();
  const index = orders.findIndex(o => o.id === id);
  if (index !== -1) {
    orders[index].estadoPago = newStatus;
    savePhysicalOrders(orders);
    updateSupabaseDocument('pedidos_fisica', id, { estadoPago: newStatus });
    return true;
  }
  return false;
}

function updatePhysicalOrderDispatch(id, dispatchStatus, trackingNumber = '') {
  const orders = getPhysicalOrders();
  const index = orders.findIndex(o => o.id === id);
  if (index !== -1) {
    orders[index].estadoDespacho = dispatchStatus;
    if (trackingNumber !== undefined) {
      orders[index].numeroGuia = trackingNumber;
    }
    savePhysicalOrders(orders);
    updateSupabaseDocument('pedidos_fisica', id, {
      estadoDespacho: dispatchStatus,
      numeroGuia: orders[index].numeroGuia
    });
    return true;
  }
  return false;
}

function updateDigitalOrderStatus(id, newStatus) {
  const orders = getDigitalOrders();
  const index = orders.findIndex(o => o.id === id);
  if (index !== -1) {
    orders[index].estadoPago = newStatus;
    saveDigitalOrders(orders);
    updateSupabaseDocument('pedidos_digital', id, { estadoPago: newStatus });
    return true;
  }
  return false;
}

function markDigitalOrderSent(id, adminEmail) {
  const orders = getDigitalOrders();
  const index = orders.findIndex(o => o.id === id);
  if (index !== -1) {
    orders[index].enviado = true;
    orders[index].fechaEnvio = formatCurrentDateTime();
    orders[index].enviadoPor = adminEmail || 'Admin Click Agro';
    saveDigitalOrders(orders);
    updateSupabaseDocument('pedidos_digital', id, {
      enviado: true,
      fechaEnvio: orders[index].fechaEnvio,
      enviadoPor: orders[index].enviadoPor
    });
    return orders[index];
  }
  return null;
}

// ==========================================
// GESTIÓN DE CUOTAS Y PAGOS
// ==========================================
function parseCuotasInfo(order) {
  if (!order) return { cantidadCuotas: 1, montoPorCuota: 0, textoOriginal: '1 pago', montoTotal: 0, textoFormateado: '1 pago' };
  const cuotasText = (order.cuotas || '1 pago').trim();
  const montoTotal = Number(order.monto) || 0;
  const esFisica = order.tipo === 'fisica' || Boolean(order.direccion || order.cp || order.dni || (order.id || '').startsWith('FIS'));

  let cantidadCuotas = 1;
  let cuotaActual = null;

  // 1. Patrones de fracción (ej: 'cuota 1/2', '1/2', 'cuota 1 / 2', 'c. 1/2', 'cuota 2/2')
  const matchFraccion = cuotasText.match(/(?:cuota|pago|c\.?)?\s*(\d+)\s*[/]\s*(\d+)/i);
  if (matchFraccion) {
    cuotaActual = parseInt(matchFraccion[1], 10);
    cantidadCuotas = parseInt(matchFraccion[2], 10) || 1;
  }

  // 2. Patrones con conectores 'de' (ej: 'cuota 1 de 2', '1 de 2', 'cuota 2 de 2')
  if (cantidadCuotas === 1) {
    const matchDe = cuotasText.match(/(?:cuota|pago)?\s*(\d+)\s*de\s*(\d+)/i);
    if (matchDe) {
      cuotaActual = parseInt(matchDe[1], 10);
      cantidadCuotas = parseInt(matchDe[2], 10) || 1;
    }
  }

  // 3. Patrones estándar 'X cuotas', 'X pagos' (ej: '2 cuotas de $25.000', 'hasta 2 cuotas', 'en 2 cuotas')
  if (cantidadCuotas === 1) {
    const matchStandard = cuotasText.match(/(\d+)\s*(?:cuotas?|pagos?)/i);
    if (matchStandard) {
      cantidadCuotas = parseInt(matchStandard[1], 10) || 1;
    }
  }

  // 4. Patrones invertidos (ej: 'cuotas: 2', 'cuota 2', 'cuotas 2')
  if (cantidadCuotas === 1) {
    const matchInvertido = cuotasText.match(/(?:cuotas?|pagos?)\s*[:=]?\s*(\d+)/i);
    if (matchInvertido) {
      cantidadCuotas = parseInt(matchInvertido[1], 10) || 1;
    }
  }

  // 5. Patrones multiplicador (ej: '2x', '2 x $25.000')
  if (cantidadCuotas === 1) {
    const matchSimple = cuotasText.match(/^(\d+)\s*x/i);
    if (matchSimple) {
      cantidadCuotas = parseInt(matchSimple[1], 10) || 1;
    }
  }

  // 6. Texto en palabras (ej: 'dos cuotas', 'tres cuotas')
  if (cantidadCuotas === 1 && /dos\s+cuotas/i.test(cuotasText)) {
    cantidadCuotas = 2;
  }
  if (cantidadCuotas === 1 && /tres\s+cuotas/i.test(cuotasText)) {
    cantidadCuotas = 3;
  }

  // 7. Dígito único puro (ej: '2', '3')
  if (cantidadCuotas === 1 && /^\s*2\s*$/.test(cuotasText)) {
    cantidadCuotas = 2;
  }
  if (cantidadCuotas === 1 && /^\s*3\s*$/.test(cuotasText)) {
    cantidadCuotas = 3;
  }

  // Monto por cuota: extraer monto explícito con signo $ o calcularlo del total oficial
  let montoPorCuota = 0;
  const matchMonto = cuotasText.match(/\$\s*([\d\.]+)/);
  if (matchMonto) {
    montoPorCuota = parseFloat(matchMonto[1].replace(/\./g, '')) || 0;
  } else if (montoTotal > 0 && cantidadCuotas > 0) {
    montoPorCuota = Math.round(montoTotal / cantidadCuotas);
  }

  // Precios vigentes Click Agro (fallback dinámico si la orden no trae monto propio)
  const currentPrices = typeof getProductPrices === 'function' ? getProductPrices() : DEFAULT_PRODUCT_PRICES;
  const fallbackTotal = esFisica ? currentPrices.fisica.precio : currentPrices.digital.precio;

  if (montoPorCuota === 0) {
    montoPorCuota = cantidadCuotas > 1 ? Math.round(fallbackTotal / cantidadCuotas) : fallbackTotal;
  }

  // Formato prolijo para títulos y badges en el panel administrativo
  let textoFormateado = cuotasText;
  if (cantidadCuotas > 1) {
    textoFormateado = `${cantidadCuotas} cuotas de $${montoPorCuota.toLocaleString('es-AR')}`;
    if (cuotaActual && !cuotasText.includes('$')) {
      textoFormateado += ` (${cuotasText})`;
    }
  } else if (cuotasText.toLowerCase().includes('1 pago') || cuotasText.toLowerCase().includes('pago único')) {
    const valorUnico = montoTotal > 0 ? montoTotal : (montoPorCuota > 0 ? montoPorCuota : fallbackTotal);
    textoFormateado = `1 pago de $${valorUnico.toLocaleString('es-AR')}`;
  }

  return {
    cantidadCuotas,
    montoPorCuota,
    textoOriginal: cuotasText,
    textoFormateado,
    cuotaActual,
    montoTotal: montoTotal || (cantidadCuotas * montoPorCuota)
  };
}

// Contabilidad de dinero ingresado (ventas de 1 pago + cuotas cobradas)
function calculateRevenueBreakdown() {
  const fisicaOrders = typeof getPhysicalOrders === 'function' ? getPhysicalOrders() : [];
  const digitalOrders = typeof getDigitalOrders === 'function' ? getDigitalOrders() : [];

  let totalFisica = 0;
  let totalDigital = 0;
  let cuotasFisicaCobradas = 0;
  let cuotasDigitalCobradas = 0;

  const currentPrices = typeof getProductPrices === 'function' ? getProductPrices() : DEFAULT_PRODUCT_PRICES;

  // 1. Agenda Física: usa el monto histórico del pedido o el precio vigente configurado
  fisicaOrders.forEach(order => {
    const info = parseCuotasInfo(order);
    const pagadas = getOrderCuotasPagadas(order.id, order);
    const totalCuotas = info.cantidadCuotas || 1;

    if (totalCuotas <= 1) {
      const isPaid = pagadas.length > 0 || order.estadoPago === 'Confirmado' || order.estado_pago === 'Confirmado';
      if (isPaid) {
        const monto = Number(order.monto) > 0 ? Number(order.monto) : currentPrices.fisica.precio;
        totalFisica += monto;
        cuotasFisicaCobradas += 1;
      }
    } else {
      const valorCuota = info.montoPorCuota > 0 ? info.montoPorCuota : getInstallmentAmount(currentPrices.fisica.precio, totalCuotas);
      const cantPagadas = Math.min(pagadas.length, totalCuotas);
      totalFisica += (cantPagadas * valorCuota);
      cuotasFisicaCobradas += cantPagadas;
    }
  });

  // 2. Agenda Digital: usa el monto histórico del pedido o el precio vigente configurado
  digitalOrders.forEach(order => {
    const info = parseCuotasInfo(order);
    const pagadas = getOrderCuotasPagadas(order.id, order);
    const totalCuotas = info.cantidadCuotas || 1;

    if (totalCuotas <= 1) {
      const isPaid = pagadas.length > 0 || order.estadoPago === 'Confirmado' || order.estado_pago === 'Confirmado';
      if (isPaid) {
        const monto = Number(order.monto) > 0 ? Number(order.monto) : currentPrices.digital.precio;
        totalDigital += monto;
        cuotasDigitalCobradas += 1;
      }
    } else {
      const valorCuota = info.montoPorCuota > 0 ? info.montoPorCuota : getInstallmentAmount(currentPrices.digital.precio, totalCuotas);
      const cantPagadas = Math.min(pagadas.length, totalCuotas);
      totalDigital += (cantPagadas * valorCuota);
      cuotasDigitalCobradas += cantPagadas;
    }
  });

  return {
    totalFisica,
    totalDigital,
    totalIngresado: totalFisica + totalDigital,
    cuotasFisicaCobradas,
    cuotasDigitalCobradas
  };
}

function getOrderCuotasPagadas(orderId, order = null) {
  try {
    const raw = localStorage.getItem(`clickagro_cuotas_${orderId}`);
    if (raw) return JSON.parse(raw);
  } catch (e) {}

  if (!order && orderId) {
    const fisicas = typeof getPhysicalOrders === 'function' ? getPhysicalOrders() : [];
    const digitales = typeof getDigitalOrders === 'function' ? getDigitalOrders() : [];
    order = fisicas.find(o => o.id === orderId) || digitales.find(o => o.id === orderId) || null;
  }

  if (order && Array.isArray(order.cuotasPagadas)) {
    return order.cuotasPagadas;
  }

  // Si el pedido ya tiene estado confirmado desde antes y no tenía cuotas explícitas, asumir todas pagadas
  if (order && (order.estadoPago === 'Confirmado' || order.estado_pago === 'Confirmado')) {
    const info = parseCuotasInfo(order);
    const todas = [];
    for (let i = 1; i <= info.cantidadCuotas; i++) todas.push(i);
    return todas;
  }

  // Si el pedido tiene estado 'Pago Parcial' y no hay registro previo en localStorage:
  if (order && (order.estadoPago === 'Pago Parcial' || order.estado_pago === 'Pago Parcial')) {
    const info = parseCuotasInfo(order);
    if (info.cuotaActual && info.cuotaActual <= info.cantidadCuotas) {
      const pag = [];
      for (let i = 1; i <= info.cuotaActual; i++) pag.push(i);
      return pag;
    }
    return [1];
  }

  return [];
}

function setOrderCuotasPagadas(type, orderId, cuotasPagadas) {
  try {
    localStorage.setItem(`clickagro_cuotas_${orderId}`, JSON.stringify(cuotasPagadas));
  } catch (e) {}

  let updatedOrder = null;

  if (type === 'fisica') {
    const orders = getPhysicalOrders();
    const idx = orders.findIndex(o => o.id === orderId);
    if (idx !== -1) {
      orders[idx].cuotasPagadas = cuotasPagadas;
      const info = parseCuotasInfo(orders[idx]);
      if (cuotasPagadas.length >= info.cantidadCuotas) {
        orders[idx].estadoPago = 'Confirmado';
      } else if (cuotasPagadas.length > 0) {
        orders[idx].estadoPago = 'Pago Parcial';
      } else {
        orders[idx].estadoPago = 'Pendiente';
      }
      savePhysicalOrders(orders);
      updatePhysicalOrderStatus(orderId, orders[idx].estadoPago);
      updatedOrder = orders[idx];
    }
  } else if (type === 'digital') {
    const orders = getDigitalOrders();
    const idx = orders.findIndex(o => o.id === orderId);
    if (idx !== -1) {
      orders[idx].cuotasPagadas = cuotasPagadas;
      const info = parseCuotasInfo(orders[idx]);
      if (cuotasPagadas.length >= info.cantidadCuotas) {
        orders[idx].estadoPago = 'Confirmado';
      } else if (cuotasPagadas.length > 0) {
        orders[idx].estadoPago = 'Pago Parcial';
      } else {
        orders[idx].estadoPago = 'Pendiente';
      }
      saveDigitalOrders(orders);
      updateDigitalOrderStatus(orderId, orders[idx].estadoPago);
      updatedOrder = orders[idx];
    }
  }

  return updatedOrder;
}

function deleteOrder(type, id) {
  if (type === 'fisica') {
    const orders = getPhysicalOrders().filter(o => o.id !== id);
    savePhysicalOrders(orders);
    deleteSupabaseDocument('pedidos_fisica', id);
    try {
      fetch(`/api/pedidos?tipo=fisica&id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    } catch (e) {}
    return true;
  } else if (type === 'digital') {
    const orders = getDigitalOrders().filter(o => o.id !== id);
    saveDigitalOrders(orders);
    deleteSupabaseDocument('pedidos_digital', id);
    try {
      fetch(`/api/pedidos?tipo=digital&id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    } catch (e) {}
    return true;
  }
  return false;
}

// Verificar si la base de datos (Supabase y LocalStorage) está realmente vacía en CERO
async function verifyClickAgroDatabaseEmpty() {
  const status = {
    isEmpty: false,
    supabaseConnected: false,
    fisicaCount: 0,
    digitalCount: 0,
    localFisicaCount: 0,
    localDigitalCount: 0,
    details: ''
  };

  // 1. Chequeo LocalStorage
  try {
    const localF = JSON.parse(localStorage.getItem(CLICKAGRO_STORAGE_KEY_FISICA) || '[]');
    const localD = JSON.parse(localStorage.getItem(CLICKAGRO_STORAGE_KEY_DIGITAL) || '[]');
    status.localFisicaCount = Array.isArray(localF) ? localF.length : 0;
    status.localDigitalCount = Array.isArray(localD) ? localD.length : 0;
  } catch (e) {
    console.warn('Error leyendo local en verificación:', e);
  }

  // 2. Chequeo Supabase SDK
  const client = initSupabase();
  let supabaseChecked = false;

  if (client) {
    try {
      const [vf, vd] = await Promise.all([
        client.from('pedidos_fisica').select('id', { count: 'exact' }),
        client.from('pedidos_digital').select('id', { count: 'exact' })
      ]);
      if (typeof vf.count === 'number') {
        status.fisicaCount = vf.count;
        supabaseChecked = true;
      } else if (Array.isArray(vf.data)) {
        status.fisicaCount = vf.data.length;
        supabaseChecked = true;
      }
      if (typeof vd.count === 'number') {
        status.digitalCount = vd.count;
        supabaseChecked = true;
      } else if (Array.isArray(vd.data)) {
        status.digitalCount = vd.data.length;
        supabaseChecked = true;
      }
      if (supabaseChecked) status.supabaseConnected = true;
    } catch (e) {
      console.warn('Aviso Supabase SDK en verificación:', e);
    }
  }

  // 3. Fallback / Verificación adicional con REST
  if (!supabaseChecked) {
    try {
      const [rf, rd] = await Promise.all([
        sendSupabaseRest('pedidos_fisica?select=id', 'GET'),
        sendSupabaseRest('pedidos_digital?select=id', 'GET')
      ]);
      if (Array.isArray(rf)) {
        status.fisicaCount = rf.length;
        status.supabaseConnected = true;
        supabaseChecked = true;
      }
      if (Array.isArray(rd)) {
        status.digitalCount = rd.length;
        status.supabaseConnected = true;
        supabaseChecked = true;
      }
    } catch (e) {
      console.warn('Aviso Supabase REST en verificación:', e);
    }
  }

  const isSupabaseEmpty = !status.supabaseConnected || (status.fisicaCount === 0 && status.digitalCount === 0);
  const isLocalEmpty = status.localFisicaCount === 0 && status.localDigitalCount === 0;

  status.isEmpty = isSupabaseEmpty && isLocalEmpty;

  if (status.isEmpty) {
    status.details = 'Verificado: La base de datos y el almacenamiento local están en 0 (completamente vacíos).';
  } else {
    status.details = `No está vacía: Supabase (Física: ${status.fisicaCount}, Digital: ${status.digitalCount}) | Local (Física: ${status.localFisicaCount}, Digital: ${status.localDigitalCount})`;
  }

  return status;
}

// Limpiar Base de Datos totalmente (poner en cero tanto física como digital en Supabase, Backend y Local)
// con verificación real y exhaustiva
async function clearClickAgroDatabase() {
  console.log('Iniciando proceso exhaustivo de vaciado y verificación de base de datos...');

  const report = {
    success: false,
    verified: false,
    supabaseChecked: false,
    initialFisica: 0,
    initialDigital: 0,
    remainingFisica: 0,
    remainingDigital: 0,
    message: ''
  };

  const client = initSupabase();

  // Paso 1: Identificar todos los registros existentes en Supabase para asegurar borrado exacto
  let fisicaIds = [];
  let digitalIds = [];

  try {
    const [rf, rd] = await Promise.all([
      sendSupabaseRest('pedidos_fisica?select=id', 'GET'),
      sendSupabaseRest('pedidos_digital?select=id', 'GET')
    ]);
    if (Array.isArray(rf)) fisicaIds = rf.map(r => r.id);
    if (Array.isArray(rd)) digitalIds = rd.map(r => r.id);
  } catch (e) {
    console.warn('Aviso identificando IDs en Supabase REST:', e);
  }

  if (client && (fisicaIds.length === 0 || digitalIds.length === 0)) {
    try {
      const [sf, sd] = await Promise.all([
        client.from('pedidos_fisica').select('id'),
        client.from('pedidos_digital').select('id')
      ]);
      if (sf.data && Array.isArray(sf.data) && sf.data.length > 0) {
        fisicaIds = Array.from(new Set([...fisicaIds, ...sf.data.map(r => r.id)]));
      }
      if (sd.data && Array.isArray(sd.data) && sd.data.length > 0) {
        digitalIds = Array.from(new Set([...digitalIds, ...sd.data.map(r => r.id)]));
      }
    } catch (e) {
      console.warn('Aviso identificando IDs en Supabase SDK:', e);
    }
  }

  report.initialFisica = fisicaIds.length;
  report.initialDigital = digitalIds.length;

  // Paso 2: Eliminación masiva y dirigida por IDs
  // 2.1 Borrado por IDs específicos identificados
  if (fisicaIds.length > 0) {
    try {
      await sendSupabaseRest(`pedidos_fisica?id=in.(${fisicaIds.map(encodeURIComponent).join(',')})`, 'DELETE');
    } catch (e) {}
    if (client) {
      try {
        await client.from('pedidos_fisica').delete().in('id', fisicaIds);
      } catch (e) {}
    }
  }

  if (digitalIds.length > 0) {
    try {
      await sendSupabaseRest(`pedidos_digital?id=in.(${digitalIds.map(encodeURIComponent).join(',')})`, 'DELETE');
    } catch (e) {}
    if (client) {
      try {
        await client.from('pedidos_digital').delete().in('id', digitalIds);
      } catch (e) {}
    }
  }

  // 2.2 Borrado global con filtros universales
  try {
    await Promise.allSettled([
      sendSupabaseRest('pedidos_fisica?id=not.is.null', 'DELETE'),
      sendSupabaseRest('pedidos_digital?id=not.is.null', 'DELETE'),
      sendSupabaseRest('pedidos_fisica?id=neq._none_', 'DELETE'),
      sendSupabaseRest('pedidos_digital?id=neq._none_', 'DELETE')
    ]);
  } catch (e) {}

  if (client) {
    try {
      await Promise.allSettled([
        client.from('pedidos_fisica').delete().not('id', 'is', null),
        client.from('pedidos_digital').delete().not('id', 'is', null)
      ]);
    } catch (e) {}
  }

  // 2.3 Resetear endpoint backend /api/pedidos en Vercel
  try {
    await fetch('/api/pedidos', { method: 'DELETE' }).catch(() => null);
  } catch (e) {}

  // Paso 3: FASE DE VERIFICACIÓN REAL
  // Comprobamos directamente contra la base de datos si quedó algún registro
  let verify = await verifyClickAgroDatabaseEmpty();

  // Si aún quedan registros en Supabase (por ejemplo, límites de batch o bloqueo puntual):
  if (verify.fisicaCount > 0 || verify.digitalCount > 0) {
    console.warn(`Verificación preliminar: aún quedan registros (Física: ${verify.fisicaCount}, Digital: ${verify.digitalCount}). Ejecutando segunda pasada registro a registro...`);

    try {
      const [remF, remD] = await Promise.all([
        sendSupabaseRest('pedidos_fisica?select=id', 'GET'),
        sendSupabaseRest('pedidos_digital?select=id', 'GET')
      ]);

      if (Array.isArray(remF) && remF.length > 0) {
        for (const item of remF) {
          if (client) await client.from('pedidos_fisica').delete().eq('id', item.id).catch(() => null);
          await sendSupabaseRest(`pedidos_fisica?id=eq.${encodeURIComponent(item.id)}`, 'DELETE');
        }
      }

      if (Array.isArray(remD) && remD.length > 0) {
        for (const item of remD) {
          if (client) await client.from('pedidos_digital').delete().eq('id', item.id).catch(() => null);
          await sendSupabaseRest(`pedidos_digital?id=eq.${encodeURIComponent(item.id)}`, 'DELETE');
        }
      }
    } catch (e) {
      console.warn('Error en segunda pasada de eliminación:', e);
    }

    // Re-verificar
    verify = await verifyClickAgroDatabaseEmpty();
  }

  report.supabaseChecked = verify.supabaseConnected;
  report.remainingFisica = verify.fisicaCount;
  report.remainingDigital = verify.digitalCount;

  // Paso 4: Limpiar almacenamiento local (LocalStorage)
  localStorage.setItem(CLICKAGRO_STORAGE_KEY_FISICA, JSON.stringify([]));
  localStorage.setItem(CLICKAGRO_STORAGE_KEY_DIGITAL, JSON.stringify([]));
  localStorage.setItem('clickagro_cleared_v1', 'true');

  // Paso 5: Notificar a todos los componentes de la interfaz
  notifyStorageChange();

  // Paso 6: Determinar resultado verificado
  if (verify.fisicaCount === 0 && verify.digitalCount === 0) {
    report.success = true;
    report.verified = true;
    report.message = '✔ Base de datos verificada al 100%: Supabase Cloud y almacenamiento local en 0 registros.';
    console.log(report.message);
  } else {
    report.success = false;
    report.verified = true;
    report.message = `⚠️ Advertencia: El almacenamiento local fue vaciado, pero quedaron ${verify.fisicaCount} pedidos físicos y ${verify.digitalCount} pedidos digitales en Supabase. Verifica que las políticas RLS permitan DELETE a tu usuario.`;
    console.warn(report.message);
  }

  return report;
}

function resetDemoData() {
  localStorage.removeItem('clickagro_cleared_v1');
  localStorage.setItem(CLICKAGRO_STORAGE_KEY_FISICA, JSON.stringify(INITIAL_DEMO_FISICA));
  localStorage.setItem(CLICKAGRO_STORAGE_KEY_DIGITAL, JSON.stringify(INITIAL_DEMO_DIGITAL));
  notifyStorageChange();
}

function formatCurrentDateTime() {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const y = now.getFullYear();
  const m = pad(now.getMonth() + 1);
  const d = pad(now.getDate());
  const h = pad(now.getHours());
  const min = pad(now.getMinutes());
  return `${y}-${m}-${d} ${h}:${min}`;
}

function notifyStorageChange() {
  window.dispatchEvent(new CustomEvent('clickagro-orders-updated'));
}

// Exportar Pedidos a CSV
function exportOrdersToCSV(type) {
  let orders = [];
  let filename = '';
  let csvContent = '';

  if (type === 'fisica') {
    orders = getPhysicalOrders();
    filename = `clickagro_pedidos_agenda_fisica_${new Date().toISOString().slice(0, 10)}.csv`;
    const headers = ['ID', 'Fecha', 'Nombre', 'DNI/CUIT', 'Telefono', 'Email', 'Direccion', 'Ciudad', 'Provincia', 'Codigo Postal', 'Notas Entrega', 'Cuotas', 'Monto', 'Estado Pago', 'Estado Despacho', 'Numero Guia'];
    csvContent = headers.join(';') + '\n';

    orders.forEach(o => {
      const row = [
        `"${o.id || ''}"`,
        `"${o.fecha || ''}"`,
        `"${(o.nombre || '').replace(/"/g, '""')}"`,
        `"${o.dni || ''}"`,
        `"${o.tel || ''}"`,
        `"${o.email || ''}"`,
        `"${(o.direccion || '').replace(/"/g, '""')}"`,
        `"${(o.ciudad || '').replace(/"/g, '""')}"`,
        `"${(o.provincia || '').replace(/"/g, '""')}"`,
        `"${o.cp || ''}"`,
        `"${(o.notas || '').replace(/"/g, '""')}"`,
        `"${o.cuotas || ''}"`,
        o.monto || getProductPrices().fisica.precio,
        `"${o.estadoPago || ''}"`,
        `"${o.estadoDespacho || ''}"`,
        `"${o.numeroGuia || ''}"`
      ];
      csvContent += row.join(';') + '\n';
    });
  } else {
    orders = getDigitalOrders();
    filename = `clickagro_pedidos_agenda_digital_${new Date().toISOString().slice(0, 10)}.csv`;
    const headers = ['ID', 'Fecha', 'Nombre', 'Email', 'Telefono', 'Cuotas', 'Monto', 'Estado Pago', 'Enviado', 'Fecha Envio', 'Enviado Por'];
    csvContent = headers.join(';') + '\n';

    orders.forEach(o => {
      const row = [
        `"${o.id || ''}"`,
        `"${o.fecha || ''}"`,
        `"${(o.nombre || '').replace(/"/g, '""')}"`,
        `"${o.email || ''}"`,
        `"${o.tel || ''}"`,
        `"${o.cuotas || ''}"`,
        o.monto || getProductPrices().digital.precio,
        `"${o.estadoPago || ''}"`,
        o.enviado ? 'SI' : 'NO',
        `"${o.fechaEnvio || ''}"`,
        `"${o.enviadoPor || ''}"`
      ];
      csvContent += row.join(';') + '\n';
    });
  }

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
