import { AsyncLocalStorage } from 'node:async_hooks';

// Per-request runtime context. Cloudflare Workers puts the ExecutionContext here
// so background work can use ctx.waitUntil(); Node/Vercel leave it empty.
export const runtime = new AsyncLocalStorage();
