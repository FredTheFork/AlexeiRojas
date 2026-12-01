"""Optional WebKit smoke test. Start the local dev server first; not a physical-device push test."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]/'artifacts';root.mkdir(exist_ok=True)
report={'engine':'WebKit','physical_iPhone':False,'errors':[],'checks':[]}
with sync_playwright() as p:
 browser=p.webkit.launch()
 context=browser.new_context(**p.devices['iPhone 13'])
 page=context.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.goto('http://localhost:3000/admin/',wait_until='networkidle')
 page.fill('#password','password');page.click('button[type=submit]');page.wait_for_selector('#search');report['checks'].append('sign in')
 assert page.evaluate('document.documentElement.scrollWidth')<=390;report['checks'].append('phone inbox width')
 if page.locator('[data-enquiry]').count():
  page.locator('[data-enquiry]').first.click();page.wait_for_selector('#note')
  assert page.evaluate('document.documentElement.scrollWidth')<=390;report['checks'].append('enquiry detail')
 page.locator('.bottom-nav [data-nav=settings]').click();page.wait_for_selector('#summary-hour');report['checks'].append('settings and installation instructions')
 page.screenshot(path=str(root/'webkit-iphone-settings.png'),full_page=True)
 page.goto('http://localhost:3000/#mentoring',wait_until='networkidle');page.wait_for_selector('#mentoring-name');report['checks'].append('public mentoring form loads')
 browser.close()
(root/'webkit-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
assert not report['errors']
