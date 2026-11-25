export function inspect(read: () => number, choice: 0 | 1 | 2 | 3) {
  read();
  if (choice === 0) return 11;
  return 0;
}
