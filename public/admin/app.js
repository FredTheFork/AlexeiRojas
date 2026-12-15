const $=(q,root=document)=>root.querySelector(q);
const requestTimeout=ms=>{if(AbortSignal.timeout)return AbortSignal.timeout(ms);const c=new AbortController();setTimeout(()=>c.abort(new DOMException('Connection timed out','TimeoutError')),ms);return c.signal;};
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
 inbox:'<path d="M4 4h16l2 12v4H2v-4L4 4Z"/><path d="M2 14h6l2 3h4l2-3h6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 settings:'<path d="m9 3-.7 2.3-2.1 1.2L4 6l-2 3.5L3.5 11v2L2 14.5 4 18l2.2-.5 2.1 1.2L9 21h6l.7-2.3 2.1-1.2 2.2.5 2-3.5-1.5-1.5v-2L22 9.5 20 6l-2.2.5-2.1-1.2L15 3H9Z"/><circle cx="12" cy="12" r="3"/>',
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
 back:'<path d="M20 12H4m6-6-6 6 6 6"/>',
 external:'<path d="M14 3h7v7M21 3l-9 9M10 3H3v18h18v-7"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 5 10 8L22 5"/>',
 call:'<path d="M6 3H3C1 13 11 23 21 21v-3l-5-3-3 3-7-7 3-3-3-5Z"/>',
 refresh:'<path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5"/>',
 logout:'<path d="M9 3H3v18h6m5-15 6 6-6 6m-6-6h12"/>',
 archive:'<path d="M3 3h18v5H3zM5 8v13h14V8M10 12h4"/>',
 trash:'<path d="M4 7h16m-10 4v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5"/>',
 alert:'<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5m0 3h.01"/>'
};
const icon=(name,cls='')=>`<svg viewBox="0 0 24 24" aria-hidden="true" class="${cls}">${icons[name]||icons.inbox}</svg>`;
const brand=()=>`<span class="number" aria-hidden="true">12</span><span><b>Alexéi Rojas</b><small>${state.me?.localDemo?'Test workspace':'Private office'}</small></span>`;
const statuses={new:'New',in_progress:'In progress',awaiting_reply:'Awaiting reply',booked:'Booked',closed:'Closed'};
const fieldLabels={org:'Organisation',phone:'Phone number',event:'Event',date:'Requested date',place:'Location',format:'Format',size:'Audience size',topic:'Topic',budget:'Budget',session:'Session',time:'Preferred time (UK)',who:'Who is it for?',goal:'Goals',msg:'Message',cat:'Enquiry category',ok:'Mentoring acknowledgement'};
const state={me:null,settings:null,items:[],counts:{unread:0,new:0,attention:0,upcoming:0},listView:'all',q:'',next:null,detail:null,reg:null,loading:false,requestId:0,noteDraft:'',draftFor:null,lastUrl:location.href};
let toastTimer,searchTimer;
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),5000);}
function current(){const p=new URLSearchParams(location.search);return {page:p.get('view')==='settings'?'settings':'inbox',id:p.get('enquiry')};}
function navigate(page='inbox',id=null){if(state.noteDraft.trim()&&!confirm('Discard your unsaved private note?'))return;state.noteDraft='';state.draftFor=null;const q=id?`?enquiry=${encodeURIComponent(id)}`:page==='inbox'?'':`?view=${page}`;history.pushState(null,'','/admin/'+q);window.scrollTo(0,0);renderShell();route();}
async function api(url,options={}){
 if(!navigator.onLine)throw new Error('You’re offline. Reconnect before reading or saving enquiries.');
 const headers={'Content-Type':'application/json',...(state.me?{'X-CSRF-Token':state.me.csrf}:{}),...options.headers};
 const res=await fetch('/api'+url,{credentials:'same-origin',cache:'no-store',...options,headers,body:options.body===undefined?undefined:JSON.stringify(options.body),signal:requestTimeout(25000)});
 let data;try{data=await res.json();}catch{throw new Error(`The server could not be reached (HTTP ${res.status}). Check /api/health.`);}
 if(!res.ok){if(res.status===401&&url!=='/auth/login'){state.me=null;state.items=[];state.detail=null;state.noteDraft='';state.draftFor=null;renderLogin();}const err=new Error(data.error||'Something went wrong.');err.status=res.status;throw err;}
 return data;
}
const dt=(value,options={})=>value?new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',...options}).format(new Date(Number(value))):'—';
const fullDate=value=>dt(value,{year:'numeric',hour:'2-digit',minute:'2-digit'});
function ago(value){const d=Date.now()-Number(value);if(d<60000)return 'Just now';if(d<3600000)return `${Math.floor(d/60000)}m ago`;if(d<86400000)return `${Math.floor(d/3600000)}h ago`;if(d<7*86400000)return `${Math.floor(d/86400000)}d ago`;return dt(value);}
const initials=name=>String(name).split(/\s+/).filter(Boolean).slice(0,2).map(n=>n[0]).join('').toUpperCase();
const categoryClass=e=>e.category==='Speaking'?'speaking':e.category==='Mentoring'?'mentoring':'other';
const btn=(action,text,type='secondary',ico='')=>`<button type="button" class="btn ${type}" data-action="${action}">${ico?icon(ico):''}${text}</button>`;
function dialog(title,body){const modal=$('#modal');modal.innerHTML=`<div class="dialog-header"><h2 id="modal-title">${title}</h2><button class="icon-btn" data-action="close-modal" aria-label="Close dialog">${icon('close')}</button></div>${body}`;if(!modal.open)modal.showModal();}
function closeDialog(){const modal=$('#modal');if(modal.open)modal.close();}
function errorBlock(error){return `<div class="notice warning">${icon('alert')}<div><strong>We couldn’t load this.</strong>${escape(error.message)}<br><button class="link-btn" data-action="reload">Try again</button></div></div>`;}

