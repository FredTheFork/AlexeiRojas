import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import webpush from 'web-push';
import * as OTPAuth from 'otpauth';

fs.mkdirSync('data',{recursive:true});
const testFile=`data/test-${randomUUID()}.db`;
process.env.TURSO_DATABASE_URL=`file:${testFile}`;
process.env.NODE_ENV='test';
process.env.ADMIN_INITIAL_PASSWORD='password';
process.env.ADMIN_USERNAME='alexeir';
process.env.CRON_SECRET='automated-test-secret';
const keys=webpush.generateVAPIDKeys();process.env.VAPID_PUBLIC_KEY=keys.publicKey;process.env.VAPID_PRIVATE_KEY=keys.privateKey;
const {default:app}=await import('../server/app.js');
const {db,one,run,allowedOrigins,cleanEnv,configIssues,normalizeDatabaseUrl}=await import('../server/db.js');
const {worker,dispatch}=await import('../server/notifications.js');
let server,base,cookie,csrf,id,submissionId,secret,recovery,spareRecovery,thirdRecovery;
const fakeSends=[];webpush.sendNotification=async(subscription,payload)=>{fakeSends.push(JSON.parse(payload));return {statusCode:201};};
async function request(route,{method='GET',body,auth=true,origin=true,headers={}}={}){
 const response=await fetch(base+route,{method,headers:{...(origin?{Origin:base}:{}),...(body?{'Content-Type':'application/json'}:{}),...(auth&&cookie?{Cookie:cookie,'X-CSRF-Token':csrf||''}:{}),...headers},body:body?JSON.stringify(body):undefined});
 return {status:response.status,headers:response.headers,data:await response.json()};
}
async function login(password='password',code){const r=await request('/api/auth/login',{method:'POST',auth:false,body:{username:'alexeir',password,...(code?{code}:{})}});if(r.headers.get('set-cookie')){cookie=r.headers.get('set-cookie').split(';')[0];csrf=(await request('/api/auth/me')).data.csrf;}return r;}
const contact=()=>({submissionId:randomUUID(),type:'contact',fields:{name:'Test Person',email:'test@example.com',cat:'General',msg:'A test enquiry.'}});
before(async()=>{await new Promise(resolve=>{server=app.listen(0,'127.0.0.1',resolve);});base=`http://127.0.0.1:${server.address().port}`;});
after(async()=>{await new Promise(resolve=>server.close(resolve));db.close();for(const suffix of ['','-wal','-shm'])fs.rmSync(testFile+suffix,{force:true});});

