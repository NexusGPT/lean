// (lane m-hard-ask-typeof-kind, red first) world_kind_declared_near
type Row = { id: string; n: number };
export async function use(api: { list(): Promise<Row[]> }): Promise<number> {
  const rows = (await api.list()) ?? [];
  const kept = rows.filter((row) => row && typeof row === 'object' && typeof row.id === 'string');
  if (kept.length === 0) return 0;
  return kept.length * 3;
}
