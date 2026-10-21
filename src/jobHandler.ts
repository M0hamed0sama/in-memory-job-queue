import sendTestEmail from "./email.js";
import type { handlerFunction } from "./types.js";

const handlers: handlerFunction = {
    sendEmail: sendTestEmail,
};

export default handlers;
