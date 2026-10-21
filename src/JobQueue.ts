import type { Job } from "./types.js";

export default class JobQueue {
  private queue: Job[] = [];
  private waitingWorkers: ((job: Job | undefined) => void)[] = [];
  private isActive: boolean = true;
  //   private activeJobs: number = 0;

  add(job: Job) {
    if (!this.isActive) {
      console.log("The queue not receiveing jobs anymore");
      return;
    }
    if (this.waitingWorkers.length > 0) {
      const resolve = this.waitingWorkers.shift()!;
      // this.waitingWorkers = null;
      resolve(job);
    } else this.queue.push(job);
  }

  async get(): Promise<Job | undefined> {
    if (!this.isActive) return undefined;

    if (this.queue.length > 0) {
      //since this is an async function the return value is wrapped in a resolve
      return this.queue.shift();
    }
    return new Promise((resolve) => {
      this.waitingWorkers.push(resolve);
    });
  }

  deactivateQueue(): void {
      this.isActive = false;
      for (const resolve of this.waitingWorkers) {
          resolve(undefined);
      }
      this.waitingWorkers = []
  }
  getIsActive(): boolean {
    if (this.isActive) {
      return true;
    }
    return false;
  }
}
