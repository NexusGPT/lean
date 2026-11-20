// (lane m-hard-ask-shape-gaps, red first) world_menu_kind_value
export async function use(api: any): Promise<number> {
  const body = (await api.fetch()).data;
  if (typeof body !== 'object' || body === null) return 0;
  return Object.keys(body).length * 3 + 1;
}
