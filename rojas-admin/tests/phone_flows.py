from playwright.sync_api import sync_playwright
from pathlib import Path
import json,datetime
root=(Path(__file__).resolve().parents[1]/'artifacts');root.mkdir(exist_ok=True)
report={'flows':[],'errors':[]}
with sync_playwright() as p:
 b=p.chromium.launch()
 context=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
 page=context.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.goto('http://localhost:3000/admin/',wait_until='networkidle');page.fill('#password','password');page.click('button[type=submit]');page.wait_for_selector('#search')
 page.locator('[data-enquiry]').first.click();page.wait_for_selector('#note');page.screenshot(path=str(root/'detail-phone.png'),full_page=True)
 page.fill('#note','Unsaved draft should survive a status change.');page.select_option('#status','in_progress');page.wait_for_timeout(200);assert page.input_value('#note')=='Unsaved draft should survive a status change.';report['flows'].append('unsaved note survives status changes')
 page.fill('#note','Browser smoke test: private note saved from a phone-sized screen.');page.click('#note-form button');page.wait_for_selector('.activity-item.note');report['flows'].append('private note persisted')
 page.select_option('#status','in_progress');page.wait_for_timeout(200)
 page.click('[data-action=followup]');page.fill('#follow-date',(datetime.datetime.now()+datetime.timedelta(days=2)).strftime('%Y-%m-%dT%H:%M'));page.click('#followup-form button');page.wait_for_selector('#modal',state='hidden');report['flows'].append('status and follow-up saved')
 page.click('[data-action=mark-unread]');page.wait_for_selector('#search');page.wait_for_timeout(200)
 assert page.locator('.enquiry-card.unread').count()>0;report['flows'].append('mark-unread stays unread after leaving detail')
 for width,height in [(320,568),(390,844),(768,1024),(1024,768),(1440,1000)]:
  page.set_viewport_size({'width':width,'height':height});page.locator('[data-enquiry]').first.click();page.wait_for_selector('#note')
  assert page.evaluate('document.documentElement.scrollWidth')<=width,f'detail overflow at {width}'
  page.locator('.back-link[data-nav=inbox]').click();page.wait_for_selector('#search')
 report['flows'].append('detail responsive at 5 viewport sizes')
 page.set_viewport_size({'width':390,'height':844})
 page.locator('.bottom-nav [data-nav=settings]').click();page.wait_for_selector('#summary-hour')
 page.click('[data-action=change-password]');page.wait_for_selector('#new-password');assert page.get_attribute('#new-password','minlength')=='14';page.click('[data-action=close-modal]')
 page.click('[data-action=sessions]');page.wait_for_selector('[data-action=revoke-others]');page.click('[data-action=close-modal]');report['flows'].append('password and session controls available on phone')
 page.click('[data-action=notifications]');page.wait_for_selector('[data-action=read-notifications]');page.click('[data-action=read-notifications]');page.wait_for_timeout(100);page.click('[data-action=close-modal]');report['flows'].append('in-app notifications readable')
 page.evaluate('navigator.serviceWorker.ready')
 cached=page.evaluate('''async()=>{const result=[];for(const k of await caches.keys()){const c=await caches.open(k);for(const req of await c.keys())result.push(new URL(req.url).pathname);}return result;}''')
 assert not any(x.startswith('/api') for x in cached);report['flows'].append('offline cache excludes private APIs')
 context.set_offline(True);page.wait_for_timeout(100);assert 'offline' in page.locator('#connection-banner').inner_text().lower();report['flows'].append('offline state is labelled')
 context.set_offline(False)
 page.click('.settings-grid [data-action=logout]');page.wait_for_selector('#password');assert page.locator('#note').count()==0;report['flows'].append('logout clears private interface')
 page.screenshot(path=str(root/'login-phone.png'))
 b.close()
(root/'phone-flow-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
