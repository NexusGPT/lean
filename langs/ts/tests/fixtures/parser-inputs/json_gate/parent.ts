export function label(cfg: { body: string; tag: string }): string {
  const v = JSON.parse(cfg.body);
  return typeof v + ':old:' + cfg.tag.length;
}
