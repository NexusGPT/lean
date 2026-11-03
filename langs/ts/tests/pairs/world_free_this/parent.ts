// A listener the platform calls with the element it is attached to as `this`: it forwards each message to the element's
// owner, when the element has one
export function relay(message: { type: string; detail: string }): boolean {
  const owner = (this as any).owner;
  if (!owner) return false;
  owner.forward(message.type, message.detail);
  return true;
}
