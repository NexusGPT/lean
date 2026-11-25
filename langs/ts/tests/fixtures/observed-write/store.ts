type Entry = { value: number };
const state: { current: Entry } = { current: { value: 0 } };
function holder() { return state; }
export function put(value: Entry): void { holder().current = value; }
export function read(): Entry { return holder().current; }
