type Choice = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export function equal(draw: () => number, choice: Choice) {
  try { return draw(); } catch {
    return Number(choice) + 0;
  }
}

export function different(draw: () => number, choice: Choice) {
  try { return draw(); } catch {
    return Number(choice === 2);
  }
}

export function three(draw: () => number, choice: 0 | 1 | 2) {
  try { return draw(); } catch {
    return Number(choice) + 0;
  }
}
