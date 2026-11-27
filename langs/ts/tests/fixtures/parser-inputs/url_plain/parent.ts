export function label(cfg: { base: string; tag: string }): string {
  return cfg.base.length + ':old:' + cfg.tag.length;
}
