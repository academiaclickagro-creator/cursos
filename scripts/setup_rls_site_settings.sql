-- Script para configurar Row Level Security (RLS) en la tabla site_settings de Supabase
-- Este script debe ejecutarse en el contexto de service_role (supabaseAdmin)

BEGIN; 

-- Habilitar RLS en la tabla
ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

-- Política 1: Lectura de keys no sensibles para usuarios autenticados (no service_role)
CREATE POLICY site_settings_limited_read ON site_settings FOR SELECT 
  USING (
    auth.role() != 'service_role' AND 
    key NOT IN ('mp_access_token', 'mp_webhook_secret', 'resend_api_key')
  );

-- Política 2: Acceso total para service_role
CREATE POLICY site_settings_service_role_full_access ON site_settings 
  FOR ALL 
  USING (auth.role() = 'service_role') 
  WITH CHECK (auth.role() = 'service_role');

COMMIT;