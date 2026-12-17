import { IncomingMessage, ServerResponse } from "node:http";
export type JobStatus =
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "RETRYING";

export type JobError = {
  message: string;
  code?: string;
};

export type BackoffConfig = {
  type: "fixed" | "exponentail";
  delay: number;
};

export type Job = {
  id: string;
  type: string;
  payload: unknown;
  attempts: number;
  maxAttempts: number;
  backoff: BackoffConfig;
  status: JobStatus;

  result?: unknown;
  lastError?: JobError;

  createdAt: number;
  scheduledAt?: number;

  assignedTo?: string;
  assignmentToken?: string;
  leaseExpireAt?: number;
};

export type Request = IncomingMessage & {
  params?: Record<string, string>;
  body? : any
};
export type Response = ServerResponse;
export type Handler = (req: Request, res: Response) => Promise<void | Response>;
export type R = {
  method: string;
  path: string;
  handler: Handler;
};

export type worker = {
  workerId: string;
  registeredAt: number;
  lastHeartbeat?: number;
};

export type JobOptions = {
  maxAttempts ?: number;
  backoff?: BackoffConfig
}

export type JobInput = {
  type: string;
  payload: unknown;
  maxAttempts?: number;
  backoff?: BackoffConfig;
}