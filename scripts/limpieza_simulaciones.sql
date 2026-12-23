-- ============================================================================
-- LIMPIEZA SELECCIONADA: Solo simulaciones del endpoint /api/checkout/simulate
-- Ejecutar con el rol service_role (Supabase Dashboard > SQL Editor)
-- ============================================================================
-- IDENTIFICADOR:
--   Las compras simuladas usan payment_id que comienza con 'SIMULADO_MP_'.
--   Este script elimina SOLO esos registros y los usuarios de prueba puros
--   (aquellos cuyas UNICAS compras son simuladas).
--
-- IMPORTANTE:
--   Esto NO borra las transacciones reales de Mercado Pago (sandbox o producción),
--   que tienen payment_id numéricos. Si también quieres que el tablero quede a CERO
--   por las compras sandbox de MP, descomenta la sección OPCIONAL al final.
--
-- 1. Haz un backup antes de ejecutar.
-- 2. Si algo no se ve bien, usa ROLLBACK en lugar de COMMIT.
-- ============================================================================

BEGIN;

-- ============================================================================
-- PASO 1: Verificación del alcance (solo lectura)
-- ============================================================================
DO $$
DECLARE
  total_simuladas INTEGER;
  total_sim_users INTEGER;
  total_enroll_totales INTEGER;
BEGIN
  SELECT COUNT(*) INTO total_simuladas
  FROM public.enrollments WHERE payment_id LIKE 'SIMULADO_MP_%';

  SELECT COUNT(DISTINCT user_id) INTO total_sim_users
  FROM public.enrollments WHERE payment_id LIKE 'SIMULADO_MP_%';

  SELECT COUNT(*) INTO total_enroll_totales FROM public.enrollments;

  RAISE NOTICE '============================================';
  RAISE NOTICE 'REGLAS DE ENROLLMENTS SIMULADAS:';
  RAISE NOTICE '  Enrollments simuladas:  %', total_simuladas;
  RAISE NOTICE '  Usuarios con simuladas: %', total_sim_users;
  RAISE NOTICE '  Enrollments totales:    %', total_enroll_totales;
  RAISE NOTICE '============================================';
END
$$;

-- ============================================================================
-- PASO 2: Tabla temporal de usuarios de prueba "puros"
--   Un usuario es "puro" si TODAS sus inscripciones son simuladas
--   (no tiene ninguna inscripción real de Mercado Pago).
-- ============================================================================
CREATE TEMP TABLE pure_test_users ON COMMIT DROP AS
  SELECT e.user_id
  FROM public.enrollments e
  WHERE e.payment_id LIKE 'SIMULADO_MP_%'
  GROUP BY e.user_id
  HAVING COUNT(*) = COUNT(*) FILTER (WHERE e.payment_id LIKE 'SIMULADO_MP_%');

-- Tabla temporal de IDs de inscripción simulada para limpiar tablas hijas
CREATE TEMP TABLE simulated_enr ON COMMIT DROP AS
  SELECT id, user_id FROM public.enrollments WHERE payment_id LIKE 'SIMULADO_MP_%';

-- ============================================================================
-- PASO 3: Eliminar datos de seguimiento de los usuarios puros
-- ============================================================================
DELETE FROM public.lesson_progress
WHERE user_id IN (SELECT user_id FROM pure_test_users);

DELETE FROM public.course_access_tracking
WHERE user_id IN (SELECT user_id FROM pure_test_users);

DELETE FROM public.certificates
WHERE user_id IN (SELECT user_id FROM pure_test_users);

-- ============================================================================
-- PASO 4: Eliminar las inscripciones simuladas
-- ============================================================================
DELETE FROM public.enrollments
WHERE payment_id LIKE 'SIMULADO_MP_%';

-- ============================================================================
-- PASO 5: Eliminar perfiles y usuarios de prueba puros
--   (solo aquellos que NO tenían ninguna compra real de Mercado Pago)
-- ============================================================================
DELETE FROM public.profiles
WHERE id IN (SELECT user_id FROM pure_test_users)
  AND role = 'student';

DELETE FROM auth.users
WHERE id IN (SELECT user_id FROM pure_test_users);

-- ============================================================================
-- PASO 6: Verificación
-- ============================================================================
DO $$
DECLARE
  restantes_sim INTEGER;
  restantes_users INTEGER;
BEGIN
  SELECT COUNT(*) INTO restantes_sim
  FROM public.enrollments WHERE payment_id LIKE 'SIMULADO_MP_%';
  SELECT COUNT(*) INTO restantes_users FROM auth.users;

  RAISE NOTICE '============================================';
  RAISE NOTICE 'POST-LIMPIEZA:';
  RAISE NOTICE '  Enrollments simuladas restantes: %', restantes_sim;
  RAISE NOTICE '  Auth users restantes:            %', restantes_users;
  RAISE NOTICE '============================================';
END
$$;

-- ============================================================================
-- PASO FINAL: Confirmar o revertir
-- ============================================================================
COMMIT;
-- Para revertir, reemplaza COMMIT por: ROLLBACK;

-- ============================================================================
-- SECCIÓN OPCIONAL: También eliminar transacciones sandbox de Mercado Pago
-- (descomentar solo si quieres que el tablero quede a CERO total)
--
--  Las compras reales de MP en sandbox también son "de prueba" pero tienen
--  payment_id numérico. Para eliminarlas junto a las simuladas, descomenta:
--
--  DELETE FROM public.enrollments;
--  DELETE FROM public.profiles WHERE role = 'student';
--  DELETE FROM auth.users WHERE email ILIKE '%prueba%' OR email ILIKE '%test%';
--  UPDATE public.coupons SET uses_count = 0 WHERE uses_count > 0;
-- ============================================================================
