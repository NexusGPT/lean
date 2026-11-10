export const DEFAULT_ROLE = 'member';

export function makeUser(name: string) {
  return { name, role: DEFAULT_ROLE };
}
