export function viaThen(): Promise<number> { return import('lean-declared-fake').then(({ call }) => typeof call === 'function' ? 1 : (() => { throw new Error('fake export missing'); })()); }
