import { readMode } from "mode-source";
export function label(x: number): string {
  if (readMode() === "strict") {
    return "s" + x;
  }
  return "n" + x;
}
