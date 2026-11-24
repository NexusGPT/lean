export const items: number[] = [];
items.push(1 + 1);

export function count(): number {
  return items.length;
}

export function common(s: string): number {
  return Number("1") + Number(s.length);
}
