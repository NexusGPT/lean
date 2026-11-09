// (lane hs-typed-world) a package's declarations: a hook typed as an interface of two generic call signatures, and a
// factory whose product's members are computed from the setup function it is handed (a mapped type over its return)
declare module 'kit' {
  export interface Res<D> { data: D | undefined; reload(): void }
  export interface Hook {
    (key: string): Res<undefined>;
    <D>(key: string, fetcher: (k: string) => D): Res<D>;
  }
  const useThing: Hook;
  export default useThing;
  export type Box<T> = { readonly [K in keyof T]: T[K] } & { $id: string };
  export function defineBox<T>(id: string, setup: () => T): () => Box<T>;
}
