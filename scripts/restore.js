import 'dotenv/config';
import fs from 'node:fs';
import { init,db,atomic,SCHEMA_VERSION } from '../server/db.js';
const file=process.argv[2];if(!file||process.env.CONFIRM_RESTORE!=='ERASE_AND_RESTORE'){console.error('Usage: CONFIRM_RESTORE=ERASE_AND_RESTORE node scripts/restore.js backup.json\nThis replaces the connected database. Stop traffic first and restore into a NEW database when testing.');process.exit(1);}
const backup=JSON.parse(fs.readFileSync(file,'utf8'));
if(backup.format!=='rojas-backup-v1')throw new Error('Unknown backup format.');
await init();
const tables=['admins','enquiries','activity','notifications','subscriptions','jobs','settings','audit'];
await atomic(async tx=>{
 for(const name of [...tables].reverse())await tx.execute(`DELETE FROM ${name}`);
 for(const name of tables){for(const row of backup.tables[name]||[]){const columns=Object.keys(row);if(!columns.every(k=>/^[a-z_]+$/.test(k)))throw new Error('Invalid backup columns');await tx.execute({sql:`INSERT INTO ${name}(${columns.join(',')}) VALUES(${columns.map(()=>'?').join(',')})`,args:columns.map(k=>row[k])});}}
 await tx.execute('DELETE FROM sessions');await tx.execute('DELETE FROM rate_limits');
 // Do not send old pending notifications when restoring a historic backup.
 await tx.execute("UPDATE jobs SET state='cancelled',locked_until=NULL WHERE state IN ('pending','processing')");
 await tx.execute('UPDATE subscriptions SET enabled=0');
 await tx.execute({sql:"INSERT INTO settings(key,value) VALUES('schema_version',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",args:[SCHEMA_VERSION]});
});db.close();console.log('Restored. Sessions revoked and historical push jobs cancelled. Sign in and re-enable notifications. ENCRYPTION_KEY must match the backup’s original key.');
