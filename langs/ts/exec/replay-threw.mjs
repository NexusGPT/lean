// (lane m-hard-ask-own-names, design/witness-replay.md) the line a replay that threw answers with: its message and the
// first frames of its stack that lie inside lean (exec/, the files lean runs), so the next run names the place. A frame
// reads lean's own names made one (fake.mjs leanNamesOut: the pair's side files) and lean's own folder as `<lean>`. At most
// THREW_FRAMES frames and THREW_TEXT characters in all. LEAN_BREAK=replay-threw-frames: the message alone, as before.
import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { leanNamesOut } from './fake.mjs';
import { broken } from '../break.mjs';
const LEAN_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const THREW_FRAMES = 3, THREW_TEXT = 600;
export function threwLine(e) {
  const message = String(e?.message ?? e).slice(0, 300);
  if (broken('replay-threw-frames')) return `the replay threw: ${message}`;
  const frames = String(e?.stack ?? '').split('\n').filter((l) => /^\s+at /.test(l) && l.includes(LEAN_DIR)).slice(0, THREW_FRAMES)
    .map((l) => leanNamesOut(l.trim()).split(LEAN_DIR).join('<lean>'));
  return `the replay threw: ${message}${frames.length ? ' | ' + frames.join(' | ') : ''}`.slice(0, THREW_TEXT);
}
