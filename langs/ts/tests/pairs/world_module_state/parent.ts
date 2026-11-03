// A step that announces a message to the owner of the scope the program entered, unless that scope is closed
import { current } from "./context";

export function announce(message: string): boolean {
  const scope = current as any;
  if (scope.closed) return false;
  scope.owner.notify(message);
  return true;
}
