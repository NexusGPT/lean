// the program's own code from text, as plain Node gives it (design/host-closed.md): the candidate makes them from text
export function own(n: number): string { return [eval('1+2'), new Function('a', 'return a')(5), typeof Function('return this')(), (function () { /* */ }).constructor('return 1')(), n].join('|'); }
