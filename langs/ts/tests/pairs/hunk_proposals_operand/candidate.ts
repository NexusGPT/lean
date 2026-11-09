// lane hs-proposal-reach (design/hs-proposal-reach.md): a changed default whose value reaches the world only past a guard
export interface Texture { id: number; width: number }
export interface Target { cached: boolean; samples: number; width: number }
export interface Store { find(level: number): Texture | undefined }
// the store's texture of a wide target at a level, when the target is cached
export function textureOf(target: Target, store: Store, level = 1) {
  if (!(target.width > 3 * target.samples && target.samples > 1)) return -2;
  const t = target.cached && store.find(level);
  return t ? t.width : -1;
}
