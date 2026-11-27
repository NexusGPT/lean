export function label(cfg: { body: string; tag: string }): string {
  const v = JSON.parse(cfg.body);
  return typeof v + ':new:' + cfg.tag.length;
}
