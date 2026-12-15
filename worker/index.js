import { handleAsNodeRequest } from 'cloudflare:node';
import app from '../server/app.js';
import { runtime } from '../server/runtime.js';
import { worker } from '../server/notifications.js';
import { withClientIp } from './request.js';

const PORT = 3000;
app.listen(PORT);

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const host = url.hostname;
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
    ctx.waitUntil(worker().catch(error => console.error('scheduled_worker_failed', error?.message || error)));
  },
};
