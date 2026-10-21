import JobQueue from "./JobQueue.js";
import WorkerPool from "./workers.js";
import handlers from "./jobHandler.js";
import dotenv from "dotenv";

dotenv.config();
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let queue = new JobQueue();
let isShuttingDown: boolean = false;

for (let i = 0; i < 5; i++) {
  queue.add({
    id: crypto.randomUUID(),
    type: "sendEmail",
    attempts: 0,
    maxAttempts: 3,
    delay: 0,
    state: "pending",
    payload: {
      to: "theone@testme.com",
      subject: "the subject message",
      text: "ion know man let's see where i goes",
      html: "<h1>for the  love of the profession</h1>",
    },
  });
}

const workerPool = new WorkerPool(
  Number(process.env.WORKER_COUNT) ?? 3,
  queue,
  handlers,
);

process.on("SIGINT", async () => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  queue.deactivateQueue();
  const deadline = Date.now() + 30_000;

  while (workerPool.getActiveJobs() > 0 && Date.now() < deadline) {
    await wait(100);
  }
  let ExitCode = 0;
  if (workerPool.getActiveJobs() > 0) {
    console.log(
      `Shuting down ; ${workerPool.getActiveJobs()} jobs are still unfinished`,
    );
    ExitCode = 1;
  }
  process.exit(ExitCode);
});

process.on("SIGTERM", async () => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`Number of workers : ${workerPool.getActiveJobs()}`);

  queue.deactivateQueue();
  const deadline = Date.now() + 30_000;

  while (workerPool.getActiveJobs() > 0 && Date.now() < deadline) {
    await wait(100);
  }
  let ExitCode = 0;

  if (workerPool.getActiveJobs() > 0) {
    console.log(
      `Shuting down ; ${workerPool.getActiveJobs()} jobs are still unfinished`,
    );
    ExitCode = 1;
  }
  process.exit(ExitCode);
});

workerPool.startWorkers();

async function addtasks() {
  console.log(`the number of active jobs`);

  await wait(5000);
  console.log("iam in between");
  for (let i = 0; i < 5; i++) {
    queue.add({
      id: crypto.randomUUID(),
      type: "sendEmail",
      attempts: 0,
      maxAttempts: 3,
      delay: 0,
      state: "pending",
      payload: {
        to: "theone@testme.com",
        subject: "the subject message",
        text: "ion know man let's see where i goes",
        html: "<h1>for the  love of the profession</h1>",
      },
    });
  }

  queue.add({
    id: crypto.randomUUID(),
    type: "sendEmail",
    attempts: 0,
    maxAttempts: 3,
    delay: 0,
    state: "pending",
    payload: {
      to: "theone@testme.com",
      subject: "the subject message",
      text: "ion know man let's see where i goes",
      html: "<h1>for the  love of the profession</h1>",
    },
  });
}
addtasks();
