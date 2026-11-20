// (lane m-hard-ask-typeof-kind, red first) world_kind_list_shape
export async function use(api: any): Promise<number> {
  const data = await api.list();
  const rows = (Array.isArray(data) ? data : []).filter((row: any) => row && typeof row === 'object' && typeof row.id === 'string');
  if (rows.length === 0) return 0;
  return rows.length * 2;
}
