const SHA = /^[0-9a-f]{40}$/;
export function shortSha(x: string): string {
  if (!SHA.test(x)) throw new Error('not a commit id');
  return x.slice(0, 8);
}
