// An uploader writes a texture's levels out. Only a compressed texture (a subclass another module declares, with the
// flag) has levels to write; the parameter's declared type is the base one, which does not declare the flag
export interface Texture { width: number; height: number; levels: number[] }

export function upload(tex: Texture): number[] {
  if (tex.width === 0 || tex.height === 0) throw new Error('empty texture');
  const out: number[] = [tex.width * tex.height];
  if ((tex as any).isCompressed) {
    for (let i = 0; i <= tex.levels.length; i++) out.push(tex.levels[i] * 2);
  }
  return out;
}
