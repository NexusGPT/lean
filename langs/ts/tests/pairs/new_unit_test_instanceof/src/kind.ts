import { IncomingMessage } from 'node:http';
import { Body } from 'route-kit';

export class Kinds {
  @Body()
  kindOf(body: unknown, stream: boolean): string {
    if (body instanceof IncomingMessage && stream) return 'stream';
    return typeof body;
  }
}
