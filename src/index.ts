
import dotenv from "dotenv";
import { server } from './server/server.js';
dotenv.config();
// const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const PORT = 9988;
server.listen(PORT, () => {
  console.log(
    `the server is listening on port -->${PORT}<-- and waiting for you`,
  );
});

