import { AppError } from "./errors.js";

export class AuthenticationError extends AppError {
  constructor(message: string) {
    super(message, 403, "AUTHENTICATION_ERROR");
    // no quite sure if this is still needed in the es6
    // hopefully i will remember to check on it later
    Object.setPrototypeOf(this, AuthenticationError.prototype);
  }
}
