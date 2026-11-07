// a unit that calls members of what a package the checkout lacks (store-kit: declared, not installed) answers, and reads
// none of them as a value: in the world it was written for each is a function. The test writer's draws run no statement
// marks, so lean's menu answered each such member a handle or a dead value (null, '', 0, ...) and the call threw
// `x is not a function` on the world's account on almost every draw; the unit's last statement stayed unreached
import { open } from 'store-kit';

function flushAll(db: { flush(): void; sync(): void }): void {
  db.flush();
  db.sync();
}

export function save(path: string, a: string, b: string): string {
  const db = open(path);
  db.begin();
  db.write(a);
  db.write(b);
  db.index(a);
  db.index(b);
  flushAll(db);
  db.commit();
  db.release();
  db.close();
  return 'saved';
}
