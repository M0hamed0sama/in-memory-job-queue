import type { Job } from "./types.js";
import JobQueue from "./JobQueue.js";
import type { handlerFunction } from "./types.js";

export default class WorkerPool {
  private workerCount: number;
  private queue: JobQueue;
  private handlers: handlerFunction;
  private activeJobs: number = 0;
  constructor(workerCount: number, queue: JobQueue, handlers: handlerFunction) {
    this.workerCount = workerCount;
    this.queue = queue;
    this.handlers = handlers;
  }

  private handlerFailure(job: Job, error: unknown, permenant = false): void {
    let errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`Job ${job.id} failed`);
    if (permenant || job.attempts >= job.maxAttempts) {
      job.state = "dead";
      console.log(`Job ${job.id} will not be retried`);
      return;
    }
    job.state = "retrying";
    setTimeout(() => {
      this.queue.add(job);
      job.state = "pending";
    }, job.delay * 1000);
  }

  startWorkers() {
    for (let i = 0; i < this.workerCount; i++) {
      this.initiateWorker(i + 1);
    }
  }
  async executeJob(job: Job) {
    const handler = this.handlers[job.type];
    if (!handler) {
      this.handlerFailure(
        job,
        `Handler of type ${job.type} doesn't exist`,
        true,
      );
      return;
    }
    try {
      await handler(job.payload);
      job.state = "completed";
    } catch (error) {
      job.state = "failed"; // once the job enters the catch change the state to failed
      console.log(`Job id : ${job.id} failed`, error);
      this.handlerFailure(job, error);
    }
  }
  async initiateWorker(label: number) {
    while (this.queue.getIsActive()) {
      try {
        let job: Job = (await this.queue.get())!;
        this.activeJobs++;
        if (!job) {
          console.log("Queue in no longer active");
          return;
        }
        job.state = "processing";
        job.attempts++;
        job.delay *= 2;
        if (job.delay == 0) job.delay++;
        console.log(job.id + " " + label);
        await this.executeJob(job);
      } catch (error: any) {
        console.log(error.message);
      } finally {
        this.activeJobs--;
      }
    }
  }
  getActiveJobs(): number {
    return this.activeJobs;
  }
}
