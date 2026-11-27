export function statusHost(site: { base: string }): string {
  return new URL('/status', site.base).host;
}
