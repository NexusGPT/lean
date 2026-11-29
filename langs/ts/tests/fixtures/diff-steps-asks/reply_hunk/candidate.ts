import axios from 'axios';
import { Roster } from './roster';

const SHAPE: Record<string, { kind: string; optional?: boolean }> = {
  label: { kind: 'string' },
  panes: { kind: 'object', optional: true },
};

function conform(value: any): { label: string; panes?: Record<string, number> } {
  if (!value || typeof value !== 'object') throw new Error('shape: not a record');
  const out: any = {};
  for (const key of Object.keys(SHAPE)) {
    const v = value[key];
    if (v === undefined) {
      if (!SHAPE[key].optional) throw new Error(`shape: ${key} required`);
      continue;
    }
    if (typeof v !== SHAPE[key].kind || v === null) throw new Error(`shape: ${key} expected ${SHAPE[key].kind}`);
    out[key] = v;
  }
  return out;
}

async function pickTeam(): Promise<{ team: string; packed?: string } | undefined> {
  const found = await Roster.get().lookup();
  if (!found) return undefined;
  return { team: found.team, packed: found.packed };
}

function unpack(packed: string) {
  try {
    return conform(JSON.parse(packed));
  } catch {
    return undefined;
  }
}

async function fetchLayout(team: string) {
  try {
    const r = await axios.request({ url: new URL(`/v3/layout/${team}`, 'https://roster.example.test').toString(), method: 'GET', adapter: 'fetch' });
    if (!r.data || !r.data.ok) throw new Error('layout refused');
    return conform(JSON.parse(r.data.payload.text));
  } catch {
    return undefined;
  }
}

async function resolveLayout(team: string, packed?: string) {
  if (packed) {
    const c = unpack(packed);
    if (c) return c;
  }
  return fetchLayout(team);
}

export async function syncLayout(): Promise<string> {
  const picked = await pickTeam();
  if (!picked) return 'none';
  const layout = await resolveLayout(picked.team, picked.packed);
  if (!layout) return 'blank';
  const name = picked.team;
  const tag = String(name);
  const count = 0;
  const many = layout.panes && Object.keys(layout.panes).length >= 0;
  return many ? 'tiled' : 'plain';
}
