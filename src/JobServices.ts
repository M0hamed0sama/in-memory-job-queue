import { NotFoundError } from "./errors/notfound.error.js";
import { AuthenticationError } from "./errors/authentication.error.js";
import { InMemoryJobQueue } from "./JobQueue.js";
import { InMemoryJobStorage } from "./JobStoreage.js";
import type { Job, JobInput, worker } from "./types.js";
import crypto, { sign } from "crypto";

type waitingWorker = {
  resolve: any;
  onAbort: any;
};

export class JobServices {
  private storage: InMemoryJobStorage;
  private queue: InMemoryJobQueue;
  private WorkerRegistry: Map<string, worker>;
  private waitingWorkers: waitingWorker[];
  constructor() {
    this.storage = new InMemoryJobStorage();
    this.queue = new InMemoryJobQueue();
    this.WorkerRegistry = new Map<string, worker>();
    this.waitingWorkers = [];
  }

  private _buildJob = (input: JobInput): Job => {
    return {
      id: crypto.randomUUID(),
      type: input.type,
      payload: input.payload,
      createdAt: Date.now(),
      status: "PENDING",
      attempts: 0,
      maxAttempts: input.maxAttempts ?? 3,
      backoff: input.backoff ?? { type: "fixed", delay: 3000 },
    };
  };

  private assignJobToWorker = (job: Job, workerId: string) => {
    const assignedJob: Job = {
      ...job,
      status: "PROCESSING",
      attempts: job.attempts + 1,
      assignmentToken: crypto.randomBytes(32).toString("hex"),
      leaseExpireAt: Number(new Date(Date.now() + 30 * 1000)),
      assignedTo: workerId,
    };
    return assignedJob;
  };
  // returns the data required to complete the request

  createJobServices = async (jobInput: JobInput) => {
    const job: Job = this._buildJob(jobInput);

    await this.storage.save(job);

    this.queue.add(job.id);
    if (this.waitingWorkers.length > 0) {
      //is the shifting removing the worker and then the on close trying to remove it again
      const worker = this.waitingWorkers.shift()!;
      worker.resolve(true);
    }
    return {
      id: job.id,
      status: job.status,
    };
  };
  getJobService = async (jobId: string) => {
    const job = this.storage.get(jobId);
    if (!job) {
      throw new NotFoundError(`job with  id : ${jobId} doesnt't exist`);
    }

    const jobData = {
      id: job.id,
      type: job.type,
      status: job.status,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      result: job.result,
    };
    return jobData;
  };

  registerWorker = async (workerData: any) => {
    this.WorkerRegistry.set(workerData?.workerId, {
      workerId: workerData?.workerId,
      registeredAt: Number(new Date(Date.now())),
    });

    return { workerId: workerData?.workerId };
  };

  jobPollingService = async (
    workerData: worker,
    abortSignal: AbortSignal,
  ): Promise<any> => {
    if (this.WorkerRegistry.get(workerData.workerId) === undefined) {
      throw new AuthenticationError(
        `Worker is not registered. Please register the worker before polling`,
      );
    }
    if (abortSignal.aborted) {
    }
    const jobId = this.queue.get();
    if (jobId) {
      let job = this.storage.get(jobId);

      if (job === undefined) {
        throw new NotFoundError(`Job with id : ${jobId} is not found`);
      }
      const assignedJob = this.assignJobToWorker(job, workerData.workerId);
      this.storage.update(assignedJob.id, assignedJob);

      return assignedJob;
    } else {
      while (true) {
        const worker = {
          resolve: (job: boolean | undefined) => {},
          onAbort: () => {},
        };
        const waitingWorkerData = new Promise<boolean | undefined>(
          (resolve) => {
            worker.resolve = resolve;
            worker.onAbort = () => {
              const resIndex = this.waitingWorkers.indexOf(worker);
              console.log("worker aborted");
              if (resIndex !== -1) {
                this.waitingWorkers.splice(resIndex, 1);
              }
              resolve(undefined);
            };
          },
        );

        if (abortSignal.aborted) {
          worker.onAbort();
          return undefined;
        }
        abortSignal.addEventListener("abort", worker.onAbort, { once: true });

        this.waitingWorkers.push(worker);

        const jobExistsFlag = await waitingWorkerData.then((result) => {
          abortSignal.removeEventListener("abort", worker.onAbort);
          return result;
        });
        if (!jobExistsFlag) {
          return undefined;
        }
        const jobId = this.queue.get();
        if (jobId !== undefined) {
          const job = this.storage.get(jobId);
          if (job === undefined) {
            throw new NotFoundError(`Job with id : ${jobId} is not found`);
          }

          const assignedJob = this.assignJobToWorker(job, workerData.workerId);
          await this.storage.update(assignedJob.id, assignedJob);

          return assignedJob;
        }
      }
    }
  };
}
