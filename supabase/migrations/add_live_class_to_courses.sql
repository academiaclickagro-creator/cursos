-- Migración: Agregar campos de Clase Virtual en Vivo a la tabla courses
-- Fecha: 2026-11-27
-- Descripción: Agrega live_at (fecha/hora de clase virtual) y zoom_link (enlace de Zoom)

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS live_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS zoom_link TEXT;

COMMENT ON COLUMN public.courses.live_at IS 'Fecha y hora de la clase virtual en vivo (opcional)';
COMMENT ON COLUMN public.courses.zoom_link IS 'Enlace de Zoom para la clase virtual en vivo (opcional)';
