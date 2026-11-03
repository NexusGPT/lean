// (lane w9be) a module-private merge of two lists of records by id, the earlier list first, a record of the later list kept
// only when its id is new; an exported builder is its one caller (the shape of a helper a PR adds beside its user)
type Note = { id: string; text: string };
function mergeNotes(known: Note[] | undefined, extra: Note[]): Note[] {
  const out = [...(known ?? [])];
  const seen = new Set(out.map((n) => n.id));
  for (const n of extra) {
    if (!seen.has(n.id)) out.push(n);
  }
  return out;
}
export function buildPrompt(history: Note[] | undefined, pending: Note[]): string {
  const notes = mergeNotes(history, pending);
  return notes.map((n) => `${n.id}: ${n.text}`).join('\n');
}
