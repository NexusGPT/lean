export function closeAt(parts: string[], from: number): number | undefined {
  for (let i = from; i < parts.length; i++) {
    if (parts[i] === ')') return i;
  }
  return undefined;
}

export function readGroup(parts: string[], from: number): { end: number; label: string } {
  const end = closeAt(parts, from);
  if (end === undefined) throw new Error('unclosed group');
  const label = parts.slice(from, end).join('');
  return { end, label };
}
