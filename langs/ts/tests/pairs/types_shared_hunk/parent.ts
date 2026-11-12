export interface Info {
  id: string;
}

export function name(i: Info): string {
  return i.id;
}
