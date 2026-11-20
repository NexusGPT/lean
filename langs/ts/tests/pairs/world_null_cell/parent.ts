// (lane m-hard-ask-shape-gaps, near case) world_null_cell
let mode: string | null = null;
export function setMode(m: string): void { mode = m; }
export async function use(want: string): Promise<number> {
  if (mode !== want) return 0;
  return want.length * 2;
}
