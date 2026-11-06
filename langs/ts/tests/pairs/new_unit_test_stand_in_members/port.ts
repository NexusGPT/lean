// (lane w9ed) lean's handle for an interface it reads whole (two declared members, no base it cannot resolve): a read of
// a member the type does not declare is answered as a value of the type answers it, absent. For an interface whose base
// lean cannot resolve (port-kit: declared, not installed), a member lean does not see may be the base's, so such a read
// is answered as for a type lean cannot read, a handle or one of the world's plain answers
import type { BasePort } from 'port-kit';

export interface Port {
  name: string;
  send(message: string): number;
}

export function describePort(port: Port): string {
  const label = (port as Port & { label?: unknown }).label;
  return label === undefined ? `${port.name}:${port.send('hello')}` : `${port.name} (${String(label)})`;
}

export interface WidePort extends BasePort {
  name: string;
  send(message: string): number;
}

export function describeWide(port: WidePort): string {
  const label = (port as WidePort & { label?: unknown }).label;
  return label === undefined ? `${port.name}:${port.send('hello')}` : `${port.name} (${String(label)})`;
}
