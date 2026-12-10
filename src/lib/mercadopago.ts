import crypto from 'crypto';
import { MercadoPagoConfig } from 'mercadopago';

export type MercadoPagoMode = 'production' | 'sandbox' | 'unknown' | 'unconfigured';

export interface MercadoPagoStatus {
  configured: boolean;
  mode: MercadoPagoMode;
  isSandbox: boolean;
  isLive: boolean;
  isPlaceholder: boolean;
  hasPublicKey: boolean;
  hasWebhookSecret: boolean;
  status: string;
  tokenPreview: string;
}

export interface AppUrlStatus {
  appUrl: string;
  hasAppUrl: boolean;
  isLocalhost: boolean;
  isPublicHttps: boolean;
  source: 'NEXT_PUBLIC_APP_URL' | 'request_origin' | 'fallback_localhost';
}

export interface WebhookSignatureResult {
  valid: boolean;
  skipped: boolean;
  reason?: string;
}

export class MercadoPagoConfigError extends Error {
  public readonly code: string;

  constructor(message: string, code = 'MP_NOT_CONFIGURED') {
    super(message);
    this.name = 'MercadoPagoConfigError';
    this.code = code;
  }
}

const PLACEHOLDER_PATTERNS = [
  'tu_access_token',
  'tu-access-token',
  'placeholder',
  '0000000000000000',
  'changeme',
  'your_access_token',
  'reemplazar',
];

/**
 * Determina si el token está vacío o contiene valores de plantilla/placeholder.
 */
export function isMercadoPagoTokenPlaceholder(token?: string | null): boolean {
  if (!token) return true;
  const trimmed = token.trim();
  if (trimmed.length < 20) return true;

  const lower = trimmed.toLowerCase();
  return PLACEHOLDER_PATTERNS.some((pattern) => lower.includes(pattern));
}

/**
 * Lee MP_ACCESS_TOKEN limpio desde variables de entorno del servidor.
 */
export function getMercadoPagoAccessToken(): string {
  return (process.env.MP_ACCESS_TOKEN || '').trim();
}

/**
 * Lee la Public Key opcional de Mercado Pago (sin exponer jamás secretos).
 */
export function getMercadoPagoPublicKey(): string | null {
  const key = (process.env.NEXT_PUBLIC_MP_PUBLIC_KEY || process.env.MP_PUBLIC_KEY || '').trim();
  if (!key || isMercadoPagoTokenPlaceholder(key)) {
    return null;
  }
  return key;
}

/**
 * Lee el secreto de firma HMAC del webhook si está configurado.
 */
export function getMercadoPagoWebhookSecret(): string | null {
  const secret = (process.env.MP_WEBHOOK_SECRET || '').trim();
  if (!secret) return null;
  const lower = secret.toLowerCase();
  if (
    lower.includes('tu_webhook_secret') ||
    lower.includes('tu-webhook-secret') ||
    lower.includes('placeholder')
  ) {
    return null;
  }
  return secret;
}

/**
 * Clasifica el entorno del Access Token según prefijo oficial de Mercado Pago.
 */
export function detectMercadoPagoMode(token?: string | null): MercadoPagoMode {
  if (!token || isMercadoPagoTokenPlaceholder(token)) {
    return 'unconfigured';
  }
  const trimmed = token.trim();
  if (trimmed.startsWith('APP_USR-')) return 'production';
  if (trimmed.startsWith('TEST-')) return 'sandbox';
  return 'unknown';
}

/**
 * Devuelve un diagnóstico seguro (sin revelar el token ni secretos) del estado de Mercado Pago.
 */
export function getMercadoPagoStatus(): MercadoPagoStatus {
  const rawToken = getMercadoPagoAccessToken();
  const isPlaceholder = isMercadoPagoTokenPlaceholder(rawToken);
  const configured = Boolean(rawToken && !isPlaceholder);
  const mode = detectMercadoPagoMode(rawToken);
  const isLive = mode === 'production';
  const isSandbox = mode === 'sandbox';
  const hasPublicKey = Boolean(getMercadoPagoPublicKey());
  const hasWebhookSecret = Boolean(getMercadoPagoWebhookSecret());

  let status = 'Sin configurar';
  if (configured) {
    if (isLive) {
      status = 'Modo Producción (APP_USR)';
    } else if (isSandbox) {
      status = 'Modo Prueba / Sandbox (TEST)';
    } else {
      status = 'Configurado (Prefijo no estándar)';
    }
  } else if (rawToken) {
    status = 'Token de plantilla / Placeholder (No válido)';
  }

  let tokenPreview = 'No configurado';
  if (configured) {
    if (isLive) tokenPreview = 'APP_USR-••••';
    else if (isSandbox) tokenPreview = 'TEST-••••';
    else tokenPreview = 'Configurado (••••)';
  } else if (rawToken) {
    tokenPreview = 'Placeholder';
  }

  return {
    configured,
    mode,
    isSandbox,
    isLive,
    isPlaceholder,
    hasPublicKey,
    hasWebhookSecret,
    status,
    tokenPreview,
  };
}