function renderLogin(message=''){
 clearInterval(window.refreshTimer);
 $('#app').innerHTML=`<main class="login-layout" id="main"><section class="login-story"><a href="/" class="brand">${brand()}</a><div class="login-copy"><p class="eyebrow">The work beyond the pitch</p><h1>Good things start with a conversation.</h1><p>Your enquiries, opportunities and next steps. Together in one quiet place.</p></div><div class="login-footer">${icon('lock')} A private space. Just for you.</div></section><section class="login-form-wrap"><div class="login-form"><p class="eyebrow">Rojas Admin</p><h2>Welcome back.</h2><p>Sign in to your private office.</p><form id="login-form" class="stack"><div class="field"><label for="username">Username</label><input id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required value="alexeir"></div><div class="field"><label for="password">Password</label><div class="password-wrap"><input id="password" name="password" type="password" autocomplete="current-password" required><button type="button" data-action="show-password">Show</button></div></div><div id="mfa-field"></div><p class="form-error" role="alert">${escape(message)}</p><button class="btn" type="submit">Sign in ${icon('arrow')}</button></form><footer><a class="back-link" href="/">${icon('back')} Back to the website</a><p class="caption" id="login-offline">${navigator.onLine?'Only Alexéi can access this workspace.':'You’re offline. Reconnect to sign in.'}</p></footer></div></section></main>`;
}

function renderShell(){
 state.lastUrl=location.href;
 if(!state.me){renderLogin();return;}
 const c=current(),page=c.id?'inbox':c.page,nav=[['inbox','Inbox','inbox'],['settings','Settings','settings']];
 const navHtml=(mobile=false)=>nav.map(([p,label,i])=>`<a href="${p==='inbox'?'/admin/':`/admin/?view=${p}`}" data-nav="${p}" class="${mobile?'':'nav-item '}${page===p?'active':''}" ${page===p?'aria-current="page"':''}>${icon(i)}<span>${label}</span>${p==='inbox'?`<span class="nav-count${mobile?' bottom-count':''}">${state.counts.unread||''}</span>`:''}</a>`).join('');
 $('#app').innerHTML=`<div class="shell"><aside class="sidebar"><a class="brand" href="/admin/" data-nav="inbox">${brand()}</a><nav aria-label="Workspace">${navHtml()}</nav><div class="sidebar-bottom"><a href="/" target="_blank" rel="noopener">${icon('external')} View website</a><button type="button" data-action="logout">${icon('logout')} Sign out</button></div></aside><div class="workspace"><header class="topbar"><a class="brand mobile-brand" href="/admin/" data-nav="inbox">${brand()}</a><div class="breadcrumb">Private office <span>/</span> ${page==='settings'?'Settings':'Inbox'}</div><div class="right"><span class="sync-label" title="Connection status"><span class="dot"></span><span id="sync-text">${navigator.onLine?'Connected':'Offline'}</span></span></div></header><div id="connection-banner" aria-live="polite"></div><div id="update-banner"></div><main id="main" class="main"><div class="loading">Opening your workspace…</div></main></div><nav class="bottom-nav" aria-label="Workspace">${navHtml(true)}</nav></div>`;
 updateConnection();showUpdate();
}

