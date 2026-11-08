// loaded by the unit's call, not by its module: its top level asks the world once per load
import { openChannel } from 'trace-kit';

const channel = openChannel('setup');

export async function traced<T>(action: () => Promise<T>): Promise<T> {
  channel.note('step');
  return await action();
}
