// (lane hs-compared-members) a member of an `unknown` parameter compared with a number: `return 'top'` runs only on an
// input whose `score` is 90 or more, and the boundary's own mutants part only at 90
export function gradeOf(report: unknown): string {
  if (typeof report !== 'object' || report === null) {
    return 'none';
  }
  const score = (report as { score?: number }).score;
  if (score !== undefined && score >= 90) {
    return 'top';
  }
  return 'pass';
}