async function route(){
 if(!state.me)return;
 const c=current();
 try{if(c.id)await loadDetail(c.id);else if(c.page==='settings')await loadSettings();else await loadInbox(true);}catch(e){if(state.me)$('#main').innerHTML=errorBlock(e);}
}

function heading(kicker,title,description){return `<div class="page-heading"><div><p class="eyebrow">${kicker}</p><h1>${title}</h1><p>${description}</p></div></div>`;}

function card(e){
 const cls=categoryClass(e),subject=e.fields.event||e.fields.session||e.fields.topic||e.category+' enquiry';
 return `<button class="enquiry-card ${e.unread?'unread':''}" data-enquiry="${escape(e.id)}"><span class="card-avatar ${cls}">${escape(initials(e.name))}</span><span><span class="card-name">${escape(e.name)}${e.unread?'<span class="dot" aria-label="Unread"></span>':''}${e.organisation?`<span class="org">${escape(e.organisation)}</span>`:''}</span><span class="card-subject">${escape(subject)}</span><span class="card-preview">${escape(e.message)}</span><span class="card-bottom"><span class="category ${cls}">${escape(e.category)}</span><span class="status-pill ${e.status}"><span class="dot"></span>${statuses[e.status]}</span>${e.follow_up&&e.status!=='closed'?`<span class="due">${icon('clock')}${Number(e.follow_up)<Date.now()?'Due ':''}${dt(e.follow_up)}</span>`:''}</span></span><span class="card-date"><span>${ago(e.created_at)}</span>${icon('arrow')}</span></button>`;
}

function emptyHtml(){
 const copy=state.q?['Nothing matched.','Try a different name, organisation or email address.']:state.listView==='upcoming'?['No follow-ups yet.','Set a follow-up on any enquiry and it will appear here.']:state.listView==='archived'?['No archived enquiries.','Enquiries you archive will appear here.']:['No enquiries yet.','New enquiries from the website will appear here.'];
 return `<div class="empty"><span class="empty-icon">${icon(state.listView==='upcoming'?'clock':'inbox')}</span><h2>${copy[0]}</h2><p>${copy[1]}</p></div>`;
}

async function loadInbox(initial=false,append=false){
 const c=current();if(c.id||c.page==='settings')return;
 if(initial){
  state.next=null;
  $('#main').innerHTML=`${heading('Private office','Inbox.','Every enquiry and next step in one place.')}<div class="toolbar"><label class="search">${icon('search')}<span class="sr-only">Search enquiries</span><input id="search" type="search" placeholder="Search enquiries…" value="${escape(state.q)}"></label><div class="list-tools"><label><span class="sr-only">Enquiry view</span><select id="list-view">${[['all','All enquiries'],['new','New'],['attention','Needs attention'],['upcoming','Follow-ups'],['closed','Closed'],['archived','Archived']].map(([v,t])=>`<option value="${v}" ${state.listView===v?'selected':''}>${t}</option>`).join('')}</select></label>${btn('new-client','Add client','secondary small','plus')}<button class="icon-btn" data-action="refresh-inbox" aria-label="Refresh enquiries">${icon('refresh')}</button></div></div><div class="list-heading"><span id="result-label">Loading enquiries…</span></div><div class="enquiry-list" id="enquiry-list"></div><div id="load-more" class="load-more"></div>`;
 }
 const request=++state.requestId;state.loading=true;
 try{
  const data=await api(`/admin/enquiries?${new URLSearchParams({view:state.listView,q:state.q,cursor:append?state.next||0:0})}`);
  if(request!==state.requestId||current().id||current().page!==c.page)return;
  state.items=append?[...state.items,...data.items]:data.items;state.next=data.nextCursor;state.counts=data.counts;updateCounts();
  $('#enquiry-list').innerHTML=state.items.length?state.items.map(card).join(''):emptyHtml();
  const one=state.items.length===1;
  const label=state.listView==='upcoming'?(one?'follow-up':'follow-ups'):(one?'enquiry':'enquiries');
  $('#result-label').textContent=`${state.items.length}${state.next!==null?'+':''} ${label}${state.listView==='archived'?' · archived':''}`;
  $('#load-more').innerHTML=state.next!==null?btn('load-more','Load more','secondary small'):'';
  if($('#sync-text'))$('#sync-text').textContent='Synced just now';
  if(navigator.setAppBadge)navigator.setAppBadge(data.counts.unread).catch(()=>{});
 }finally{state.loading=false;}
}

