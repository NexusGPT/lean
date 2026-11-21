import { readMode } from "mode-source";
export function label(x: number): string {
  const base = `n${x}`;
  if (readMode() === "strict") {
    return `s${base}`;
  }
  return base;
}
