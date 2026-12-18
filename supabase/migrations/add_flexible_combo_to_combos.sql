-- Migración: Combos Flexibles (el alumno elige libremente N cursos al comprar)
-- Fecha: 2026-12-16
-- Descripción: Agrega is_flexible y max_selectable_courses a public.combos

ALTER TABLE public.combos
  ADD COLUMN IF NOT EXISTS is_flexible BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS max_selectable_courses INTEGER NOT NULL DEFAULT 2;

COMMENT ON COLUMN public.combos.is_flexible IS 'Si es true, el alumno elige libremente los cursos en el checkout entre todos los cursos publicados';
COMMENT ON COLUMN public.combos.max_selectable_courses IS 'Cantidad exacta de cursos que el alumno puede elegir en un combo flexible (por defecto 2)';
