// (lane w9ei) the third file: the host's process handed on as a value, with no trap to see what is read of it. No stub at
// load answers it, so the resumed walk stops here, and this is what closes the load stubs
export function relay(url: string, owner: object = process): string {
  return typeof owner === 'object' ? url : '';
}
