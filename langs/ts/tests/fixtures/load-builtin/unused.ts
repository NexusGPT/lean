import { homedir } from "node:os";
const HOME = homedir();
export function greet(name: string): string {
  return "hi " + name;
}
export const home = () => HOME;