/**
 * Normaliza una URL base removiendo barras finales y validando protocolo http/https.
 */
function normalizeBaseUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Evalúa si una URL es HTTPS pública (válida para auto_return y notification_url en Mercado Pago).
 * Excluye localhost, 127.0.0.1, ::1, 0.0.0.0 y URLs sin HTTPS.
 */
export function isPublicHttpsUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '[::1]' ||
      host === '0.0.0.0' ||
      host.endsWith('.local')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function isLocalHostname(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '[::1]' ||
      host === '0.0.0.0'
    );
  } catch {
    return true;
  }
}

/**
 * Resuelve la URL base pública de la aplicación priorizando NEXT_PUBLIC_APP_URL
 * y haciendo fallback seguro al origen del Request actual.
 */
export function getAppUrlStatus(request?: Request): AppUrlStatus {
  const envUrl = normalizeBaseUrl(process.env.NEXT_PUBLIC_APP_URL);
  if (envUrl) {
    return {
      appUrl: envUrl,
      hasAppUrl: true,
      isLocalhost: isLocalHostname(envUrl),
      isPublicHttps: isPublicHttpsUrl(envUrl),
      source: 'NEXT_PUBLIC_APP_URL',
    };
  }

  if (request) {
    const forwardedHost = request.headers.get('x-forwarded-host');
    const forwardedProto = request.headers.get('x-forwarded-proto') || 'https';
    if (forwardedHost) {
      const fromForwarded = normalizeBaseUrl(`${forwardedProto}://${forwardedHost}`);
      if (fromForwarded) {
        return {
          appUrl: fromForwarded,
          hasAppUrl: false,
          isLocalhost: isLocalHostname(fromForwarded),
          isPublicHttps: isPublicHttpsUrl(fromForwarded),
          source: 'request_origin',
        };
      }
    }

    const fromRequestUrl = normalizeBaseUrl(request.url);
    if (fromRequestUrl) {
      return {
        appUrl: fromRequestUrl,
        hasAppUrl: false,
        isLocalhost: isLocalHostname(fromRequestUrl),
        isPublicHttps: isPublicHttpsUrl(fromRequestUrl),
        source: 'request_origin',
      };
    }
  }

  return {
    appUrl: 'http://localhost:3000',
    hasAppUrl: false,
    isLocalhost: true,
    isPublicHttps: false,
    source: 'fallback_localhost',
  };
}

export function resolveAppBaseUrl(request?: Request): string {
  return getAppUrlStatus(request).appUrl;
}

/**
 * Construye y valida las back_urls absolutas requeridas por Checkout Pro.
 * Garantiza que success, pending y failure sean URLs HTTP/HTTPS válidas.
 */
export function buildCheckoutBackUrls(
  baseUrl: string,
  params?: { slug?: string; title?: string; buyerName?: string }
): { success: string; pending: string; failure: string } {
  const normalizedBase = normalizeBaseUrl(baseUrl) || 'http://localhost:3000';

  const successUrlObj = new URL('/checkout/success', normalizedBase);
  if (params?.slug) successUrlObj.searchParams.set('slug', params.slug.slice(0, 120));
  if (params?.title) successUrlObj.searchParams.set('title', params.title.slice(0, 80));
  if (params?.buyerName) successUrlObj.searchParams.set('buyer_name', params.buyerName.slice(0, 60));

  const pendingUrlObj = new URL('/checkout/pending', normalizedBase);
  const failureUrlObj = new URL('/checkout/failure', normalizedBase);

  return {
    success: successUrlObj.toString(),
    pending: pendingUrlObj.toString(),
    failure: failureUrlObj.toString(),
  };
}

/**
 * Genera un external_reference compacto (máx. 256 caracteres, límite oficial de Mercado Pago)
 * preservando compatibilidad con JSON.parse en el webhook.
 */
export function buildCompactExternalReference(data: {
  user_id?: string | null;
  course_id?: string | null;
  combo_id?: string | null;
  coupon_id?: string | null;
  buyer_email: string;
}): string {
  const compact: Record<string, string> = {
    buyer_email: data.buyer_email,
  };
  if (data.user_id) compact.user_id = data.user_id;
  if (data.course_id) compact.course_id = data.course_id;
  if (data.combo_id) compact.combo_id = data.combo_id;
  if (data.coupon_id) compact.coupon_id = data.coupon_id;

  const serialized = JSON.stringify(compact);
  if (serialized.length <= 256) {
    return serialized;
  }

  // Fallback ultracompacto si el email fuera excesivamente largo
  const minimal: Record<string, string> = {};
  if (data.course_id) minimal.course_id = data.course_id;
  if (data.combo_id) minimal.combo_id = data.combo_id;
  if (data.coupon_id) minimal.coupon_id = data.coupon_id;
  if (data.user_id) minimal.user_id = data.user_id;
  return JSON.stringify(minimal).slice(0, 256);
}

