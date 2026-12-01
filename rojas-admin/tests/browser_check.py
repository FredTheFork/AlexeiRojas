from playwright.sync_api import sync_playwright
from pathlib import Path
import json,time,uuid
root=(Path(__file__).resolve().parents[1]/'artifacts');root.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch()
 page=b.new_page(viewport={'width':1440,'height':1000},device_scale_factor=1)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://localhost:3000/admin/',wait_until='networkidle')
 page.screenshot(path=str(root/'login-desktop.png'))
 page.fill('#password','password');page.click('button[type=submit]');page.wait_for_selector('#search')
 page.screenshot(path=str(root/'inbox-desktop.png'))
 page.click('[data-nav=settings]');page.wait_for_selector('#summary-hour');page.screenshot(path=str(root/'settings-desktop.png'),full_page=True)
 for size in [(320,568),(390,844),(768,1024),(1024,768),(1440,1000)]:
  page.set_viewport_size({'width':size[0],'height':size[1]})
  for view in ['inbox','followups','settings']:
   page.locator(f'[data-nav={view}]').first.click(force=True) if size[0]>800 else page.locator(f'.bottom-nav [data-nav={view}]').click()
   page.wait_for_timeout(150)
   scroll=page.evaluate('document.documentElement.scrollWidth')
   if scroll>size[0]:errors.append(f'Overflow {view} {size}: {scroll}')
   if size[0]==390:page.screenshot(path=str(root/f'{view}-phone.png'),full_page=(view=='settings'))
 page.goto('http://localhost:3000/#contact',wait_until='networkidle');page.wait_for_selector('#contact-name')
 page.fill('#contact-name','Website integration test');page.fill('#contact-email','test@example.com');page.select_option('#contact-cat','General');page.fill('#contact-msg','This is a browser integration test.');page.click('form button[type=submit]');page.wait_for_selector('.ok')
 print(json.dumps({'errors':errors,'public_form':'saved successfully'},indent=2))
 b.close()
