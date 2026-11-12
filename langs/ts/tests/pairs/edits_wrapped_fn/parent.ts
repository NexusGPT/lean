type Loader = (n: number) => Promise<number>;
export const load = (async (n: number) => {
  return n + 1;
}) satisfies Loader;
