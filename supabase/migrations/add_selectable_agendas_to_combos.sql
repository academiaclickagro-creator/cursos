-- Migración: Productos elegibles (cursos o agendas) en Combos Flexibles
-- Fecha: 2026-12-23
-- Descripción: Agrega selectable_agendas a public.combos para habilitar la elección entre cursos y/o agendas (digital o física) al precio promocionado

ALTER TABLE public.combos
  ADD COLUMN IF NOT EXISTS selectable_agendas TEXT[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN public.combos.selectable_agendas IS 'Agendas habilitadas como opción elegible en un combo flexible (ej: agenda_digital, agenda_fisica)';
