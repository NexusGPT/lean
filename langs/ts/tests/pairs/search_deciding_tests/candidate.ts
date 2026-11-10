// The links of the failed entries of a run, each list's entries taken from the front of its queue: a failed entry
// links when its data holds a reference object, and is unknown when the run has no origins or the entry no reference
export interface Entry { id: number; failed?: boolean; json: Record<string, unknown> }

export function failedLinks(lists: Entry[][], origins: string[] | null): string[] {
  const out: string[] = [];
  for (let b = 0; b < lists.length; b++) {
    const items = lists[b]?.length ? lists[b] : [];
    while (items.length) {
      const item = items.shift();
      if (item === undefined || !item.failed) continue;
      const ref = item.json.ref && typeof item.json.ref === 'object' ? item.json.ref : undefined;
      if (origins === null || ref === undefined) {
        out.push('unknown');
        continue;
      }
      out.push(`linked:${item.id + 1}`);
    }
  }
  return out;
}
