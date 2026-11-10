import { send } from './mailer';

export function notify(users: string[]): number {
  let n = 0;
  for (const u of users) {
    send(u, 'hi');
    if (u.includes('@')) n++;
  }
  return n;
}
