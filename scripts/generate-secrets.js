import { randomBytes, createECDH } from 'node:crypto';

const ecdh = createECDH('prime256v1');
ecdh.generateKeys();

console.log([
  '# Paste these into Cloudflare (Worker -> Settings -> Variables and Secrets) or Vercel -> Settings -> Environment Variables. Never commit them:',
  `ENCRYPTION_KEY=${randomBytes(32).toString('hex')}`,
  `CRON_SECRET=${randomBytes(32).toString('hex')}`,
  `VAPID_PUBLIC_KEY=${ecdh.getPublicKey(null, 'uncompressed').toString('base64url')}`,
  `VAPID_PRIVATE_KEY=${ecdh.getPrivateKey().toString('base64url')}`,
].join('\n'));
