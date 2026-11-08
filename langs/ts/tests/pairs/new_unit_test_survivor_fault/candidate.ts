// lane hs-survivor-search: a setup helper no export names runs two steps, each a world call wrapped so its failure names
// the step. Its exported caller's draws fail in the second step or in none, so the first step's name is a literal no drawn
// case reads: the mutant that renames it survives the draws, and a case whose first call fails tells it apart
import { resolveRoot, readEntry } from 'workspace-kit';

export class SetupError extends Error {
  constructor(step: string, cause: unknown) {
    super(`setup failed during ${step}: ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = 'SetupError';
  }
}

async function step<T>(name: string, action: () => Promise<T>): Promise<T> {
  try {
    return await action();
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
