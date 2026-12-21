import { supabaseBrowser } from '@/lib/supabaseBrowser';

/**
 * Obtiene los headers de autorización con el JWT de la sesión activa de Supabase.
 */
export async function getAuthHeaders(extra: HeadersInit = {}): Promise<Headers> {
  const headers = new Headers(extra);
  try {
    const { data } = await supabaseBrowser.auth.getSession();
    const token = data?.session?.access_token;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  } catch {
    // Si no hay sesión disponible, se envían solo los headers extra
  }
  return headers;
}

/**
 * Wrapper de fetch que adjunta automáticamente el Bearer token de Supabase Auth.
 */
export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = await getAuthHeaders(init.headers);
  return fetch(input, {
    ...init,
    headers,
  });
}
