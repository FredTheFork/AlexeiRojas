import { handleAsNodeRequest } from 'cloudflare:node';
import { runtime } from '../server/runtime.js';
import { withClientIp, applyEnv } from './request.js';

const PORT = 3000;
let booting;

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
    if (url.pathname === '/api/__envkeys') {
      const names = Object.keys(env || {}).sort();
      return Response.json({ env: names }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (host === 'www.alexeirojas.com' || (url.protocol === 'http:' && (host === 'alexeirojas.com' || host.endsWith('.alexeirojas.com')))) {
      url.protocol = 'https:';
      if (host === 'www.alexeirojas.com') url.hostname = 'alexeirojas.com';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      const apiRequest = withClientIp(request);
      return runtime.run({ waitUntil: promise => ctx.waitUntil(promise) }, () => handleAsNodeRequest(PORT, apiRequest));
    }
    return env.ASSETS.fetch(request);
  },
  async scheduled(controller, env, ctx) {
    applyEnv(env);
    const { worker } = await boot();
    ctx.waitUntil(worker().catch(error => console.error('scheduled_worker_failed', error?.message || error)));
  },
};
