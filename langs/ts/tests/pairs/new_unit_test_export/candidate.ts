// an unexported pure helper (lane w9dq): its only exported caller reaches it inside a catch that no drawn input enters
// (stringify then parse of numbers never throws), so no caller's call completes a statement of it
function pickEvery(xs: number[], k: number): number[] {
  const step = k >= 1 ? Math.floor(k) : 1; // a fraction or a non-number steps by one: the loop always ends
  const out: number[] = [];
  for (let i = 0; i < xs.length; i += step) out.push(xs[i]);
  return out;
}
export function readSample(xs: number[], k: number): number[] {
  try {
    void JSON.parse(JSON.stringify({ xs, k }));
  } catch {
    return pickEvery(xs, k);
  }
  return [xs.length, k];
}
