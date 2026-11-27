export function kindOf(body: string): string {
  return typeof JSON.parse(body);
}
export function siteKind(site: { body: string }): string {
  return kindOf(site.body);
}
