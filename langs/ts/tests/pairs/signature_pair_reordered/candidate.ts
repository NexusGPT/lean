// the parent declares (count, label); the candidate reorders them and adds an optional note: the body is the same. A
// caller cannot keep its calls (another type at each position), so the parent's arguments are read by name
export function tag(label: string, count: number, note?: string): string {
  if (count < 0) return '';
  return label.repeat(2) + count;
}
