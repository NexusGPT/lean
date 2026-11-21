import { readSetting } from "settings-source";
export function endpoint(path: string): string {
  const base = new URL(String(readSetting("endpoint")));
  return `${base.host}/${path}`;
}
