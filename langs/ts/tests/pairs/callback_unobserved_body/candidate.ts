export function prepare(read: () => { sample(): string }) {
  const answer: unknown = "ready";
  return (): unknown => { const unused = read().sample; return answer; };
}
