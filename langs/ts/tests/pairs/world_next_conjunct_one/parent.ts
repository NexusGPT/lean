// (lane m-hard-ask-next-gates, near case) world_next_conjunct_one
export async function use(api: any, want: { name: string }): Promise<number> {
  const rows = await api.list();
  const hits = (Array.isArray(rows) ? rows : []).filter((r: any) => r && typeof r === 'object' && r.meta.name === want.name);
  if (hits.length === 0) return 0;
  return hits.length * 2;
}
