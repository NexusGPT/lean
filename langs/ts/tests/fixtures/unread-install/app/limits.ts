import * as kit from 'host-kit';
import { Format, Client } from 'host-client/node';

class Inserter {
  private n = 0;
  constructor(private readonly client: Client) {}
  onChange(text: string): string {
    if (!kit.window.active) return 'off';
    this.n += 1;
    return text.length > 3 ? 'long:' + text : 'short';
  }
}
export function register(client: Client, format: number) {
  return format === Format.Snippet ? new Inserter(client) : null;
}
