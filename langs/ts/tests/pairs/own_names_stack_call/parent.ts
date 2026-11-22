export async function f(api: { get(): Promise<number> }, n: number): Promise<number> {
  try { return await api.get(); } catch (e) {
    await fetch('http://127.0.0.1:1/report', { method: 'POST', body: JSON.stringify({ n, stack: (e as Error).stack }) }).catch(() => undefined);
    return -1;
  }
}
