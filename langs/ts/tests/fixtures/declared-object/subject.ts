const slot = 'ready';
export function finish(value: object): void {
  (value as Record<string, unknown>)[slot] = true;
}

export function constrained(value: { required: string }): string {
  return value.required;
}
