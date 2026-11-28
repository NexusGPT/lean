import type { Scanner } from './scanner';
import { closeOf, readGroup } from './spans';

export function readTag(s: Scanner): { kind: string; end: number } | null {
  const start = s.pos;
  if (!s.peekWord()) return null;
  let node: { end: number; label: string };
  try {
    node = readGroup(s.text, start);
  } catch (err) {
    if (!s.lenient) throw err;
    const end = closeOf(s.text, start);
    if (end === undefined) throw err;
    node = { end, label: s.text.startsWith('wide', start) ? 'wide' : 'narrow' };
  }
  s.pos = node.end;
  s.skipSpaces();
  s.expect(')', true);
  return { kind: node.label, end: node.end };
}
