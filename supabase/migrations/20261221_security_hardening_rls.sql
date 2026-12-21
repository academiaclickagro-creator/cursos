-- ============================================================================
-- ACADEMIA CLICK AGRO - ENDURECIMIENTO DE SEGURIDAD RLS (2026-12-21)
-- Ejecutar en Supabase Dashboard > SQL Editor
-- ============================================================================

-- 1. Helper seguro para verificar si el usuario actual es admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- 2. Restringir lectura de public.profiles (evita que cualquier alumno lea emails/roles de otros)
DROP POLICY IF EXISTS "Profiles son legibles por usuarios autenticados" ON public.profiles;
DROP POLICY IF EXISTS "Usuarios ven su propio perfil y admins ven todos" ON public.profiles;

CREATE POLICY "Usuarios ven su propio perfil y admins ven todos"
  ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin());

-- 3. Cerrar acceso anónimo de lectura/edición/borrado en pedidos_fisica
--    (Conserva INSERT público desde la landing para registrar pedidos)
DROP POLICY IF EXISTS "Permitir lectura de pedidos físicos" ON public.pedidos_fisica;
DROP POLICY IF EXISTS "Permitir actualización de pedidos físicos" ON public.pedidos_fisica;
DROP POLICY IF EXISTS "Permitir eliminación de pedidos físicos" ON public.pedidos_fisica;
DROP POLICY IF EXISTS "Admins gestionan pedidos físicos" ON public.pedidos_fisica;

CREATE POLICY "Admins gestionan pedidos físicos"
  ON public.pedidos_fisica FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. Cerrar acceso anónimo de lectura/edición/borrado en pedidos_digital
DROP POLICY IF EXISTS "Permitir lectura de pedidos digitales" ON public.pedidos_digital;
DROP POLICY IF EXISTS "Permitir actualización de pedidos digitales" ON public.pedidos_digital;
DROP POLICY IF EXISTS "Permitir eliminación de pedidos digitales" ON public.pedidos_digital;
DROP POLICY IF EXISTS "Admins gestionan pedidos digitales" ON public.pedidos_digital;

CREATE POLICY "Admins gestionan pedidos digitales"
  ON public.pedidos_digital FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. Cerrar escritura anónima en productos_precios (solo lectura pública, gestión admin)
DROP POLICY IF EXISTS "Permitir inserción de precios desde admin" ON public.productos_precios;
DROP POLICY IF EXISTS "Permitir actualización de precios desde admin" ON public.productos_precios;
DROP POLICY IF EXISTS "Permitir eliminación de precios desde admin" ON public.productos_precios;
DROP POLICY IF EXISTS "Admins gestionan precios de productos" ON public.productos_precios;

CREATE POLICY "Admins gestionan precios de productos"
  ON public.productos_precios FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 6. Ocultar secretos de site_settings a cualquier usuario que no sea admin
DROP POLICY IF EXISTS "site_settings_public_read" ON public.site_settings;
CREATE POLICY "site_settings_public_read"
  ON public.site_settings FOR SELECT
  USING (
    key NOT IN ('resend_api_key', 'mp_access_token', 'mp_webhook_secret')
    OR public.is_admin()
  );

-- 7. Evitar que usuarios modifiquen su propio rol en profiles
DROP POLICY IF EXISTS "Usuarios pueden actualizar su propio perfil" ON public.profiles;
CREATE POLICY "Usuarios pueden actualizar su propio perfil"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (
      auth.uid() = id
      AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    )
  );
