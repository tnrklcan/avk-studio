// Google AI Studio'yu kullanıcının tarayıcısından otomatik kullanır (API anahtarı gerekmez).
// Sohbet: aistudio.google.com/prompts/new_chat  |  Seslendirme: aistudio.google.com/generate-speech
const fs = require('fs');
const path = require('path');
const browser = require('./browser');

const CHAT_URL = 'https://aistudio.google.com/prompts/new_chat';
const TTS_URL = 'https://aistudio.google.com/generate-speech';
const KEY = 'aistudio';
const vis = (loc) => loc.filter({ visible: true });
let fresh = true; // true: sıradaki mesaj yeni sohbette başlar
const newChat = () => { fresh = true; };

function cancelErr() { const e = new Error('Durduruldu.'); e.code = 'CANCELLED'; return e; }

// Karşılama / şartlar pencerelerini kapatır (ilk kullanımda çıkar).
async function dismissDialogs(page) {
  for (const sel of ['mat-dialog-container button:has-text("Acknowledge")', 'mat-dialog-container button:has-text("Onayla")', 'mat-dialog-container button:has-text("Temporary chat")', 'mat-dialog-container button:has-text("Geçici sohbet")', 'mat-dialog-container button:has-text("Continue")', 'mat-dialog-container button:has-text("Devam")', 'mat-dialog-container button:has-text("Got it")',
    'mat-dialog-container button:has-text("Anladım")', 'mat-dialog-container button:has-text("Accept")', 'mat-dialog-container button:has-text("Kabul")',
    'mat-dialog-container button:has-text("I agree")', 'button[aria-label="Close dialog"]']) {
    const b = vis(page.locator(sel)).first();
    if (await b.count().catch(() => 0)) { await b.click({ timeout: 3000 }).catch(() => {}); await browser.sleep(800); }
  }
}

const loginNeeded = (page) => /accounts\.google\.com|\/signin|\/about|ai\.google\.dev/.test(page.url());

// Sohbet sayfasını açar, Google girişi gerekiyorsa pencerede bekler.
async function connect(log = () => {}, { waitMs = 5 * 60 * 1000, cancelled = () => false } = {}) {
  const page = await browser.getPage(KEY, CHAT_URL, { forceGoto: true });
  log('Google AI Studio açıldı. Giriş yapmanız gerekirse Chrome penceresinde Google hesabınızla giriş yapın...');
  const t0 = Date.now();
  let warned = false;
  while (Date.now() - t0 < waitMs) {
    if (cancelled()) throw cancelErr();
    await browser.sleep(1500);
    await dismissDialogs(page);
    if (await vis(page.locator('ms-prompt-box textarea, textarea[aria-label="Enter a prompt"]')).count().catch(() => 0)) return page;
    if (!warned && loginNeeded(page)) { log('Google girişi bekleniyor (Chrome penceresinde giriş yapın)...'); warned = true; }
    if (Date.now() - t0 > 30000 && !loginNeeded(page) && !/new_chat|prompts/.test(page.url())) await page.goto(CHAT_URL, { waitUntil: 'domcontentloaded' }).catch(() => {});
  }
  const e = new Error('Google AI Studio açılamadı. Chrome penceresinde Google hesabınızla giriş yaptığınızdan emin olun.');
  e.code = 'LOGIN'; throw e;
}

// Mesaj kutusuna dosya ekler (ses kaydı vb.) ve yüklenmesini bekler.
async function attach(page, file, log = () => {}) {
  const name = path.basename(file);
  log('Dosya Gemini\'ye yükleniyor: ' + name);
  await page.locator('ms-prompt-box input[type=file], input[type=file]').first().setInputFiles(file);
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) {
    await browser.sleep(1500);
    await dismissDialogs(page);
    const st = await page.evaluate((nm) => {
      const pb = document.querySelector('ms-prompt-box');
      if (!pb) return { ok: false };
      const txt = pb.textContent || '';
      const has = txt.includes(nm) || txt.includes(nm.replace(/\.[^.]+$/, '')) || !!pb.querySelector('ms-media-chip, ms-file-chip, .file-chip, .media-chip, audio, img[src^="blob:"]');
      const busy = !!pb.querySelector('mat-progress-bar, mat-spinner, mat-progress-spinner, .progress');
      return { ok: has && !busy };
    }, name).catch(() => ({ ok: false }));
    if (st.ok) { await browser.sleep(2000); return true; }
  }
  throw new Error('Dosya AI Studio\'ya yüklenemedi: ' + name);
}

