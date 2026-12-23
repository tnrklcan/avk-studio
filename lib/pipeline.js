// Üretim hattı: klipleri sırayla üretir, reddedilirse promptu yumuşatıp tekrar dener, sonunda birleştirir.
const fs = require('fs');
const path = require('path');
const os = require('os');
const flow = require('./flow');
const chat = require('./chat');
const stitch = require('./stitch');
const T = require('./templates');
const store = require('./store');
const CLIPS = require('./clips');

let cancelled = false;
const cancel = () => { cancelled = true; };
const reset = () => { cancelled = false; };
const check = () => { if (cancelled) { const e = new Error('Durduruldu.'); e.code = 'CANCELLED'; throw e; } };

function outputRoot() {
  const dir = store.get('settings').outputDir || path.join(os.homedir(), 'Documents', 'AVK Studio');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function projectDir(name) {
  const safe = (name || 'Proje').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 50) || 'Proje';
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const dir = path.join(outputRoot(), `${safe} ${stamp}`);
  fs.mkdirSync(dir, { recursive: true });
  store.addProject({ id: dir, title: (name || 'Proje'), dir, final: null, date: new Date().toISOString() });
  return dir;
}

async function makeImage({ prompt, files = [], dir, name, aspect, log, provider }) {
  reset();
  const out = path.join(dir, name || `gorsel-${Date.now()}.png`);
  try {
    await flow.generate({ kind: 'image', prompt, files, outFile: out, aspect, log, cancelled: () => cancelled });
  } catch (e) {
    if (e.code === 'REJECTED') {
      log('Flow isteği reddetti, prompt yumuşatılıp yeniden deneniyor...');
      const j = await chat.askJson(provider, T.softenPrompt({ prompt, reason: e.message }), [], { log });
      await flow.generate({ kind: 'image', prompt: j.prompt, files, outFile: out, aspect, log, cancelled: () => cancelled });
    } else throw e;
  }
  return out;
}

// Yarım kalan üretim: biten klipler proje klasöründeki dosyaya yazılır, devam edilince tekrar üretilmez (kredi harcanmaz).
const stateFile = (dir) => path.join(dir, 'klip-durumu.json');
const clipKey = (c) => `${c.seconds || ''}|${c.prompt}${c.frame ? '|' + c.frame : ''}`;
function doneClips(dir, clips) {
  let saved = [];
  try { saved = JSON.parse(fs.readFileSync(stateFile(dir), 'utf8')); } catch (_) { return []; }
  const out = [];
  for (let i = 0; i < clips.length; i++) { // yalnız baştan kesintisiz eşleşenler
    const s = saved[i];
    const file = s && path.join(dir, s.file);
    if (!s || s.key !== clipKey(clips[i]) || !fs.existsSync(file) || !fs.statSync(file).size) break;
    out.push({ key: s.key, file: s.file });
  }
  return out;
}

