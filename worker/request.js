// Cloudflare bindings and secrets live on the `env` argument. Copy string
// values into process.env so the Express app and shared config helpers see
// them; skip bindings that are objects, such as ASSETS.
export function applyEnv(env) {
  for (const [key, value] of Object.entries(env || {})) {
    if (typeof value === 'string') process.env[key] = value;
  }
}

// Cloudflare sets CF-Connecting-IP to the real visitor address. Copy only that
// value into X-Forwarded-For before handing the request to Express, and drop
// any client-supplied value so `trust proxy` rate limits cannot be spoofed or
// collapsed onto the Worker's local socket address.
export function withClientIp(request) {
  const headers = new Headers(request.headers);
  const clientIp = (request.headers.get('cf-connecting-ip') || '').trim();
  if (clientIp) headers.set('x-forwarded-for', clientIp);
  else headers.delete('x-forwarded-for');
  return new Request(request, { headers });
}
