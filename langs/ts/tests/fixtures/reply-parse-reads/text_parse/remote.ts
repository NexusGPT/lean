// a client of an outside service: the reply body is a JSON text whose parse must hold a flag and a payload
export async function fetchPrefs(base: string): Promise<unknown> {
  const res = await fetch(new URL('/v2/prefs', base).toString());
  const text = await res.text();
  let body: any;
  try { body = JSON.parse(text); } catch { body = text; }
  if (typeof body === 'object' && body !== null && !body.ok) {
    throw new Error(`service refused: ${body.reason}`);
  }
  const inner = body?.result;
  if (!body || typeof inner === 'undefined') {
    throw new Error('malformed prefs reply');
  }
  return inner;
}
