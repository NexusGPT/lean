export const items: number[] = [];
if (Math.random() < 0.12) {
  items.push(1 + 1);
}
export function count(): number {
  return items.length;
}
