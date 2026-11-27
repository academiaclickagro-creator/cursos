-- Migración: Tipo de certificación por curso
-- Fecha: 2026-11-27
-- Opciones: 'clickagro' (solo Academia Click Agro) | 'clickagro_unlz' (Academia Click Agro + UNLZ)

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS certification_type TEXT NOT NULL DEFAULT 'clickagro'
    CHECK (certification_type IN ('clickagro', 'clickagro_unlz'));

COMMENT ON COLUMN public.courses.certification_type IS 'Tipo de certificación: clickagro = solo Academia Click Agro | clickagro_unlz = Academia Click Agro + Universidad de Lomas de Zamora';
