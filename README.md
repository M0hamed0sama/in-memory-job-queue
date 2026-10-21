# Job Queue

A lightweight TypeScript job queue built for in-process background processing. The project demonstrates a simple worker-pool architecture for asynchronous jobs, with an email job handler implemented using `nodemailer`.

The current codebase is intentionally small and self-contained: jobs live in memory, workers run inside the same Node.js process, and each job can retry with a backoff delay before being marked as dead.

## Overview

This application is designed around three main pieces:

- `JobQueue`: stores pending jobs and hands them to waiting workers.
- `WorkerPool`: consumes jobs, dispatches them to the proper handler, and handles retries.
- `handlers`: a registry that maps job types to implementations (currently only `sendEmail`).

## What it does

The project currently supports a single job type:

- `sendEmail`

When a `sendEmail` job is processed, the application creates an Ethereal email account and sends a test email through Nodemailer. This is useful for local testing because the generated preview URL allows you to inspect outbound email content without needing a real production SMTP setup.

## Project structure

- `src/index.ts` — boots the queue, starts worker threads (workers), seeds demo jobs, and wires graceful shutdown handlers.
- `src/JobQueue.ts` — in-memory queue implementation with waiting-worker support.
- `src/workers.ts` — worker pool logic, job retries, and exponential backoff.
- `src/jobHandler.ts` — handler registry linking job types to functions.
- `src/email.ts` — the email sender implementation.
- `src/types.ts` — shared job and payload interfaces.
- `.env` — environment variables used by the application.
- `tsconfig.json` — TypeScript configuration.

## Job model

Jobs follow the `Job` interface defined in `src/types.ts`:

```ts
interface BaseJob {
  id: string;
  attempts: number;
  maxAttempts: number;
  delay: number;
  state: "pending" | "processing" | "completed" | "failed" | "retrying" | "dead";
}
```

Currently, the queue only supports email jobs:

```ts
interface EmailJob extends BaseJob {
  type: "sendEmail";
  payload: EmailPayload;
}
```

The `EmailPayload` contains:

```ts
interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}
```

## Flow of execution

1. A job is created and added to `JobQueue`.
2. The queue either immediately assigns it to a waiting worker or stores it in memory.
3. `WorkerPool` pulls the next available job.
4. It resolves the handler from `job.type`.
5. The handler executes the job payload.
6. If the handler throws, the worker marks the job as failed and schedules a retry.
7. Retries use an exponential backoff pattern based on the job's `delay` value.
8. If attempts exceed `maxAttempts`, the job is marked as `dead`.

## Retry behavior

The worker pool logic in `src/workers.ts` does the following:

- increments `job.attempts` before execution
- doubles `job.delay` after each attempt
- ensures `delay` is at least `1` second
- reschedules failed jobs using `setTimeout(...)`
- stops retrying once `attempts >= maxAttempts`

## Setup

Install dependencies:

```bash
npm install
```

Create or update the environment file:

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
WORKER_COUNT=3
```

The app uses `dotenv` to load these values at startup.

## Run the project

Build the TypeScript project:

```bash
npm run build
```

Run the application:

```bash
npm start
```

## Notes on the current implementation

- This is an in-memory queue, not a persisted or distributed queue.
- It is designed for local development and learning rather than production-scale workloads.
- The application starts with demo jobs in `src/index.ts` and adds more jobs a few seconds later.
- Graceful shutdown is wired to `SIGINT` and `SIGTERM` so the queue stops accepting new jobs and waits for active jobs to finish.
- The email sender is currently configured to use an Ethereal test account. This is useful for previewing email output locally, but production email delivery usually requires a real SMTP provider or service.

## Example job creation

The project’s demo boot code creates jobs like this:

```ts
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
    html: "<h1>for the love of the profession</h1>",
  },
});
```

## Future extensions

This codebase is a good foundation for adding:

- multiple job types beyond email
- persistent storage with a database or Redis
- scheduling and delayed jobs by timestamp
- metrics and observability
- dead-letter queues and admin inspection tools
- real production SMTP configuration

## License

The package metadata currently declares `ISC` as the license.
