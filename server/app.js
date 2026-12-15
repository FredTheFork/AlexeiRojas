import express from 'express';
import helmet from 'helmet';
import { parse, serialize } from 'cookie';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { waitUntil } from '@vercel/functions';
import { db, init, run, one, atomic, token, hash, passwordHash, checkPassword, encrypt, decrypt, audit, allowedOrigins, cleanEnv, configIssues } from './db.js';
import { queueEvent, dispatch, worker, preferences, pushConfigured } from './notifications.js';
import { runtime } from './runtime.js';

const app=express(),isProd=()=>process.env.NODE_ENV==='production'||Boolean(process.env.VERCEL);
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public');
app.set('trust proxy',1);app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:false,crossOriginEmbedderPolicy:false}));
app.use(express.json({limit:'40kb'}));
app.get('/api/health',async(req,res)=>{
 res.set('Cache-Control','no-store');
 const issues=configIssues();
 if(issues.length)return res.status(503).json({ok:false,issues,error:`Server setup incomplete: ${issues.join(' ')}`});
 try{
  await init();
  await one('SELECT 1');
  const marker=await one("SELECT value FROM settings WHERE key='admin_bootstrap_done'");
  const initial=cleanEnv('ADMIN_INITIAL_PASSWORD');
  return res.json({ok:true,pushConfigured:pushConfigured(),syncFlag:cleanEnv('ADMIN_PASSWORD_SYNC')==='true',initialPasswordPresent:Boolean(initial),markerMatchesEnv:Boolean(marker?.value&&initial&&checkPassword(initial,marker.value))});
 }catch(e){
  return res.status(503).json({ok:false,error:e?.status?e.message:'Database connection failed. Check TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.'});
 }
});
app.use('/api',async(req,res,next)=>{try{await init();res.set('Cache-Control','no-store');res.set('Vary','Cookie');next();}catch(e){next(e);}});
const fail=(status,message)=>Object.assign(new Error(message),{status});
const wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(next);
function deviceLabel(ua){const device=/iPhone/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/Macintosh/.test(ua)?'Mac':/Linux/.test(ua)?'Linux':'Device';const browser=/Edg\//.test(ua)?'Edge':/Firefox\//.test(ua)?'Firefox':/Chrome\//.test(ua)?'Chrome':/Safari\//.test(ua)?'Safari':'browser';return `${device} · ${browser}`;}
const exact=(a,b)=>{const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length && timingSafeEqual(x,y);};
const cookieName=()=>isProd()?'__Host-rojas':'rojas_session';
function cookieOptions(req){const prod=isProd(),preview=!prod&&req.secure;return {httpOnly:true,sameSite:preview?'none':'strict',secure:prod || req.secure,partitioned:preview,path:'/',maxAge:14*86400};}
function origin(req){
 const received=req.get('origin');
 if(!received)throw fail(403,'This request must come from the website.');
 const configured=allowedOrigins();
 const host=req.get('x-forwarded-host')||req.get('host');
 const allowed=configured.length?configured:isProd()?[`https://${host}`]:[`http://${host}`,`https://${host}`];
 if(!allowed.includes(received))throw fail(403,'Request origin not allowed.');
}
async function limit(key,max,windowMs){const now=Date.now();const row=await one('INSERT INTO rate_limits(key,count,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires_at<? THEN 1 ELSE count+1 END,expires_at=CASE WHEN expires_at<? THEN excluded.expires_at ELSE expires_at END RETURNING count',[hash(key),now+windowMs,now,now]);if(row.count>max)throw fail(429,'Too many attempts. Please try again later.');}
async function auth(req){const sid=parse(req.headers.cookie||'')[cookieName()];if(!sid)throw fail(401,'Please sign in.');const session=await one('SELECT * FROM sessions WHERE id=? AND expires_at>?',[hash(sid),Date.now()]);if(!session)throw fail(401,'Your session has expired. Please sign in.');req.session=session;if(Date.now()-session.last_seen>60000)await run('UPDATE sessions SET last_seen=? WHERE id=?',[Date.now(),session.id]);return session;}
const protectedRoute=fn=>wrap(async(req,res)=>{await auth(req);if(!['GET','HEAD'].includes(req.method)){origin(req);if(!exact(req.get('x-csrf-token'),req.session.csrf))throw fail(403,'Security check failed. Refresh and try again.');}return fn(req,res);});
let lastOpportunisticSweep=0;
function background(sweep=false){
 const store=runtime.getStore();
 const runWorker=sweep&&(store?.waitUntil||process.env.VERCEL)&&Date.now()-lastOpportunisticSweep>60000;
 if(runWorker)lastOpportunisticSweep=Date.now();
 const promise=(runWorker?worker():dispatch()).catch(e=>console.error('notification_dispatch_failed',e.message));
 if(store?.waitUntil)store.waitUntil(promise);
 else if(process.env.VERCEL)waitUntil(promise);
 else void promise;
}
function serializeEnquiry(row){return {...row,fields:JSON.parse(row.fields),unread:!!row.unread,archived:!!row.archived};}
async function activity(tx,id,kind,body){await tx.execute({sql:'INSERT INTO activity(id,enquiry_id,kind,body,created_at) VALUES(?,?,?,?,?)',args:[token(),id,kind,body,Date.now()]});}
async function verifyMfa(admin,code){
 if(!admin.mfa_secret)return true;
 const totp=new OTPAuth.TOTP({issuer:'Rojas Admin',label:admin.username,algorithm:'SHA1',digits:6,period:30,secret:OTPAuth.Secret.fromBase32(decrypt(admin.mfa_secret))});
 if(/^\d{6}$/.test(code||'')){
  const delta=totp.validate({token:code,window:1});
  if(delta===null)return false;
  const step=Math.floor(Date.now()/30000)+delta;
  const changed=await run('UPDATE admins SET mfa_step=? WHERE id=1 AND mfa_step<?',[step,step]);return !!changed.rowsAffected;
 }
 const codes=JSON.parse(admin.recovery_hashes),at=codes.indexOf(hash(code||''));
 if(at<0)return false;codes.splice(at,1);
 const changed=await run('UPDATE admins SET recovery_hashes=? WHERE id=1 AND recovery_hashes=?',[JSON.stringify(codes),admin.recovery_hashes]);return !!changed.rowsAffected;
}

app.post('/api/auth/login',wrap(async(req,res)=>{
 origin(req);await limit(`login:${req.ip}`,10,15*60000);
 const {username,password,code}=z.object({username:z.string().max(100),password:z.string().max(300),code:z.string().max(100).optional()}).parse(req.body);
 const admin=await one('SELECT * FROM admins WHERE id=1');
 const valid=checkPassword(password,admin.password_hash);
 if(!exact(username,admin.username)||!valid)throw fail(401,'Username or password is incorrect.');
 if(admin.mfa_secret&&!code)return res.json({mfaRequired:true});
 if(!await verifyMfa(admin,code))throw fail(401,'Authenticator or recovery code is incorrect.');
 const sid=token(),csrf=token(),now=Date.now();
 await run('INSERT INTO sessions(id,csrf,created_at,expires_at,last_seen,label,mfa_ok) VALUES(?,?,?,?,?,?,?)',[hash(sid),csrf,now,now+14*86400000,now,deviceLabel(req.get('user-agent')||''),admin.mfa_secret?1:0]);
 res.setHeader('Set-Cookie',serialize(cookieName(),sid,cookieOptions(req)));await audit('Signed in');
 res.json({ok:true});
}));
app.get('/api/auth/me',protectedRoute(async(req,res)=>{const admin=await one('SELECT username,mfa_secret FROM admins WHERE id=1');res.json({username:admin.username,csrf:req.session.csrf,mfaEnabled:!!admin.mfa_secret,localDemo:!isProd(),expiresAt:req.session.expires_at});}));
app.post('/api/auth/logout',protectedRoute(async(req,res)=>{await run('DELETE FROM sessions WHERE id=?',[req.session.id]);await run('UPDATE subscriptions SET enabled=0 WHERE session_id=?',[req.session.id]);res.setHeader('Set-Cookie',serialize(cookieName(),'',{...cookieOptions(req),maxAge:0}));res.json({ok:true});}));
app.post('/api/auth/password',protectedRoute(async(req,res)=>{
 await limit(`security:${req.session.id}`,10,15*60000);
 const data=z.object({currentPassword:z.string().max(300),newPassword:z.string().min(14).max(200),code:z.string().max(100).optional()}).parse(req.body);
 if(data.newPassword.toLowerCase().includes('password'))throw fail(400,'Choose a stronger passphrase without the word password.');
 const admin=await one('SELECT * FROM admins WHERE id=1');
 if(!checkPassword(data.currentPassword,admin.password_hash)||!await verifyMfa(admin,data.code))throw fail(403,'Current password or security code is incorrect.');
 await atomic(async tx=>{await tx.execute({sql:'UPDATE admins SET password_hash=? WHERE id=1',args:[passwordHash(data.newPassword)]});await tx.execute({sql:'DELETE FROM sessions WHERE id!=?',args:[req.session.id]});await tx.execute({sql:'UPDATE subscriptions SET enabled=0 WHERE session_id!=?',args:[req.session.id]});});
 await audit('Password changed; other sessions revoked');res.json({ok:true});
}));
app.get('/api/auth/sessions',protectedRoute(async(req,res)=>{const sessions=(await run('SELECT id,label,created_at,last_seen,expires_at FROM sessions WHERE expires_at>? ORDER BY last_seen DESC',[Date.now()])).rows;res.json(sessions.map(s=>({...s,current:s.id===req.session.id})));}));
app.post('/api/auth/revoke-others',protectedRoute(async(req,res)=>{await run('DELETE FROM sessions WHERE id!=?',[req.session.id]);await run('UPDATE subscriptions SET enabled=0 WHERE session_id!=?',[req.session.id]);await audit('Revoked other devices');res.json({ok:true});}));
app.post('/api/auth/mfa/setup',protectedRoute(async(req,res)=>{
 await limit(`security:${req.session.id}`,10,15*60000);
 const {password}=z.object({password:z.string().max(300)}).parse(req.body),admin=await one('SELECT * FROM admins WHERE id=1');
 if(!checkPassword(password,admin.password_hash))throw fail(403,'Password is incorrect.');
 if(admin.mfa_secret)throw fail(409,'Two-step verification is already enabled.');
 const totp=new OTPAuth.TOTP({issuer:'Rojas Admin',label:admin.username,secret:new OTPAuth.Secret({size:20})});
 await run('UPDATE admins SET mfa_pending=? WHERE id=1',[encrypt(totp.secret.base32)]);
 res.json({secret:totp.secret.base32,qr:await QRCode.toDataURL(totp.toString(),{width:240,margin:2})});
}));
app.post('/api/auth/mfa/confirm',protectedRoute(async(req,res)=>{
 await limit(`security:${req.session.id}`,10,15*60000);
 const {code}=z.object({code:z.string().regex(/^\d{6}$/)}).parse(req.body),admin=await one('SELECT * FROM admins WHERE id=1');
 if(!admin.mfa_pending)throw fail(400,'Start setup first.');
 const totp=new OTPAuth.TOTP({secret:OTPAuth.Secret.fromBase32(decrypt(admin.mfa_pending))});if(totp.validate({token:code,window:1})===null)throw fail(400,'Incorrect code. Try the latest code.');
 const codes=Array.from({length:8},()=>token().slice(0,12));
 await run('UPDATE admins SET mfa_secret=mfa_pending,mfa_pending=NULL,recovery_hashes=?,mfa_step=-1 WHERE id=1',[JSON.stringify(codes.map(hash))]);
 await run('DELETE FROM sessions WHERE id!=?',[req.session.id]);await run('UPDATE subscriptions SET enabled=0 WHERE session_id!=?',[req.session.id]);await audit('Two-step verification enabled');res.json({recoveryCodes:codes});
}));
app.post('/api/auth/mfa/disable',protectedRoute(async(req,res)=>{
 await limit(`security:${req.session.id}`,10,15*60000);const {password,code}=z.object({password:z.string().max(300),code:z.string().max(100)}).parse(req.body),admin=await one('SELECT * FROM admins WHERE id=1');
 if(!checkPassword(password,admin.password_hash)||!await verifyMfa(admin,code))throw fail(403,'Incorrect password or security code.');
 await run("UPDATE admins SET mfa_secret=NULL,recovery_hashes='[]',mfa_step=-1 WHERE id=1");await audit('Two-step verification disabled');res.json({ok:true});
}));

const fieldNames=['name','email','org','phone','event','date','place','format','size','topic','budget','msg','session','time','who','goal','ok','cat','website'];
const fieldsSchema=z.object(Object.fromEntries(fieldNames.map(k=>[k,z.string().max(['msg','goal'].includes(k)?10000:500).optional()]))).strict();
const submissionSchema=z.object({submissionId:z.string().uuid(),type:z.enum(['speaking','mentoring','contact']),fields:fieldsSchema});
function validateSubmission(data){
 const f=data.fields,required=data.type==='speaking'?['name','email','org','event','date','place','format','size','topic']:data.type==='mentoring'?['name','email','session','date','time','who','goal','ok']:['name','email','cat','msg'];
 const labels={name:'your name',email:'your email address',org:'your organisation',event:'the event name',place:'the location',format:'the format',size:'the audience size',topic:'the topic',session:'the session type',time:'the preferred time',who:'who the mentoring is for',goal:'what you would like to talk about',cat:'an enquiry subject',msg:'a message'};
 for(const k of required)if(!f[k]?.trim())throw fail(400,`Please complete ${labels[k]||k}.`);
 if(!z.email().safeParse(f.email).success)throw fail(400,'Enter a valid email address.');
 if(f.date&&!z.iso.date().safeParse(f.date).success)throw fail(400,'Choose a valid date.');
 const choices={format:['Keynote','Panel','Workshop','School or university visit','Interview or fireside chat'],session:['Introductory conversation (15–20 min)','One-to-one mentoring (30–60 min)','Follow-up session'],time:['Morning','Afternoon','Evening'],who:['Myself, I am 18 or over','My child (I am their parent or guardian)'],cat:['Speaking','Mentoring','Media or podcast','Partnership','Football','Education','Social impact','General']};
 for(const [k,values] of Object.entries(choices))if(f[k]&&!values.includes(f[k]))throw fail(400,`Choose a valid ${k}.`);
 if(data.type==='mentoring'&&f.ok!=='on')throw fail(400,'Please accept the mentoring acknowledgement.');
 return data;
}
app.post('/api/enquiries',wrap(async(req,res)=>{
 origin(req);await limit(`submit:${req.ip}`,20,3600000);
 const data=submissionSchema.parse(req.body);if(data.fields.website)return res.json({ok:true});validateSubmission(data);
 delete data.fields.website;const clean=Object.fromEntries(Object.entries(data.fields).map(([k,v])=>[k,v.trim()]));
 const contentHash=hash(JSON.stringify({type:data.type,fields:Object.fromEntries(Object.entries(clean).sort())}));
 const prefs=await preferences(),id=randomUUID(),now=Date.now();let savedId=id;
 await atomic(async tx=>{
  const old=(await tx.execute({sql:'SELECT id,submission_hash FROM enquiries WHERE submission_id=?',args:[data.submissionId]})).rows[0];
  if(old){if(old.submission_hash!==contentHash)throw fail(409,'This submission has already been saved with different details.');savedId=old.id;return;}
  const category=data.type==='contact'?clean.cat:data.type==='speaking'?'Speaking':'Mentoring';
  await tx.execute({sql:'INSERT INTO enquiries(id,submission_id,submission_hash,type,category,name,email,organisation,message,fields,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',args:[id,data.submissionId,contentHash,data.type,category,clean.name,clean.email,clean.org||'',clean.msg||clean.goal||clean.topic||'',JSON.stringify(clean),now,now]});
  await activity(tx,id,'created','Enquiry received from the website');
  const preview=(data.type==='speaking'?(clean.topic||clean.msg):data.type==='mentoring'?(clean.goal||clean.msg):(clean.msg||'')).replace(/\s+/g,' ').trim();
  const who=(clean.org&&clean.org!==clean.name?`${clean.name} · ${clean.org}`:clean.name).slice(0,90);
  const body=preview?`${who}: ${preview.length>140?preview.slice(0,137)+'…':preview}`:`${who} sent an enquiry from the website.`;
  await queueEvent(tx,{key:`new:${id}`,enquiryId:id,title:`New ${category.toLowerCase()} enquiry`,body,notify:prefs.newEnquiries});
 });
 res.status(201).json({ok:true,id:savedId});background(true);
}));
app.get('/api/admin/enquiries',protectedRoute(async(req,res)=>{
 const q=z.object({q:z.string().max(200).default(''),category:z.string().max(50).default('all'),view:z.enum(['all','new','attention','upcoming','archived','closed']).default('all'),cursor:z.coerce.number().int().min(0).default(0)}).parse(req.query);
 const where=[],args=[];where.push(q.view==='archived'?'archived=1':'archived=0');
 if(q.view==='new')where.push("status='new'");if(q.view==='attention'){where.push("status!='closed' AND (unread=1 OR (follow_up IS NOT NULL AND follow_up<=?))");args.push(Date.now());}
 if(q.view==='upcoming'){where.push("status!='closed' AND follow_up IS NOT NULL");}if(q.view==='closed')where.push("status='closed'");
 if(q.category==='Other')where.push("category NOT IN ('Speaking','Mentoring')");else if(q.category!=='all'){where.push('category=?');args.push(q.category);}
 if(q.q){where.push('(name LIKE ? OR email LIKE ? OR organisation LIKE ? OR message LIKE ? OR fields LIKE ?)');for(let i=0;i<5;i++)args.push(`%${q.q}%`);}
 const order=q.view==='upcoming'?'follow_up ASC,created_at DESC':'created_at DESC';
 const now=Date.now();
 const [listRes,counts]=await Promise.all([
  run(`SELECT * FROM enquiries WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 51 OFFSET ?`,[...args,q.cursor]),
  one("SELECT count(*) AS total,coalesce(sum(CASE WHEN archived=0 AND unread=1 THEN 1 ELSE 0 END),0) AS unread,coalesce(sum(CASE WHEN archived=0 AND status='new' THEN 1 ELSE 0 END),0) AS new,coalesce(sum(CASE WHEN archived=0 AND status!='closed' AND (unread=1 OR follow_up<=?) THEN 1 ELSE 0 END),0) AS attention,coalesce(sum(CASE WHEN archived=0 AND status!='closed' AND follow_up IS NOT NULL THEN 1 ELSE 0 END),0) AS upcoming FROM enquiries",[now])
 ]);
 const rows=listRes.rows;
 if((process.env.VERCEL||runtime.getStore()?.waitUntil)&&now-lastOpportunisticSweep>60000)background(true);
 res.json({items:rows.slice(0,50).map(serializeEnquiry),nextCursor:rows.length>50?q.cursor+50:null,counts,serverTime:now});
}));
const manualEnquirySchema=z.object({
 category:z.enum(['Mentoring','Speaking','Media or podcast','Partnership','Football','Education','Social impact','General']).default('Mentoring'),
 name:z.string().trim().min(1,'Enter a name.').max(200),
 email:z.string().trim().max(300).optional().default(''),
 phone:z.string().trim().max(100).optional().default(''),
 organisation:z.string().trim().max(200).optional().default(''),
 session:z.string().trim().max(200).optional().default(''),
 status:z.enum(['new','in_progress','awaiting_reply','booked']).default('in_progress'),
 followUp:z.number().int().positive().nullable().optional().default(null),
 message:z.string().trim().max(10000).optional().default('')
}).strict();
app.post('/api/admin/enquiries',protectedRoute(async(req,res)=>{
 const data=manualEnquirySchema.parse(req.body);
 if(data.email&&!z.email().safeParse(data.email).success)throw fail(400,'Enter a valid email address or leave it blank.');
 if(data.followUp&&data.followUp>Date.now()+5*365*86400000)throw fail(400,'Choose a follow-up within five years.');
 const id=randomUUID(),now=Date.now();
 const type=data.category==='Speaking'?'speaking':data.category==='Mentoring'?'mentoring':'contact';
 const fields={name:data.name,...(data.email?{email:data.email}:{}),...(data.phone?{phone:data.phone}:{}),...(data.organisation?{org:data.organisation}:{}),...(data.session?{session:data.session}:{}),...(data.message?{msg:data.message}:{})};
 await atomic(async tx=>{
  await tx.execute({sql:'INSERT INTO enquiries(id,submission_id,submission_hash,type,category,name,email,organisation,message,fields,status,unread,follow_up,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,0,?,?,?)',args:[id,`manual:${id}`,hash(id),type,data.category,data.name,data.email,data.organisation,data.message,JSON.stringify(fields),data.status,data.followUp,now,now]});
  await activity(tx,id,'created','Added manually in Rojas Admin');
  if(data.followUp)await activity(tx,id,'followup',`Follow-up set for ${new Date(data.followUp).toISOString()}`);
 });
 res.status(201).json({ok:true,id});
}));
app.get('/api/admin/enquiries/:id',protectedRoute(async(req,res)=>{
 const [row,actRes]=await Promise.all([
  one('SELECT * FROM enquiries WHERE id=?',[req.params.id]),
  run('SELECT * FROM activity WHERE enquiry_id=? ORDER BY created_at DESC',[req.params.id])
 ]);
 if(!row)throw fail(404,'Enquiry not found.');
 res.json({...serializeEnquiry(row),activity:actRes.rows});
}));
const patchSchema=z.object({version:z.number().int(),status:z.enum(['new','in_progress','awaiting_reply','booked','closed']).optional(),unread:z.boolean().optional(),archived:z.boolean().optional(),outcome:z.enum(['','completed','declined','not_proceeding','spam']).optional(),followUp:z.number().int().positive().nullable().optional()}).strict();
app.patch('/api/admin/enquiries/:id',protectedRoute(async(req,res)=>{
 const data=patchSchema.parse(req.body),changes=[],args=[];let result;
 await atomic(async tx=>{
  const old=(await tx.execute({sql:'SELECT * FROM enquiries WHERE id=?',args:[req.params.id]})).rows[0];if(!old)throw fail(404,'Enquiry not found.');
  if(old.version!==data.version)throw fail(409,'This enquiry changed on another device. Refresh it before saving.');
  for(const key of ['status','unread','archived','outcome'])if(data[key]!==undefined){changes.push(`${key}=?`);args.push(typeof data[key]==='boolean'?Number(data[key]):data[key]);if(old[key]!==args.at(-1))await activity(tx,old.id,key,`${key==='unread'?(data[key]?'Marked unread':'Marked read'):key==='archived'?(data[key]?'Archived':'Restored'):`${key}: ${String(data[key]).replaceAll('_',' ')}`}`);}
  if(data.followUp!==undefined){if(data.followUp&&data.followUp>Date.now()+5*365*86400000)throw fail(400,'Choose a follow-up within five years.');changes.push('follow_up=?','reminder_for=NULL');args.push(data.followUp);await activity(tx,old.id,'followup',data.followUp?`Follow-up set for ${new Date(data.followUp).toISOString()}`:'Follow-up cleared');}
  if(!changes.length)throw fail(400,'No changes supplied.');
  if(data.status&&data.status!=='closed'){changes.push("outcome=''");}
  if(data.status==='closed')changes.push('follow_up=NULL');
  await tx.execute({sql:`UPDATE enquiries SET ${changes.join(',')},version=version+1,updated_at=? WHERE id=?`,args:[...args,Date.now(),old.id]});
  result=(await tx.execute({sql:'SELECT * FROM enquiries WHERE id=?',args:[old.id]})).rows[0];
 });res.json(serializeEnquiry(result));
}));
app.post('/api/admin/enquiries/:id/notes',protectedRoute(async(req,res)=>{
 const {body}=z.object({body:z.string().trim().min(1).max(10000)}).parse(req.body);
 if(!await one('SELECT id FROM enquiries WHERE id=?',[req.params.id]))throw fail(404,'Enquiry not found.');
 await atomic(tx=>activity(tx,req.params.id,'note',body));res.json({ok:true});
}));
app.delete('/api/admin/enquiries/:id',protectedRoute(async(req,res)=>{
 const {confirmation}=z.object({confirmation:z.literal('DELETE')}).parse(req.body);
 await atomic(async tx=>{for(const table of ['activity','jobs','notifications'])await tx.execute({sql:`DELETE FROM ${table} WHERE enquiry_id=?`,args:[req.params.id]});await tx.execute({sql:'DELETE FROM enquiries WHERE id=?',args:[req.params.id]});});await audit('Permanently deleted an enquiry and associated records');res.json({ok:true});
}));
app.get('/api/admin/export',protectedRoute(async(req,res)=>{
 const [enqRes,actRes]=await Promise.all([run('SELECT * FROM enquiries ORDER BY created_at DESC'),run('SELECT * FROM activity ORDER BY created_at')]);
 res.set('Content-Disposition','attachment; filename="rojas-enquiries.json"');
 res.json({exportedAt:new Date().toISOString(),enquiries:enqRes.rows.map(serializeEnquiry),activity:actRes.rows});
}));
app.get('/api/admin/badge',protectedRoute(async(req,res)=>{res.json(await one('SELECT count(*) AS unread FROM enquiries WHERE unread=1 AND archived=0'));}));
app.get('/api/admin/notifications',protectedRoute(async(req,res)=>{res.json((await run('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 100')).rows);}));
app.post('/api/admin/notifications/read',protectedRoute(async(req,res)=>{await run('UPDATE notifications SET read_at=? WHERE read_at IS NULL',[Date.now()]);res.json({ok:true});}));
app.get('/api/admin/settings',protectedRoute(async(req,res)=>{
 const [settingsRes,jobCounts,devicesRes]=await Promise.all([
  run("SELECT key,value FROM settings WHERE key IN ('preferences','workerLastRun')"),
  one("SELECT coalesce(sum(CASE WHEN state='failed' THEN 1 ELSE 0 END),0) AS failed,coalesce(sum(CASE WHEN state IN ('pending','processing') THEN 1 ELSE 0 END),0) AS pending FROM jobs"),
  run('SELECT id,label,created_at,last_success,last_error,enabled,session_id FROM subscriptions ORDER BY created_at DESC')
 ]);
 const kv=Object.fromEntries(settingsRes.rows.map(r=>[r.key,r.value]));
 const pref=JSON.parse(kv.preferences);
 res.json({preferences:pref,pushConfigured:pushConfigured(),publicKey:cleanEnv('VAPID_PUBLIC_KEY')||null,workerLastRun:kv.workerLastRun?Number(kv.workerLastRun):null,failedJobs:jobCounts.failed,pendingJobs:jobCounts.pending,devices:devicesRes.rows.map(({session_id,...d})=>({...d,current:session_id===req.session.id})),production:isProd(),scheduledWorker:cleanEnv('SCHEDULED_WORKER')==='true',emailConfigured:false});
}));
app.patch('/api/admin/settings',protectedRoute(async(req,res)=>{const pref=z.object({newEnquiries:z.boolean(),followUps:z.boolean(),dailySummary:z.boolean(),summaryHour:z.number().int().min(0).max(23),timezone:z.string().max(100)}).parse(req.body);try{new Intl.DateTimeFormat('en',{timeZone:pref.timezone});}catch{throw fail(400,'Choose a valid time zone.');}await run("UPDATE settings SET value=? WHERE key='preferences'",[JSON.stringify(pref)]);res.json({ok:true});}));
app.post('/api/admin/push/subscribe',protectedRoute(async(req,res)=>{
 if(!pushConfigured())throw fail(503,'Push notifications are not configured on the server.');
 const {subscription,label}=z.object({subscription:z.object({endpoint:z.url().max(2000),expirationTime:z.number().nullable().optional(),keys:z.object({p256dh:z.string().min(50).max(250),auth:z.string().min(10).max(100)})}),label:z.string().min(1).max(100)}).parse(req.body);
 // Restrict to real browser push services; do not let user-supplied endpoints become SSRF.
 const url=new URL(subscription.endpoint);if(url.protocol!=='https:'||url.port||url.username||url.password||!['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].some(h=>url.hostname===h||url.hostname.endsWith('.'+h)))throw fail(400,'Unrecognised browser push endpoint.');
 await run('INSERT INTO subscriptions(id,endpoint,payload,label,created_at,session_id) VALUES(?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET payload=excluded.payload,label=excluded.label,enabled=1,session_id=excluded.session_id,last_error=NULL',[token(),subscription.endpoint,JSON.stringify(subscription),label,Date.now(),req.session.id]);await run('UPDATE subscriptions SET enabled=0 WHERE session_id=? AND endpoint!=?',[req.session.id,subscription.endpoint]);res.json({ok:true});
}));
app.delete('/api/admin/push/:id',protectedRoute(async(req,res)=>{await run('UPDATE subscriptions SET enabled=0 WHERE id=?',[req.params.id]);res.json({ok:true});}));
app.get('/api/admin/push/status',protectedRoute(async(req,res)=>{const {endpoint}=z.object({endpoint:z.url().max(2000)}).parse(req.query);const row=await one('SELECT enabled FROM subscriptions WHERE endpoint=?',[endpoint]);res.json({enabled:!!row?.enabled});}));
app.post('/api/admin/push/test',protectedRoute(async(req,res)=>{const enabled=await one('SELECT count(*) AS n FROM subscriptions WHERE enabled=1');if(!enabled.n)throw fail(400,'Enable notifications on this device first.');await atomic(tx=>queueEvent(tx,{key:`test:${token()}`,title:'You’re all set, Alexéi',body:'Test notification from Rojas Admin.',kind:'test'}));res.json({ok:true,message:'Test queued. Check your device notifications.'});background();}));
app.get('/api/admin/jobs',protectedRoute(async(req,res)=>{res.json((await run('SELECT id,state,attempts,last_error,created_at,completed_at FROM jobs ORDER BY created_at DESC LIMIT 100')).rows);}));
app.post('/api/admin/jobs/retry',protectedRoute(async(req,res)=>{await run("UPDATE jobs SET state='pending',attempts=0,available_at=? WHERE state='failed'",[Date.now()]);res.json({ok:true});background();}));
app.post('/api/admin/worker',protectedRoute(async(req,res)=>{res.json(await worker());}));
app.get('/api/cron',wrap(async(req,res)=>{const secret=cleanEnv('CRON_SECRET');if(!secret||!exact(req.get('authorization'),`Bearer ${secret}`))throw fail(401,'Not authorised.');res.json(await worker());}));

app.use('/api',(req,res)=>res.status(404).json({error:'API route not found.'}));
app.use('/assets',(req,res,next)=>{res.set('Cache-Control','public, max-age=31536000, immutable');next();});
app.use('/admin',(req,res,next)=>{res.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self' https://*.push.apple.com https://fcm.googleapis.com https://updates.push.services.mozilla.com; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");res.set('X-Frame-Options','DENY');res.set('Cache-Control',req.path.includes('/assets/')?'public, max-age=31536000, immutable':'no-cache');res.set('Referrer-Policy','no-referrer');next();});
app.use(express.static(root,{index:'index.html',etag:true}));
app.get('/admin/{*path}',(req,res)=>res.sendFile(path.join(root,'admin/index.html')));
app.use((err,req,res,next)=>{const status=err instanceof z.ZodError?400:err.status?err.status:500;if(status===500)console.error('request_failed',err.message);res.status(status).json({error:status===500?'Something went wrong. Please try again.':err instanceof z.ZodError||err.type==='entity.parse.failed'?'Please check the information you entered.':err.message});});
export default app;
