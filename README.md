# In-Memory Job Queue

A small TypeScript and Node.js HTTP job queue that runs entirely in process. Clients enqueue typed jobs, workers register with the server, and registered workers use long-polling to receive available work.

The project is an implementation prototype for understanding distributed-queue concepts. Jobs and worker registrations are stored in memory, so they are lost when the server restarts. It does not use Redis, a database, or external message brokers.

## Features

- HTTP API built with Node's native `http` module
- Typed JSON job submission
- In-memory FIFO queue
- Worker registration and authentication checks
- Long-polling worker requests
- Configurable maximum attempts
- Fixed or exponential backoff configuration
- 30-second assignment leases
- Job status and result lookup
- Strict request validation and JSON error responses

## Architecture

```mermaid
flowchart LR
    Client[Client] -->|POST /jobs| API[HTTP Server]
    API --> Controller[JobController]
    Controller --> Services[JobServices]
    Services --> Storage[(In-memory Job Storage)]
    Services --> Queue[(In-memory FIFO Queue)]
    Worker[Registered Worker] -->|POST /workers/poll| API
    Worker -->|POST /workers/register| API
    Queue -->|Job ID| Services
    Storage -->|Job data| Services
    Services -->|Assigned job| Worker
```

### Request flow

1. `POST /jobs` sends a job payload to `JobController`.
2. `JobController` validates the request and passes it to `JobServices`.
3. `JobServices` creates a job, assigns it a UUID, and saves it in `InMemoryJobStorage`.
4. The job ID is appended to `InMemoryJobQueue`.
5. A registered worker polls `POST /workers/poll`.
6. If work is available, the worker receives the full job and the job becomes `PROCESSING`.
7. If no work is available, the worker waits for up to 25 seconds while the server keeps the poll request open.
8. `GET /jobs/:id` retrieves the current job state and available result.

## Project structure

| Path | Responsibility |
| --- | --- |
| `src/index.ts` | Loads environment variables and starts the HTTP server on port `9988` |
| `src/server/server.ts` | Creates the Node.js HTTP server |
| `src/server/router.ts` | Matches routes and parses JSON request bodies |
| `src/JobController.ts` | HTTP request validation and response handling |
| `src/JobServices.ts` | Job creation, worker registration, polling, and assignment |
| `src/JobQueue.ts` | FIFO queue containing job IDs |
| `src/JobStoreage.ts` | In-memory `Map`-based job storage |
| `src/interfaces.ts` | Storage and queue contracts |
| `src/types.ts` | Shared job, worker, request, and response types |
| `src/errors/` | Typed HTTP application errors |
| `src/controllers/` | Additional controller code, currently not wired into the main server |
| `src/Worker.ts` | Reserved worker registry implementation |
| `diagrams/` | Architecture and flow images captured during development |

## Requirements

- Node.js
- npm
- TypeScript dependencies from `package.json`

No database or external queue service is required.

## Installation

```bash
npm install
```

The server loads `.env` through `dotenv`, although the current source does not read any environment variables for application configuration. Environment loading can be left as:

```env
# Optional for the current implementation
```

## Build and run

```bash
npm run build
npm start
```

The server listens at:

```text
http://localhost:9988
```

Startup output:

```text
the server is listening on port -->9988<-- and waiting for you
```

> **Current build status:** `npm run build` currently reports a TypeScript interface mismatch in `src/JobStoreage.ts`: `get()` is synchronous in the implementation but declared asynchronous in `JobStorageInterface`. This README documents the implementation as it exists; the mismatch should be resolved before using this repository as a build-clean baseline.

## API

All endpoints return JSON and use the standard `success`, `data`, and `error` response shapes.

### Create a job

```http
POST /jobs
Content-Type: application/json
```

Request body:

```json
{
  "type": "email",
  "payload": {
    "to": "person@example.com",
    "subject": "Hello",
    "body": "This is a test job."
  },
  "options": {
    "maxAttempts": 3,
    "backoff": {
      "type": "fixed",
      "delay": 3000
    }
  }
}
```

`type` must be a non-empty string. `payload` is required and may contain any JSON value. `options` is optional.

- `options.maxAttempts` must be an integer from `1` through `10`; defaults to `3`
- `options.backoff` must be an object
- `backoff.type` must be a non-empty string
- `backoff.delay` must be a positive integer; defaults to `3000`

Example response:

```json
{
  "success": true,
  "data": {
    "id": "2ab9402f-4f36-4a7c-a4c1-a2ad9fa9c8ce",
    "status": "PENDING"
  }
}
```

Status: `201 Created`

### Get a job

```http
GET /jobs/:id
```

Example response:

