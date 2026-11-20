// (lane m-hard-ask-shape-gaps, red first) world_ctor_builtin
export async function use(api: any): Promise<number> {
  const array = (await api.buffer()).array;
  if (array.constructor !== Uint16Array && array.constructor !== Uint8Array) return 0;
  return array.length * 3 + 1;
}
