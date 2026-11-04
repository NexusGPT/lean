// (lane w9cy, design/w9cy-environment-from-test-setup.md) a module of a package whose vitest config says
// `environment: 'jsdom'` reads `document` while it loads, as a browser module does: the repository's own tests run with
// a document, so the sandbox holds one (a host object of the kind, the world's fake `global:document`). Before, the
// load failed on both sides (`document is not defined`: ASK, nothing compared) and the new-unit path refused every
// unit of the file as ASK(platform global).
const TITLE: string = document.title;

export function heading(prefix: string): string {
  return prefix + '/' + TITLE;
}

export function sameHeading(prefix: string): string {
  return prefix + TITLE;
}
