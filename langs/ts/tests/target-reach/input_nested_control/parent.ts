export type Init = { type: string };
export type Decl = { type: string; init?: Init };
const MARK: Init = { type: "CallExpression" };
export function visit(node: Decl): string {
  if (node.init === MARK) {
    return "props" + "";
  }
  return "plain";
}
