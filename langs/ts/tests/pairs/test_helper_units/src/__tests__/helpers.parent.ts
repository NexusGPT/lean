import { roleAt } from './factory';

export function makeUser(name: string): { name: string; admin: boolean } {
  return { name, admin: false };
}
