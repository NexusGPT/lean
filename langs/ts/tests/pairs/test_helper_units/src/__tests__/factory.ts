export const ROLES = ['viewer', 'editor', 'owner'] as const;
export function roleAt(i: number): string {
  return ROLES[Math.abs(i) % ROLES.length];
}
