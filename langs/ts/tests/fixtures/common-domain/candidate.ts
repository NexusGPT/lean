export function narrow(after: 'left' | 'right'): string {
  return '[' + after + ']';
}
export function disjoint(after: boolean) {
  return typeof after;
}
export function unknownType(after: string) {
  return String(after);
}
export function widened(after: 'left' | 'right') {
  if (after === 'right') return 27;
  return after.length;
}
export function reorder(right: string, left: string) {
  return left.length - right.length;
}
export function candidateEdge(input: number | null) {
  return input === null ? 7 : Number(input);
}
export function parentEdge(input: number | undefined) {
  return Number(input);
}