// Caché de cliente indexada por token para soportar recarga en entornos serverless/dev
let cachedClient: MercadoPagoConfig | null = null;
let cachedToken = '';

/**
 * Retorna una instancia validada del cliente oficial de Mercado Pago SDK v2.
 * Lanza MercadoPagoConfigError si MP_ACCESS_TOKEN está vacío o es un placeholder.
 */
export function getMercadoPagoClient(): MercadoPagoConfig {
  const token = getMercadoPagoAccessToken();
  if (!token || isMercadoPagoTokenPlaceholder(token)) {
    throw new MercadoPagoConfigError(
      'Mercado Pago no está configurado: falta definir un MP_ACCESS_TOKEN válido (TEST-... o APP_USR-...) en las variables de entorno del servidor.',
      'MP_NOT_CONFIGURED'
    );
  }

  if (cachedClient && cachedToken === token) {
    return cachedClient;
  }

  cachedClient = new MercadoPagoConfig({
    accessToken: token,
    options: {
      timeout: 10000,
    },
  });
  cachedToken = token;

  return cachedClient;
}

/**
 * Valida la firma HMAC-SHA256 enviada por Mercado Pago en los headers `x-signature` y `x-request-id`.
 *
 * Especificación oficial de Mercado Pago:
 * - Header `x-signature`: `ts=<timestamp>,v1=<hex_hmac>`
 * - Manifest: `id:<data.id en minúsculas>;request-id:<x-request-id>;ts:<ts>;`
 *   (omitiendo componentes ausentes).
 * - Si `MP_WEBHOOK_SECRET` no está configurado, retorna `{ valid: true, skipped: true }`.
 */
export function verifyMercadoPagoWebhookSignature(params: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
  secret?: string | null;
}): WebhookSignatureResult {
  const secret = params.secret !== undefined ? params.secret : getMercadoPagoWebhookSecret();

  if (!secret) {
    return {
      valid: true,
      skipped: true,
      reason: 'webhook_secret_not_configured',
    };
  }

  if (!params.xSignature) {
    return {
      valid: false,
      skipped: false,
      reason: 'missing_x_signature_header',
    };
  }

  let ts = '';
  let v1 = '';

  const parts = params.xSignature.split(',');
  for (const part of parts) {
    const [rawKey, ...rawValParts] = part.split('=');
    const key = rawKey?.trim().toLowerCase();
    const val = rawValParts.join('=').trim();
    if (key === 'ts') ts = val;
    if (key === 'v1') v1 = val.toLowerCase();
  }

  if (!ts || !v1 || !/^[0-9a-f]+$/i.test(v1)) {
    return {
      valid: false,
      skipped: false,
      reason: 'malformed_x_signature_header',
    };
  }

  const manifestSegments: string[] = [];
  if (params.dataId && params.dataId.trim() !== '') {
    manifestSegments.push(`id:${params.dataId.trim().toLowerCase()};`);
  }
  if (params.xRequestId && params.xRequestId.trim() !== '') {
    manifestSegments.push(`request-id:${params.xRequestId.trim()};`);
  }
  manifestSegments.push(`ts:${ts};`);

  const manifest = manifestSegments.join('');
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(manifest)
    .digest('hex')
    .toLowerCase();

  const receivedBuffer = Buffer.from(v1, 'utf8');
  const expectedBuffer = Buffer.from(expectedSignature, 'utf8');

  if (receivedBuffer.length !== expectedBuffer.length) {
    return {
      valid: false,
      skipped: false,
      reason: 'signature_length_mismatch',
    };
  }

  const isMatch = crypto.timingSafeEqual(receivedBuffer, expectedBuffer);
  return {
    valid: isMatch,
    skipped: false,
    reason: isMatch ? undefined : 'signature_mismatch',
  };
}

/**
 * Instancia legacy conservada solo por compatibilidad retroactiva.
 * Utilizar `getMercadoPagoClient()` en todos los endpoints de API.
 */
export const mpClient = new MercadoPagoConfig({
  accessToken:
    getMercadoPagoAccessToken() ||
    'TEST-0000000000000000-000000-00000000000000000000000000000000-000000000',
  options: {
    timeout: 10000,
  },
});
