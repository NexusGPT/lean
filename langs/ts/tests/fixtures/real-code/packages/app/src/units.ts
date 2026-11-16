// (lane r3-jsown) one new unit per form: each calls the repository's own JavaScript, which lean faked before
import { scale } from '@fx/plain';
import { render } from '@fx/bare/server';
import { code } from '#lib/thing';

export function viaPlain(x: number): string {
  return scale(x) === 9 ? 'nine' : 'other';
}
export function viaBare(s: string): string {
  return render(s) === '<a>' ? 'tag a' : 'other';
}
export function viaDecl(s: string): string {
  return code(s) === 2 ? 'two' : 'other';
}
