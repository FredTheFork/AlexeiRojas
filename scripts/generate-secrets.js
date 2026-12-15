import { randomBytes, createECDH } from 'node:crypto';

const ecdh = createECDH('prime256v1');
ecdh.generateKeys();

console.log([
  '# Add these three values to Cloudflare: Worker -> Settings -> Variables and Secrets -> Type: Secret.',
  '# Never commit them.',
  `ENCRYPTION_KEY=${randomBytes(32).toString('hex')}`,
  `VAPID_PUBLIC_KEY=${ecdh.getPublicKey(null, 'uncompressed').toString('base64url')}`,
  `VAPID_PRIVATE_KEY=${ecdh.getPrivateKey().toString('base64url')}`,
].join('\n'));
