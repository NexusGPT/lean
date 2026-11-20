// (lane m-hard-ask-shape-gaps, near case) world_reply_fetch_top
export async function use(id: string): Promise<number> {
  const res = await fetch(`https://example.com/api/items/${id.length}`);
  if (!res.ok) return 0;
  return id.length * 3 + 1;
}
