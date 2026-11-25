export function prepare(register: (fn: (value: { sample(): string }) => boolean) => () => void) {
  return register(value => value.sample() === "ready");
}
