// a new unit (no parent): its draws on the candidate alone, a cut injected on one input
export function label(level: number): string {
  if (level > 9) return 'high';
  return 'level ' + level;
}
