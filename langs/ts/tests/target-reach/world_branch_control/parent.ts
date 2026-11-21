import { readMode } from "mode-source";
const TOKEN = { mode: "strict" };
export function label(x: number): string {
  if (readMode() === TOKEN) {
    return "s" + x;
  }
  return "n" + x;
}