// Son isteğimizden sonraki model cevabını okur (düşünce bölümleri hariç).
// AI Studio ekrandan çıkan mesajların içeriğini boşaltır; bu yüzden işaret bulunamazsa gönderim öncesi mesaj sayısı kullanılır.
function readReply(page, marker, n0) {
  return page.evaluate(([mk, base]) => {
    const turns = [...document.querySelectorAll('ms-chat-turn')];
    let u = -1;
    turns.forEach((t, i) => { if ((t.textContent || '').includes(mk)) u = i; });
    if (u < 0 && turns.length > base) u = base;
    if (u < 0) return { found: false, text: '', codes: [] };
    let text = '';
    const codes = [];
    for (const t of turns.slice(u + 1)) {
      t.querySelectorAll('ms-code-block').forEach((cb) => {
        if (cb.closest('ms-thought-chunk')) return;
        const pre = cb.querySelector('pre') || cb;
        codes.push(pre.textContent || '');
      });
      const c = t.cloneNode(true);
      c.querySelectorAll('ms-thought-chunk, button, mat-icon, .material-symbols-outlined, ms-chat-turn-options, ms-code-block').forEach((x) => x.remove());
      text += '\n' + (c.textContent || '');
    }
    const snack = [...document.querySelectorAll('.mat-mdc-snack-bar-label, ms-callout, .error-container, .model-error')].map((x) => x.textContent.trim()).filter(Boolean).join(' | ');
    const previews = turns.slice(u + 1).reduce((a, t) => a + [...t.querySelectorAll('ms-code-block')].filter((cb) => !cb.closest('ms-thought-chunk') && /preview/i.test([...cb.querySelectorAll('button')].map((x) => x.getAttribute('aria-label') + ' ' + x.innerText).join(' '))).length, 0);
    return { found: true, text: text.trim(), codes, snack, previews, base: u, after: turns.length - u - 1 };
  }, [marker, n0]);
}

const isRunning = async (page) => /Stop|Durdur/i.test(await page.locator('ms-run-button').first().innerText({ timeout: 5000 }).catch(() => ''));

// Mesaj gönderir, cevap bitene kadar bekler. { text, codes } döner.
// Google tarafı geçici hatalar (sunucu yoğun, model kullanılamıyor, kota).
const BUSY_RE = /isn.t available right now|service is unavailable|failed to generate content|try again later|internal error|overloaded|resource.?exhausted|rate limit|quota|kullanılamıyor|daha sonra tekrar/i;
function busyErr(msg) {
  const e = new Error('Google\'ın Gemini sunucuları şu an yoğun (hata Google tarafında: "' + String(msg).replace(/\s+/g, ' ').trim().slice(0, 120) + '"). Birkaç dakika sonra aynı adıma tekrar basın; seçimleriniz kaybolmaz.');
  e.code = 'AISTUDIO_BUSY'; return e;
}
const isBusyReply = (r) => !(r.codes || []).length && (r.text || '').length < 600 && BUSY_RE.test((r.text || '') + ' ' + (r.snack || ''));

// Mesaj gönderir; Google yoğunluk hatası verirse bekleyip en fazla 3 kez yeniden dener.
async function ask(text, opts = {}) {
  const waits = [30, 60, 120];
  const { log = () => {}, cancelled = () => false } = opts;
  for (let i = 0; ; i++) {
    try { return await askOnce(text, opts); }
    catch (e) {
      if (e.code !== 'AISTUDIO_BUSY' || i >= waits.length) throw e;
      log(`Google sunucuları yoğun ("${String(e.raw || '').slice(0, 60)}"). ${waits[i]} sn sonra otomatik tekrar denenecek (${i + 1}/${waits.length})...`);
      for (let k = 0; k < waits[i]; k++) { if (cancelled()) throw cancelErr(); await browser.sleep(1000); }
    }
  }
}

