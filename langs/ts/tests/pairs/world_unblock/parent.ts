// A reload that reads its settings through the host's untyped API, opens the named store they point at and, unless the
// store is busy, notes the reload and flushes it. Every step is a read or a call of what the host answered before
import * as host from "host-runtime";

export function reload(name: string, log: { line(s: string): void }): boolean {
  const settings = host.workspace.section("app");
  const scope = settings.scope();
  const stores = scope.stores();
  const store = stores.open(name);
  const handle = store.handle();
  const state = handle.state();
  if (state.busy()) {
    return false;
  }
  log.line("reloading " + name);
  handle.flush();
  return true;
}