test('private API rejects unauthenticated access',async()=>{assert.equal((await request('/api/admin/enquiries',{auth:false})).status,401);assert.equal((await request('/api/admin/export',{auth:false})).status,401);});
test('login checks password and creates HttpOnly cookie',async()=>{assert.equal((await login('wrong')).status,401);const r=await login();assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/HttpOnly/);assert.match(r.headers.get('set-cookie'),/SameSite=Strict/);assert.equal((await request('/api/auth/me')).data.username,'alexeir');});
test('mutations reject forged origins and missing CSRF',async()=>{assert.equal((await request('/api/auth/revoke-others',{method:'POST',body:{},headers:{Origin:'https://evil.example'}})).status,403);assert.equal((await request('/api/auth/revoke-others',{method:'POST',body:{},headers:{'X-CSRF-Token':''}})).status,403);assert.equal((await request('/api/enquiries',{method:'POST',auth:false,origin:false,body:contact()})).status,403);});
test('all public form types persist with stable IDs',async()=>{
 const data=contact();submissionId=data.submissionId;const r=await request('/api/enquiries',{method:'POST',auth:false,body:data});assert.equal(r.status,201);id=r.data.id;
 const speaking={submissionId:randomUUID(),type:'speaking',fields:{name:'Event Team',email:'event@example.com',org:'Test School',event:'Test event',date:'2027-05-01',place:'London',format:'Workshop',size:'100',topic:'Football'}};
 const mentoring={submissionId:randomUUID(),type:'mentoring',fields:{name:'Test Parent',email:'parent@example.com',session:'Introductory conversation (15–20 min)',date:'2027-01-01',time:'Morning',who:'My child (I am their parent or guardian)',goal:'Confidence',ok:'on'}};
 assert.equal((await request('/api/enquiries',{method:'POST',auth:false,body:speaking})).status,201);assert.equal((await request('/api/enquiries',{method:'POST',auth:false,body:mentoring})).status,201);
 assert.equal((await request('/api/admin/enquiries')).data.items.length,3);
});
test('retrying a submission is idempotent; changing it is a conflict',async()=>{const data={...contact(),submissionId};const r=await request('/api/enquiries',{method:'POST',auth:false,body:data});assert.equal(r.data.id,id);assert.equal((await request('/api/admin/enquiries')).data.items.length,3);data.fields.msg='Changed';assert.equal((await request('/api/enquiries',{method:'POST',auth:false,body:data})).status,409);});
test('simultaneous duplicate submissions save only one record',async()=>{const data=contact();const both=await Promise.all([request('/api/enquiries',{method:'POST',auth:false,body:data}),request('/api/enquiries',{method:'POST',auth:false,body:data})]);assert.equal(both[0].status,201);assert.equal(both[1].status,201);assert.equal(both[0].data.id,both[1].data.id);await request('/api/admin/enquiries/'+both[0].data.id,{method:'DELETE',body:{confirmation:'DELETE'}});});
test('server validates email, enums, date, limits and honeypot',async()=>{
 let data=contact();data.fields.email='not-an-email';assert.equal((await request('/api/enquiries',{method:'POST',auth:false,body:data})).status,400);
 data=contact();data.fields.cat='malicious';assert.equal((await request('/api/enquiries',{method:'POST',auth:false,body:data})).status,400);
 data=contact();data.fields.date='2027-02-31';assert.equal((await request('/api/enquiries',{method:'POST',auth:false,body:data})).status,400);
 data=contact();data.fields.msg='a'.repeat(10001);assert.equal((await request('/api/enquiries',{method:'POST',auth:false,body:data})).status,400);
 data=contact();data.fields.website='https://bot.example';assert.equal((await request('/api/enquiries',{method:'POST',auth:false,body:data})).status,200);assert.equal((await request('/api/admin/enquiries')).data.items.length,3);
});
test('search and category filters operate server-side',async()=>{assert.equal((await request('/api/admin/enquiries?category=Speaking')).data.items.length,1);assert.equal((await request('/api/admin/enquiries?category=Other')).data.items.length,1);assert.equal((await request('/api/admin/enquiries?q=parent%40example.com')).data.items.length,1);});
test('status, unread, notes and optimistic conflict detection',async()=>{
 const e=(await request('/api/admin/enquiries/'+id)).data;
 assert.equal((await request('/api/admin/enquiries/'+id,{method:'PATCH',body:{version:e.version,status:'in_progress',unread:false}})).status,200);
 assert.equal((await request('/api/admin/enquiries/'+id,{method:'PATCH',body:{version:e.version,status:'booked'}})).status,409);
 assert.equal((await request('/api/admin/enquiries/'+id+'/notes',{method:'POST',body:{body:'Private test note'}})).status,200);
 const fresh=(await request('/api/admin/enquiries/'+id)).data;assert.equal(fresh.status,'in_progress');assert.equal(fresh.unread,false);assert.ok(fresh.activity.some(a=>a.body==='Private test note'));
});
test('push subscription validation prevents arbitrary endpoint requests',async()=>{const subscription={endpoint:'https://127.0.0.1/internal',keys:{p256dh:'a'.repeat(80),auth:'a'.repeat(24)}};assert.equal((await request('/api/admin/push/subscribe',{method:'POST',body:{subscription,label:'Test'}})).status,400);subscription.endpoint='https://web.push.apple.com/test';assert.equal((await request('/api/admin/push/subscribe',{method:'POST',body:{subscription,label:'Test iPhone'}})).status,200);});
test('follow-up reminder and durable outbox are deduplicated',async()=>{
 const e=(await request('/api/admin/enquiries/'+id)).data;
 await request('/api/admin/enquiries/'+id,{method:'PATCH',body:{version:e.version,followUp:Date.now()-1000}});
 await worker();await worker();
 assert.equal((await run("SELECT * FROM notifications WHERE kind='followup'")).rows.length,1);
 assert.equal((await run("SELECT * FROM jobs WHERE event_key LIKE 'follow:%'")).rows.length,1);
 assert.ok(fakeSends.some(n=>n.title==='Follow-up due'));assert.ok(fakeSends.every(n=>!JSON.stringify(n).includes('test@example.com')));
});
test('push failures retry without losing the enquiry; expiry disables device',async()=>{
 webpush.sendNotification=async()=>{throw Object.assign(new Error('temporary'),{statusCode:503});};
 await request('/api/admin/push/test',{method:'POST',body:{}});await new Promise(r=>setTimeout(r,50));
 const j=await one("SELECT * FROM jobs WHERE state='pending' ORDER BY created_at DESC LIMIT 1");assert.ok(j);assert.ok(j.attempts>=1);assert.equal((await request('/api/admin/enquiries/'+id)).status,200);
 await run('UPDATE jobs SET available_at=0 WHERE id=?',[j.id]);webpush.sendNotification=async()=>{throw Object.assign(new Error('expired'),{statusCode:410});};await dispatch();
 assert.equal((await one('SELECT state FROM jobs WHERE id=?',[j.id])).state,'cancelled');assert.equal((await one('SELECT enabled FROM subscriptions LIMIT 1')).enabled,0);
});
test('notification reads and settings round-trip',async()=>{await request('/api/admin/notifications/read',{method:'POST',body:{}});assert.ok((await request('/api/admin/notifications')).data.every(n=>n.read_at));const pref={newEnquiries:true,followUps:true,dailySummary:true,summaryHour:7,timezone:'Europe/Lisbon'};assert.equal((await request('/api/admin/settings',{method:'PATCH',body:pref})).status,200);assert.deepEqual((await request('/api/admin/settings')).data.preferences,pref);assert.equal((await request('/api/admin/settings',{method:'PATCH',body:{...pref,timezone:'Invalid/Zone'}})).status,400);});
test('exports include enquiries and notes; deletion erases related records',async()=>{const exportData=(await request('/api/admin/export')).data;assert.equal(exportData.enquiries.length,3);assert.ok(exportData.activity.length);assert.equal((await request('/api/admin/enquiries/'+id,{method:'DELETE',body:{confirmation:'DELETE'}})).status,200);assert.equal((await request('/api/admin/enquiries/'+id)).status,404);assert.equal((await run('SELECT * FROM activity WHERE enquiry_id=?',[id])).rows.length,0);});
test('cron requires secret and updates worker heartbeat',async()=>{assert.equal((await request('/api/cron',{auth:false})).status,401);assert.equal((await request('/api/cron',{auth:false,headers:{Authorization:'Bearer automated-test-secret'}})).status,200);assert.ok((await request('/api/admin/settings')).data.workerLastRun);});
test('password change revokes other sessions and validates strength',async()=>{
 const previous=cookie;await login();
 assert.equal((await request('/api/auth/password',{method:'POST',body:{currentPassword:'password',newPassword:'short'}})).status,400);
 assert.equal((await request('/api/auth/password',{method:'POST',body:{currentPassword:'password',newPassword:'a-unique-strong-test-passphrase'}})).status,200);
 assert.equal((await request('/api/auth/me',{auth:false,headers:{Cookie:previous}})).status,401);
});
test('authenticator setup, challenge, replay defence and recovery codes',async()=>{
 const setup=await request('/api/auth/mfa/setup',{method:'POST',body:{password:'a-unique-strong-test-passphrase'}});assert.equal(setup.status,200);secret=setup.data.secret;
 const totp=new OTPAuth.TOTP({secret:OTPAuth.Secret.fromBase32(secret)});
 const confirm=await request('/api/auth/mfa/confirm',{method:'POST',body:{code:totp.generate()}});assert.equal(confirm.status,200);recovery=confirm.data.recoveryCodes[0];spareRecovery=confirm.data.recoveryCodes[1];thirdRecovery=confirm.data.recoveryCodes[2];assert.equal(confirm.data.recoveryCodes.length,8);
 assert.equal((await login('a-unique-strong-test-passphrase')).data.mfaRequired,true);
 const first=await login('a-unique-strong-test-passphrase',totp.generate());assert.equal(first.status,200);
 assert.equal((await login('a-unique-strong-test-passphrase',totp.generate())).status,401);
 assert.equal((await login('a-unique-strong-test-passphrase',recovery)).status,200);
 assert.equal((await login('a-unique-strong-test-passphrase',recovery)).status,401);
});
test('session expiry, logout and private response caching',async()=>{const me=await request('/api/auth/me');assert.match(me.headers.get('cache-control'),/no-store/);await run('UPDATE sessions SET expires_at=0');assert.equal((await request('/api/admin/enquiries')).status,401);await login('a-unique-strong-test-passphrase',spareRecovery);assert.equal((await request('/api/auth/logout',{method:'POST',body:{}})).status,200);assert.equal((await request('/api/admin/enquiries')).status,401);});
test('backup restores into a fresh database with safe session and push reset',async()=>{
 const {execFileSync}=await import('node:child_process');const {createClient}=await import('@libsql/client');
 const backup=testFile+'.json',restoreFile=testFile+'.restored';
 try{
  execFileSync(process.execPath,['scripts/backup.js',backup],{env:process.env});
  execFileSync(process.execPath,['scripts/restore.js',backup],{env:{...process.env,TURSO_DATABASE_URL:'file:'+restoreFile,CONFIRM_RESTORE:'ERASE_AND_RESTORE'}});
  const restored=createClient({url:'file:'+restoreFile});
  assert.equal((await restored.execute('SELECT count(*) n FROM enquiries')).rows[0].n,2);
  assert.equal((await restored.execute('SELECT count(*) n FROM sessions')).rows[0].n,0);
  assert.equal((await restored.execute('SELECT count(*) n FROM subscriptions WHERE enabled=1')).rows[0].n,0);
  restored.close();
 }finally{for(const f of [backup,restoreFile,restoreFile+'-wal',restoreFile+'-shm'])fs.rmSync(f,{force:true});}
});

