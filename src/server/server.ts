import http from "node:http";
import { Router } from "./router.js";
import type { Request, Response } from "../types.js";
import JobController from "../JobController.js";

const router = new Router();
const Controller = new JobController();

router.post("/jobs", Controller.createJob);
router.get('/jobs/:id', Controller.getJob);
router.post('/workers/register', Controller.register);
router.post('/workers/poll', Controller.jobPolling);

// router.get("/consumeJob", async (req, res) => {
//   // console.log(jobs.length);
//   if (jobs.length > 0) {
//     const job = jobs.shift();

//     console.log("Job acquired");

//     res.end(JSON.stringify(job));
//   } else {
//     workers.push(res);

//     res.on("close", () => {
//       const resIndex = workers.indexOf(res);

//       if (resIndex !== -1) {
//         workers.splice(resIndex, 1);
//       }

//       console.log("Worker waiting");
//     });
//   }
// });


// router.post("/jobs/:jobId", async (req, res) => {
//   let data = "";
//   req.on("data", (chunk) => {
//     data += chunk;
//   });
//   req.on("end", () => {
//     data = JSON.parse(data);
//     console.log(data);
//     const response = {
//       statusCode: 201,
//       data: data,
//     };
//     res.setHeader("Content-type", "application/json");
//     res.end(JSON.stringify(response));
//   });
// });

export const server = http.createServer((req, res) => {
  console.log(req.url);
  router.handle(req, res);
});
