// (lane m-hard-ask-shape-gaps, red first) world_menu_undefined_eq
export async function use(api: any, want: string): Promise<number> {
  const s = (await api.state()).phase;
  if (s !== want) return 0;
  return want.length * 2;
}
