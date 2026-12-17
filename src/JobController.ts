import { JobServices } from "./JobServices.js";
import { ValidationError } from "./errors/validation.error.js";
import type {
  Handler,
  JobInput,
  JobOptions,
  Request,
  Response,
  BackoffConfig,
} from "./types.js";
import { AppError } from "./errors/errors.js";
export default class JobController {
  private jobServies: JobServices;
  constructor() {
    this.jobServies = new JobServices();
  }
  private _validateOptions = (value: unknown): JobOptions => {
    if (value === undefined) return {}; // not sent: fine

    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new ValidationError("`options` must be an object");
    }

    let { maxAttempts, backoff } = value as Record<string, unknown>;

    if (maxAttempts !== undefined) {
      if (!Number.isInteger(maxAttempts) || (maxAttempts as number) < 1) {
        throw new ValidationError(
          "`options.maxAttempts` must be a positive integer",
        );
      }
      if ((maxAttempts as number) > 10) {
        throw new ValidationError(
          "`options.maxAttempts` can't exceed 10 attempts",
        );
      }
    }

    if (backoff !== undefined) {
      if (
        typeof backoff !== "object" ||
        backoff === null ||
        Array.isArray(backoff)
      ) {
        throw new ValidationError("`options.backoff` must be an object");
      }

      const { type, delay } = backoff as Record<string, unknown>;

      if (typeof type !== "string" || type.length === 0)
        throw new ValidationError("backoff type must be non-empty");

      if (!Number.isInteger(delay) || (delay as number) < 1) {
        throw new ValidationError("`backoff.delay` must be a positive integer");
      }
    }
    const result: JobOptions = {};
    if (maxAttempts !== undefined) result.maxAttempts = maxAttempts as number;
    if (backoff !== undefined) result.backoff = backoff as BackoffConfig;
    return result;
  };
  private _validateJobData = (data: unknown): JobInput => {
    if (typeof data !== "object" || data === null || Array.isArray(data)) {
      throw new ValidationError("Body must be a JSON object");
    }
    const record = data as Record<string, unknown>;

    if (typeof record.type !== "string" || record.type.length === 0) {
      throw new ValidationError("`type` must be a non-empty string");
    }

    const type = record.type;

    if (record.payload === undefined) {
      throw new ValidationError("`payload` is required");
    }
    const payload = record.payload;
    let { maxAttempts, backoff } = this._validateOptions(record.options);

    return { type, payload, maxAttempts, backoff };
  };

  // POST /jobs recieve job information from client and add it to the queue and storage
  private errorHandler(err: unknown, res: Response) {
    if (err instanceof AppError) {
      res.statusCode = err.statusCode;
      return res.end(
        JSON.stringify({
          success: false,
          message: err.message,
          error: {
            code: err.code,
          },
        }),
      );
    }

    res.statusCode = 500;
    res.end(
      JSON.stringify({
        success: false,
        message: "internal server error",
        error: {
          code: "INTERNTAL_SERVER_ERRRO",
        },
      }),
    );
  }
  createJob: Handler = async (req: Request, res: Response) => {
    try {
      const body = req.body;
      const input: JobInput = this._validateJobData(body);
      const jobStatus = await this.jobServies.createJobServices(input);

      res.statusCode = 201;
      res.end(JSON.stringify({ success: true, data: jobStatus }));
    } catch (err) {
      console.error(err);
      this.errorHandler(err, res);
    }
  };

  // GET /jobs/:id  retrieve job status and result

  getJob: Handler = async (req: Request, res: Response) => {
    try {
      const jobId = req.params?.id!;
      const job = await this.jobServies.getJobService(jobId);
      res.statusCode = 200;
      return res.end(JSON.stringify({ success: true, data: job }));
    } catch (err) {
      console.error(err);
      this.errorHandler(err, res);
    }
  };

  // POST/workers/register registers that a worker exists

  register: Handler = async (req: Request, res: Response) => {
    try {
      const body = req.body;
      const workerData = body;
      const result = await this.jobServies.registerWorker(workerData);
      res.statusCode = 200;
      res.end(JSON.stringify({ success: true, data: result }));
    } catch (err) {
      console.error(err);
      this.errorHandler(err, res);
    }
  };

  // POST/worker/poll requesting a job from the server
  // if the queue is empty we add the worker to the waiting queue retaining a job until the queue receives a job
  // if the queue is not emtpy we dispatch a job to the worker

  jobPolling: Handler = async (req: Request, res: Response) => {
    try {
      const abortController = new AbortController();
      res.on("close", () => {
        abortController.abort();
      });
      const signal = AbortSignal.any([
        abortController.signal,
        // why ---> if the job is received at the same time this time out comes
        // the request should resist and continues the delivery
        AbortSignal.timeout(25_000), 
      ]);

      const body = req.body;
      const workerData = body;
      const job = await this.jobServies.jobPollingService(workerData, signal);
      if (job === undefined || abortController.signal) {
        res.statusCode = 200; 
        return res.end(
          JSON.stringify({
            success: true,
            data: null,
            message: "worker timeout",
          }),
        );
      }
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          success: true,
          data: job,
        }),
      );
    } catch (err) {
      console.error(err);
      this.errorHandler(err, res);
    }
  };
}
