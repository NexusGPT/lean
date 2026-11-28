export function closeOf(text: string, from: number): number | undefined {
  let depth = 1;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === '(') depth++;
    else if (c === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return undefined;
}

export function readGroup(text: string, from: number): { end: number; label: string } {
  const end = closeOf(text, from);
  if (end === undefined) throw new Error('unclosed group');
  const label = text.slice(from, end);
  if (!/^[a-z]+$/.test(label)) throw new Error('bad label');
  return { end, label };
}
