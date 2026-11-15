import { roleAt } from './factory';

export function makeUser(name: string): { name: string; admin: boolean } {
  return { name, admin: false };
}

export function makeAdmin(name: string, rank: number): { name: string; admin: boolean; role: string } {
  if (!name) throw new Error('a name is required');
  return { ...makeUser(name), admin: true, role: roleAt(rank) };
}