async function askOnce(text, { timeout = 8 * 60 * 1000, log = () => {}, cancelled = () => false, label = 'Gemini düşünüyor', done = null, files = [] } = {}) {
  let page = await browser.getPage(KEY, CHAT_URL, { forceGoto: fresh });
  if (fresh) { await browser.sleep(2500); }
  await dismissDialogs(page);
  let box = vis(page.locator('ms-prompt-box textarea, textarea[aria-label="Enter a prompt"]')).first();
  if (!(await box.count().catch(() => 0))) { page = await connect(log, { cancelled }); box = vis(page.locator('ms-prompt-box textarea, textarea[aria-label="Enter a prompt"]')).first(); }
  fresh = false;
  for (const f of files) await attach(page, f, log);
  const marker = '[AVK-' + Date.now().toString(36) + ']';
  const n0 = await page.locator('ms-chat-turn').count().catch(() => 0);
  const msg = marker + '\n' + text;
  await box.click();
  await box.fill(msg);
  await browser.sleep(700);
  // Gönder: Run düğmesi (yoksa Ctrl/Cmd+Enter)
  const run = vis(page.locator('ms-run-button button')).first();
  if (await run.count().catch(() => 0)) await run.click().catch(() => {});
  else await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter');

  const t0 = Date.now();
  let started = false, idle = 0, lastLen = -1, lastLog = 0, emptyIdle = 0;
  await browser.sleep(3000);
  while (Date.now() - t0 < timeout) {
    if (cancelled()) { await vis(page.locator('ms-run-button button')).first().click().catch(() => {}); throw cancelErr(); }
    await browser.sleep(2000);
    const running = await isRunning(page);
    await dismissDialogs(page);
    const r = await readReply(page, marker, n0).catch(() => ({ found: false, text: '', codes: [] }));
    const len = r.text.length + r.codes.reduce((a, c) => a + c.length, 0);
    if (running) { started = true; idle = 0; emptyIdle = 0; }
    if (Date.now() - lastLog > 30000) { lastLog = Date.now(); log(`${label}... (${Math.round((Date.now() - t0) / 1000)} sn${len > 200 ? ', ' + Math.round(len / 1000) + ' bin karakter yazıldı' : ''})`); }
    if (!running && (started || Date.now() - t0 > 15000)) {
      if (len > 0 && len === lastLen) idle++; else idle = 0;
      lastLen = len;
      if (idle >= 2 && r.after > 0 && isBusyReply(r)) { const e = busyErr(r.text.replace(/^Model\s+[\d:]+\s*[AP]M/i, '') || r.snack); e.raw = r.snack || r.text; throw e; }
      // Cevap beklenen biçimdeyse dön; değilse bir süre daha bekle (düşünme arası duraklama olabilir)
      if (idle >= 2 && r.after > 0 && (!done || done(r) || idle >= 20)) return r;
      if (!len) emptyIdle++; else emptyIdle = 0;
      if (!len && emptyIdle >= 4 && Date.now() - t0 > 40000) {
        if (r.snack && BUSY_RE.test(r.snack)) { const b = busyErr(r.snack); b.raw = r.snack; throw b; }
        const e = new Error('Gemini cevap vermedi.' + (r.snack ? ' AI Studio mesajı: ' + r.snack.slice(0, 200) : ' Günlük ücretsiz kullanım sınırı dolmuş olabilir; biraz sonra tekrar deneyin.'));
        e.code = 'AISTUDIO_EMPTY'; throw e;
      }
    }
  }
  const r = await readReply(page, marker, n0).catch(() => null);
  if (r && (r.text || r.codes.length)) return r;
  throw new Error('Gemini zaman aşımı: cevap tamamlanmadı.');
}

// Cevaptaki JSON nesnesini okur.
function parseJson(r) {
  const chat = require('./chat');
  const srcs = [...(r.codes || []), r.text || ''];
  for (const s of srcs) {
    const a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b < a) continue;
    const txt = s.slice(a, b + 1);
    try { return JSON.parse(txt); } catch (_) { /* sonraki */ }
    try { return JSON.parse(chat.fixJsonStrings(txt)); } catch (_) { /* sonraki */ }
  }
  // teşhis için son ham cevabı sakla
  try { fs.writeFileSync(path.join(require('./store').dir(), 'son-gemini-cevabi.txt'), JSON.stringify(r, null, 1)); } catch (_) { /* sessiz */ }
  throw new Error('Gemini cevabı okunamadı (JSON yok).');
}

