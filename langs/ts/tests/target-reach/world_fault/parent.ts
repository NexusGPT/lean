import { lookup } from "dict-source";
export function translate(words: string[]): string {
  const out: string[] = [];
  for (let i = 0; i < 80; i++) out.push(String(lookup("w" + i)));
  return out.length + "|" + words.length;
}
