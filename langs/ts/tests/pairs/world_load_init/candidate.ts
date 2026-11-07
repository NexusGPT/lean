// (lane hs-other) a script whose top level parses a file it reads into a declared binding, then runs its own function
// on it (a generator run outside its build: the file is fetched by another step)
import fs from 'node:fs';

interface Item { name: string }
interface Model { items: Item[] }

const model: Model = JSON.parse(fs.readFileSync('/app/model.json', 'utf-8'));

export function total(): number {
  let n = 0;
  for (let i = 0; i <= model.items.length; i++) n += model.items[i].name.length;
  return n;
}

process.exit(total());
