// Only a pull-request specification and its explanation may omit the model scope.
// A mixed fixture still runs every lane it declares. An unknown key is never a reason to skip a lane.
export function pullRequestOnly(expectation) {
  if (Object.hasOwn(expectation, 'prOnly')) return expectation.prOnly === true;
  return Array.isArray(expectation.pr?.rows) && expectation.pr.rows.length > 0 &&
    Object.keys(expectation).every(key => key === 'pr' || key === 'why');
}
