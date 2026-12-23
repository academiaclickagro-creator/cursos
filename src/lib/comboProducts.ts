export type AgendaProductId = 'agenda_digital' | 'agenda_fisica';

export interface AgendaProductOption {
  id: AgendaProductId;
  title: string;
  shortLabel: string;
  description: string;
}

export const AGENDA_PRODUCT_OPTIONS: AgendaProductOption[] = [
  {
    id: 'agenda_digital',
    title: 'Agenda AGRO 2027 — Edición Digital',
    shortLabel: 'Agenda AGRO 2027 Digital',
    description: 'Versión digital interactiva en PDF enviada automáticamente a tu email.',
  },
  {
    id: 'agenda_fisica',
    title: 'Agenda AGRO 2027 — Edición Física Impresa',
    shortLabel: 'Agenda AGRO 2027 Física Impresa',
    description: 'Ejemplar físico impreso con envío a domicilio en todo el país.',
  },
];

const AGENDA_ID_SET = new Set<string>(AGENDA_PRODUCT_OPTIONS.map((a) => a.id));

export function isAgendaProductId(id: string): id is AgendaProductId {
  return AGENDA_ID_SET.has(id);
}

export function getAgendaProductOption(id: string): AgendaProductOption | undefined {
  return AGENDA_PRODUCT_OPTIONS.find((a) => a.id === id);
}

export function normalizeSelectableAgendas(input: unknown): AgendaProductId[] {
  if (!Array.isArray(input)) return [];
  const unique = new Set<AgendaProductId>();
  for (const item of input) {
    const clean = String(item || '').trim();
    if (isAgendaProductId(clean)) {
      unique.add(clean);
    }
  }
  return Array.from(unique);
}

export function splitSelectedProductIds(input: unknown): {
  courseIds: string[];
  agendaIds: AgendaProductId[];
  allIds: string[];
} {
  if (!Array.isArray(input)) {
    return { courseIds: [], agendaIds: [], allIds: [] };
  }
  const courseIds: string[] = [];
  const agendaIds: AgendaProductId[] = [];
  const seen = new Set<string>();

  for (const raw of input) {
    const id = String(raw || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    if (isAgendaProductId(id)) {
      agendaIds.push(id);
    } else {
      courseIds.push(id);
    }
  }

  return {
    courseIds,
    agendaIds,
    allIds: [...courseIds, ...agendaIds],
  };
}
