// lane w9cw (design/w9cw-hunk-witnesses.md): two hunks, the first a changed request every input makes, the second a changed
// value the world masks (the cache the world answers always has the entry): the second needs the world search
import { log } from 'host-log';

// the entry of a key at a stage, in a cache the caller holds: built, named and added only when the cache counts seven of them (a count the world never answers by itself)
function entryOf(cache: any, stage: string, key: string, name: string | null): any {
  if (cache.count(stage, key) !== 7) return cache.get(stage, key);
  const entry = { key, name: name || 'anonymous' };
  cache.add(stage, entry);
  return entry;
}

// a registration is logged, then the entry made: the candidate logs at another level (hunk 1) and names the buffer
// entries instead of the others (hunk 2)
export function register(cache: any, type: string, stage: string, key: string, name: string | null = null): void {
  log.debug('register', stage);
  const label = name;
  entryOf(cache, stage, key, type !== 'buffer' ? null : label);
}
