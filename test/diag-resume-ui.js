// Arayüzde "kaldığı yerden devam" testi (kredisiz, sahte yapay zeka): electron test/diag-resume-ui.js <çıktı klasörü>
process.env.AVK_TEST = '1'; process.env.AVK_DEV = '1'; // gerçek kullanıcı ayarlarına asla yazma
const { app, ipcMain } = require('electron');
const fs = require('fs'); const path = require('path'); const os = require('os');
const out = process.argv[2] || os.tmpdir();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'avk-test-'));
app.setPath('userData', tmp);
const png = path.join(tmp, 'kit.png');
fs.copyFileSync(path.join(__dirname, '..', 'build', 'icon.png'), png);
const clips = [{ seconds: 8, turkish_line: 'Merhaba', prompt: 'one' }, { seconds: 8, turkish_line: '', prompt: 'two' }];
const fake = {
  'task.start': () => true,
  'chat.json': ({ template }) => (template === 'ugcScenes' ? { title: 'Serum', clips }
    : template === 'cinematicCharacter' ? { short_description: 'asker', prompt: 'p' }
      : template === 'cinematicStoryboard' ? { panels: [{ time: '0-5', title: 'a', action: 'b' }], storyboard_image_prompt: 'p' } : { prompt: 'video' }),
  'flow.image': ({ dir, name }) => { fs.copyFileSync(png, path.join(dir, name)); return path.join(dir, name); }
};
const real = ipcMain.handle.bind(ipcMain);
ipcMain.handle = (ch, fn) => real(ch, ch !== 'api' ? fn : async (e, name, args) => (fake[name] ? { data: fake[name](args || {}) } : fn(e, name, args)));
const m = require('../main.js');
const store = require('../lib/store');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  store.set('settings', { ...store.get('settings'), outputDir: path.join(tmp, 'cikti') });
  await sleep(4000);
  const w = m.getWin();
  const errors = [];
  w.webContents.on('console-message', (e, ...a) => { const t = e.message || a[1]; if (/error|uncaught/i.test(t)) errors.push(t); });
  const js = async (c) => { const r = await w.webContents.executeJavaScript(c); await sleep(700); return r; };
  const shot = async (n) => fs.writeFileSync(path.join(out, n + '.png'), (await w.webContents.capturePage()).toPNG());
  const click = (t) => js(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===${JSON.stringify(t)}); if(!b) throw new Error('düğme yok'); b.click(); return 1})()`).catch(() => { throw new Error('düğme yok: ' + t); });
  const text = () => js(`document.querySelector('#app').innerText`);
  const restart = async () => { await js('location.reload()'); await sleep(4500); await js(`S.user={full_name:'Deniz'}; S.setup={ready:true}; viewHome(); 1`); };
  const expect = async (s) => { const t = await text(); if (!t.includes(s)) { await shot('hata'); throw new Error('ekranda yok: ' + s); } console.log('OK', s); };
  try {
    await restart();
    // UGC: senaryo aşamasında kapanma
    await js(`startMode('ugc'); W.files.ref.push({path:${JSON.stringify(png)},name:'kit.png'}); 1`);
    await click('İleri');
    await restart(); await expect('Yarım kalan işleriniz'); await shot('1-ana');
    await click('Kaldığım yerden devam et'); await expect('Video konusu veya senaryosu');
    await js(`document.querySelector('textarea').value='Bu serumu iki haftadır kullanıyorum.'; 1`);
    await click('Sahneleri hazırla'); await expect('2 klip hazırlandı');
    // ilk klip bitmiş, ikinci üretilirken kapanmış gibi
    const dir = Object.keys(store.get('drafts'))[0];
    fs.writeFileSync(path.join(dir, 'k1.mp4'), 'v');
    fs.writeFileSync(path.join(dir, 'klip-durumu.json'), JSON.stringify([{ key: '8|one', file: 'k1.mp4' }]));
    await restart(); await click('Kaldığım yerden devam et');
    console.log('DBG', JSON.stringify(Object.values(store.get('drafts')).map(d=>[d.dir===dir, d.state.review && d.state.review.clips, fs.existsSync(path.join(dir,'klip-durumu.json')) && fs.readFileSync(path.join(dir,'klip-durumu.json'),'utf8')]))); await expect('1 klip üretildi'); await shot('2-devam');
    // Sinematik
    store.set('drafts', {});
    await restart(); await js(`startMode('cine'); document.querySelector('textarea').value='Ayda savaşan bir asker'; 1`);
    await click('Karakteri oluştur'); await click('Beğendim, hikayeye geç');
    await js(`document.querySelector('textarea').value='Asker gizemli bir ışık görür.'; 1`);
    await click('Storyboard ve sahneyi hazırla'); await expect('1 klip hazırlandı');
    await restart(); await click('Kaldığım yerden devam et'); await expect('1 klip hazırlandı'); await shot('3-sinema');
    console.log('HATALAR', JSON.stringify(errors));
  } catch (e) { console.log('BAŞARISIZ', e.message, JSON.stringify(errors)); process.exitCode = 1; }
  app.exit(process.exitCode || 0);
});
