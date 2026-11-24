export const items: number[] = [];
items.push(2);

export function count(): number {
  return items.length;
}

export function common(s: string): number {
  return Number(s.length) + Number("1");
}
