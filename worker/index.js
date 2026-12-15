import { handleAsNodeRequest } from 'cloudflare:node';
import { runtime } from '../server/runtime.js';

const PORT = 3000;
let booting;

// Cloudflare bindings and secrets live on `env`. Copy them to process.env
// before the Express app loads so configuration (NODE_ENV, cookies) is correct.
function applyEnv(env) {
  for (const [key, value] of Object.entries(env || {})) {
    if (typeof value === 'string') process.env[key] = value;
  }
}

function boot() {
  return booting ||= (async () => {
    const [{ default: app }, notifications] = await Promise.all([
      import('../server/app.js'),
      import('../server/notifications.js'),
    ]);
    app.listen(PORT);
    return notifications;
  })();
}

export default {
  async fetch(request, env, ctx) {
    applyEnv(env);
    await boot();
    const url = new URL(request.url);
    const host = url.hostname;
    if (host === 'www.alexeirojas.com' || (url.protocol === 'http:' && (host === 'alexeirojas.com' || host.endsWith('.alexeirojas.com')))) {
      url.protocol = 'https:';
      if (host === 'www.alexeirojas.com') url.hostname = 'alexeirojas.com';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return runtime.run({ waitUntil: promise => ctx.waitUntil(promise) }, () => handleAsNodeRequest(PORT, request));
    }
    return env.ASSETS.fetch(request);
  },
  async scheduled(controller, env, ctx) {
    applyEnv(env);
    const { worker } = await boot();
    ctx.waitUntil(worker().catch(error => console.error('scheduled_worker_failed', error?.message || error)));
  },
};
