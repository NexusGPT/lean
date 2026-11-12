import { MAX_OUTPUT, clip } from '../shared/limits';

export function show(text: string): string {
  return clip(text, MAX_OUTPUT);
}
