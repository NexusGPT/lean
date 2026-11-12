// What a host value becomes for a sandbox: the values JSON would flatten travel as tagged records
export function wrapForGuest(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return { __isDate: true, iso: value.toISOString() };
  if (value instanceof Map) return { __isMap: true, entries: [...value.entries()] };
  if (value instanceof Set) return { __isSet: true, values: [...value] };
  return value;
}
