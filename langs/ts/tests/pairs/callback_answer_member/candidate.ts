export function prepare(read: () => { sample(): string }) {
  return () => read().sample() === "ready";
}