async function loadDetail(id){
 const request=++state.requestId;let e=await api('/admin/enquiries/'+encodeURIComponent(id));if(request!==state.requestId||current().id!==id)return;
 if(e.unread){try{e={...e,...await api('/admin/enquiries/'+encodeURIComponent(id),{method:'PATCH',body:{version:e.version,unread:false}})};}catch(err){if(err.status!==409)throw err;}}
 if(state.draftFor!==e.id)state.noteDraft='';state.draftFor=e.id;state.detail=e;renderDetail();if($('#sync-text'))$('#sync-text').textContent='Synced just now';
 refreshBadge().catch(()=>{});
}

function renderDetail(){
 const e=state.detail;if(!e)return;
 const cls=categoryClass(e),notes=e.activity.filter(a=>a.kind==='note');
 const details=Object.entries(e.fields).filter(([k,v])=>!['name','email','website','goal','msg','phone'].includes(k)&&v);
 const contactLinks=`${e.email?`<a href="mailto:${encodeURIComponent(e.email)}">${icon('mail')}${escape(e.email)}</a>`:''}${e.fields.phone?`<a href="tel:${escape(e.fields.phone.replace(/[^+\d]/g,''))}">${icon('call')}${escape(e.fields.phone)}</a>`:''}`;
 $('#main').innerHTML=`<div class="row spread detail-top"><a href="/admin/" data-nav="inbox" class="back-link">${icon('back')} Inbox</a><span class="category ${cls}">${escape(e.category)}</span></div><div class="detail-layout"><section class="panel detail-message"><div class="person"><span class="card-avatar ${cls}">${escape(initials(e.name))}</span><div><h1>${escape(e.name)}</h1><p>${e.organisation?escape(e.organisation)+' · ':''}Received ${fullDate(e.created_at)}</p></div></div>${contactLinks?`<div class="contact-links">${contactLinks}</div>`:''}<div class="rule"></div><p class="message">${escape(e.message||'No additional message supplied.')}</p>${details.length?`<div class="rule"></div><dl class="details-grid">${details.map(([k,v])=>`<div class="${['topic','session'].includes(k)?'wide':''}"><dt>${escape(fieldLabels[k]||k)}</dt><dd>${escape(k==='ok'?'Acknowledged':v)}</dd></div>`).join('')}</dl>`:''}</section><aside class="panel detail-aside"><div class="panel-header"><h2>Next steps</h2></div>${e.archived?'<div class="notice warning">This enquiry is archived. Restore it to move it back to your inbox.</div>':''}<div class="detail-actions">${e.email?`<a class="btn" data-action="reply" href="mailto:${encodeURIComponent(e.email)}?subject=${encodeURIComponent('Re: '+(e.fields.event||e.fields.session||e.category+' enquiry'))}">${icon('mail')} Reply by email</a>`:e.fields.phone?`<a class="btn" href="tel:${escape(e.fields.phone.replace(/[^+\d]/g,''))}">${icon('call')} Call client</a>`:''}<div class="field"><label for="status">Status</label><select id="status">${Object.entries(statuses).map(([v,t])=>`<option value="${v}" ${e.status===v?'selected':''}>${t}</option>`).join('')}</select></div>${e.follow_up?`<div class="followup-card"><div class="followup-head">${icon('clock')} Follow-up</div><strong>${fullDate(e.follow_up)}</strong><div class="followup-links"><button type="button" class="link-btn" data-action="followup">Change</button><button type="button" class="link-btn" data-action="clear-followup">Clear</button></div></div>`:btn('followup','Set follow-up','secondary','clock')}</div><div class="rule"></div><div class="manage-actions"><button type="button" class="btn secondary small" data-action="toggle-archive">${icon('archive')} ${e.archived?'Restore':'Archive'}</button><button type="button" class="link-btn" data-action="delete-enquiry">Delete</button></div></aside><section class="panel detail-notes"><div class="panel-header"><h2>Private notes</h2>${icon('lock')}</div>${notes.length?`<div class="activity-list">${notes.map(a=>`<div class="activity-item note"><small>${fullDate(a.created_at)}</small><p>${escape(a.body)}</p></div>`).join('')}</div><div class="rule"></div>`:''}<form class="note-form" id="note-form"><div class="field"><label for="note" class="sr-only">Add a private note</label><textarea id="note" name="body" rows="3" placeholder="Something to remember. Only you can see this." maxlength="10000" required>${escape(state.noteDraft)}</textarea></div><button class="btn secondary small" type="submit">${icon('plus')} Add note</button></form></section></div>`;
}

