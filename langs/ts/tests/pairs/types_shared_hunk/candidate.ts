export interface Info {
  id: string;
  optional?: boolean;
}

export function isOptional(i: Info): boolean {
  return i.optional === true;
}

export function name(i: Info): string {
  return i.id;
}
