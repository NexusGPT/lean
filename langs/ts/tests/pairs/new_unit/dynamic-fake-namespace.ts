const ns = await import('lean-declared-fake');
export function viaNamespace(): number { return typeof ns.call === 'function' ? 1 : (() => { throw new Error('fake export missing'); })(); }
