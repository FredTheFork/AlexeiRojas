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

// Parse one HTTP byte-range header against a file size. Returns null when the
// header is missing or malformed and should be ignored, 'unsatisfiable' when a
// valid range falls outside the file, or inclusive { start, end } offsets.
export function parseRange(value, size) {
  if (!value || !Number.isSafeInteger(size) || size <= 0) return null;
  const header = String(value).trim();
  if (!header.startsWith('bytes=')) return null;
  const spec = header.slice(6).trim();
  if (!spec || spec.includes(',')) return null;
  const match = /^(\d*)-(\d*)$/.exec(spec);
  if (!match || (!match[1] && !match[2])) return null;
  const [, rawStart, rawEnd] = match;
  if (!rawStart) {
    const suffix = Number(rawEnd);
    if (!Number.isSafeInteger(suffix)) return null;
    if (suffix <= 0) return 'unsatisfiable';
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(rawStart);
  if (!Number.isSafeInteger(start)) return null;
  if (start >= size) return 'unsatisfiable';
  const end = rawEnd ? Number(rawEnd) : size - 1;
  if (!Number.isSafeInteger(end) || end < start) return null;
  return { start, end: Math.min(end, size - 1) };
}

// Serve static assets with HTTP byte-range support. Safari needs 206 Partial
// Content responses to play video, and the Cloudflare assets binding returns
// the full 200 file even when a Range header is sent.
export async function fetchAsset(request, assets) {
  if (!assets) return new Response('Not found', { status: 404 });
  const method = request.method;
  const range = request.headers.get('range');
  if (!range || (method !== 'GET' && method !== 'HEAD')) return assets.fetch(request);
  const headers = new Headers(request.headers);
  headers.delete('range');
  const response = await assets.fetch(new Request(request.url, { method: 'GET', headers }));
  if (response.status !== 200 || response.headers.has('content-encoding')) return response;
  const body = await response.arrayBuffer();
  const size = body.byteLength;
  const output = new Headers(response.headers);
  output.set('accept-ranges', 'bytes');
  const parsed = parseRange(range, size);
  if (parsed === 'unsatisfiable') {
    output.set('content-range', `bytes */${size}`);
    output.set('content-length', '0');
    return new Response(null, { status: 416, statusText: 'Range Not Satisfiable', headers: output });
  }
  if (!parsed) {
    output.set('content-length', String(size));
    return new Response(method === 'HEAD' ? null : body, { status: 200, headers: output });
  }
  const chunk = body.slice(parsed.start, parsed.end + 1);
  output.set('content-range', `bytes ${parsed.start}-${parsed.end}/${size}`);
  output.set('content-length', String(chunk.byteLength));
  return new Response(method === 'HEAD' ? null : chunk, { status: 206, statusText: 'Partial Content', headers: output });
}
