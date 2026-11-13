// lane hs-load-rest2: an async unit whose continuation loops on a value of the world (an untyped row's interval)
export interface Repo { find(id: string): Promise<any[]>; }

export async function inWindow(repo: Repo, id: string): Promise<number> {
  const windows = await repo.find(id);
  const now = new Date();
  let hits = 0;
  for (const w of windows) {
    if (!w.active) continue;
    const start = new Date(w.start), end = new Date(w.end);
    const repeat = w.repeat || 0;
    if (start <= now && end >= now) { hits += 1; continue; }
    while (start < now && repeat !== 0) {
      start.setTime(start.getTime() + repeat); end.setTime(end.getTime() + repeat);
      if (start <= now && end >= now) { hits += 1; break; }
    }
  }
  return windows.length >= 2 ? hits : -hits;
}
