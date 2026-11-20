// (lane m-hard-ask-typeof-kind, red first) world_kind_list_all
export async function use(api: any): Promise<number> {
  const data = await api.list();
  const rows = (Array.isArray(data) ? data : []).filter((row: any) => true);
  if (rows.length === 0) return 0;
  return rows.length * 3;
}
