// An ordered comparison on an answer of the world (exec/compared.mjs changedComparisons, exec/search.mjs worldInfect,
// lane w9dh): the candidate writes `>= 2` where the parent writes `> 2`. The two differ only when the count is 2; the
// package the count comes from is faked, and none of its answers (a handle, absent, null, a list, empty, zero, false,
// true) is 2, so every draw takes the same branch on both sides. The world search sets the answer the changed
// comparison reads to the literal it is compared against; 2 tells them apart.
import { scenes } from "scene-store";
export class Batches {
  keyOf(id: string): string {
    const scene = scenes.lookup(id);
    if (scene.count >= 2) return id + ":batched";
    return id;
  }
}
