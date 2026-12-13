// Kredi harcamaz: referans yükleme, yeniden seçme, başlangıç karesi ve avatar sekmesi. electron test/diag-attach.js <görsel>
const { app } = require('electron');
const path = require('path');
const file = process.argv[process.argv.length - 1];
app.setPath('userData', path.join(app.getPath('appData'), 'AVK Studio'));
require('../lib/store').init(app.getPath('userData'));
const browser = require('../lib/browser'); const flow = require('../lib/flow');
app.whenReady().then(async () => {
  const step = async (n, fn) => { try { const r = await fn(); console.log('OK', n, r === undefined ? '' : JSON.stringify(r)); } catch (e) { console.log('ERR', n, e.message.split('\n')[0]); } };
  try {
    const page = await flow._t.openProject(console.log);
    const conf = (useIngredients) => flow._t.configure(page, { kind: 'video', aspect: '9:16', useIngredients, seconds: 8 });
    await step('yukle', async () => { await conf(true); await flow._t.clear(page); await flow._t.attach(page, [file], console.log); });
    await step('yeniden-sec', async () => { await flow._t.clear(page); await flow._t.attach(page, [file], console.log); });
    await step('baslangic-karesi', async () => { await flow._t.clear(page); await conf(false); await flow._t.attachStartFrame(page, file, console.log); });
    await step('avatar', () => flow.checkAvatar(path.join(app.getPath('temp'), 'avk-avatar.png')));
  } catch (e) { console.log('ERR', e.message); }
  await browser.closeBrowser().catch(() => {}); app.quit();
});
