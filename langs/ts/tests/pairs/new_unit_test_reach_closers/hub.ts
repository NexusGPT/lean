// (lane w9ei) the second file of the reach: the draws' walk stops here (a file it had not read); the writer's resume reads on
import { relay } from './relay';

let hubHost = process.env.HUB_HOST ?? 'hub.local';

export function hubUrl(path: string): string {
  return relay(`http://${hubHost}/${path}`);
}
