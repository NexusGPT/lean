// (lane m-hard-ask-next-gates, near case) world_next_conjunct_world
export async function use(api: any, want: { name: string }): Promise<number> {
  const rows = await api.list();
  const cur = await api.current();
  const hits = (Array.isArray(rows) ? rows : []).filter((r: any) => r && typeof r === 'object' && r.meta.name === want.name && r.owner.id === cur.id);
  if (hits.length === 0) return 0;
  return hits.length * 2;
}
