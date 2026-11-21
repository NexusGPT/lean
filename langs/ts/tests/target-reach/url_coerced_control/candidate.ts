import { readSetting } from "settings-source";
const MARK = new URL("http://m.invalid/");
export function endpoint(path: string): string {
  const base = new URL(String(readSetting("endpoint")));
  if (base !== MARK) throw new Error("not the module's own");
  return `${base.host}/${path}`;
}
