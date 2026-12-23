// Flow video ayarlarını döker (üretim yapmaz, kredi harcamaz).
const { app } = require('electron'); const path = require('path');
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(__dirname, '..', 'browsers');
app.setPath('userData', path.join(app.getPath('appData'), 'AVK Studio'));
app.whenReady().then(async () => {
  require('../lib/store').init(app.getPath('userData'));
  const flow = require('../lib/flow'); const browser = require('../lib/browser'); const t = flow._t;
  const dump = async (page, tag) => console.log('=== ' + tag + '\n' + await page.evaluate(() => {
    const o = document.querySelector('.cdk-overlay-container') || document.body;
    return o.innerText.slice(0, 1500) + '\n--- ' + [...o.querySelectorAll('button,input')].map((b) => [b.getAttribute('role') || b.type, b.getAttribute('aria-label'), (b.innerText || '').replace(/\s+/g, ' ').slice(0, 60), b.getAttribute('aria-checked'), b.type === 'range' ? `min=${b.min} max=${b.max} v=${b.value}` : ''].filter(Boolean).join(' | ')).join('\n');
  }));
  try {
    const page = await t.openProject(console.log);
    const info = async (tag) => console.log(tag, await page.evaluate(() => (document.querySelector('.cdk-overlay-container').innerText.match(/Süre\s*\n?\s*\d+\s*sn|\d+\s*kredi[^\n]*/g) || []).join(' | ')));
    for (const sec of [4, 8, 10, 12, 15]) { await t.configure(page, { kind: 'video', aspect: '9:16', useIngredients: true, seconds: sec }); await t.openSettings(page); await info('Omni ' + sec); await page.keyboard.press('Escape'); await browser.sleep(500); }
    await t.openSettings(page);
    await page.locator('button[aria-label*="model" i]').filter({ visible: true }).first().click(); await browser.sleep(800);
    await page.locator('[role="menuitem"]').filter({ hasText: /Veo/ }).first().click(); await browser.sleep(1200);
    await dump(page, 'veo'); await page.keyboard.press('Escape'); await browser.sleep(500);
    await t.openSettings(page);
    await page.locator('button[aria-label*="model" i]').filter({ visible: true }).first().click(); await browser.sleep(800);
    await page.locator('[role="menuitem"]').filter({ hasText: /Omni/ }).first().click(); await browser.sleep(1000);
    await page.keyboard.press('Escape');
  } catch (e) { console.log('HATA', e.message); }
  await browser.closeBrowser(); app.quit();
});
