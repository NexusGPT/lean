// (lane w9cs) a module that reads, while it loads, names no scope declares and the sandbox does not give: a build
// define (`__DEV__`), a host's own global (`chrome`), and a browser name Node lacks that the platform set answers
// (`Window`). Wherever the module loads, its host set the names: they are the world's, the fake `global:<name>`
// (or the platform's typed fake), set on the global object and the module evaluated again, as the pair path's loader
// does (exec/run.mjs loadDefining); before, `ASK(platform global): __DEV__ is not defined` and no unit of the file ran.
declare const __DEV__: boolean;
declare const chrome: { runtime: { id: string } };

const DEV = typeof __DEV__ !== 'undefined' && __DEV__;
const EXTENSION = chrome.runtime.id;
const IS_BROWSER = typeof Window !== 'undefined';

export function tag(message: string): string {
  const m = message.trim();
  if (m.length === 0) return DEV ? '[dev] (empty)' : '(empty)';
  return DEV ? `[dev] ${m}` : m;
}

export function key(part: string): string {
  return `${part.toLowerCase()}@${String(EXTENSION).length > 0 ? 'ext' : 'none'}`;
}

export function host(): string {
  return IS_BROWSER ? 'browser' : 'node';
}
