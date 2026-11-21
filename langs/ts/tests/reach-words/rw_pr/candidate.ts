import { readMode, readSetting } from "settings-source";
export function label(x: number): string {
  const base = `n${x}`;
  if (readMode() === "strict") {
    return `s${base}`;
  }
  return base;
}
export function endpoint(path: string): string {
  const u = new URL(String(readSetting("endpoint")));
  return `${u.host}/${path}`;
}
