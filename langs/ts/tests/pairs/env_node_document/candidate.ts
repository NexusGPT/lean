// (lane w9co2, design/w9co2-platform-by-environment.md) a package whose vitest config states `environment: 'node'`: its
// tests run where no browser object exists, so `document` is absent in the sandbox as it is under Node. Code that probes
// for a browser takes its server branch on both sides; a read of document throws on both sides.
const isBrowser = typeof document !== 'undefined';

export function where(path: string): string {
  return isBrowser ? 'client/' + path : 'server:' + path;
}

export function heading(prefix: string): string {
  return prefix + '/' + document.title;
}

export function hostOf(url: string): string {
  if (typeof location === 'undefined') return new URL(url).host;
  return location.hostname;
}