test('login and public-form rate limits reject excessive requests',async()=>{await run('DELETE FROM rate_limits');let last;for(let i=0;i<11;i++)last=await request('/api/auth/login',{method:'POST',auth:false,body:{username:'alexeir',password:'wrong'}});assert.equal(last.status,429);for(let i=0;i<21;i++){const data=contact();data.fields.website='bot';last=await request('/api/enquiries',{method:'POST',auth:false,body:data});}assert.equal(last.status,429);});

test('owner can manually add mentoring clients directly in the PWA',async()=>{
 await run('DELETE FROM rate_limits');
 assert.equal((await login('a-unique-strong-test-passphrase',thirdRecovery)).status,200);
 const due=Date.now()+86400000;
 const created=await request('/api/admin/enquiries',{method:'POST',body:{category:'Mentoring',name:'Mateo Silva',phone:'+44 7700 900123',organisation:'U16 Goalkeepers',status:'booked',followUp:due,message:'Working on distribution and pre-trial confidence.'}});
 assert.equal(created.status,201);
 const detail=(await request('/api/admin/enquiries/'+created.data.id)).data;
 assert.equal(detail.category,'Mentoring');
 assert.equal(detail.status,'booked');
 assert.equal(detail.unread,false);
 assert.equal(detail.email,'');
 assert.equal(detail.fields.phone,'+44 7700 900123');
 assert.ok(detail.activity.some(a=>a.body.includes('Added manually')));
});

