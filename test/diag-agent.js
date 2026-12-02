// Kredi harcamaz: Flow ajanını açar (üyedeki ekran), düğmeleri döker, programın ayarları yapabildiğini dener.
const { app } = require('electron');
const fs = require('fs'); const path = require('path');
const out = process.argv[process.argv.length - 1];
app.setPath('userData', path.join(app.getPath('appData'), 'AVK Studio'));
require('../lib/store').init(app.getPath('userData'));
const browser = require('../lib/browser'); const flow = require('../lib/flow');
const dump = async (page, tag) => {
  await page.screenshot({ path: path.join(out, tag + '.png') });
  const d = await page.evaluate(() => [...document.querySelectorAll('button, [role=textbox]')]
    .filter((e) => e.getBoundingClientRect().width > 0 && !/Google/.test(e.getAttribute('aria-label') || ''))
    .map((e) => e.tagName + ' | aria=' + (e.getAttribute('aria-label') || '') + ' | pressed=' + (e.getAttribute('aria-pressed') || e.getAttribute('aria-checked') || '') + ' | ' + e.innerText.replace(/\s+/g, ' ').slice(0, 50)));
  console.log('--- ' + tag + '\n' + d.join('\n'));
};
app.whenReady().then(async () => {
  try {
    const page = await flow._t.openProject((m) => console.log('LOG', m));
    await browser.sleep(3000);
    const on = page.locator('button[aria-label="Flow ajanı"][aria-pressed="false"]');
    if (await on.count()) await on.click();
    await browser.sleep(2000);
    const side = page.locator('button[aria-label="Yan paneli kullan"]');
    if (await side.count()) await side.click();
    await browser.sleep(4000);
    // 'sub' verilirse ajan ayarları alt sayfası da açılır (üyenin 13:01'deki ekranı)
    if (process.env.AVK_SUB) { await page.locator('button[aria-label="Ajan ayarları"]').click(); await browser.sleep(2000); }
    await dump(page, 'agent-on');
    await flow._t.configure(page, { kind: 'video', aspect: '9:16', useIngredients: true, seconds: 8 });
    console.log('CONFIG OK');
    await dump(page, 'after');
  } catch (e) { console.log('ERR', e.message); }
  await browser.closeBrowser().catch(() => {}); app.quit();
});
