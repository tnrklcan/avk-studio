// Video ekranları uçtan uca (sahte arka uç, kredi ve internet yok):
// AVK_DEV=1 AVK_TEST=1 electron test/ui-video.js <çıktı klasörü>
const { app, ipcMain } = require('electron');
const fs = require('fs'); const path = require('path'); const os = require('os');
const out = process.argv[2] || os.tmpdir();
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'avk-test-')));
const m = require('../main.js');
const CLIPS = require('../lib/clips');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const root = path.join(__dirname, '..');
const img = path.join(root, 'assets', 'art', 'img-scene.jpg');
const vid = path.join(out, 'ornek.mp4');
let done = 0; const seen = [];
const prompt = 'A warm natural shot of the scene, slow dolly in, soft window light, realistic. '.repeat(2);
const scenes = (n) => Array.from({ length: n }, (_, i) => ({ title: 'Sahne ' + (i + 1), what: 'Kadın sabunu gösterir.', turkish_line: 'Bu sabunu kendim yapıyorum.', image_prompt: 'photo', prompt }));
const fake = (name, a) => {
  seen.push(name + (a && a.template ? ':' + a.template : ''));
  if (name === 'project.create') { const d = path.join(out, 'proje'); fs.mkdirSync(d, { recursive: true }); return d; }
  if (name === 'setup.status') return { ready: true, provider: 'chatgpt', flowTested: true, chatTested: true };
  if (name === 'draft.list' || name === 'projects.list' || name === 'image.list') return [];
  if (name === 'files.dataUrl') return 'data:image/jpeg;base64,' + fs.readFileSync(a.path).toString('base64');
  if (name === 'files.pick') return [{ path: img, name: 'foto.jpg', dataUrl: 'data:image/jpeg;base64,' + fs.readFileSync(img).toString('base64') }];
  if (name === 'flow.image') return img;
  if (name === 'draft.doneClips') return Array(done).fill(vid);
  if (name === 'draft.dropFrom') { done = a.index; return done; }
  if (name === 'draft.adopt') { done++; return done; }
  if (name === 'flow.clips') { done = a.limit || a.clips.length; return { partial: done < a.clips.length, clips: Array(done).fill(vid), final: vid }; }
  if (name === 'chat.json') {
    if (a.template === 'zeroPlan') return { title: 'Sabun tanıtımı', scenes: CLIPS.lint(scenes(a.params.count), 8) };
    return { short_description: 'a woman', prompt: 'x' };
  }
  return true;
};
app.whenReady().then(async () => {
  require('child_process').execFileSync(require('ffmpeg-static'), ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=gray:s=360x640:d=1', '-pix_fmt', 'yuv420p', vid]);
  await sleep(1500);
  ipcMain.removeHandler('api');
  ipcMain.handle('api', async (_e, n, a) => { try { return { data: fake(n, a || {}) }; } catch (e) { return { error: e.message }; } });
  const w = m.getWin(); const errors = [];
  w.webContents.on('console-message', (e, ...a) => { const t = e.message || a[1]; if (/error|refused|uncaught/i.test(t)) errors.push(t); });
  const js = (c) => w.webContents.executeJavaScript(c).catch(() => { errors.push('JS: ' + c.slice(0, 90)); });
  const shot = async (n) => { await sleep(900); fs.writeFileSync(path.join(out, n + '.png'), (await w.webContents.capturePage()).toPNG()); };
  const click = async (text) => {
    const ok = await js(`(() => { const b = [...document.querySelectorAll('button, .drop')].filter((x) => x.offsetParent && x.textContent.includes(${JSON.stringify(text)})); const t = b[b.length - 1]; if (!t) return false; t.click(); return true; })()`);
    if (!ok) errors.push('Düğme yok: ' + text);
    await sleep(700);
  };
  await sleep(3500);
  await js(`document.querySelector('.intro')?.remove(); S.info.platform='mac'; S.user={email:'uye@test.com',full_name:'Deniz',is_admin:false}; S.setup={ready:true,provider:'chatgpt'}; viewHome(); 1`);
  await click('Video Oluşturma'); await shot('v1-video');
  await click('Sıfırdan video yap');
  await js(`const t=document.querySelector('textarea'); t.value='El yapımı sabunlarımı tanıtan sıcak bir video'; t.dispatchEvent(new Event('input')); 1`);
  await shot('v2-fikir'); await click('Devam');
  await js(`[...document.querySelectorAll('.drop')][0].click()`); await sleep(500); await click('İleri'); await shot('v3-plan-bos');
  await click('Planı hazırla'); await shot('v4-plan');
  await click('Planı onaylıyorum'); await click('kareyi üret'); await sleep(800); await shot('v5-kareler');
  await click('videoya geç'); await shot('v6-video');
  await click('Önce 1 klip dene'); await shot('v7-onay'); await click('Evet, üret'); await shot('v8-deneme');
  await click('Kalanları üret'); await click('Evet, üret'); await shot('v9-sonuc');
  for (const [n, c] of [['v10-sinema', "startMode('cine')"], ['v11-ugc', "startMode('ugc')"], ['v12-urun', "startMode('product')"], ['v13-anim', "startMode('anim')"]]) { await js(c); await shot(n); }
  console.log('HATALAR', JSON.stringify(errors));
  console.log('CAGRILAR', seen.filter((x) => /chat|flow/.test(x)).join(' '));
  app.quit();
});
