// (lane hs-test-environment, design/hs-test-environment.md) a module of a package whose vitest config states
// `environment: 'node'` with a per-file rule mapping its `__tests__` folder to jsdom (`environmentMatchGlobs`): the
// module's test (__tests__/candidate.test.ts) runs under jsdom, the module's own path matches no rule. It reads the document.
export function titleOr(fallback: string): string {
  const t = document.title;
  return t ? `${t} | ${fallback}` : fallback;
}
