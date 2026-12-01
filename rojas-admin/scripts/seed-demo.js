import 'dotenv/config';
if(process.env.NODE_ENV==='production'||/^libsql:|^https:/.test(process.env.TURSO_DATABASE_URL||''))throw new Error('Demo seeding is local-only.');
const base=process.env.DEMO_ORIGIN||'http://localhost:3000';
const examples=[
 {submissionId:'8cbb5fe5-246b-4b18-af3e-1ef36e099001',type:'speaking',fields:{name:'Amelia Clarke (example)',email:'amelia@example.com',org:'Example Academy',event:'Example: Football & our future',date:'2027-02-18',place:'London',format:'Panel',size:'180 students',topic:'Sustainability in sport',budget:'£500–£1,000',msg:'SAMPLE ENQUIRY — not a real request. We would love to invite you to speak with our sixth form about football, professional standards and making a positive impact.'}},
 {submissionId:'8cbb5fe5-246b-4b18-af3e-1ef36e099002',type:'mentoring',fields:{name:'Daniel Morgan (example)',email:'daniel@example.com',session:'Introductory conversation (15–20 min)',date:'2027-01-12',time:'Evening',who:'My child (I am their parent or guardian)',goal:'SAMPLE ENQUIRY — not a real request. My son is a young goalkeeper working towards academy trials. We would value a conversation about confidence, setbacks and building good training habits.',ok:'on'}},
 {submissionId:'8cbb5fe5-246b-4b18-af3e-1ef36e099003',type:'contact',fields:{name:'Sofia Bennett (example)',email:'sofia@example.com',cat:'Media or podcast',msg:'SAMPLE ENQUIRY — not a real request. Would you be open to joining our football podcast to discuss your journey from academy football to Portugal, and your work beyond the pitch?'}}
];
for(const data of examples){const r=await fetch(base+'/api/enquiries',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(data)});if(!r.ok)throw new Error(await r.text());console.log('Created or already present:',data.type);}
console.log('Three clearly labelled fictional examples added. No production database was seeded.');
