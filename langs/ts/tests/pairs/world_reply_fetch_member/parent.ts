// (lane m-hard-ask-shape-gaps, red first) world_reply_fetch_member
export async function use(id: string): Promise<number> {
  const res = await fetch(`https://example.com/api/items/${id.length}`);
  if (!res.ok) return 0;
  let body: any;
  try { body = await res.json(); } catch { return 1; }
  if (!body || !body.data || typeof body.data.name !== 'string') return 2;
  return 3 * 2;
}
