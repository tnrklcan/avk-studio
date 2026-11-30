// Uçtan uca 3 dk animasyon testi (Flow kredisi harcamaz): TTS -> make. Kullanım: npx electron test/anim-3dk.js <klasör>
const { app } = require('electron'); const path = require('path'); const fs = require('fs');
app.setPath('userData', path.join(app.getPath('appData'), 'AVK Studio'));
require('../lib/store').init(app.getPath('userData'));
const anim = require('../lib/anim'); const aistudio = require('../lib/aistudio'); const browser = require('../lib/browser');
const dir = process.argv[process.argv.length - 1];
const t0 = Date.now(); const ts = () => '[' + Math.round((Date.now() - t0) / 1000) + ' sn]';
const log = (m) => console.log(ts(), m);
const script = fs.readFileSync(path.join(dir, 'metin.txt'), 'utf8');
app.whenReady().then(async () => {
  try {
    let wav = path.join(dir, 'anlatim.wav');
    if (!fs.existsSync(wav)) { const parts = await aistudio.tts(script, dir, { log }); await anim.prepareNarration(parts, wav); }
    const duration = await anim.probeDuration(wav); log('SES SÜRESİ ' + duration.toFixed(1));
    let lastP = 0;
    const res = await anim.make({ script, narration: wav, duration, format: 'yatay', dir, title: 'Test 3dk', log,
      progress: (p) => { if (Date.now() - lastP > 30000) { lastP = Date.now(); log('İLERLEME ' + p.label); } } });
    log('BİTTİ ' + res.final);
  } catch (e) { log('HATA ' + (e.code || '') + ' ' + e.message); }
  await browser.closeBrowser().catch(() => {}); app.quit();
});
