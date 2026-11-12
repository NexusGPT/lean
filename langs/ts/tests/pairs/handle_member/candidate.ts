// The bytes a texture's rows take: a compressed texture says so by a flag its own class sets (`isCompressed`), a member
// the base type the function is handed does not declare
export interface Texture { width: number; format: number; dispose(): void }

export function rowBytes(texture: Texture): number {
  if ((texture as any).isCompressed === true) return texture.width * 3;
  return texture.width * 4;
}
