const { app, BrowserWindow, ipcMain, dialog, shell, nativeImage, Menu, Notification } = require('electron');
const path = require('path');
const fs = require('fs');

// Programın içindeki hazır Chromium (Mac sürümünde gömülü gelir)
process.env.PLAYWRIGHT_BROWSERS_PATH = app.isPackaged ? path.join(process.resourcesPath, 'browsers') : path.join(__dirname, 'browsers');

const store = require('./lib/store');
const sb = require('./lib/supabase');
const browser = require('./lib/browser');
const chat = require('./lib/chat');
const flow = require('./lib/flow');
const T = require('./lib/templates');
const pipeline = require('./lib/pipeline');
const aistudio = require('./lib/aistudio');
const anim = require('./lib/anim');
const studio = require('./lib/studio');
const CLIPS = require('./lib/clips');
let animCancelled = false;

let win = null;
app.setName('AVK Sinema');
// Oturum/giriş bilgileri eski klasörde kalsın (ad değişse de yeniden giriş gerekmesin)
if (!process.env.AVK_TEST) app.setPath('userData', path.join(app.getPath('appData'), 'AVK Studio'));
const emit = (evt) => { if (win && !win.isDestroyed()) win.webContents.send('evt', evt); };
const recent = [];
const stamp = () => new Date().toLocaleTimeString('tr-TR');
const log = (m) => { recent.push(stamp() + ' ' + m); if (recent.length > 30) recent.shift(); diag.line(m); emit({ type: 'log', message: m }); };
const diag = require('./lib/diag');
let connectCancelled = false;

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 980, minHeight: 660,
    title: 'AVK Sinema',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    backgroundColor: '#F6F5FB',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, autoplayPolicy: 'no-user-gesture-required' }
  });
  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  Menu.setApplicationMenu(null);
}

// ---------- güncelleme ----------
function cmpVer(a, b) {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1; }
  return 0;
}

async function checkUpdate() {
  let repo = '';
  try { repo = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8')).githubRepo; } catch (_) { return; }
  if (!repo || /BURAYA|YOUR/i.test(repo) || !app.isPackaged) return;
  if (process.platform === 'win32') {
    try {
      const { autoUpdater } = require('electron-updater');
      autoUpdater.autoDownload = true;
      autoUpdater.on('update-available', (i) => emit({ type: 'update', state: 'downloading', version: i.version }));
      autoUpdater.on('update-downloaded', (i) => emit({ type: 'update', state: 'ready', version: i.version }));
      ipcMain.handle('install-update', () => autoUpdater.quitAndInstall());
      autoUpdater.checkForUpdates();
    } catch (_) { /* sessiz */ }
    return;
  }
  // macOS (imzasız uygulamada otomatik kurulum çalışmaz): yeni sürümü haber ver, işlemciye uygun DMG'yi indirt
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { 'User-Agent': 'avk-studio' } });
    const j = await r.json();
    const v = (j.tag_name || '').replace(/^v/, '');
    if (v && cmpVer(v, app.getVersion()) > 0) emit({ type: 'update', state: 'manual', version: v, url: `https://github.com/${repo}/releases/latest/download/AVK-Sinema-Mac-${process.arch === 'arm64' ? 'arm64' : 'x64'}.dmg` });
  } catch (_) { /* sessiz */ }
}

// ---------- API ----------
const platform = () => (process.platform === 'darwin' ? 'mac' : 'win');
const providerOf = () => store.get('settings').provider || 'chatgpt';