const hasJson = (r) => [...(r.codes || []), r.text || ''].some((s) => { const a = s.indexOf('{'), b = s.lastIndexOf('}'); return a >= 0 && b > a; });
const hasHtml = (r) => r.previews > 0 || [...(r.codes || []), r.text || ''].some((s) => /<\/html>/i.test(s));

// HTML yanıtını alır. AI Studio HTML kod bloğunu önizlemeye çevirip metni sayfadan kaldırdığı için
// önce bloğun "Download code" düğmesiyle tam dosya indirilir; olmazsa sayfadaki metin kullanılır.
async function askHtml(text, opts = {}) {
  const r = await ask(text, { ...opts, done: hasHtml });
  const page = await browser.getPage(KEY, CHAT_URL);
  try {
    const base = r.base != null ? r.base : -1;
    const turns = page.locator('ms-chat-turn');
    const n = await turns.count();
    for (let i = n - 1; i > base; i--) {
      const btn = turns.nth(i).locator('ms-code-block button[aria-label="Download code"], ms-code-block button:has-text("download")').last();
      if (!(await btn.count().catch(() => 0))) continue;
      await btn.scrollIntoViewIfNeeded().catch(() => {});
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }).catch(() => null), btn.click({ timeout: 10000 }).catch(() => {})]);
      if (dl) {
        const f = path.join(require('os').tmpdir(), 'avk-anim-' + Date.now() + '.html');
        await dl.saveAs(f);
        const html = fs.readFileSync(f, 'utf8');
        try { fs.unlinkSync(f); } catch (_) { /* sessiz */ }
        const doc = extractHtml({ codes: [html], text: '' }) || html;
        if (doc.length > 500) return doc;
      }
      break;
    }
  } catch (_) { /* sayfa metnine düş */ }
  return extractHtml(r);
}

async function askJson(text, opts = {}) {
  opts = { ...opts, done: hasJson };
  const r = await ask(text, opts);
  try { return parseJson(r); } catch (_) {
    const r2 = await ask('Your last answer was not valid JSON. Reply again with ONLY the JSON object, inside one ```json code block.', opts);
    return parseJson(r2);
  }
}

// Cevaptaki tam HTML belgesini çıkarır.
function extractHtml(r) {
  const all = [...(r.codes || []), r.text || ''];
  let best = '';
  for (const s of all) {
    const a = s.search(/<!DOCTYPE html|<html[\s>]/i);
    if (a < 0) continue;
    const b = s.toLowerCase().lastIndexOf('</html>');
    const doc = b > a ? s.slice(a, b + 7) : s.slice(a);
    if (doc.length > best.length) best = doc;
  }
  return best;
}

// ---------- Seslendirme (Gemini TTS) ----------
async function ttsChunk(text, outFile, { log = () => {}, cancelled = () => false, voice = '', style = '' } = {}) {
  const page = await browser.getPage(KEY, TTS_URL, { forceGoto: true });
  await browser.sleep(5000);
  await dismissDialogs(page);
  if (loginNeeded(page)) { await connect(log, { cancelled }); return ttsChunk(text, outFile, { log, cancelled, voice, style }); }
  // Anlatıcı örneğini aç (tek konuşmacı, hikaye anlatımı)
  const ex = page.locator('text=The Master Storyteller').first();
  if (await ex.count().catch(() => 0)) await ex.click();
  else {
    const card = page.locator('ms-tts-example-card, .example-card, button.example-link').first();
    if (await card.count().catch(() => 0)) await card.click(); else throw new Error('AI Studio seslendirme sayfası değişmiş (örnek bulunamadı).');
  }
  await vis(page.locator('button[aria-label="Delete speech block"], ms-run-button')).first().waitFor({ timeout: 30000 });
  await browser.sleep(1500);
  for (let n = await page.locator('button[aria-label="Delete speech block"]').count(); n > 1; n = await page.locator('button[aria-label="Delete speech block"]').count()) {
    await page.locator('button[aria-label="Delete speech block"]').last().click({ force: true });
    await browser.sleep(500);
  }
  if (voice) await pickVoice(page, voice, log);
  if (style) await pickStyle(page, style, log);
  const ed = page.locator('ms-speech-prompt textarea, textarea:not([aria-label="Describe the voice style"])').filter({ visible: true }).first();
  await ed.fill(text);
  await browser.sleep(600);
  await vis(page.locator('ms-run-button button')).first().click();
  const t0 = Date.now();
  let started = false;
  await browser.sleep(2500);
  while (Date.now() - t0 < 4 * 60 * 1000) {
    if (cancelled()) throw cancelErr();
    await browser.sleep(1500);
    const running = await isRunning(page);
    if (running) started = true;
    else if (started || Date.now() - t0 > 20000) break;
  }
  const [dl] = await Promise.all([
    page.waitForEvent('download', { timeout: 30000 }).catch(() => null),
    vis(page.locator('button[aria-label="Download"]')).first().click({ timeout: 15000 }).catch(() => {})
  ]);
  if (!dl) throw new Error('Ses dosyası indirilemedi (AI Studio ses üretmemiş olabilir; günlük sınır dolmuş olabilir).');
  await dl.saveAs(outFile);
  if (!fs.existsSync(outFile) || fs.statSync(outFile).size < 2000) throw new Error('İnen ses dosyası boş.');
  return outFile;
}