async function patchDetail(changes,message='Changes saved.'){
 if(!navigator.onLine)throw new Error('You’re offline. Reconnect before saving.');
 const e=state.detail;
 try{const result=await api('/admin/enquiries/'+encodeURIComponent(e.id),{method:'PATCH',body:{version:e.version,...changes}});state.detail={...e,...result};await loadDetail(e.id);toast(message);}
 catch(err){if(err.status===409){await loadDetail(e.id);throw new Error('This enquiry changed on another device. Please review and try again.');}throw err;}
}

function newClientDialog(){
 dialog('Add to inbox.',`<p class="dialog-copy">Save a client or enquiry directly from your phone.</p><form id="new-client-form" class="stack"><div class="field"><label for="nc-category">Category</label><select id="nc-category" name="category">${['Mentoring','Speaking','Media or podcast','General'].map(c=>`<option value="${c}" ${c==='Mentoring'?'selected':''}>${c}</option>`).join('')}</select></div><div class="field"><label for="nc-name">Name</label><input id="nc-name" name="name" required maxlength="200" placeholder="Client or contact name"></div><div class="field"><label for="nc-email">Email (optional)</label><input id="nc-email" name="email" type="email" maxlength="300" placeholder="name@example.com"></div><div class="field"><label for="nc-phone">Phone (optional)</label><input id="nc-phone" name="phone" type="tel" maxlength="100" placeholder="+44…"></div><div class="field"><label for="nc-org">Organisation (optional)</label><input id="nc-org" name="organisation" maxlength="200"></div><div class="field"><label for="nc-msg">Notes (optional)</label><textarea id="nc-msg" name="message" rows="3" maxlength="10000" placeholder="What you are working on together…"></textarea></div><p class="form-error" role="alert"></p><button class="btn" type="submit">Save enquiry ${icon('check')}</button></form>`);
}

function followupDialog(){
 const now=new Date(state.detail.follow_up||Date.now()+86400000);
 const local=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
 dialog('Set a follow-up.',`<p class="dialog-copy">Choose when to follow up. Times use this device’s time zone. You’ll get a reminder if notifications are on.</p><form id="followup-form" class="stack"><div class="field"><label for="follow-date">Date and time</label><input id="follow-date" name="date" type="datetime-local" value="${local}" required></div><p class="form-error" role="alert"></p><button class="btn" type="submit">Save follow-up ${icon('check')}</button></form>`);
}

function deleteDialog(){
 dialog('Delete this enquiry?',`<p class="dialog-copy">This permanently removes ${escape(state.detail.name)}’s enquiry and private notes. This cannot be undone.</p><form id="delete-form" class="stack"><div class="field"><label for="delete-confirm">Type DELETE to confirm</label><input id="delete-confirm" name="confirmation" pattern="DELETE" autocomplete="off" required></div><p class="form-error" role="alert"></p><button class="btn danger" type="submit">Permanently delete</button></form>`);
}

function passwordDialog(){
 dialog('Change your password.',`<p class="dialog-copy">Choose a unique passphrase of at least 14 characters. Other devices will be signed out.</p><form id="password-form" class="stack"><div class="field"><label for="current-password">Current password</label><input id="current-password" name="currentPassword" type="password" autocomplete="current-password" required></div><div class="field"><label for="new-password">New password</label><input id="new-password" name="newPassword" type="password" autocomplete="new-password" minlength="14" maxlength="200" required></div>${state.me.mfaEnabled?'<div class="field"><label for="security-code">Authenticator or recovery code</label><input id="security-code" name="code" autocomplete="one-time-code" required></div>':''}<p class="form-error" role="alert"></p><button class="btn" type="submit">Update password ${icon('lock')}</button></form>`);
}

function notificationSupport(){
 const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 return {installed,ios,supported:'Notification'in window&&'PushManager'in window&&'serviceWorker'in navigator,permission:'Notification'in window?Notification.permission:'unsupported'};
}

