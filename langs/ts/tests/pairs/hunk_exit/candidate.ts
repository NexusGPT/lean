// lane w9cw (design/w9cw-hunk-witnesses.md): two hunks in one unit. The candidate's first hunk reads the world before
// the loop; its second hunk changes the summary an input past the loop returns. Every drawn input leaves in the loop at a
// world answer (a return, not a throw: a label the world marks deprecated, or none at all), so the first hunk is
// witnessed on every input and the second needs an input the search takes past the loop's answers (the world search's
// exit climbs, lane w9bd, pointed at the hunk with no witness yet)
import { api } from 'host-api';

const KEYS = ['a0', 'a1', 'a2', 'a3'];

// the labels of every key, one request each, then the summary; a deprecated label, or none, ends the summary
export async function summary(id: string): Promise<string> {
  const labels: string[] = [];
  const clip = (await api.settings()).clip;
  if (clip) labels.push('clip');
  for (const k of KEYS) {
    const r = await api.label(k);
    if (!r || r.deprecated) return 'none';
    labels.push(String(r.text));
  }
  return labels.join(',') + ':' + (id.length + 1);
}
