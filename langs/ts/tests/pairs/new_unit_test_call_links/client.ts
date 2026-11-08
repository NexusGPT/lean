// (lane hs-load-closers-2) a module of the repository the unit imports dynamically, which imports a package: the loader
// links the package when the call runs the import
import { post } from 'wire-kit';

export function send(x: number): boolean {
  return post(`/ping/${x}`) === 'ok';
}
