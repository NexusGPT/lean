import {siteKind} from './helper';
export function label(cfg: { site: { body: string }; tag: string }): string {
  const k = siteKind(cfg.site);
  return k + ':new:' + cfg.tag.length;
}
