// (lane m-hard-ask-first-throw) new_unit_first_throw_missing
declare const clockOfTheHost: { now(): number };
export function stamp(label: string): string {
  return label + ':' + clockOfTheHost.now();
}
