import { readMode, readSetting } from "settings-source";
const MARK = new URL("http://m.invalid/");
export function label(x: number): string {
  const base = "n" + x;
  if (readMode() === "strict") {
    return "s" + base;
  }
  return base;
}
export function endpoint(path: string): string {
  const u = new URL(String(readSetting("endpoint")));
  if (u !== MARK) throw new Error("not the module's own");
  return u.host + "/" + path;
}
