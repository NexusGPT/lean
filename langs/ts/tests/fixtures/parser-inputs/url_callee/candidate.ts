import {hostOf, siteHost} from './helper';
export function label(cfg: { base: string; tag: string }): string {
  const h = hostOf(cfg.base);
  return h + ':new:' + cfg.tag.length;
}
