import type { JobQueueInterface } from "./interfaces.js";
export class InMemoryJobQueue implements JobQueueInterface {
  private queue: string[] = [];

  add(jobId: string): void {
    this.queue.push(jobId);
  }

  get(): string | undefined {
    if (this.queue.length > 0) {
      //since this is an async function the return value is wrapped in a resolve
      return this.queue.shift();
    }
  }
  empty(): boolean {
    if (this.queue.length > 0) return false;
    else return true;
  }
  // deactivateQueue(): void {
  //   this.isActive = false;
  //   for (const resolve of this.waitingWorkers) {
  //     resolve(undefined);
  //   }
  //   this.waitingWorkers = [];
  // }
  // getIsActive(): boolean {
  //   if (this.isActive) {
  //     return true;
  //   }
  //   return false;
  // }
}
