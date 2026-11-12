import { MAX_OUTPUT, clip } from '../shared/limits';

export function show(text: string): string {
  return clip(text, MAX_OUTPUT);
}

export function preview(text: string): string {
  return clip(text.trim(), Math.min(80, MAX_OUTPUT));
}
