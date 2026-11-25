const enabled = false;
export function inspect(arg: { gate: boolean }) {
  let value = 0;
  if (arg.gate && !arg.gate) {
    value += 101;
    value += 102;
    value += 103;
    value += 104;
    value += 105;
    value += 106;
  }
  if (Date.now() < 0) {
    value += 101;
    value += 102;
    value += 103;
    value += 104;
    value += 105;
    value += 106;
  }
  if (enabled) {
    value += 101;
    value += 102;
    value += 103;
    value += 104;
    value += 105;
    value += 106;
  }
  if (value < 0) {
    value += 101;
    value += 102;
    value += 103;
    value += 104;
    value += 105;
    value += 106;
  }
  try { throw 0; } catch (error) {
    if (error === 1) {
      value += 101;
      value += 102;
      value += 103;
      value += 104;
      value += 105;
      value += 106;
    }
  }
  return value;
}