test('new website enquiries notify every enabled device with useful details and a direct link',async()=>{
 await run('DELETE FROM rate_limits');
 webpush.sendNotification=async(subscription,payload)=>{fakeSends.push(JSON.parse(payload));return {statusCode:201};};
 const sub={endpoint:'https://web.push.apple.com/team-device',keys:{p256dh:'a'.repeat(80),auth:'a'.repeat(24)}};
 assert.equal((await request('/api/admin/push/subscribe',{method:'POST',body:{subscription:sub,label:'Team iPhone'}})).status,200);
 fakeSends.length=0;
 const data={submissionId:randomUUID(),type:'contact',fields:{name:'Ada Lovelace',email:'ada@example.com',cat:'Partnership',msg:'A partnership idea for schools.\nAcross the UK.'}};
 const created=await request('/api/enquiries',{method:'POST',auth:false,body:data});
 assert.equal(created.status,201);
 await worker();
 const sent=fakeSends.find(n=>n.tag===`new:${created.data.id}`);
 assert.ok(sent,'new enquiry push was not sent');
 assert.equal(sent.title,'New partnership enquiry');
 assert.match(sent.body,/Ada Lovelace/);
 assert.match(sent.body,/partnership idea/);
 assert.ok(!sent.body.includes('\n'));
 assert.equal(sent.url,`/admin/?enquiry=${created.data.id}`);
 const row=await request('/api/admin/enquiries/'+created.data.id);
 assert.equal(row.status,200);assert.equal(row.data.name,'Ada Lovelace');
 const bad=await request('/api/enquiries',{method:'POST',auth:false,body:{submissionId:randomUUID(),type:'contact',fields:{name:'',email:'x@example.com',cat:'General',msg:'Hi'}}});
 assert.equal(bad.status,400);assert.equal(bad.data.error,'Please complete your name.');
 assert.equal((await request('/api/admin/push/status?endpoint='+encodeURIComponent(sub.endpoint))).data.enabled,true);
 await run('DELETE FROM subscriptions WHERE endpoint=?',[sub.endpoint]);
 assert.equal((await request('/api/admin/enquiries/'+created.data.id,{method:'DELETE',body:{confirmation:'DELETE'}})).status,200);
});

