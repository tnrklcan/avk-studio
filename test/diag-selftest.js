// Kredi harcamaz: kurulum testini (Ayarlar > Flow bağla) iki kez çalıştırır. electron test/diag-selftest.js
const { app } = require('electron');
const path = require('path');
app.setPath('userData', path.join(app.getPath('appData'), 'AVK Studio'));
require('../lib/store').init(app.getPath('userData'));
const browser = require('../lib/browser'); const flow = require('../lib/flow');
app.whenReady().then(async () => {
  try {
    for (let i = 1; i <= 2; i++) console.log('selfTest', i, await flow.selfTest(console.log));
  } catch (e) { console.log('ERR', e.message); }
  await browser.closeBrowser().catch(() => {}); app.quit();
});
