// a value's transfer form: a Date by its ISO text, '' for an invalid one. `value` is narrowed from unknown, so its
// getTime may be an own property returning anything (a string: isNaN('x') is true, Number.isNaN('x') false)
export function transferForm(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return { isDate: true, iso: Number.isNaN(value.getTime()) ? '' : value.toISOString() };
  return (value as { toJSON?: () => unknown }).toJSON?.() ?? value;
}
