// (lane w3e) class members whose receiver a test builds the way the repository builds it, where a declared type is one
// the program cannot resolve (a package with no declarations in reach): lean's handle stands in for it, as it does for
// a free function's argument (lane w9av), and the test passes its input stub
import type { Request, Reply } from '@lean-fixture/absent-http';
import type { NoticeInit } from '@lean-fixture/absent-events';

// a controller a framework builds with an injected service; its handler takes the framework's request and reply, which
// it passes over, and a body of a declared type
export interface QuotaStore {
  current(): { limit: number; pinned: boolean };
  save(limit: number): number;
}
export class QuotaController {
  constructor(private readonly store: QuotaStore) {}

  update(_req: Request, _reply: Reply, body: { limit: number }): number {
    const now = this.store.current();
    if (now.pinned && body.limit !== now.limit) {
      throw new Error('the limit is pinned');
    }
    if (body.limit < 0) {
      return 0;
    }
    return this.store.save(body.limit);
  }
}

// a class whose constructor takes an init object of a type the program cannot resolve, which it passes over: the
// constructor itself is a unit (its outcome is the instance it builds), and a method is called on what it builds
export class Notice {
  readonly kind: string;
  readonly size: number;
  handled: boolean;

  constructor(kind: string, _init: NoticeInit, size: number) {
    if (kind === '') {
      throw new Error('a notice needs a kind');
    }
    this.kind = kind;
    this.size = size > 0 ? size : 0;
    this.handled = false;
  }

  describe(): string {
    if (this.size === 0) {
      return `${this.kind} (empty)`;
    }
    return `${this.kind} (${this.size})`;
  }
}
