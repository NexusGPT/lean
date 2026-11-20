// (lane m-hard-ask-typeof-kind, red first) world_kind_negated_return
export async function use(api: any): Promise<number> {
  const row = await api.get();
  if (typeof row !== 'object' || row === null) return 0;
  if (typeof row.id !== 'string') return 1;
  return row.id.length * 2;
}
