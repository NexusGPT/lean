// (lane r3-replay) cut from the shape of a renderer's vertex-array cache (read on a real pull request): its entries are
// keyed by the geometry object itself, so only the same object the earlier call handed in finds its entry
export class VertexArrays {
  private entries = new Map<object, { count: number }>();
  acquire(geometry: object): void {
    const e = this.entries.get(geometry);
    if (e) e.count++;
    else this.entries.set(geometry, { count: 1 });
  }
  release(geometry: object): boolean {
    const e = this.entries.get(geometry);
    if (e === undefined) return false;
    e.count--;
    if (e.count === 0) {
      this.entries.delete(geometry);
      return true;
    }
    return false;
  }
}