// clips: [{prompt, turkish_line, seconds}]; refs: kimlik/ürün görselleri; chain: önceki klibin son karesini sonrakine ver
async function runClips({ clips, refs = [], chain = true, startFrame = null, seconds, aspect, model, limit, dir, title, provider, log, progress }) {
  reset();
  const files = [];
  let prevFrame = null;
  if (startFrame) {
    prevFrame = path.join(dir, `devam-baslangic-${Date.now()}.jpg`);
    await stitch.lastFrame(startFrame, prevFrame).catch(() => { prevFrame = null; });
  }
  const done = doneClips(dir, clips);
  for (const d of done) files.push(path.join(dir, d.file));
  if (done.length) {
    log(`${done.length} klip daha önce üretilmişti, kalan klipten devam ediliyor.`);
    if (chain && done.length < clips.length) {
      prevFrame = path.join(dir, `son-kare-${Date.now().toString(36)}-devam.jpg`);
      await stitch.lastFrame(files[files.length - 1], prevFrame).catch(() => { prevFrame = null; });
    }
  }
  const stop = limit ? Math.min(limit, clips.length) : clips.length; // "önce 1 klip dene"
  for (let i = done.length; i < stop; i++) {
    check();
    progress({ index: i, total: clips.length, state: 'running' });
    log(`Klip ${i + 1}/${clips.length} başlıyor...`);
    const out = path.join(dir, `klip-${Date.now().toString(36)}-${String(i + 1).padStart(2, '0')}.mp4`);
    const tmp = out.replace(/\.mp4$/, '-indiriliyor.mp4'); // yarım inen dosya hazır sayılmasın
    // sahneye özel onaylanmış başlangıç karesi varsa o, yoksa zincirde önceki klibin son karesi
    const useFrame = clips[i].frame || (chain && prevFrame ? prevFrame : null);
    if (clips[i].frame && !fs.existsSync(clips[i].frame)) throw new Error(`${i + 1}. sahnenin başlangıç görseli bulunamadı. Kareler adımından yeniden üretin.`);
    let prompt = clips[i].prompt;
    let attempt = 0;
    for (;;) {
      try {
        await flow.generate({ kind: 'video', prompt, files: useFrame ? [] : refs, startFrame: useFrame, outFile: tmp, aspect, seconds: clips[i].seconds || seconds, model, log, cancelled: () => cancelled });
        break;
      } catch (e) {
        check();
        attempt++;
        // Yalnız reddedilen istek BİR kez yumuşatılıp denenir (reddedilen üretim kredi harcamaz).
        // Zaman aşımı/indirme hatasında otomatik tekrar yok: video Flow'da üretilmiş olabilir.
        if (e.code === 'REJECTED' && attempt <= 1) {
          log('Flow isteği reddetti, prompt yumuşatılıp yeniden deneniyor...');
          const j = await chat.askJson(provider, T.softenPrompt({ prompt, reason: e.message }), [], { log });
          prompt = CLIPS.cleanPrompt(j.prompt, clips[i].turkish_line);
        } else {
          if (e.code === 'TIMEOUT' || e.code === 'DOWNLOAD') e.message += ' Flow\'da video oluştuysa oradan indirip "Flow\'dan indirdiğim videoyu kullan" düğmesiyle ekleyin; yeniden kredi harcamazsınız.';
          throw e;
        }
      }
    }
    fs.renameSync(tmp, out);
    files.push(out);
    done.push({ key: clipKey(clips[i]), file: path.basename(out) });
    fs.writeFileSync(stateFile(dir), JSON.stringify(done));
    progress({ index: i, total: clips.length, state: 'done', file: out });
    if (chain && i < clips.length - 1) {
      prevFrame = path.join(dir, `son-kare-${Date.now().toString(36)}-${i + 1}.jpg`);
      await stitch.lastFrame(out, prevFrame).catch(() => { prevFrame = null; });
    }
  }
  check();
  if (stop < clips.length) return { partial: true, clips: files, final: files[files.length - 1] };
  log('Klipler birleştiriliyor...');
  const final = path.join(dir, `${(title || 'video').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'video'}.mp4`);
  await stitch.render(files, final, { smooth: !!chain }); // zincirli klipler yumuşak geçişle birleşir
  fs.rmSync(stateFile(dir), { force: true }); // tamamlandı: yeniden üretim istenirse sıfırdan
  return { clips: files, final };
}

async function merge({ files, dir, title }) {
  const out = path.join(dir, `${title || 'birlesik'}.mp4`);
  await stitch.concat(files, out);
  return out;
}

// Flow'dan elle indirilen videoyu sıradaki klip yerine koyar (tekrar kredi harcanmasın)
function adoptClip(dir, clips, file) {
  const done = doneClips(dir, clips);
  const i = done.length;
  if (i >= clips.length) return i;
  const name = `klip-${Date.now().toString(36)}-${String(i + 1).padStart(2, '0')}.mp4`;
  fs.copyFileSync(file, path.join(dir, name));
  done.push({ key: clipKey(clips[i]), file: name });
  fs.writeFileSync(stateFile(dir), JSON.stringify(done));
  return done.length;
}
const doneFiles = (dir, clips) => doneClips(dir, clips).map((d) => path.join(dir, d.file));
// Beğenilmeyen klipten itibaren yeniden üretim (dosyalar silinmez)
function dropFrom(dir, clips, index) {
  const done = doneClips(dir, clips).slice(0, index);
  fs.writeFileSync(stateFile(dir), JSON.stringify(done));
  return done.length;
}

function inside(dir) {
  const root = path.resolve(outputRoot());
  const d = path.resolve(dir);
  return d.startsWith(root + path.sep) && d !== root;
}
function removeProjectDir(p) {
  if (p.dir && inside(p.dir) && fs.existsSync(p.dir)) fs.rmSync(p.dir, { recursive: true, force: true });
  store.removeProject(p.id);
}
function deleteProject(id) {
  const p = (store.get('projects') || []).find((x) => x.id === id);
  if (p) removeProjectDir(p);
  return true;
}
function deleteAll() {
  for (const p of [...(store.get('projects') || [])]) removeProjectDir(p);
  return true;
}

module.exports = { adoptClip, doneFiles, dropFrom, doneClips, deleteProject, deleteAll, makeImage, runClips, merge, cancel, projectDir, outputRoot };
