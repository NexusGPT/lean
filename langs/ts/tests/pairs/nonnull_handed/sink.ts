// the outside: functions of another module, which a unit hands its values to
export function send(s: string): string { return `<${s}>`; }
export function post(r: { k: string }): string { return `{${r.k}}`; }
