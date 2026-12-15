import 'dotenv/config';
import app from './app.js';
import { init } from './db.js';
import { worker } from './notifications.js';
await init();
const port=Number(process.env.PORT||3000);
app.listen(port,'0.0.0.0',()=>console.log(`Rojas website and admin ready on port ${port}. Admin: /admin/`));
// Local/long-running hosting only. Vercel uses the authenticated scheduled endpoint.
const timer=setInterval(()=>worker().catch(e=>console.error('worker_failed',e.message)),30000);timer.unref();
worker().catch(e=>console.error('worker_failed',e.message));
