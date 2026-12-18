-- Migración: Vincular curso alojado en Google Classroom
-- Fecha: 2026-12-15
-- Descripción: Agrega classroom_url opcional a la tabla courses para redirigir al alumno a Google Classroom

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS classroom_url TEXT;

COMMENT ON COLUMN public.courses.classroom_url IS 'URL opcional del curso alojado en Google Classroom (https://classroom.google.com/...)';
