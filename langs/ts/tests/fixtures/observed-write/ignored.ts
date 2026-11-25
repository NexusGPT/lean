const actual = { value: 0 };
const copy = { ...actual };
export function write(input: { value: number }): void { copy.value = input.value; }
export function read() { return actual; }
