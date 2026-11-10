// The source each failed entry came from: an entry that carries an error and a link to its source reads the source the
// link names, its first source when the link names none
export interface Entry { error?: unknown; link?: unknown }

export function sourcesOf(entries: Entry[], sources: string[] | null): string[] {
  const out: string[] = [];
  for (const e of entries) {
    if (!e.error) continue;
    const link = e.link && typeof e.link === 'object' ? (e.link as { at?: number }) : undefined;
    if (sources === null || link === undefined) {
      out.push('unlinked');
      continue;
    }
    const at = link.at || 0;
    out.push(sources[at] ?? 'missing');
  }
  return out;
}
