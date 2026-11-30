// Kredi harcamaz: Flow'da yeni proje açar, arayüz öğelerini listeler, ayar menüsünü dener.
const { app } = require('electron');
const fs = require('fs'); const path = require('path');
const out = process.argv[process.argv.length - 1];
app.setPath('userData', path.join(app.getPath('appData'), 'AVK Studio'));
require('../lib/store').init(app.getPath('userData'));
const browser = require('../lib/browser'); const flow = require('../lib/flow');
const dump = (page, tag) => page.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  return {
    url: location.href,
    textboxes: [...document.querySelectorAll('[contenteditable], textarea, [role=textbox], input')].filter(vis).map(e => e.tagName + ' role=' + e.getAttribute('role') + ' ce=' + e.getAttribute('contenteditable') + ' ph=' + (e.getAttribute('placeholder') || e.getAttribute('aria-label') || '') + ' type=' + (e.type || '')),
    buttons: [...document.querySelectorAll('button, [role=button], [role=radio], [role=tab], [role=menuitem], [role=option]')].filter(vis).map(e => (e.getAttribute('role') || e.tagName) + ' | aria=' + (e.getAttribute('aria-label') || '') + ' | ' + e.innerText.replace(/\s+/g, ' ').slice(0, 60))
  };
}).then(d => fs.writeFileSync(path.join(out, tag + '.json'), JSON.stringify(d, null, 1)));
app.whenReady().then(async () => {
  const log = (m) => console.log('LOG', m);
  let page;
  try {
    page = await browser.getPage(flow.SITE, flow.HOME, { forceGoto: true });
    await browser.sleep(6000);
    await page.screenshot({ path: path.join(out, '1-home.png') }); await dump(page, '1-home');
    page = await flow._t.openProject(log);
    console.log('PROJECT OK');
  } catch (e) { console.log('ERR1', e.message); }
  try { page = page || flow._t.session().page; await browser.sleep(4000); await page.screenshot({ path: path.join(out, '2-project.png') }); await dump(page, '2-project'); } catch (e) { console.log('ERR2', e.message); }
  try { await flow._t.configure(page, { kind: 'video', aspect: '9:16', useIngredients: true, seconds: 8 }); console.log('CONFIG OK'); }
  catch (e) { console.log('ERR3', e.message); }
  try { await page.screenshot({ path: path.join(out, '3-after.png') }); await dump(page, '3-after'); } catch (e) {}
  await browser.closeBrowser().catch(() => {}); app.quit();
});
