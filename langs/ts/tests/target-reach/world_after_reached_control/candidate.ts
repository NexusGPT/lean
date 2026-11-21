import { readMode } from "mode-source";
const TOKEN = { mode: "strict" };
export function label(x: number): string {
  const base = `n${x}`;
  if (readMode() === TOKEN) {
    return `s${base}`;
  }
  return base;
}
