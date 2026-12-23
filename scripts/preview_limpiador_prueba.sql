-- ============================================================================
-- PREVIEW: Ver el alcance de la limpieza sin modificar datos
-- EJECUTAR ESTO PRIMERO EN EL SUPABASE SQL EDITOR (service_role)
-- ============================================================================

BEGIN;

SELECT 'RESUMEN DE DATOS DE PRUEBA' AS informe;

SELECT
  'auth.users' AS tabla, COUNT(*) AS total,
  COUNT(*) FILTER (WHERE email LIKE '%prueba%' OR email LIKE '%test%') AS de_prueba
FROM auth.users;

SELECT
  'profiles' AS tabla, COUNT(*) AS total,
  COUNT(*) FILTER (WHERE email LIKE '%prueba%' OR email LIKE '%test%') AS de_prueba
FROM public.profiles;

SELECT
  'enrollments' AS tabla, COUNT(*) AS total,
  COUNT(*) FILTER (WHERE payment_status = 'approved') AS aprobados,
  COUNT(*) FILTER (WHERE payment_status IN ('refunded', 'rejected')) AS revocados
FROM public.enrollments;

SELECT
  'coupons (uses_count > 0)' AS tabla, uses_count AS total_usos, COUNT(*) AS cupones_con_usos
FROM public.coupons
WHERE uses_count > 0
GROUP BY uses_count;

-- ROLLBACK para ver los resultados sin efectos persistentes
ROLLBACK;
