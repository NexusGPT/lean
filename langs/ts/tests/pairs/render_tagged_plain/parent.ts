// (lane m-merge-lean-render-whole, red first) render_tagged_plain: an object whose tag is only its own label
export function labelled(n: number): object {
  return { [Symbol.toStringTag]: "Box", v: n };
}
// refactor: the platform's JSON namespace, held through a local name
export function codec(n: number): object {
  return { codec: JSON, n };
}
