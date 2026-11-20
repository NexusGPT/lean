// (lane m-hard-ask-shape-gaps, near case) world_reply_fetch_unread
export async function use(id: string): Promise<number> {
  await fetch('https://example.com/api/log', { method: 'POST', body: String(id.length) });
  return id.length * 2;
}
