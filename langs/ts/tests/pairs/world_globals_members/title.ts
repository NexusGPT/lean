// a module constant the load sets from a member of a platform object (`document.title: string`)
const BASE = document.title;

export function label(page: string): string {
  return BASE ? `${page} | ${BASE}` : page;
}
