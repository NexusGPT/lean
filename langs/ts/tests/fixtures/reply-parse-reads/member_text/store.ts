// a client whose reply carries a JSON-encoded text in one member: the text is parsed again before use
export async function loadLayout(base: string): Promise<{ panes?: Record<string, number> } | undefined> {
  const res = await fetch(new URL('/v3/layout', base).toString());
  const body: any = await res.json();
  if (!body || !body.ok) throw new Error(`layout refused: ${body?.why ?? 'none'}`);
  const entry = body.entry;
  if (!entry) throw new Error('layout reply without entry');
  if (!entry.active) return undefined;
  const decoded = JSON.parse(entry.encoded);
  return decoded;
}
