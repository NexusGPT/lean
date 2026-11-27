export function statusHost(site: { base: string }): string {
  return new URL(site.base + '/status').host;
}
