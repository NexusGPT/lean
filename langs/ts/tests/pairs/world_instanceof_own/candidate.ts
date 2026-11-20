// (lane m-hard-ask-shape-gaps, near case) world_instanceof_own
class Packet { size = 0; bump(): number { return this.size + 1; } }
export async function use(api: any): Promise<number> {
  const p = (await api.next()).packet;
  if (!(p instanceof Packet)) return 0;
  return 2 * 3;
}
