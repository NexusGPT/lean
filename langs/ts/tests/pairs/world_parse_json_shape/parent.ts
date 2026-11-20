// (lane m-hard-ask-next-gates, red first) world_parse_json_shape
export async function use(api: any): Promise<number> {
  let v: any;
  try { v = JSON.parse(await api.text()); } catch { return 0; }
  if (!v || typeof v.version !== 'string') return 1;
  return v.version.length * 2;
}
