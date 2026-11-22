import _ from 'lodash';
// lodash's template compiles a text with the side's function maker (design/host-closed.md): the parent states the result
export function hello(n: number): string { return 'hi ' + n + (typeof _.VERSION); }
