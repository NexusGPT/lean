// (lane m-hard-ask-shape-gaps, near case) world_reply_fetch_status
export async function use(id: string): Promise<number> {
  const res = await fetch(`https://example.com/api/items/${id.length}`);
  if (res.status >= 500) return id.length * 2;
  return 0;
}
