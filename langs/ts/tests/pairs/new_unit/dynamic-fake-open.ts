const pending = import('lean-declared-fake');
const pick = async () => (await pending).call;
export async function viaKept(): Promise<number> { return typeof (await pick()) === 'function' ? 1 : (() => { throw new Error('fake export missing'); })(); }
