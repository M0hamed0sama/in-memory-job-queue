import { error } from "node:console";
import type { JobStorageInterface } from "./interfaces.js";
import type { Job } from "./types.js";


export  class InMemoryJobStorage implements JobStorageInterface {
  private jobs: Map<string, Job>;
  constructor() {
    this.jobs = new Map();
  }
  async save(job: Job): Promise<void> {
    this.jobs.set(job.id, job);
  }
  get(jobId: string): undefined | Job {
    const job =  this.jobs.get(jobId);
    return job;
  }
  update(jobId: string, updates: Partial<Job>): void | string {
    try {
      const job: Job | undefined = this.jobs.get(jobId);
      if (!job) {
        throw new Error(`Job with id : ${jobId} doesn't exist`);
      }

      const updatedJob: Job = { ...job, ...updates };
      this.jobs.set(jobId, updatedJob);
    } catch (error) {
      console.error(error);
      return;
    }
  }
}
