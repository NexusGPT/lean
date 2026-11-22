// a new unit that looks a job's steps up by its id and reads them: the id names no key the drawn table holds, so the
// looked-up member is missing and its length throws (a member the input lacks)
export interface Job { id: string; byName: Record<string, number[]> }
export function averageSteps(job: Job): number {
  const steps = job.byName[job.id];
  let total = 0;
  for (const s of steps) total += s;
  return steps.length ? total / steps.length : 0;
}
