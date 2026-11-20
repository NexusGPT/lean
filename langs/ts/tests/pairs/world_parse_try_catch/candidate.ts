// (lane m-hard-ask-next-gates, near case) world_parse_try_catch
export async function use(api: any): Promise<number> {
  let url: URL;
  try { url = new URL(await api.base()); } catch { return 0; }
  return url.protocol.length * 3;
}
