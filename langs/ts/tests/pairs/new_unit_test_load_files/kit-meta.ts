// (lane hs-load-files) a module whose top level reads an installed package's manifest: a file the install provides,
// which lean's tree (no install) lacks and the checker's sandbox holds
import { readFileSync } from 'fs';

const manifest = readFileSync(require.resolve('@acme/kit/package.json'), 'utf8');

export const KIT_MANIFEST_BYTES = manifest.length;
