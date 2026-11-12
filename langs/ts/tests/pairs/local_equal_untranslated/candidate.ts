// a record's age text: the record's class name read through `.constructor` (outside lane A's subset: it reaches the
// prototype chain), the check on the stamp a compare of two numbers
export function ageText(raw: object, now: number, at: number): string {
  const kind = raw.constructor.name;
  if (at === now) return `${kind}: now`;
  return `${kind}: ${now - at}`;
}
