import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import webpush from 'web-push';
if(fs.existsSync('.env')){console.log('.env already exists; not overwritten.');process.exit(0);}
const keys=webpush.generateVAPIDKeys();
fs.mkdirSync('data',{recursive:true});
fs.writeFileSync('.env',`# LOCAL DEVELOPMENT ONLY. Never commit this file.\nPORT=3000\nADMIN_USERNAME=alexeir\nADMIN_INITIAL_PASSWORD=password\nENCRYPTION_KEY=${randomBytes(32).toString('hex')}\nCRON_SECRET=${randomBytes(32).toString('hex')}\nVAPID_PUBLIC_KEY=${keys.publicKey}\nVAPID_PRIVATE_KEY=${keys.privateKey}\nVAPID_SUBJECT=https://example.invalid/admin/\n`,{mode:0o600});
console.log('Local configuration generated. Run npm run dev. Local login: alexeir / password. See DEPLOYMENT.md before deploying.');
