import { version } from './package.json';

export function banner(name: string): string {
  return `${name} ${version}`;
}
