import { productionAuth } from "../../server/production.ts";

let runtime: ReturnType<typeof productionAuth> | undefined;

export default {
  fetch(request: Request) {
    runtime ??= productionAuth();
    return runtime.auth.handler(request);
  },
};
