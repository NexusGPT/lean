import _ from 'lodash';
// lodash's template compiles a text with the side's function maker (design/host-closed.md)
export function hello(n: number): string { return _.template('hi <%= n %>')({ n }) + (typeof _.VERSION); }
