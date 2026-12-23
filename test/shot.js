// Arayüz ekran görüntüsü testi: AVK_DEV=1 AVK_TEST=1 electron test/shot.js <çıktı klasörü>
const { app } = require('electron');
const fs = require('fs'); const path = require('path'); const os = require('os');
const out = process.argv[2] || os.tmpdir();
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'avk-test-')));
const m = require('../main.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  await sleep(1500);
  const w = m.getWin();
  const errors = [];
  w.webContents.on('console-message', (e, ...a) => { const t = e.message || a[1]; if (/error|refused/i.test(t)) errors.push(t); });
  const shot = async (n) => { const img = await w.webContents.capturePage(); fs.writeFileSync(path.join(out, n + '.png'), img.toPNG()); };
  const js = (c) => w.webContents.executeJavaScript(c);
  await js('location.reload()'); await sleep(2100); await shot('0-intro');
  await sleep(2200); await shot('1-login');
  await js(`S.info.platform='mac'; S.user={email:'uye@test.com',full_name:'Deniz Yılmaz',is_admin:true}; S.setup={ready:false,provider:'chatgpt'}; viewSetup(true); 1`);
  await sleep(1500); await shot('2-kurulum');
  await js(`window.avk.call('settings.set',{tests:{flow:true,chatgpt:true}})`);
  await js(`window.avk.call('setup.status').then(s=>{S.setup=s; viewHome();})`); await sleep(1200); await shot('3-ana');
  for (const [n, c] of [['9-studyo', 'viewStudio()'], ['10-kit', "viewStudio('kit')"], ['11-duzenle', "viewStudio('edit')"], ['12-galeri', 'viewGallery()'], ['4-ugc', "startMode('ugc')"], ['5-anim', "startMode('anim')"], ['6-ayarlar', 'viewSettings()'], ['7-videolar', 'viewLibrary()']]) { await js(c); await sleep(1100); await shot(n); }
  await js(`viewHome(); job('Flow: görsel üretiliyor', () => new Promise(()=>{}), {stoppable:true}); 1`); await sleep(900); await shot('8-bekleme');
  console.log('HATALAR', JSON.stringify(errors)); app.quit();
});
