// (lane m-merge-lean-render-whole, red first) render_tagged_plain: an object whose tag is only its own label
export function labelled(n: number): object {
  return { [Symbol.toStringTag]: "Box", v: n + 1 };
}
// refactor: the platform's JSON namespace, held through a local name
export function codec(n: number): object {
  const c = JSON;
  return { codec: c, n };
}
