-- ============================================================================
-- LIMPIEZA DE DATOS DE PRUEBA - SUPABASE
-- Ejecutar con el rol service_role (Supabase Dashboard > SQL Editor)
-- ============================================================================
-- AVISO IMPORTANTE:
-- Este script elimina TODOS los datos de alumnos de prueba y compras.
-- Haz un backup antes de ejecutar. Para revertir, usa ROLLBACK antes de COMMIT.
--
-- 1. Haz backup de las tablas que vas a limpiar:
--    - auth.users
--    - public.profiles
--    - public.enrollments
--
-- 2. Ejecuta este script en el SQL Editor de Supabase.
-- 3. Si algo no se ve bien, usa ROLLBACK en lugar de COMMIT.
-- ============================================================================

BEGIN;

-- ============================================================================
-- PASO 1: Verificar el alcance (consulta de solo lectura)
-- ============================================================================
DO $$
DECLARE
  total_enrollments INTEGER;
  total_profiles INTEGER;
  total_users INTEGER;
  total_cupones INTEGER;
BEGIN
  SELECT COUNT(*) INTO total_enrollments FROM public.enrollments;
  SELECT COUNT(*) INTO total_profiles FROM public.profiles;
  SELECT COUNT(*) INTO total_users FROM auth.users;
  SELECT COUNT(*) INTO total_cupones FROM public.coupons WHERE uses_count > 0;

  RAISE NOTICE '============================================';
  RAISE NOTICE 'RESUMEN DE DATOS POR ELIMINAR:';
  RAISE NOTICE '  Enrollments totales: %', total_enrollments;
  RAISE NOTICE '  Profiles totales:    %', total_profiles;
  RAISE NOTICE '  Auth users totales:  %', total_users;
  RAISE NOTICE '  Cupones con usos:    %', total_cupones;
  RAISE NOTICE '============================================';
END
$$;

-- ============================================================================
-- PASO 2: Eliminar inscripciones de prueba (enrollments)
-- ============================================================================
-- Opción A: Eliminar TODAS las enrollments (si solo tenías datos de prueba)
DELETE FROM public.enrollments;

-- Opción B: Eliminar solo enrollments de prueba (descomentar si es necesario)
-- DELETE FROM public.enrollments
-- WHERE user_id IN (
--   SELECT p.id FROM public.profiles p
--   JOIN auth.users u ON u.id = p.id
--   WHERE u.email ILIKE '%prueba%'
--      OR u.email ILIKE '%test%'
--      OR u.email ILIKE '%@prueba%'
-- );

-- ============================================================================
-- PASO 3: Eliminar perfiles de prueba (profiles)
-- ============================================================================
-- Opción A: Eliminar TODOS los profiles (si solo tenías datos de prueba)
DELETE FROM public.profiles;

-- Opción B: Eliminar solo profiles de prueba (descomentar si es necesario)
-- DELETE FROM public.profiles
-- WHERE email ILIKE '%prueba%'
--    OR email ILIKE '%test%'
--    OR email ILIKE '%@prueba%';

-- ============================================================================
-- PASO 4: Eliminar usuarios de prueba (auth.users)
-- ============================================================================
-- Opción A: Eliminar TODOS los auth.users (si solo tenías datos de prueba)
DELETE FROM auth.users;

-- Opción B: Eliminar solo usuarios de prueba (descomentar si es necesario)
-- DELETE FROM auth.users
-- WHERE email ILIKE '%prueba%'
--    OR email ILIKE '%test%'
--    OR email ILIKE '%@prueba%';

-- ============================================================================
-- PASO 5: Resetear contador de usos de cupones
-- ============================================================================
UPDATE public.coupons
SET uses_count = 0
WHERE uses_count > 0;

-- ============================================================================
-- PASO 6: Verificar el resultado
-- ============================================================================
DO $$
DECLARE
  total_enrollments INTEGER;
  total_profiles INTEGER;
  total_users INTEGER;
  total_cupones INTEGER;
BEGIN
  SELECT COUNT(*) INTO total_enrollments FROM public.enrollments;
  SELECT COUNT(*) INTO total_profiles FROM public.profiles;
  SELECT COUNT(*) INTO total_users FROM auth.users;
  SELECT COUNT(*) INTO total_cupones FROM public.coupons WHERE uses_count > 0;

  RAISE NOTICE '============================================';
  RAISE NOTICE 'RESUMEN POST-LIMPIEZA:';
  RAISE NOTICE '  Enrollments restantes: %', total_enrollments;
  RAISE NOTICE '  Profiles restantes:    %', total_profiles;
  RAISE NOTICE '  Auth users restantes:  %', total_users;
  RAISE NOTICE '  Cupones con usos:      %', total_cupones;
  RAISE NOTICE '============================================';
END
$$;

-- ============================================================================
-- PASO FINAL: Confirmar o revertir
-- ============================================================================
-- Para confirmar la limpieza, ejecuta:
COMMIT;

-- Para revertir (ejecutar en lugar de COMMIT si algo se ve mal):
-- ROLLBACK;
