// (m-merge-lean, the lead's word of 24 Nov) the survivor search with the guard-target tier ON, as on real code: the
// compared value is computed at run time from the score (Math.round), so the tier reads no target from the comparison
// (its compared side is no parameter path), the drawn scores miss the threshold, the boundary and operator mutants
// survive the draws, and the survivor search makes the input from the condition's own literal
export function grade(score: number): string {
  if (Math.round(score) >= 90) {
    return 'high';
  }
  return 'low';
}
