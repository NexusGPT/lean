// lane w9ey (design/w9ey-hunk-sites.md): nine hunks in one unit. The candidate's first hunk tests the count with
// Number.isInteger where the parent tests Number.isSafeInteger: the two differ only on an integer past the safe range
// (2^53 and above), which no draw makes and the input search sets (as pair search_boundary); there the candidate makes
// one call more, at the hunk's own line. The eight other hunks each change one label the unit always reports, with an
// unchanged report between them: every drawn input differs at eight sites, one per hunk, and lane B's cap of eight is
// held on the first input. Before this lane the cap ended lane B there, and the first hunk, reached by no draw, got no
// search past the draws
export function report(n: number, log: (s: string) => void): number {
  if (Number.isSafeInteger(n) && n > 0) log('big');
  log('x');
  log('a0');
  log('x');
  log('a1');
  log('x');
  log('a2');
  log('x');
  log('a3');
  log('x');
  log('a4');
  log('x');
  log('a5');
  log('x');
  log('a6');
  log('x');
  log('a7');
  log('x');
  return Number.isFinite(n) ? Math.abs(Math.trunc(n)) % 8 : 8;
}
