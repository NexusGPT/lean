// (lane w9cy, design/w9cy-environment-from-test-setup.md) a module of a package whose vitest config says
// `environment: 'jsdom'` and `globals: true` reads, while it loads, a host object of the browser that Node also holds a
// name for (`navigator`: lane w9co's platform set leaves it to the sandbox, which has none) and calls a global of the
// runner's API (`beforeEach`), as a test helper module does. The repository's own tests run with both, so the sandbox
// holds them: the environment's fakes, read on demand. Before, the load failed on both sides (`navigator is not
// defined`: ASK, nothing compared) and the new-unit path refused every unit of the file as ASK(platform global).
const LANG: string = navigator.language;
beforeEach(() => { /* the runner's hook, declared by the config */ });

export function heading(prefix: string): string {
  return prefix + ':' + LANG;
}

export function sameHeading(prefix: string): string {
  return prefix + LANG;
}
