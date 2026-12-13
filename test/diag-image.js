// Kredi harcamaz: görsel ayarlarında model + en-boy seçimini ve video ayarlarını doğrular. electron test/diag-image.js
const { app } = require('electron');
const path = require('path');
app.setPath('userData', path.join(app.getPath('appData'), 'AVK Studio'));
require('../lib/store').init(app.getPath('userData'));
const browser = require('../lib/browser'); const flow = require('../lib/flow');
app.whenReady().then(async () => {
  try {
    const page = await flow._t.openProject(console.log);
    const trig = () => page.locator('button[aria-label*="tetikleyici" i]').filter({ visible: true }).first().innerText();
    for (const [kind, aspect] of [['image', '16:9'], ['image', '9:16'], ['video', '16:9'], ['video', '9:16'], ['image', '16:9']]) {
      await flow._t.configure(page, { kind, aspect, useIngredients: true, seconds: 8, log: console.log });
      console.log(kind, aspect, '->', (await trig()).replace(/\s+/g, ' '));
    }
  } catch (e) { console.log('ERR', e.message); }
  await browser.closeBrowser().catch(() => {}); app.quit();
});
