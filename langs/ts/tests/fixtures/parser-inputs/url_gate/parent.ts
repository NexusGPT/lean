export function label(cfg: { base: string; tag: string }): string {
  const u = new URL(cfg.base);
  return u.host + ':old:' + cfg.tag.length;
}
