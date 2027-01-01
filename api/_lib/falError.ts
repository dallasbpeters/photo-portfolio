/**
 * fal turning a request down. The message keeps fal's own words, for the log;
 * `status` says which kind of no it was, so a tool can say what to do next.
 */
export class FalError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "FalError";
    this.status = status;
  }
}
