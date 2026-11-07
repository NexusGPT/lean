declare module "react" {
  export function useState<T>(initial: T): [T, (next: T | ((prev: T) => T)) => void];
}
declare module "theme-kit";
declare module "labels-kit";
declare module "react/jsx-runtime" {
  export namespace JSX {
    interface Element { readonly jsx: true }
    interface IntrinsicElements { [tag: string]: any }
  }
}
