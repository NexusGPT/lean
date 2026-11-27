export function hostOf(base: string): string {
  return new URL(base).host;
}
export function siteHost(site: { base: string }): string {
  return hostOf(site.base);
}
