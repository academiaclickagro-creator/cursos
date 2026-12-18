-- ==============================================================================
-- MIGRACIÓN: CREDENCIALES DE MERCADO PAGO EN SITE_SETTINGS
-- Academia Click Agro - /admin/configuracion › Pagos (Mercado Pago)
-- ==============================================================================
-- Agrega las claves mp_access_token y mp_webhook_secret a la configuración
-- global y las protege en la política de lectura pública (RLS), igual que
-- resend_api_key. Ejecutar en el SQL Editor de Supabase.
-- ==============================================================================

-- 1. Filas semilla (no pisan valores ya existentes)
INSERT INTO public.site_settings (key, value, description)
VALUES
  (
    'mp_public_key',
    '',
    'Public Key de Mercado Pago (TEST-... o APP_USR-...). Si está vacía se utiliza NEXT_PUBLIC_MP_PUBLIC_KEY del servidor'
  ),
  (
    'mp_access_token',
    '',
    'Access Token de Mercado Pago (TEST-... o APP_USR-...). Si está vacío se utiliza MP_ACCESS_TOKEN del servidor'
  ),
  (
    'mp_webhook_secret',
    '',
    'Secreto de firma HMAC de webhooks de Mercado Pago (x-signature). Si está vacío se utiliza MP_WEBHOOK_SECRET del servidor'
  )
ON CONFLICT (key) DO UPDATE
SET
  description = EXCLUDED.description,
  updated_at = timezone('utc'::text, now());

-- 2. Política de lectura: bloquea el acceso no administrativo a las claves sensibles
DROP POLICY IF EXISTS "site_settings_public_read" ON public.site_settings;
CREATE POLICY "site_settings_public_read"
  ON public.site_settings
  FOR SELECT
  USING (
    key NOT IN ('resend_api_key', 'mp_access_token', 'mp_webhook_secret')
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE public.profiles.id = auth.uid()
        AND public.profiles.role = 'admin'
    )
  );
