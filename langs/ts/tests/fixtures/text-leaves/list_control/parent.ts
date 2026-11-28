import type { Scanner } from './scanner';
import { readGroup } from './spans';

export function readTag(s: Scanner): { kind: string; end: number } | null {
  const start = s.pos;
  if (!s.peekWord()) return null;
  const node = readGroup(s.parts, start);
  s.pos = node.end;
  s.skipSpaces();
  s.expect(')', true);
  return { kind: node.label, end: node.end };
}
