export function shout(name: string, loud: boolean = true): string {
  if (name.length === 0) return '';
  return loud ? name.toUpperCase() : name;
}