async function loadSettings(){
 state.settings=await api('/admin/settings');
 if(current().page!=='settings'||current().id)return;
 const s=state.settings,n=notificationSupport();
 const perm=n.permission==='granted'?'Allowed':n.permission==='denied'?'Blocked in device settings':'Not enabled';
 let deviceOn=false;try{const reg=await activeRegistration();const sub=reg?await reg.pushManager.getSubscription():null;if(sub)deviceOn=!!(await api('/admin/push/status?endpoint='+encodeURIComponent(sub.endpoint))).enabled;}catch{}
 $('#main').innerHTML=`${heading('Private office','Settings.','Notifications, account and your data.')}<div class="settings-grid"><section class="panel"><div class="panel-header"><h2>Notifications</h2>${icon('bell')}</div><p>Get a private alert when a new enquiry arrives or a follow-up is due.</p>${n.installed?'<div class="notice success">'+icon('check')+'<div><strong>Installed app</strong>You’re using Rojas Admin from your Home Screen.</div></div>':''}${n.ios&&!n.installed?'<div class="notice warning"><div><strong>Add to your Home Screen first</strong>In Safari, tap Share, then “Add to Home Screen”. Open the installed app to enable notifications.</div></div>':''}<div class="health-line"><span>Device permission</span><b>${perm}</b></div><div class="health-line"><span>This device</span><b>${deviceOn?'Notifications on':'Notifications off'}</b></div>${!s.pushConfigured?'<div class="notice warning">Push keys are missing on the server. Notifications are unavailable.</div>':''}<div class="settings-cta">${deviceOn?btn('test-push','Send test','secondary'):btn('enable-push','Enable notifications','','bell')+btn('test-push','Send test','secondary')}</div><p class="caption">${deviceOn?'This device is ready. Send a test to check your phone settings.':'A test only works after notifications are enabled on this device.'}</p></section><section class="panel"><div class="panel-header"><h2>Account &amp; data</h2>${icon('lock')}</div><div class="health-line"><span>Username</span><b>${escape(state.me.username)}</b></div><p>Your enquiries and notes stay private on the server. Export a copy at any time.</p>${state.me.localDemo?'<div class="notice warning"><div><strong>Local test workspace</strong>The starter password is for testing only.</div></div>':''}${s.failedJobs?'<div class="notice warning">Some push notifications failed to send.</div>':''}<div class="settings-cta">${btn('change-password','Change password','secondary')}<a class="btn secondary" href="/api/admin/export" download>${icon('download')} Export enquiries</a></div><div class="rule"></div><div class="settings-cta">${btn('logout','Sign out','secondary small','logout')}</div></section></div>`;
}

async function activeRegistration(){
 if(state.reg?.active)return state.reg;
 if(!('serviceWorker'in navigator))return null;
 try{const reg=await Promise.race([navigator.serviceWorker.ready,new Promise(r=>setTimeout(()=>r(null),4000))]);const found=reg||await navigator.serviceWorker.getRegistration();if(found?.active){state.reg=found;return found;}return null;}catch{return null;}
}

