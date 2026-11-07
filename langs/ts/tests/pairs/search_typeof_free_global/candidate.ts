// A host hook's report step: the hook a host or an extension sets is tested by typeof (the file declares it only as a
// type), then a guard on one of its members, then the report. A `typeof` in a comment (typeof __NOT_READ__) and one of a
// local are no read of the host
declare const __HOST_HOOK__: any;

export function report(id: number): number {
  const local = id;
  if (typeof local !== "number") return -2;
  if (typeof __HOST_HOOK__ === "undefined") return -1;
  const hook = __HOST_HOOK__;
  if (hook.disabled) return 0;
  hook.send(id + 1);
  return 1;
}
