// A reload that reads its settings through the host's untyped API and opens the named store they point at; unless one
// of the store's busy bits is set, it notes the reload and flushes the store
import * as host from "host-runtime";

const BUSY = 0x7fff;

export function reload(name: string, log: { line(s: string): void }): boolean {
  const settings = host.workspace.section("app");
  const scope = settings.scope();
  const stores = scope.stores();
  const store = stores.open(name);
  const handle = store.handle();
  if ((handle.flags & BUSY) !== 0) {
    return false;
  }
  log.line("reloading " + name);
  handle.flush();
  return true;
}
