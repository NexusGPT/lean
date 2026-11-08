// (lane hs-test-environment, design/hs-test-environment.md) a module of a jest package (its default environment: node)
// whose own test beside it (candidate.test.ts) states the jsdom environment in its jest docblock: jest picks the
// environment per test file, so the repository runs the module under jsdom. It reads the document.
export function titleOr(fallback: string): string {
  const t = document.title;
  return t ? `${t} | ${fallback}` : fallback;
}
