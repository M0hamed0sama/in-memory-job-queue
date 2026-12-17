import type { Job } from './types.js';
import type { JobError, BackoffConfig, JobStatus } from "./types.js";



export interface JobStorageInterface {
  //   jobs: Job[];
  save(job: Job): Promise<void>;

  get(jobid: string): Promise<undefined | Job>;

  update(jobId: string, updates: Partial<Job>): void | string;
}

export interface JobQueueInterface {
  add(jobId: string): void;
  get(): string | undefined;
}
