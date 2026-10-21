type JobStatus = "pending" | "processing" | "completed" | "failed" | "retrying" | "dead";

export interface BaseJob {
  id: string;
  attempts: number;
  maxAttempts: number;
  delay: number;
  state: JobStatus;
}
export interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}
export interface EmailJob extends BaseJob {
  type: "sendEmail";
  payload: EmailPayload;
}
export type Job = EmailJob;

export interface handlerFunction {
  sendEmail: (Job: EmailPayload) => Promise<void>;
  // sendNothing: (Job: NothingPayload) => Promise<void>;
}

// export interface NothingJob extends BaseJob {
//   type: "sendNothing";
//   payload: NothingPayload;
// }

// export interface NothingPayload {
//   from: string;
//   subject: string;
//   text: string;
//   html?: string;
// }