```json
{
  "success": true,
  "data": {
    "id": "2ab9402f-4f36-4a7c-a4c1-a2ad9fa9c8ce",
    "type": "email",
    "status": "PROCESSING",
    "attempts": 1,
    "maxAttempts": 3,
    "result": undefined
  }
}
```

Status: `200 OK`

### Register a worker

```http
POST /workers/register
Content-Type: application/json
```

```json
{
  "workerId": "worker-1"
}
```

Response:

```json
{
  "success": true,
  "data": {
    "workerId": "worker-1"
  }
}
```

The current implementation does not require authentication fields or tokens during registration.

### Poll for a job

```http
POST /workers/poll
Content-Type: application/json
```

```json
{
  "workerId": "worker-1"
}
```

When a job is immediately available or arrives before the timeout:

```json
{
  "success": true,
  "data": {
    "id": "2ab9402f-4f36-4a7c-a4c1-a2ad9fa9c8ce",
    "type": "email",
    "payload": {
      "to": "person@example.com",
      "subject": "Hello",
      "body": "This is a test job."
    },
    "createdAt": 1770000000000,
    "status": "PROCESSING",
    "attempts": 1,
    "maxAttempts": 3,
    "backoff": {
      "type": "fixed",
      "delay": 3000
    },
    "assignmentToken": "generated-random-token",
    "leaseExpireAt": 1770000030000,
    "assignedTo": "worker-1"
  }
}
```

When the queue is empty and no job arrives within 25 seconds:

```json
{
  "success": true,
  "data": null,
  "message": "worker timeout"
}
```

A worker must register before polling. Otherwise the API returns `403` with an authentication error.

## Job model

```ts
type JobStatus =
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "RETRYING";

type BackoffConfig = {
  type: "fixed" | "exponentail";
  delay: number;
};

type Job = {
  id: string;
  type: string;
  payload: unknown;
  attempts: number;
  maxAttempts: number;
  backoff: BackoffConfig;
  status: JobStatus;
  result?: unknown;
  lastError?: {
    message: string;
    code?: string;
  };
  createdAt: number;
  scheduledAt?: number;
  assignedTo?: string;
  assignmentToken?: string;
  leaseExpireAt?: number;
};
```

The assignment attempt count starts at `0` and is incremented each time a job is assigned. Assignment creates a random 32-byte hex token and a lease expiring 30 seconds after assignment.

The backoff type is also stored on the job, but automatic retry scheduling and dead-job handling are not implemented in the current code.

## Error responses

Validation errors:

```json
{
  "success": false,
  "message": "`type` must be a non-empty string",
  "error": {
    "code": "VALIDATION_ERROR"
  }
}
```

Job or route errors use:

| Situation | Status | Error code |
| --- | --- | --- |
| Invalid request body or job options | `400` | `VALIDATION_ERROR` |
| Job not found | `404` | `NOTFOUND_ERROR` |
| Worker is not registered | `403` | `AUTHENTICATION_ERROR` |
| Route not found | `404` | `{"Error":"Not found"}` |
| Unhandled server error | `500` | `INTERNTAL_SERVER_ERRRO` |

## Example usage

Start the server:

```bash
npm start
```

Register a worker:

```bash
curl -X POST http://localhost:9988/workers/register \
  -H "Content-Type: application/json" \
  -d "{\"workerId\":\"worker-1\"}"
```

Enqueue a job:

```bash
curl -X POST http://localhost:9988/jobs \
  -H "Content-Type: application/json" \
  -d "{\"type\":\"email\",\"payload\":{\"subject\":\"Hello\"},\"options\":{\"maxAttempts\":3,\"backoff\":{\"type\":\"fixed\",\"delay\":3000}}}"
```

Poll for the job:

```bash
curl -X POST http://localhost:9988/workers/poll \
  -H "Content-Type: application/json" \
  -d "{\"workerId\":\"worker-1\"}"
```

Retrieve a job, replacing the ID returned at creation time:

```bash
curl http://localhost:9988/jobs/2ab9402f-4f36-4a7c-a4c1-a2ad9fa9c8ce
```

## Current limitations

- Storage is process-local and non-persistent.
- The queue is FIFO but holds only job IDs.
- There is no endpoint for workers to report success or failure.
- There is no endpoint for heartbeat or lease renewal.
- Backoff configuration is not used to schedule retries.
- Job expiration and lease recovery are not implemented.
- There is no concurrency protection across multiple processes.
- The server does not validate `workerId` during registration.
- The router has minimal JSON error handling and does not handle malformed JSON safely.
- Several existing files and controller modules are stubs or not connected to the active server.
- The project has no automated test suite.
- A TypeScript interface mismatch currently prevents a clean build.

## License

ISC
