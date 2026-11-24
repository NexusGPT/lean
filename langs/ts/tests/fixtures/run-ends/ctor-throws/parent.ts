import { Gate } from "./kit";
export function setup(name: string): string {
  const gate = new Gate(name);
  const door = gate.open();
  return door + "-1";
}
