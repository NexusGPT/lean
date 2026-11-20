// (lane m-hard-ask-typeof-kind, red first) world_kind_row_shape
export async function use(api: any): Promise<number> {
  const rows = (await api.list()) ?? [];
  const kept = rows.flatMap((row: any) => (!row || typeof row !== 'object' || typeof row.id !== 'string' ? [] : [row]));
  if (kept.length === 0) return 0;
  return kept.length * 2;
}