// Konuşmacı seçer (Speaker settings > ara > ses adı). Bulunamazsa varsayılan ses kalır.
async function pickVoice(page, name, log) {
  try {
    await vis(page.locator('button[aria-label="Open voice settings"]')).first().click({ timeout: 8000 });
    await browser.sleep(1200);
    const search = vis(page.locator('input[placeholder*="Search"], input[aria-label*="Search"]')).last();
    if (await search.count()) { await search.fill(name); await browser.sleep(1500); }
    await vis(page.locator(`button[aria-label="${name}"]`)).first().click({ timeout: 8000 });
    await browser.sleep(800);
    await page.keyboard.press('Escape');
    await browser.sleep(800);
  } catch (_) { log('Seçilen ses bulunamadı, varsayılan ses kullanılıyor.'); await page.keyboard.press('Escape').catch(() => {}); }
}

// Okuma stilini seçer: hazır stil düğmesi (Narration, Friendly...) ya da serbest tarif.
async function pickStyle(page, style, log) {
  try {
    await vis(page.locator('button[aria-label="Style"]')).first().click({ timeout: 8000 });
    await browser.sleep(1000);
    const preset = vis(page.locator('button').filter({ hasText: new RegExp('^\\s*' + style + '\\b') })).first();
    if (await preset.count()) await preset.click();
    else await vis(page.locator('textarea[aria-label="Describe the voice style"]')).first().fill(style);
    await browser.sleep(600);
    await page.keyboard.press('Escape');
    await browser.sleep(600);
  } catch (_) { log('Okuma stili seçilemedi, varsayılan stil kullanılıyor.'); await page.keyboard.press('Escape').catch(() => {}); }
}

// Uzun metni cümle sınırlarından ~600 karakterlik parçalara böler.
function splitText(text, max = 600) {
  const sents = text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?…])\s+/);
  const out = [];
  let cur = '';
  for (const s of sents) {
    if (cur && (cur + ' ' + s).length > max) { out.push(cur); cur = s; } else cur = cur ? cur + ' ' + s : s;
  }
  if (cur) out.push(cur);
  return out;
}

async function tts(text, dir, { log = () => {}, cancelled = () => false, voice = '', style = '' } = {}) {
  const parts = splitText(text);
  const files = [];
  for (let i = 0; i < parts.length; i++) {
    log(`Seslendirme ${i + 1}/${parts.length} üretiliyor...`);
    const f = path.join(dir, `ses-parca-${String(i + 1).padStart(2, '0')}.wav`);
    let ok = false, lastErr;
    for (let a = 0; a < 2 && !ok; a++) {
      try { await ttsChunk(parts[i], f, { log, cancelled, voice, style }); ok = true; } catch (e) { if (e.code === 'CANCELLED') throw e; lastErr = e; log('Tekrar deneniyor...'); }
    }
    if (!ok) throw lastErr;
    files.push(f);
  }
  return files;
}

async function selfTest(log) {
  await connect(log);
  newChat();
  const r = await ask('Reply with exactly: AVK_OK', { timeout: 120000, log });
  newChat();
  if (!/AVK_OK/.test(r.text + r.codes.join(''))) throw new Error('Gemini cevabı okunamadı.');
  return true;
}

module.exports = { hasHtml, askHtml, connect, ask, askJson, parseJson, extractHtml, tts, splitText, newChat, selfTest };
