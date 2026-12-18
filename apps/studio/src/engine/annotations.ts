// The owner's notes on a take: one note per moment, kept per take, persisted
// locally and exportable so a trial's lessons survive the session and the
// agent can read them back. A stored payload is self-describing or refused -
// never silently dropped.

export type Annotation = {
  id: string;
  take: string;
  t: number;
  label: string;
  note: string;
  created: string;
};

export class NotesError extends Error {
  constructor(why: string) {
    super(`mv-notes refused: ${why}`);
    this.name = "NotesError";
  }
}

const isStr = (v: unknown): v is string => typeof v === "string" && v.length > 0;

export const notesKey = (take: string): string => `mv-notes:${take}`;

export function parseAnnotations(raw: string): Annotation[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new NotesError("payload is not JSON");
  }
  if (!Array.isArray(data)) throw new NotesError("payload is not an array of notes");
  return data.map((row, i) => {
    const at = `annotations[${i}]`;
    if (typeof row !== "object" || row === null) throw new NotesError(`${at} is not an object`);
    const r = row as Record<string, unknown>;
    for (const field of ["id", "take", "label", "note", "created"] as const) {
      if (!isStr(r[field])) throw new NotesError(`${at}.${field} is missing or not a string`);
    }
    if (typeof r.t !== "number" || !Number.isFinite(r.t)) {
      throw new NotesError(`${at}.t is missing or not a finite number`);
    }
    return { id: r.id, take: r.take, t: r.t, label: r.label, note: r.note, created: r.created } as Annotation;
  });
}

export const serializeAnnotations = (list: Annotation[]): string => JSON.stringify(list, null, 2);

export function addAnnotation(
  list: Annotation[],
  input: { take: string; t: number; label: string; note: string },
  stamp: { id: string; now: string },
): Annotation[] {
  const next: Annotation = { id: stamp.id, take: input.take, t: input.t, label: input.label, note: input.note, created: stamp.now };
  return [...list, next].sort((a, b) => a.t - b.t);
}

export function updateAnnotation(list: Annotation[], id: string, patch: { label?: string; note?: string }): Annotation[] {
  return list.map((n) => (n.id === id ? { ...n, ...patch } : n));
}

export const removeAnnotation = (list: Annotation[], id: string): Annotation[] => list.filter((n) => n.id !== id);

export function loadAnnotations(store: Storage, take: string): Annotation[] {
  const raw = store.getItem(notesKey(take));
  return raw === null ? [] : parseAnnotations(raw);
}

export function saveAnnotations(store: Storage, take: string, list: Annotation[]): void {
  store.setItem(notesKey(take), serializeAnnotations(list));
}