const api = {
  'app.info': async () => ({
    version: app.getVersion(), platform: platform(), configured: sb.configured(), dev: sb.DEV,
    outputDir: pipeline.outputRoot(), provider: providerOf()
  }),

  // --- giriş ---
  'auth.restore': () => sb.restore(app.getVersion(), platform()),
  'auth.login': ({ email, password }) => sb.signIn(email, password, app.getVersion(), platform()),
  'auth.signup': ({ email, password }) => sb.firstSignup(email, password, app.getVersion(), platform()),
  'auth.changePassword': ({ oldPw, newPw }) => sb.changePassword(oldPw, newPw),
  'auth.logout': () => { sb.signOut(); return true; },

  // --- kurulum (kalibrasyon gerekmez: otomatik bağlan + test) ---
  'setup.status': () => {
    const p = providerOf();
    const t = store.get('settings').tests || {};
    return { provider: p, flowTested: !!t.flow, chatTested: !!t[p], ready: !!t.flow && !!t[p] };
  },
  'setup.connect': async ({ site }) => {
    const mark = (v) => { const st = store.get('settings'); st.tests = { ...(st.tests || {}), [site]: v }; store.set('settings', st); };
    mark(false);
    if (site === 'flow') {
      connectCancelled = false;
      await flow.connect(log, { cancelled: () => connectCancelled });
      log('Flow düğmeleri kontrol ediliyor...');
      await flow.selfTest(log);
      mark(true);
      return { message: 'Google Flow hazır.' };
    }
    log('Sohbet test ediliyor...');
    await chat.selfTest(site, log);
    mark(true);
    return { message: chat.siteOf(site).name + ' hazır.' };
  },
  'setup.cancel': () => { connectCancelled = true; return true; },
  'settings.get': () => store.get('settings'),
  'settings.set': (patch) => {
    const st = { ...store.get('settings'), ...patch };
    store.set('settings', st);
    return st;
  },
  'settings.pickOutput': async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled) return null;
    const st = { ...store.get('settings'), outputDir: r.filePaths[0] }; store.set('settings', st);
    return r.filePaths[0];
  },

  // --- dosyalar ---
  'files.pick': async ({ multi }) => {
    const r = await dialog.showOpenDialog(win, {
      properties: ['openFile', ...(multi ? ['multiSelections'] : [])],
      filters: [{ name: 'Görseller', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
    });
    if (r.canceled) return [];
    return r.filePaths.map((p) => ({ path: p, name: path.basename(p), dataUrl: dataUrl(p) }));
  },
  'report.save': async ({ note, user }) => {
    const d = new Date(), pad = (n) => String(n).padStart(2, '0');
    const name = `AVK-Hata-Raporu-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.zip`;
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('desktop'), name), filters: [{ name: 'ZIP', extensions: ['zip'] }] });
    if (r.canceled || !r.filePath) return null;
    const os = require('os');
    const head = [
      'AVK Sinema hata raporu',
      'Sürüm: ' + app.getVersion() + ' | ' + process.platform + ' ' + process.arch + ' (' + os.release() + ') | Tarayıcı: ' + browser.info(),
      'Ekran: ' + require('electron').screen.getAllDisplays().map((x) => x.size.width + 'x' + x.size.height + ' ölçek ' + x.scaleFactor).join(', '),
      'Üye: ' + (user || '-'),
      'Rapor tarihi: ' + d.toLocaleString('tr-TR'),
      'Üyenin notu: ' + (note || '-')
    ].join('\n');
    diag.saveZip(r.filePath, head);
    shell.showItemInFolder(r.filePath);
    return r.filePath;
  },
  'files.dataUrl': ({ path: p }) => dataUrl(p),
  'files.reveal': ({ path: p }) => { shell.showItemInFolder(p); return true; },
  'files.openDir': ({ path: p }) => {
    // web adresi klasör gibi açılamaz (openPath sessizce başarısız olur): tarayıcıda aç
    if (/^https?:\/\//i.test(p)) shell.openExternal(p); else shell.openPath(p);
    return true;
  },
  'files.csv': async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'CSV', extensions: ['csv', 'txt'] }] });
    if (r.canceled) return null;
    return fs.readFileSync(r.filePaths[0], 'utf8');
  },

  // --- görsel stüdyosu ---
  'image.run': ({ tool, params }) => studio.run(tool, params, { provider: providerOf(), log, progress: (p) => emit({ type: 'image', ...p }) }),
  'image.list': () => studio.list(),
  'image.split': ({ id }) => studio.split(id),
  'image.delete': ({ id }) => studio.remove(id),
  'image.info': ({ path: p }) => ({ path: p, name: path.basename(p), dataUrl: dataUrl(p) }),

  // --- üretim ---
  'task.start': () => { flow.newSession(); chat.resetTask(); return true; },
  'project.create': ({ name }) => pipeline.projectDir(name),
  'flow.checkAvatar': ({ dir }) => flow.checkAvatar(path.join(dir, 'avatar.png'), log),
  'notify': ({ title, body }) => {
    if (Notification.isSupported() && win && !win.isFocused()) new Notification({ title, body, silent: false }).show();
    return true;
  },
  // yarım kalan işler (elektrik kesintisi, kapanma): kaldığı yerden devam
  'draft.save': ({ dir, state }) => { store.set('drafts', { ...(store.get('drafts') || {}), [dir]: { dir, state, date: new Date().toISOString() } }); return true; },
  'draft.clear': ({ dir }) => { const d = { ...(store.get('drafts') || {}) }; delete d[dir]; store.set('drafts', d); return true; },
  'draft.list': () => Object.values(store.get('drafts') || {}).filter((d) => fs.existsSync(d.dir)).sort((a, b) => b.date.localeCompare(a.date)),
  'draft.doneClips': ({ dir, clips }) => pipeline.doneFiles(dir, clips),
  'draft.adopt': async ({ dir, clips }) => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Video', extensions: ['mp4', 'mov'] }] });
    if (r.canceled) return null;
    return pipeline.adoptClip(dir, clips, r.filePaths[0]);
  },
  'draft.dropFrom': ({ dir, clips, index }) => pipeline.dropFrom(dir, clips, index),
  'files.pickVideo': async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Video', extensions: ['mp4', 'mov'] }] });
    return r.canceled ? null : { path: r.filePaths[0], name: path.basename(r.filePaths[0]) };
  },
  'projects.delete': ({ id }) => pipeline.deleteProject(id),
  'projects.deleteAll': () => pipeline.deleteAll(),
  'chat.json': async ({ template, params, files }) => {
    if (!T[template]) throw new Error('Bilinmeyen kalıp: ' + template);
    const ask = () => chat.askJson(providerOf(), T[template](params || {}), files || [], { log });
    const fix = (j) => {
      if (['ugcScenes', 'productShots', 'historyScenes', 'historyBatch'].includes(template)) j.clips = CLIPS.lint(j.clips);
      if (template === 'cinematicVideo') j.prompt = CLIPS.lint([{ prompt: j.prompt, seconds: 15 }])[0].prompt;
      if (template.startsWith('cinematicStoryboard') && (!Array.isArray(j.panels) || j.panels.length !== 9 || String(j.storyboard_image_prompt || '').length < 200)) throw new Error('Yapay zeka storyboard\'u eksik yazdı. Lütfen tekrar deneyin.');
      if (template === 'zeroPlan') j.scenes = CLIPS.lint(j.scenes, 8);
      return j;
    };
    try { return fix(await ask()); }
    catch (e) {
      if (e.code) throw e;
      log('Cevap eksik geldi, bir kez daha isteniyor...');
      return fix(await ask());
    }
  },
  'flow.image': ({ prompt, files, dir, name, aspect }) => pipeline.makeImage({ prompt, files, dir, name, aspect, log, provider: providerOf() }),
  'flow.clips': async ({ clips, refs, chain, startFrame, seconds, aspect, model, limit, dir, title }) => {
    const res = await pipeline.runClips({
      clips, refs, chain, startFrame, seconds, aspect, model, limit, dir, title, provider: providerOf(), log,
      progress: (p) => emit({ type: 'clip', ...p })
    });
    if (res.partial) return res;
    const old = (store.get('projects') || []).find((x) => x.id === dir);
    const parts = [...((old && old.parts) || []), ...res.clips];
    if (!store.updateProject(dir, { title, final: res.final, parts, date: new Date().toISOString() })) store.addProject({ id: dir, title, dir, final: res.final, parts, date: new Date().toISOString() });
    return res;
  },
  'video.lastFrame': async ({ file, dir }) => require('./lib/stitch').lastFrame(file, path.join(dir, `son-kare-${Date.now().toString(36)}.jpg`)),
  'video.render': async ({ files, title, smooth }) => {
    const missing = files.filter((f) => !fs.existsSync(f));
    if (missing.length) throw new Error('Bazı video dosyaları bulunamadı (silinmiş olabilir).');
    const dir = pipeline.projectDir('Render ' + (title || 'Film'));
    const out = path.join(dir, `${(title || 'Film').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Film'}-render.mp4`);
    log(`${files.length} video birleştiriliyor (${smooth === false ? 'düz kesme' : 'akıcı bağlama'})...`);
    await require('./lib/stitch').render(files, out, { smooth: smooth !== false });
    store.updateProject(dir, { title: (title || 'Film') + ' (render)', final: out, parts: [out], date: new Date().toISOString() });
    return out;
  },
  'video.merge': ({ files, dir, title }) => pipeline.merge({ files, dir, title }),
  // --- çöp adam animasyonu (Google AI Studio) ---
  'files.pickAudio': async () => {
    const r = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'], filters: [{ name: 'Ses', extensions: ['mp3', 'wav', 'm4a', 'aac', 'ogg'] }] });
    if (r.canceled) return [];
    return r.filePaths.sort((a, b) => a.localeCompare(b, 'tr', { numeric: true })).map((p) => ({ path: p, name: path.basename(p) }));
  },
  'anim.ideas': async (args) => {
    animCancelled = false;
    aistudio.newChat();
    await aistudio.connect(log, { cancelled: () => animCancelled });
    log('Gemini\'ye konsept gönderildi, 10 fikir hazırlanıyor...');
    return aistudio.askJson(anim.ideasPrompt(args), { log, cancelled: () => animCancelled, label: 'Gemini fikir üretiyor', timeout: 10 * 60 * 1000 });
  },
  'anim.scripts': async ({ idea, revision }) => {
    animCancelled = false;
    return aistudio.askJson(anim.scriptsPrompt({ idea, revision }), { log, cancelled: () => animCancelled, label: 'Gemini senaryo yazıyor', timeout: 10 * 60 * 1000 });
  },
  'anim.tts': async ({ text, dir, voice, style }) => {
    animCancelled = false;
    const parts = await aistudio.tts(text, dir, { log, cancelled: () => animCancelled, voice, style });
    return anim.prepareNarration(parts, path.join(dir, 'anlatim.wav'));
  },
  'anim.useAudio': ({ files, dir }) => {
    log('Ses kaydı hazırlanıyor...');
    return anim.prepareNarration(files, path.join(dir, 'anlatim.wav'));
  },
  'anim.make': async ({ script, narration, duration, format, dir, title }) => {
    animCancelled = false;
    const res = await anim.make({ script, narration, duration, format, dir, title, log, cancelled: () => animCancelled, progress: (p) => emit({ type: 'anim', ...p }) });
    const rec = { title: res.title, final: res.final, parts: [res.final], date: new Date().toISOString() };
    if (!store.updateProject(dir, rec)) store.addProject({ id: dir, dir, ...rec });
    return { final: res.final };
  },
  'job.cancel': () => { pipeline.cancel(); studio.cancel(); animCancelled = true; connectCancelled = true; return true; },
  'projects.list': () => store.get('projects').filter((p) => p.final && fs.existsSync(p.final)),

  // --- yönetici ---
  'admin.list': () => sb.rpc('admin_list'),
  'admin.import': ({ rows, deactivateMissing }) => sb.rpc('admin_import', { p_rows: rows, p_deactivate_missing: deactivateMissing }),
  'admin.setActive': ({ email, active }) => sb.rpc('admin_set_active', { p_email: email, p_active: active }),
  'admin.setConfig': ({ key, value }) => sb.rpc('admin_set_config', { p_key: key, p_value: value })
};

