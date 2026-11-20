// (lane m-hard-ask-shape-gaps, red first) world_instanceof_builtin
export async function use(api: any): Promise<number> {
  const bytes = (await api.read()).bytes;
  if (!(bytes instanceof Uint8Array)) return 0;
  return bytes.byteLength * 2 + 1;
}
