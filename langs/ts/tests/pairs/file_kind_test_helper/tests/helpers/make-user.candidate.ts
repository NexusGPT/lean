export const DEFAULT_ROLE = 'owner';

export function makeUser(name: string) {
  return { name, role: DEFAULT_ROLE };
}
