// (lane w9cq) the units of the load pair: each reads a value a module took from the world at load (schema.ts and the packages) (w9cq walk read files)
import { userSchema } from './schema';
import { NotFoundError } from '@acme/errors';
import { Service } from '@acme/di';
import { Target } from 'enum-kit';

// shape 1: a module binding set at load by a package call, carried out by the unit
export function userForm(name: string) {
  return { schema: userSchema, defaults: { name: name.trim(), age: 0 } };
}

// shape 2: a package class read as a value (the right side of instanceof)
export function isMissing(error: { status: number }): boolean {
  return error instanceof NotFoundError || error.status === 404;
}

// shape 2: a package enum's member held as a value
export function targetOf(latest: boolean) {
  return { target: latest ? Target.Latest : Target.Legacy, latest };
}

// shape 1: a class a DI package decorates at load, whose method reads a module constant set at load
const LIMITS = Object.freeze({ many: 9 });

@Service()
export class Labels {
  label(n: number): string {
    return n > LIMITS.many ? 'many' : `n${n}`;
  }
}

// shape 3: a handed-out function whose outcome holds the package value the module built at load
export function formFor(kind: string) {
  return () => ({ kind: kind.toUpperCase(), schema: userSchema });
}
