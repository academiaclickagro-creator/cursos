import { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { isMasterAdminEmail } from '@/lib/adminConfig';

export interface AuthContext {
  user: User;
  role: string;
  isAdmin: boolean;
  isTeacher: boolean;
}

export type AuthResult =
  | { ok: true; context: AuthContext }
  | { ok: false; response: NextResponse };

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.get('authorization') || req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

/**
 * Verifica el JWT Bearer real contra Supabase Auth y resuelve el rol del usuario.
 * Nunca confía en user_id ni authUserId enviados en el body o query string.
 */
export async function requireAuth(req: Request): Promise<AuthResult> {
  const token = extractBearerToken(req);
  if (!token) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'No autenticado. Falta token de autorización.' },
        { status: 401 }
      ),
    };
  }

  const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
  if (authErr || !authData?.user) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Sesión inválida o expirada.' },
        { status: 401 }
      ),
    };
  }

  const user = authData.user;
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  const isMaster = isMasterAdminEmail(user.email);
  const role = isMaster ? 'admin' : (profile?.role || 'student');
  const isAdmin = role === 'admin' || isMaster;
  const isTeacher = role === 'teacher';

  return {
    ok: true,
    context: {
      user,
      role,
      isAdmin,
      isTeacher,
    },
  };
}

/**
 * Exige una sesión válida con rol de administrador (o correo maestro).
 */
export async function requireAdmin(
  req: Request,
  options: { allowTeacher?: boolean } = {}
): Promise<AuthResult> {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth;

  const allowed = auth.context.isAdmin || (options.allowTeacher === true && auth.context.isTeacher);
  if (!allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Acceso denegado. Se requieren permisos de administrador.' },
        { status: 403 }
      ),
    };
  }

  return auth;
}

/**
 * Intenta resolver la sesión si existe un Bearer token; si no, retorna null (sin error).
 */
export async function getOptionalAuth(req: Request): Promise<AuthContext | null> {
  const token = extractBearerToken(req);
  if (!token) return null;

  const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(token);
  if (authErr || !authData?.user) return null;

  const user = authData.user;
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  const isMaster = isMasterAdminEmail(user.email);
  const role = isMaster ? 'admin' : (profile?.role || 'student');

  return {
    user,
    role,
    isAdmin: role === 'admin' || isMaster,
    isTeacher: role === 'teacher',
  };
}
