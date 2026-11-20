// (lane m-hard-ask-shape-gaps, near case) world_ctor_input
export function use(attr: any): number {
  const array = attr.array;
  if (array.constructor !== Uint16Array && array.constructor !== Uint8Array) return 0;
  return array.length * 2 + 1;
}
