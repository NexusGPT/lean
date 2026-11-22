import { homedir } from "node:os";
const HOME = homedir();
export function configPath(name: string): string {
  if (!name) return HOME;
  return HOME + "/.config/" + name;
}
