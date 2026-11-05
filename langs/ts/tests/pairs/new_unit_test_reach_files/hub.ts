// the second file of the reach (lane w9dp): a module binding set at load from the environment, read by the unit's callee.
// The walk reaches it only past the unit's own three entries, so it is the first file the walk had not read.
let hubHost = process.env.HUB_HOST ?? 'hub.local';

export function hubUrl(path: string): string {
  return `http://${hubHost}/${path}`;
}
