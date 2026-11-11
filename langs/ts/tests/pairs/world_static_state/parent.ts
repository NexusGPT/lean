// A step that tells the signed-in session's owner how many items it synced, unless no one is signed in
import { Session } from "./session";

export function sync(items: string[]): number {
  const session = Session.current() as any;
  if (!session.token) return 0;
  session.owner.notify(items.length);
  return items.length;
}
