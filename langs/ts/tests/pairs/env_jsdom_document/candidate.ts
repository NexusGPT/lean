// (lane w9cy, design/w9cy-environment-from-test-setup.md) a module of a package whose vitest config says
// `environment: 'jsdom'` and `globals: true` reads, while it loads, a host object of the browser that Node also holds a
// name for (`navigator`: since lane hs-world-globals a platform object under a browser kind, platform.mjs engineObject;
// its string member answered by the typed fake) and calls a global of the runner's API (`beforeEach`), as a test
// helper module does. The repository's own tests run with both, so the sandbox holds them: the platform's typed object
// and the environment's fake, read on demand. Before, the load failed on both sides (`navigator is not
// defined`: ASK, nothing compared) and the new-unit path refused every unit of the file as ASK(platform global).
const LANG: string = navigator.language;
beforeEach(() => { /* the runner's hook, declared by the config */ });

export function heading(prefix: string): string {
  return prefix + '/' + LANG;
}

export function sameHeading(prefix: string): string {
  return prefix + LANG;
}
