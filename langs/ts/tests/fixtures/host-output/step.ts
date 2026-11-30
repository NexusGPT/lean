// a counter step: a negative input is reported on the host console's error output and answers zero; asked for the
// scale variable, its length less the input; otherwise one more than the input
export function step(n: number, local = false): number {
  if (n < 0) {
    console.error('step: negative input');
    return 0;
  }
  return local ? (process.env.STEP_SCALE ?? '').length - n : n + 1;
}
