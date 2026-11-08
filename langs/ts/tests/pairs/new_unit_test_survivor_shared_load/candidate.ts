// lane hs-survivor-search: the two-step setup of new_unit_test_survivor_fault, each step traced through a module the call
// loads on its first run (`await import('./tracing')`), whose top level opens a channel of the world. lean draws every case
// on a fresh load, the test imports the unit once: a second case's load requests never happen in the repository's runner
import { resolveRoot, readEntry } from 'workspace-kit';

export class SetupError extends Error {
  constructor(step: string, cause: unknown) {
    super(`setup failed during ${step}: ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = 'SetupError';
  }
}

async function step<T>(name: string, action: () => Promise<T>): Promise<T> {
  const { traced } = await import('./tracing');
  try {
    return await traced(action);
  } catch (error) {
    throw new SetupError(name, error);
  }
}

async function readMarker(id: string): Promise<string | null> {
  const root = await step('resolve-root', async () => await resolveRoot(id));
  const marker = await step('read-marker', async () => await readEntry(`${root}/.marker`));
  return marker;
}

export async function isReady(id: string): Promise<boolean> {
  return (await readMarker(id)) !== null;
}
