// (lane w9be) helpers no export names, each tested through the exported functions that call it
// a private merge of two record lists by id, the earlier list first; the exported builder is its one caller
type Entry = { id: string; body: string };
function mergeEntries(first: Entry[] | undefined, later: Entry[]): Entry[] {
  const merged = [...(first ?? [])];
  const ids = new Set(merged.map((e) => e.id));
  for (const e of later) {
    if (!ids.has(e.id)) merged.push(e);
  }
  return merged;
}
export function render(first: Entry[] | undefined, later: Entry[]): string {
  return mergeEntries(first, later).map((e) => `[${e.id}] ${e.body}`).join('\n');
}

// a slug helper two calls below its exported caller
function slug(s: string): string {
  const t = s.trim().replace(/\s+/g, '-');
  return t.toLowerCase();
}
function pathOf(section: string, page: string): string { return `${slug(section)}/${slug(page)}`; }
export function href(section: string, page: string): string { return `/${pathOf(section, page)}`; }

// a helper only a class member calls: tested through the member, on a receiver its constructor builds (lane w9bj)
function cents(n: number): number { return Math.round(n * 100); }
export class Price { constructor(readonly value: number) {} inCents(): number { return cents(this.value); } }
