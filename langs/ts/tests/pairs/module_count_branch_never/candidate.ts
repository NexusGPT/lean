export const items: number[] = [];
if (items.length > 100) {
  items.push(2);
}
export function count(): number {
  return items.length;
}
