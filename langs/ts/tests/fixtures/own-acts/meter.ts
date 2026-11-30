// a counter step: by default one more than its input; asked for the scale variable, its length less the input. The module
// reads an environment variable at its load (another export reports it)
const regionAtLoad = process.env.METER_REGION ?? '';

export function region(): string {
  return regionAtLoad;
}

export function bump(n: number, local = false): number {
  return local ? (process.env.METER_SCALE ?? "").length - n : n + 1;
}
