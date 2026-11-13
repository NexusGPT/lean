import { Body } from 'route-kit';
import { Registry } from './registry';

export class PluginsController {
  @Body()
  labelOf(id: string): string {
    return Registry.label(id.trim());
  }

  @Body()
  async open(id: string): Promise<number> {
    return new Registry().loadAll([id]);
  }
}
