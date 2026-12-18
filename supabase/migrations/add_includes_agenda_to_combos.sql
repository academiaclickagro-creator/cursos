-- Migración: Regalo opcional de Agenda AGRO 2027 Digital en Combos
-- Fecha: 2026-12-16
-- Descripción: Agrega includes_agenda_digital a combos para enviar sin cargo la Agenda Agro 2027 Digital al email del alumno

ALTER TABLE public.combos
  ADD COLUMN IF NOT EXISTS includes_agenda_digital BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.combos.includes_agenda_digital IS 'Si es true, al comprar el combo se envía sin cargo la edición digital de Agenda Agro 2027 al email del alumno';
