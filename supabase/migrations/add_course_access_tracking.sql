-- Migración: Vigencia de 4 meses por curso para alumnos
-- Fecha: 2026-11-27
-- Regla: Cada curso tiene 4 meses de vigencia a partir de que el alumno ingresa a la primera clase.

CREATE TABLE IF NOT EXISTS public.course_access_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  first_accessed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  UNIQUE(user_id, course_id)
);

COMMENT ON TABLE public.course_access_tracking IS 'Seguimiento de primer acceso y vigencia de 4 meses por curso para cada estudiante';
COMMENT ON COLUMN public.course_access_tracking.first_accessed_at IS 'Fecha y hora en que el alumno ingresó a la primera clase del curso';
COMMENT ON COLUMN public.course_access_tracking.expires_at IS 'Fecha y hora en que expira el curso (4 meses posteriores al primer acceso)';

-- Habilitar RLS
ALTER TABLE public.course_access_tracking ENABLE ROW LEVEL SECURITY;

-- Políticas de lectura y gestión
DROP POLICY IF EXISTS "Alumnos ven su propio tracking de vigencia" ON public.course_access_tracking;
CREATE POLICY "Alumnos ven su propio tracking de vigencia"
  ON public.course_access_tracking FOR SELECT TO authenticated
  USING (
    user_id = auth.uid() 
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'teacher'))
  );

DROP POLICY IF EXISTS "Alumnos y admins pueden insertar o actualizar su vigencia" ON public.course_access_tracking;
CREATE POLICY "Alumnos y admins pueden insertar o actualizar su vigencia"
  ON public.course_access_tracking FOR ALL TO authenticated
  USING (
    user_id = auth.uid() 
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'teacher'))
  );

-- Función RPC: Registra el primer acceso o devuelve la vigencia actual
CREATE OR REPLACE FUNCTION public.get_or_start_course_access(p_user_id UUID, p_course_id UUID)
RETURNS JSON AS $$
DECLARE
  v_tracking RECORD;
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_first_accessed TIMESTAMPTZ;
  v_expires TIMESTAMPTZ;
  v_is_expired BOOLEAN := false;
  v_days_left INTEGER := 0;
  v_role TEXT;
BEGIN
  -- Verificar si es admin o docente (no expiran nunca)
  SELECT role INTO v_role FROM public.profiles WHERE id = p_user_id;
  IF v_role IN ('admin', 'teacher') THEN
    RETURN json_build_object(
      'is_admin', true,
      'is_expired', false,
      'first_accessed_at', v_now,
      'expires_at', NULL,
      'days_remaining', 9999,
      'status', 'unlimited'
    );
  END IF;

  -- Buscar tracking existente
  SELECT * INTO v_tracking 
  FROM public.course_access_tracking 
  WHERE user_id = p_user_id AND course_id = p_course_id;

  IF NOT FOUND THEN
    -- Primer ingreso del alumno al curso: inicia el período de 4 meses
    v_first_accessed := v_now;
    v_expires := v_now + INTERVAL '4 months';

    INSERT INTO public.course_access_tracking (user_id, course_id, first_accessed_at, expires_at)
    VALUES (p_user_id, p_course_id, v_first_accessed, v_expires)
    RETURNING * INTO v_tracking;
  ELSIF v_tracking.first_accessed_at IS NULL THEN
    -- Tenía registro previo pero sin primer acceso registrado
    v_first_accessed := v_now;
    v_expires := v_now + INTERVAL '4 months';

    UPDATE public.course_access_tracking
    SET first_accessed_at = v_first_accessed,
        expires_at = v_expires
    WHERE id = v_tracking.id
    RETURNING * INTO v_tracking;
  ELSE
    v_first_accessed := v_tracking.first_accessed_at;
    v_expires := v_tracking.expires_at;
  END IF;

  -- Calcular si expiró y días restantes
  IF v_now > v_expires THEN
    v_is_expired := true;
    v_days_left := 0;
  ELSE
    v_is_expired := false;
    v_days_left := CEIL(EXTRACT(EPOCH FROM (v_expires - v_now)) / 86400)::INTEGER;
  END IF;

  RETURN json_build_object(
    'is_admin', false,
    'is_expired', v_is_expired,
    'first_accessed_at', v_first_accessed,
    'expires_at', v_expires,
    'days_remaining', v_days_left,
    'status', CASE WHEN v_is_expired THEN 'expired' ELSE 'active' END
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
