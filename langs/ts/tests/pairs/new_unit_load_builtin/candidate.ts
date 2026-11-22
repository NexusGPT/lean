// a new module that reads the host's home folder once, when it loads, into a constant; the unit builds a path from it
import { homedir } from "node:os";
const HOME = homedir();
export function configPath(name: string): string {
  if (!name) return HOME;
  return HOME + "/.config/" + name;
}
