export type Callee = { type: string; name?: string };
export type Init = { type: string; callee?: Callee };
export type Decl = { type: string; init?: Init };
function runeOf(init: Init | undefined): string | null {
  if (!init || init.type !== "CallExpression") return null;
  const c = init.callee;
  if (!c || c.type !== "Identifier") return null;
  return c.name ?? null;
}
export function visit(node: Decl): string {
  const rune = runeOf(node.init);
  if (rune === "$props") {
    return "props" + "";
  }
  return "plain";
}