function dataUrl(p) {
  try {
    const ext = path.extname(p).slice(1).toLowerCase().replace('jpg', 'jpeg');
    const img = nativeImage.createFromPath(p);
    const size = img.getSize();
    const small = size.width > 900 ? img.resize({ width: 900 }) : img;
    return 'data:image/jpeg;base64,' + small.toJPEG(85).toString('base64');
  } catch (_) { return null; }
}

// Kullanıcıya teknik/kod hatası göstermemek için: renk kodlarını ve "Call log" kuyruğunu atar, bilinen hataları sadeleştirir.
function friendly(e) {
  const raw = String((e && e.message) || e || '');
  const clean = raw.replace(/\u001b\[[0-9;]*m/g, '').replace(/\[\d+m/g, '');
  if (/Non-multiple file input/i.test(clean)) return 'ChatGPT ücretsiz sürümü tek görsel kabul ediyor. Birden fazla görsel için ChatGPT Plus gerekir; tek görselle tekrar deneyin.';
  if (/Timeout \d+ms exceeded|waiting for (locator|selector|event)/i.test(clean)) return 'Sayfada beklenen öğe görünmedi (Flow/ChatGPT yavaş açılmış ya da arayüzü değişmiş olabilir). Tekrar deneyin.';
  if (/Target (page, context or browser|closed)|browser has been closed|has been closed/i.test(clean)) return 'Chrome penceresi kapandı. Pencereyi açık tutup tekrar deneyin.';
  const first = clean.split(/\n\s*Call log:?/i)[0].replace(/^[\w.]+: (Error: )?/, '').split('\n')[0].trim();
  return first || 'Bir sorun oluştu. Tekrar deneyin.';
}

// Üyenin bize iletebileceği ayrıntılı hata raporu (şifre/e-posta içermez).
function report(name, e, shown) {
  const raw = String((e && e.message) || e || '').replace(/\u001b\[[0-9;]*m/g, '').replace(/\[\d+m/g, '').slice(0, 1500);
  return [
    'AVK Sinema hata raporu',
    'Sürüm: ' + app.getVersion() + ' | ' + process.platform + ' ' + process.arch + ' | Tarayıcı: ' + browser.info(),
    'Tarih: ' + new Date().toLocaleString('tr-TR'),
    'İşlem: ' + name + (e && e.code ? ' | kod: ' + e.code : ''),
    'Gösterilen: ' + shown,
    'Ayrıntı: ' + raw,
    'Son adımlar:', ...recent.slice(-12)
  ].join('\n');
}

ipcMain.handle('api', async (_e, name, args) => {
  const fn = api[name];
  if (!fn) return { error: 'Bilinmeyen işlem: ' + name };
  try { return { data: await fn(args || {}) }; }
  catch (e) {
    console.error('[api ' + name + ']', e && e.message);
    const msg = friendly(e);
    const last = recent.length ? recent[recent.length - 1].replace(/^\S+\s/, '') : '';
    const where = /^Sayfada beklenen öğe/.test(msg) && last ? '\n(Son adım: ' + last.slice(0, 120) + ')' : '';
    const detail = report(name, e, msg);
    if (e.code !== 'CANCELLED') diag.error(detail, browser.openPages()).catch(() => {});
    return { error: msg + where, code: e.code, site: e.site, detail };
  }
});

app.whenReady().then(() => {
  store.init(app.getPath('userData'));
  diag.init(app.getPath('userData'));
  if (process.platform === 'darwin' && app.dock) { try { app.dock.setIcon(path.join(__dirname, 'assets', 'icon.png')); } catch (_) { /* sessiz */ } }
  createWindow();
  setTimeout(checkUpdate, 4000);
  setInterval(checkUpdate, 4 * 3600 * 1000);
});
app.on('window-all-closed', async () => { await browser.closeBrowser(); app.quit(); });
module.exports = { getWin: () => win };
