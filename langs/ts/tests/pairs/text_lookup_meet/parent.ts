export function versionMajor(tag: string): number {
  const at = tag.indexOf("@");
  if (at === -1) throw new Error(`no version: ${tag}`);
  const dot = tag.indexOf(".", at + 1);
  if (dot === -1) throw new Error(`no minor: ${tag}`);
  return parseInt(tag.slice(at + 1, dot), 10);
}
