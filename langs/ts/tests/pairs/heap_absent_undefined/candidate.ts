// a job queue: a job starts fresh unless the caller hands the execution it resumes; a job links its parent and the next
// job of its run, and names its owner; a fresh job whose run loops back to it starts as a cycle
export interface Owner {
  name: string;
  team: Owner | null;
}
export interface Job {
  id: string;
  parent: Job | null;
  next: Job | null;
  owner: Owner | null;
}
export interface Resume {
  jobId: string;
  status: string;
}

export function start(job: Job, resume?: Resume): string {
  if (resume === undefined) {
    if (job.next !== null && job.next.next === job) return 'cycle-' + job.id;
    return 'new';
  }
  return 'resume:' + resume.jobId;
}
