import { lookup } from 'node:dns';

export const passFilter = {
  allows: (host: string): boolean => host.length > 0 && !host.includes(' '),
  warm: (): number => (lookup ? 1 : 0),
};
