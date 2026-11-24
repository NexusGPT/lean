export const items: number[] = [];
if (items.length > 100) {
  items.push(1 + 1);
}
export function count(): number {
  return items.length;
}
