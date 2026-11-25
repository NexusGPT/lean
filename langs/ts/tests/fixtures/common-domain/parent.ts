export function narrow(before: string): string {
  return '[' + before + ']';
}
export function disjoint(before: number) {
  return typeof before;
}
export function unknownType<T>(before: T) {
  return String(before);
}
export function widened(before: 'left') {
  return before.length;
}
export function reorder(left: string, right: string) {
  return left.length - right.length;
}
