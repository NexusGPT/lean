interface Source { resolve(id: string): Promise<Record<string, unknown>> }
export async function dispatch(source: Source, id: string) {
  const reply = await source.resolve(id);
  if (typeof reply.token !== 'string') return 0;
  return 12;
}
export function prepare(source: Source, id: string) {
  return {
    handler: async () => {
      const reply = await source.resolve(id);
      if (typeof reply.token !== 'string') return 0;
      return 12;
    }
  };
}

export async function excluded(source: { resolve(): Promise<Record<string, unknown>> }) {
  const reply = await source.resolve();
  if (typeof reply.token !== 'string') return 0;
  return 12;
}
export async function rejected(source: Source, id: string) {
  const reply = await source.resolve(id);
  if (typeof reply.token !== 'string') return 0;
  if (typeof reply.token === 'string') return 0;
  return 12;
}
