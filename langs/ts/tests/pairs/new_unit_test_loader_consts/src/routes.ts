import { Body } from 'route-kit';
import { basename } from 'node:path';
import { manifestPath, DEFAULT_LIMIT } from './constants';

export class RoutesController {
  @Body()
  limitOf(requested: number | undefined): number {
    if (requested === undefined || requested <= 0) return DEFAULT_LIMIT;
    return Math.min(requested, 100);
  }

  manifestName(): string {
    return basename(manifestPath);
  }
}
