const enabled = false;
export function inspect(arg: { gate: boolean }) {
  let value = 0;
  if (arg.gate && !arg.gate) {
    value += 202;
    value += 204;
    value += 206;
    value += 208;
    value += 210;
    value += 212;
  }
  if (Date.now() < 0) {
    value += 202;
    value += 204;
    value += 206;
    value += 208;
    value += 210;
    value += 212;
  }
  if (enabled) {
    value += 202;
    value += 204;
    value += 206;
    value += 208;
    value += 210;
    value += 212;
  }
  if (value < 0) {
    value += 202;
    value += 204;
    value += 206;
    value += 208;
    value += 210;
    value += 212;
  }
  try { throw 0; } catch (error) {
    if (error === 1) {
      value += 202;
      value += 204;
      value += 206;
      value += 208;
      value += 210;
      value += 212;
    }
  }
  return value;
}