test('origin configuration, env sanitisation, and Vercel health diagnostics prevent cold-start crashes',async()=>{
 const saved={
  APP_ORIGIN:process.env.APP_ORIGIN,
  VERCEL:process.env.VERCEL,
  TURSO_DATABASE_URL:process.env.TURSO_DATABASE_URL,
  TURSO_AUTH_TOKEN:process.env.TURSO_AUTH_TOKEN,
  ENCRYPTION_KEY:process.env.ENCRYPTION_KEY,
  CRON_SECRET:process.env.CRON_SECRET,
 };
 try{
  delete process.env.APP_ORIGIN;
  assert.deepEqual(allowedOrigins(),[]);
  process.env.APP_ORIGIN='APP_ORIGIN="https://alexeirojas.com/, https://www.alexeirojas.com "';
  assert.deepEqual(allowedOrigins(),['https://alexeirojas.com','https://www.alexeirojas.com']);

  process.env.ENCRYPTION_KEY='ENCRYPTION_KEY="0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"';
  assert.equal(cleanEnv('ENCRYPTION_KEY'),'0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef');

  process.env.VERCEL='1';
  process.env.TURSO_DATABASE_URL='turso://example-org.turso.io';
  assert.equal(normalizeDatabaseUrl(),'https://example-org.turso.io');
  delete process.env.TURSO_AUTH_TOKEN;
  delete process.env.APP_ORIGIN;
  delete process.env.CRON_SECRET;
  let issues=configIssues();
  assert.ok(!issues.some(i=>i.includes('TURSO_DATABASE_URL')));
  assert.ok(issues.some(i=>i.includes('TURSO_AUTH_TOKEN')));
  assert.ok(!issues.some(i=>i.includes('CRON_SECRET')));
  delete process.env.TURSO_DATABASE_URL;
  issues=configIssues();
  assert.ok(issues.some(i=>i.includes('TURSO_DATABASE_URL')));

  const health=await fetch(base+'/api/health');
  assert.equal(health.status,503);
  const body=await health.json();
  assert.equal(body.ok,false);
  assert.ok(Array.isArray(body.issues)&&body.issues.length>=2);
 }finally{
  for(const [k,v] of Object.entries(saved)){
   if(v===undefined)delete process.env[k];else process.env[k]=v;
  }
 }
 const healthy=await fetch(base+'/api/health');
 assert.equal(healthy.status,200);
 assert.equal((await healthy.json()).ok,true);
});

test('public HTML is lightweight, pre-rendered and serves immutable optimized media',async()=>{
 const home=await fetch(base+'/');
 assert.equal(home.status,200);
 const html=await home.text();
 assert.ok(html.length<65000,`Expected lightweight HTML (<65KB), received ${html.length} bytes`);
 assert.ok(html.includes('Alexéi Rojas Fedorushchenko'));
 assert.ok(!html.includes('data:image/'));
 assert.ok(html.includes('srcset="/assets/media/rojas-anim.webp" type="image/webp"'));
 assert.ok(html.includes('srcset="/assets/media/rojas.mp4" type="video/mp4"'));
 const hero=await fetch(base+'/assets/media/hero.webp');
 assert.equal(hero.status,200);
 assert.match(hero.headers.get('cache-control')||'',/immutable/);
 const anim=await fetch(base+'/assets/media/rojas-anim.webp');
 assert.equal(anim.status,200);
 assert.match(anim.headers.get('cache-control')||'',/immutable/);
});

