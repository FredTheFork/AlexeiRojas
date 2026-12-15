import 'dotenv/config';
import { init,db,atomic,passwordHash } from '../server/db.js';
const password=process.env.NEW_ADMIN_PASSWORD;
if(!password||password.length<14||password.toLowerCase().includes('password')){console.error('Set NEW_ADMIN_PASSWORD to a unique passphrase of at least 14 characters. This command requires trusted server/database credentials.');process.exit(1);}
await init();await atomic(async tx=>{await tx.execute({sql:'UPDATE admins SET password_hash=? WHERE id=1',args:[passwordHash(password)]});if(process.env.RESET_MFA==='CONFIRM')await tx.execute("UPDATE admins SET mfa_secret=NULL,mfa_pending=NULL,recovery_hashes='[]',mfa_step=-1 WHERE id=1");await tx.execute('DELETE FROM sessions');await tx.execute('UPDATE subscriptions SET enabled=0');});db.close();console.log('Access reset. All sessions and push devices revoked. Sign in again and reconnect notifications.');
