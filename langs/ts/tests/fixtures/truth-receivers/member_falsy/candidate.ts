import { k } from './shapes-a';
import { lookupSelf } from './roster';

// a declared shape from a package the run does not have: its parse returns a new object made from the parsed text
const LayoutShape = k.record({
  label: k.text(),
  slots: k.record({ main: k.number().optional() }).optional(),
});

async function pickTeam(): Promise<{ team: string; packed?: string } | undefined> {
  const found = await lookupSelf();
  if (!found) return undefined;
  return { team: found.team, packed: found.packed };
}

function unpack(packed: string) {
  try {
    return LayoutShape.parse(JSON.parse(packed));
  } catch {
    return undefined;
  }
}

export async function syncLayout(): Promise<string> {
  const picked = await pickTeam();
  if (!picked) return 'none';
  const layout = picked.packed ? unpack(picked.packed) : undefined;
  if (!layout) return 'blank';
  const name = picked.team;
  const tag = String(name);
  const count = 0;
  const many = layout.slots && Object.keys(layout.slots).length >= 0;
  return many ? 'tiled' : 'plain';
}
