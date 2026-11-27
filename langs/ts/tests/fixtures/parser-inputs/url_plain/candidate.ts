export function label(cfg: { base: string; tag: string }): string {
  return cfg.base.length + ':new:' + cfg.tag.length;
}
