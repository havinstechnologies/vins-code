// The one piece of the Workers runtime API this Worker uses (no @cloudflare/workers-types in the repo).
declare module "cloudflare:workers" {
  export abstract class WorkerEntrypoint<Env = unknown> {
    protected env: Env;
    protected ctx: { waitUntil(promise: Promise<unknown>): void };
    constructor(ctx: unknown, env: Env);
  }
}