async function enablePush(){
 const n=notificationSupport();
 if(!window.isSecureContext)throw new Error('Notifications need an HTTPS website.');
 if(n.ios&&!n.installed)throw new Error('On iPhone, add Rojas Admin to your Home Screen first, then open the installed app.');
 if(!n.supported)throw new Error('Notifications are not available in this browser.');
 if(n.permission==='denied')throw new Error('Notifications are blocked for Rojas Admin in your device settings.');
 if(!state.settings?.publicKey)throw new Error('Push keys are missing on the server.');
 if(n.permission==='default'){const allowed=await Notification.requestPermission();if(allowed!=='granted')throw new Error('Notifications were not allowed on this device.');}
 const reg=await activeRegistration();
 if(!reg)throw new Error('The app is still preparing. Wait a moment, then try again.');
 const key=Uint8Array.from(atob(state.settings.publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const old=await reg.pushManager.getSubscription();
 if(old)await old.unsubscribe().catch(()=>{});
 const subscription=await Promise.race([reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key}),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Could not reach the notification service. Check your connection and try again.')),25000))]);
 await api('/admin/push/subscribe',{method:'POST',body:{subscription:subscription.toJSON(),label:n.ios?'Alexéi’s iPhone':/Android/.test(navigator.userAgent)?'Android phone':'Desktop browser'}});
 toast('This device is connected. Send a test notification next.');
 await loadSettings();
}

async function logout(){
 if(state.noteDraft.trim()&&!confirm('Discard your unsaved private note and sign out?'))return;
 await api('/auth/logout',{method:'POST',body:{}});
 if(navigator.clearAppBadge)navigator.clearAppBadge().catch(()=>{});
 state.me=null;state.settings=null;state.detail=null;state.items=[];state.noteDraft='';state.draftFor=null;closeDialog();renderLogin();
}

function updateConnection(){const slot=$('#connection-banner');if(slot)slot.innerHTML=navigator.onLine?'':'<div class="global-banner">You’re offline. Displayed information may be out of date. Reconnect before making changes.</div>';if($('#sync-text'))$('#sync-text').textContent=navigator.onLine?'Connected':'Offline';}
let pendingUpdate;
function showUpdate(){const el=$('#update-banner');if(el&&pendingUpdate)el.innerHTML='<div class="global-banner update-banner">A new version is ready. Finish any unsaved notes before updating. <button class="link-btn" data-action="update-app">Update app</button></div>';}
async function registerWorker(){if(!('serviceWorker'in navigator)||!window.isSecureContext)return;try{state.reg=await navigator.serviceWorker.register('/admin/sw.js',{scope:'/admin/'});if(state.reg.waiting){pendingUpdate=state.reg.waiting;showUpdate();}state.reg.addEventListener('updatefound',()=>{const w=state.reg.installing;w?.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller){pendingUpdate=w;showUpdate();}});});}catch{console.warn('Offline app setup unavailable.');}}
window.addEventListener('online',()=>{updateConnection();if(state.me&&!current().id&&current().page!=='settings')loadInbox().catch(()=>{});});
window.addEventListener('offline',updateConnection);
window.addEventListener('popstate',()=>{if(state.noteDraft.trim()&&!confirm('Discard your unsaved private note?')){history.pushState(null,'',state.lastUrl);return;}state.noteDraft='';state.draftFor=null;if(state.me){renderShell();route();}});
window.addEventListener('beforeunload',e=>{if(state.noteDraft.trim()){e.preventDefault();e.returnValue='';}});
window.addEventListener('pageshow',()=>{if(state.me)api('/auth/me').catch(()=>{});});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state.me){api('/auth/me').then(()=>{if(!current().id&&current().page!=='settings')return loadInbox();return refreshBadge();}).catch(()=>{});}});

document.addEventListener('click',async event=>{
 const nav=event.target.closest('[data-nav]');if(nav){event.preventDefault();navigate(nav.dataset.nav);return;}
 const card=event.target.closest('[data-enquiry]');if(card){navigate('inbox',card.dataset.enquiry);return;}
 const action=event.target.closest('[data-action]');if(!action)return;const name=action.dataset.action;
 if(name==='reply'){toast('Opening your email app…');return;}
 event.preventDefault();
 try{
  switch(name){
   case 'close-modal':closeDialog();break;
   case 'show-password':{const input=$('#password');input.type=input.type==='password'?'text':'password';action.textContent=input.type==='password'?'Show':'Hide';break;}
   case 'logout':await logout();break;
   case 'reload':await route();break;
   case 'refresh-inbox':await loadInbox();toast('Inbox updated.');break;
   case 'new-client':newClientDialog();break;
   case 'load-more':await loadInbox(false,true);break;
   case 'enable-push':{const label=action.innerHTML;action.disabled=true;action.textContent='Connecting…';try{await enablePush();}finally{if(action.isConnected){action.disabled=false;action.innerHTML=label;}}break;}
   case 'test-push':await api('/admin/push/test',{method:'POST',body:{}});toast('Test queued. Check your device—not just this message.');break;
   case 'followup':followupDialog();break;
   case 'clear-followup':await patchDetail({followUp:null},'Follow-up cleared.');break;
   case 'toggle-archive':await patchDetail({archived:!state.detail.archived},state.detail.archived?'Enquiry restored.':'Enquiry archived.');break;
   case 'delete-enquiry':deleteDialog();break;
   case 'change-password':passwordDialog();break;
   case 'update-app':pendingUpdate?.postMessage({type:'ACTIVATE_UPDATE'});navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});break;
  }
 }catch(e){toast(e.message);}
});

document.addEventListener('input',e=>{if(e.target.id==='note'){state.noteDraft=e.target.value;state.draftFor=state.detail?.id;}if(e.target.id==='search'){state.q=e.target.value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>loadInbox().catch(e=>toast(e.message)),300);}});

