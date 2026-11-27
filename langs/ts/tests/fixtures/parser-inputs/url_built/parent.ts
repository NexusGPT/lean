import {statusHost} from './helper';
export function label(cfg: { site: { base: string }; tag: string }): string {
  const h = statusHost(cfg.site);
  return h + ':old:' + cfg.tag.length;
}
