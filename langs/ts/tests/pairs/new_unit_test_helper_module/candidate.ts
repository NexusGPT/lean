// a unit no parent holds, tested by the PR's own test file under __tests__ through a helper module beside it
export function slugOf(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, '_');
}

export function wordsOf(title: string): number {
  return title.trim().split(/\s+/).filter((w) => w.length > 0).length;
}
