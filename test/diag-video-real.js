// Gerçek ChatGPT + Flow ile kredisiz deneme: plan yazdırır, başlangıç karesi üretir (0 kredi),
// video adımlarını "Oluştur"a basmadan hazırlar. electron test/diag-video-real.js <çıktı>
const { app } = require('electron'); const fs = require('fs'); const path = require('path');
const out = process.argv[2];
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(__dirname, '..', 'browsers');
app.setPath('userData', path.join(app.getPath('appData'), 'AVK Studio'));
app.whenReady().then(async () => {
  const store = require('../lib/store'); store.init(app.getPath('userData'));
  const flow = require('../lib/flow'), chat = require('../lib/chat'), T = require('../lib/templates'), CLIPS = require('../lib/clips'), browser = require('../lib/browser');
  const provider = store.get('settings').provider || 'chatgpt';
  const log = (m) => console.log('  ', m);
  const step = async (n, fn) => { const t = Date.now(); try { const r = await fn(); console.log('TAMAM', n, Math.round((Date.now() - t) / 1000) + 'sn'); return r; } catch (e) { console.log('HATA', n, e.message.slice(0, 400)); } };
  const save = (n, j) => fs.writeFileSync(path.join(out, n + '.json'), JSON.stringify(j, null, 2));
  const ask = async (n, tpl, p, files = []) => step(n, async () => { const j = await chat.askJson(provider, T[tpl](p), files, { log }); save(n, j); return j; });
  const kit = path.join(out, 'art', 'sheet.png');
  const desc = 'a young woman with long wavy dark hair, olive skin, navy tank top, dark jeans, black flat shoes';
  chat.resetTask();
  const plan = await ask('zero', 'zeroPlan', { idea: 'El yapımı lavantalı sabunlarımı tanıtan sıcak, samimi bir video', purpose: 'Tanıtım / reklam', count: 2, aspect: '9:16', hasCharacter: true, characterDesc: desc, hasProduct: false, speech: 'talk', camera: 'dollyIn' }, [kit]);
  const sb = await ask('storyboard', 'cinematicStoryboard', { characterDesc: desc, story: 'Terk edilmiş bir deniz fenerinde gizemli bir ışık yanmaya başlar.', aspect: '9:16', genre: 'Gizem' }, [kit]);
  if (sb) await ask('sinema-video', 'cinematicVideo', { characterDesc: desc, panels: sb.panels, aspect: '9:16', camera: 'dollyIn' }, [kit]);
  await ask('urun', 'productShots', { style: 'Lüks ve şık', productNote: 'lavanta sabunu', count: 2, aspect: '9:16' }, [path.join(__dirname, '..', 'assets', 'art', 'img-product.jpg')]);
  let frame = null;
  if (plan) {
    const scenes = CLIPS.lint(plan.scenes, 8);
    for (const s of scenes) console.log('   CUMLE', CLIPS.words(s.turkish_line), s.turkish_line);
    flow.newSession();
    frame = await step('kare', async () => (await flow.generate({ kind: 'image', prompt: scenes[0].image_prompt + '\nThe person is the one in the attached reference: same face, hair, outfit. One full-frame photo, never a reference sheet or blurred face. No text.', files: [kit], outFile: path.join(out, 'kare.png'), aspect: '9:16', log })).file);
    const dry = (n, o) => step(n, async () => { const r = await flow.generate({ kind: 'video', dryRun: true, aspect: '9:16', prompt: scenes[0].prompt, log, ...o }); if (!r.ready) throw new Error('Oluştur düğmesi hazır değil'); await browser.sleep(500); (await browser.getPage(flow.SITE, flow.HOME)).screenshot({ path: path.join(out, n + '.png') }).catch(() => {}); return r; });
    if (frame) {
      await dry('dry-kare-omni8', { startFrame: frame, seconds: 8 });
      await dry('dry-kare-lite', { startFrame: frame, seconds: 8, model: 'lite' });
      await dry('dry-referans-15', { files: [kit, frame], seconds: 15 });
      await dry('dry-kare-omni8-tekrar', { startFrame: frame, seconds: 8 });
    }
  }
  await browser.closeBrowser(); app.quit();
});
