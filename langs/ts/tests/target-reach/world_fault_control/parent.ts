import { lookup } from "dict-source";
const TOKEN = { ok: true };
export function translate(words: string[]): string {
  if (lookup("w0") !== TOKEN) throw new Error("no dictionary");
  return "n|" + words.length;
}
