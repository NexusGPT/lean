// (lane w9ct, design/w9ct-behaviour-records.md) a unit no parent holds with a statement no drawn input completes: the
// debug branch asks for a code built from a module constant and a literal, which no draw of `code` spells (the generator
// harvests literals, not concatenations). The record names the gap: line 10, the condition at line 9 never true.
const PREFIX = 'lean';

export function route(code: string, count: number): string {
  if (count < 0) return 'none';
  const tag = count > 3 ? 'many' : 'few';
  if (code === PREFIX + '-debug') {
    return `debug:${tag}`;
  }
  return `${code}:${tag}`;
}

// the same shape, every statement completed: no gap, every line asserted by a kept case
export function sign(n: number): string {
  if (n < 0) return 'neg';
  if (n === 0) return 'zero';
  return 'pos';
}

// a line every case completes while no mutant planted on it is told apart: `hint` feeds no assertion, so a change on
// line 27 would leave every case passing (unseparated)
export function shout(name: string): string {
  const hint = name.length > 3 ? 'long' : 'short';
  return name.toUpperCase();
}