document.addEventListener('change',async e=>{const t=e.target;try{if(t.id==='list-view'){state.listView=t.value;await loadInbox();}if(t.id==='status')await patchDetail({status:t.value},'Status updated.');}catch(err){toast(err.message);if(state.detail&&current().id)renderDetail();}});

document.addEventListener('submit',async event=>{
 const f=event.target;if(!f.id)return;event.preventDefault();const data=Object.fromEntries(new FormData(f));const submit=$('button[type="submit"]',f);if(submit)submit.disabled=true;const err=$('.form-error',f);if(err)err.textContent='';
 try{
  switch(f.id){
   case 'login-form':{const r=await api('/auth/login',{method:'POST',body:data});if(r.mfaRequired){$('#mfa-field').innerHTML='<div class="field"><label for="login-code">Authenticator or recovery code</label><input id="login-code" name="code" autocomplete="one-time-code" autofocus required></div>';$('#login-code').focus();break;}state.me=await api('/auth/me');renderShell();await route();startRefresh();break;}
   case 'note-form':await api('/admin/enquiries/'+encodeURIComponent(state.detail.id)+'/notes',{method:'POST',body:data});state.noteDraft='';await loadDetail(state.detail.id);toast('Private note saved.');break;
   case 'new-client-form':{const created=await api('/admin/enquiries',{method:'POST',body:{category:data.category,name:data.name,email:data.email||'',phone:data.phone||'',organisation:data.organisation||'',message:data.message||''}});closeDialog();toast('Saved to your inbox.');navigate('inbox',created.id);break;}
   case 'followup-form':{const ms=new Date(data.date).getTime();if(!Number.isFinite(ms)||ms<=Date.now())throw new Error('Choose a future date and time.');await patchDetail({followUp:ms},'Follow-up set.');closeDialog();break;}
   case 'password-form':await api('/auth/password',{method:'POST',body:data});closeDialog();toast('Password updated. Other devices signed out.');await loadSettings();break;
   case 'delete-form':await api('/admin/enquiries/'+encodeURIComponent(state.detail.id),{method:'DELETE',body:data});state.noteDraft='';closeDialog();navigate('inbox');toast('Enquiry permanently deleted.');break;
  }
 }catch(e){if(err&&err.isConnected)err.textContent=e.message;else toast(e.message);}finally{if(submit?.isConnected)submit.disabled=false;}
});

function updateCounts(){document.querySelectorAll('[data-nav="inbox"] .nav-count').forEach(el=>{el.textContent=state.counts.unread||'';});if(navigator.setAppBadge)navigator.setAppBadge(Number(state.counts.unread)||0).catch(()=>{});}
function refreshBadge(){return api('/admin/badge').then(d=>{state.counts.unread=d.unread;updateCounts();});}
function startRefresh(){clearInterval(window.refreshTimer);window.refreshTimer=setInterval(()=>{if(document.hidden||!navigator.onLine||!state.me||state.loading)return;const c=current();if(!c.id&&c.page!=='settings'){loadInbox().catch(()=>{if($('#sync-text'))$('#sync-text').textContent='Sync paused';});return;}refreshBadge().catch(()=>{});},20000);}
if('serviceWorker'in navigator)navigator.serviceWorker.addEventListener('message',event=>{const data=event.data;if(!data)return;
 if(data.type==='OPEN_ENQUIRY'&&data.enquiryId){
  if(!state.me){history.replaceState(null,'','/admin/?enquiry='+encodeURIComponent(data.enquiryId));return;}
  if(state.noteDraft.trim()&&!confirm('Discard your unsaved private note?'))return;
  navigate('inbox',data.enquiryId);return;
 }
 if(data.type==='PUSH'&&state.me){
  if(data.title)toast(data.body?`${data.title} — ${data.body}`:data.title);
  refreshBadge().catch(()=>{});
  if(!document.hidden&&!current().id&&current().page!=='settings'&&!state.loading)loadInbox().catch(()=>{});
 }
});
(async()=>{registerWorker();try{state.me=await api('/auth/me');renderShell();await route();startRefresh();}catch(e){if(!state.me)renderLogin(e.status===401?'':e.status===503?e.message:navigator.onLine?'Unable to reach your workspace. Please try again.':'You’re offline. Reconnect to sign in.');}})();
