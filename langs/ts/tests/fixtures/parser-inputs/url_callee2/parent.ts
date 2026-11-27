import {hostOf, siteHost} from './helper';
export function label(cfg: { site: { base: string }; tag: string }): string {
  const h = siteHost(cfg.site);
  return h + ':old:' + cfg.tag.length;
}
