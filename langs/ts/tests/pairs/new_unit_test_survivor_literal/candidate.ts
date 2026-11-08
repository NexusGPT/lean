// lane hs-survivor-search: a grade read off a score by a threshold. The drawn scores fall on either side of it but never on
// it, so the boundary mutant (`>=` to `>`) gives every drawn case's grade again and survives the draws; the threshold's own
// literal as the score tells the two apart
export function grade(score: number): string {
  if (score >= 90) {
    return 'high';
  }
  return 'low';
}
