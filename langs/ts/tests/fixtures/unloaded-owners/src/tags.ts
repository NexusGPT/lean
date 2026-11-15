// a package's binding read as a value, in a function of a file no load evaluates
import { DEFAULT_TAG } from 'tag-kit';

export function tagOf(host: string): string {
  const t = DEFAULT_TAG;
  return host.startsWith('#') ? host.slice(1) : t;
}
