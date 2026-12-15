import 'dotenv/config';
import fs from 'node:fs';
import { init, db } from '../server/db.js';
await init();
const tables=['admins','enquiries','activity','notifications','subscriptions','jobs','settings','audit'];
const tx=await db.transaction('read');
try{
 const out={format:'rojas-backup-v1',createdAt:new Date().toISOString(),tables:{}};
 for(const name of tables)out.tables[name]=(await tx.execute(`SELECT * FROM ${name}`)).rows;
 await tx.commit();
 const file=process.argv[2]||`data/backup-${new Date().toISOString().replaceAll(':','-')}.json`;
 fs.writeFileSync(file,JSON.stringify(out,null,2),{mode:0o600});console.log(`Backup written to ${file}. This contains private data and security hashes. Encrypt it before storing elsewhere. Preserve ENCRYPTION_KEY separately.`);
}finally{tx.close();db.close();}
