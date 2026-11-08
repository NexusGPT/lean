// (lane hs-own-location) a unit the PR's test calls after reading the clock: the test's assertion fails, and its run asked
// the world (Date.now), so the record counts it with the world and names the failure too
export function elapsed(since: number): number {
  return Date.now() - since;
}
