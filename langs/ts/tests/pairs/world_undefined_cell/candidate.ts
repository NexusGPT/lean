// (lane m-hard-ask-shape-gaps, red first) world_undefined_cell
let mode: string | undefined;
export function setMode(m: string): void { mode = m; }
export async function use(want: string): Promise<number> {
  if (mode !== want) return 0;
  return want.length * 3;
}
