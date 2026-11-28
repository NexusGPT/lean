export function rootLength(path: string): number {
  const c = path.charCodeAt(0);
  if (c === 47 || c === 92) return path.charCodeAt(1) === c ? 2 : 1;
  return path.charCodeAt(1) === 58 ? 2 : 0;
}
export function parts(path: string): string[] {
  const root = path.substring(0, rootLength(path)), rest = path.substring(root.length).split("/");
  const out: string[] = [];
  for (const p of rest) { if (p === "..") out.pop(); else if (p && p !== ".") out.push(p); }
  return [root, ...out];
}
export function normalize(name: string, cwd: string, lower: boolean): string {
  const full = rootLength(name) ? name : cwd + "/" + name;
  const [root, ...rest] = parts(full.indexOf("\\") >= 0 ? full.replace(/\\/g, "/") : full);
  const out = root + rest.join("/");
  return lower ? out.toLowerCase() : out;
}
