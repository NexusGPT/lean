import { version } from './package.json';

export function banner(name: string): string {
  return `${name} ${version}`;
}

export function major(): number {
  return Number(version.split('.')[0]);
}
