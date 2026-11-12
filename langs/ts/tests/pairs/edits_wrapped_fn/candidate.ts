type Loader = (n: number) => Promise<number>;
export const load = (async (n: number) => {
  return n + 2;
}) satisfies Loader;
