// (lane m-hard-ask-next-gates, red first) world_next_conjunct
export async function use(api: any, want: { name: string; region: string; owner: string }): Promise<number> {
  const rows = await api.list();
  const hits = (Array.isArray(rows) ? rows : []).filter((r: any) => r && typeof r === 'object' && r.meta.name === want.name && r.place.region === want.region && r.owner.id === want.owner);
  if (hits.length === 0) return 0;
  return hits.length * 3;
}
