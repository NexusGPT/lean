import type { Request, Response } from './http';

export interface Query { q: string }

export function Get(path: string) {
  return (_target: object, _key: string, _d: PropertyDescriptor): void => { void path; };
}

export class Ctl {
  @Get('/')
  handle(req: Request, res: Response, q: Query): number { return req.url.length + res.status + q.q.length; }
}
