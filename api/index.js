let appPromise;

export default async function handler(req, res) {
  try {
    if (req.url && !req.url.startsWith('/api')) {
      req.url = '/api' + (req.url.startsWith('/') ? '' : '/') + req.url;
    }
    appPromise ||= import('../server/app.js').then(m => m.default);
    const app = await appPromise;
    return app(req, res);
  } catch (err) {
    appPromise = null;
    console.error('api_boot_failed', err?.message || err);
    res.statusCode = err?.status || 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(
      JSON.stringify({
        error: err?.status && err.status < 500
          ? err.message
          : 'Server startup failed. Visit /api/health or check your hosting environment variables.',
      })
    );
  }
}
