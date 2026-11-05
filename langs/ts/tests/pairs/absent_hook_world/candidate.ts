// A unit that rests on a hook a browser extension sets (exec/bridge.mjs BRIDGE_DENY, worldAbsent; lane w9dh): the
// candidate tags the connection "v2" where the parent tags it "v1", past a guard on the hook. The sandbox holds the hook
// absent on every draw (an app's own mount runs without the extension), so no draw reaches the change; the world search
// reads the hook as an answer of the world, absent, and its climb past the exit sets it present (a bridge fake), the
// same on both sides: the tags differ.
export function connectBackend(name: string): string {
  const hook = (globalThis as any).__REACT_DEVTOOLS_GLOBAL_HOOK__;
  if (hook == null) return "no-hook";
  return name + ":" + "v2";
}
