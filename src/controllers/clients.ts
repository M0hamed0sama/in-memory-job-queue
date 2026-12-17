
import type { Response , Request } from "../types.js";

export const addjob = async (req: Request, res: Response) => {
    let chunks: Buffer[] = [];
    let body: string;
    req.on("data", (chunk) => {
        chunks.push(chunk);
    });
    body = Buffer.concat(chunks).toString("utf8");
    req.on("end", () => {
        try {
            const job = JSON.parse(body);
            // jobs.push(job);
            console.log(job);
            res.statusCode = 201;
            res.end(JSON.stringify({ message: "Job received !" }));
        } catch (err) {
            res.statusCode = 400;
            res.end(JSON.stringify({ message: "Something went wrong !" }));
        }
    });
}

