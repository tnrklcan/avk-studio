// Google Flow otomasyonu (kalibrasyon gerektirmez): gerçek arayüzdeki sabit etiketleri kullanır.
// Arayüz Türkçe ve İngilizce için tanımlıdır. Flow değişirse buradaki SEL tablosu güncellenir (yeni sürüm).
const fs = require('fs');
const path = require('path');
const browser = require('./browser');

const SITE = 'flow';
const HOME = 'https://flow.google.com/';
// Oturum yokken Flow artık giriş sayfasına değil tanıtım sayfasına (/about) gider; oradan girişe yönlendiririz.
const LOGIN_URL = 'https://accounts.google.com/ServiceLogin?continue=' + encodeURIComponent(HOME);
const isAbout = (u) => /flow\.google\.com\/about/.test(String(u));

const MEDIA_TAB = 'mat-list-item, [role="tab"]';
const SEL = {
  newProject: /Yeni proje|New project/i,
  projectsTab: /Projeler|Projects/i,
  promptBox: '[role="textbox"][contenteditable="true"], div[role="textbox"]',
  settings: 'button[aria-label*="tetikleyici" i], button[aria-label*="settings trigger" i]',
  generate: 'button[aria-label="Oluşturmaya başla"], button[aria-label*="Create" i][aria-label*="start" i], button:has-text("arrow_forward")',
  addMedia: 'button[aria-label="İçerik öğelerini istem kutusuna ekle"], button[aria-label*="add" i][aria-label*="prompt" i]',
  upload: /Medya yükle|Upload media/i,
  addToPrompt: /İsteme ekle|Add to prompt/i,
  image: /Resim|Image/i, video: /Video/i,
  ingredients: /İçerik öğeleri|Ingredients/i, frames: /Kareler|Frames/i
};

const ERR_RE = /(failed|couldn.t|could not|something went wrong|not allowed|policy|violat|blocked|başarısız|oluşturulamadı|ihlal|izin verilmiyor|engellendi|güvenlik)/i;
const CREDIT_RE = /(out of credits|not enough credits|yetersiz kredi|krediniz|kredi yetersiz|quota|kota)/i;

let session = { page: null, projectUrl: null, assets: {}, uploaded: {} };
const newSession = () => { session = { page: null, projectUrl: null, assets: {}, uploaded: {} }; };
const baseOf = (u) => String(u).split('=')[0];

const visible = (loc) => loc.filter({ visible: true });
// Sayfa donarsa / uyarı penceresi açılırsa page.evaluate sonsuza kadar bekleyebilir; süre sınırı koyar.
const guard = (p, ms, fallback) => Promise.race([Promise.resolve(p).catch(() => fallback), new Promise((r) => setTimeout(() => r(fallback), ms))]);

// Flow zaman zaman yeni özellik tanıtımı / şartlar / anket pencereleri açar; bunlar düğmelerin üstünü kapatır.
const OK_RE = /^\s*(Kabul ediyorum|Kabul et|Anladım|Devam|Devam et|Başlayın|Başla|Tamam|Kapat|Atla|Şimdi değil|Hayır, teşekkürler|Daha sonra|I agree|Agree|Accept|Got it|Continue|Get started|Start|OK|Close|Skip|Dismiss|Not now|No thanks|Maybe later)\s*$/i;
async function dismissPopups(page) {
  let n = 0;
  for (let i = 0; i < 3; i++) {
    const ok = visible(page.locator('[role="dialog"] button, [role="alertdialog"] button, [aria-modal="true"] button').filter({ hasText: OK_RE })).first();
    const x = visible(page.locator('[role="dialog"] button[aria-label="Kapat"], [role="dialog"] button[aria-label="Close"], [aria-modal="true"] button[aria-label="Kapat"], [aria-modal="true"] button[aria-label="Close"]')).first();
    const b = (await ok.count().catch(() => 0)) ? ok : (await x.count().catch(() => 0)) ? x : null;
    if (!b) break;
    await b.click({ timeout: 3000 }).catch(() => {}); n++; await browser.sleep(700);
  }
  return n;
}
// Yeni Flow ana sayfasındaki tanıtım turu (1/3, "Next / Skip") dialog rolü taşımaz; "Projeler" sekmesini kapatır.
async function skipTour(page) {
  const b = visible(page.locator('button').filter({ hasText: /^\s*(Skip|Atla)\s*$/i })).first();
  if (!(await b.count().catch(() => 0))) return false;
  await b.click({ timeout: 3000 }).catch(() => {});
  await browser.sleep(1000);
  return true;
}
// Flow "ajan" modunda (alt kutuda ya da sağ yan panelde) video/resim ayar düğmesi yoktur ve istemler ajana gider.
// Yan panel kapatılır, ajan anahtarı açıksa kapatılır; böylece normal yazı kutusuna dönülür.
async function leaveAgent(page, log = () => {}) {
  const click = async (loc, msg) => {
    const b = visible(loc).first();
    if (!(await b.count().catch(() => 0))) return;
    log(msg);
    await b.click({ timeout: 5000 }).catch(() => {});
    await browser.sleep(1200);
  };
  if (await visible(page.locator(SEL.settings)).count().catch(() => 0)) return; // normal modda
  const closePanel = page.locator('button[aria-label="Kapat"], button[aria-label="Close"]').filter({ hasText: 'right_panel_close' });
  // Yan panelde "Ajan ayarları" alt sayfası açık kaldıysa önce geri dönülür.
  if (!(await visible(closePanel).count().catch(() => 0))) await click(page.locator('button[aria-label="Geri"], button[aria-label="Back"]').filter({ hasText: 'arrow_back' }), 'Flow: ajan ayarlarından çıkılıyor...');
  await click(closePanel, 'Flow: ajan paneli kapatılıyor...');
  await click(page.locator('button[aria-label="Flow ajanı"][aria-pressed="true"], button[aria-label="Flow agent" i][aria-pressed="true"]'), 'Flow: ajan modu kapatılıyor...');
}

// Hata mesajına eklenecek kısa teşhis: açık pencere ya da sayfadaki metin (üyeden gelen raporda nedeni gösterir).
const pageHint = (page) => guard(page.evaluate(() => {
  const d = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"], [aria-modal="true"]')].find((e) => e.getBoundingClientRect().width > 0);
  return (d ? 'Pencere: ' : 'Sayfa: ') + (d || document.body).innerText.replace(/\s+/g, ' ').slice(0, 200) + ' | Pencere boyutu: ' + innerWidth + 'x' + innerHeight;
}), 5000, '');

async function ensureLoggedIn(page) {
  if (/accounts\.google\.com/.test(page.url()) || isAbout(page.url())) {
    const e = new Error('Google hesabınızda oturum açık değil. Kurulum ekranından Flow\'a bağlanın.'); e.code = 'LOGIN'; throw e;
  }
}

// Ana sayfayı açar, giriş yapılmasını bekler (kullanıcı penceredeyse giriş yapabilir).
async function connect(log = () => {}, { waitMs = 3 * 60 * 1000, cancelled = () => false } = {}) {
  const page = await browser.getPage(SITE, HOME, { forceGoto: true });
  log('Tarayıcı açıldı (' + browser.info() + '). Google hesabınızla giriş yapmanız gerekirse şimdi yapın...');
  const t0 = Date.now();
  let helped = 0, toLogin = 0;
  while (Date.now() - t0 < waitMs) {
    await browser.sleep(1500);
    if (cancelled()) { const e = new Error('Durduruldu.'); e.code = 'CANCELLED'; throw e; }
    if (page.isClosed()) { const e = new Error('Tarayıcı penceresi kapandı. Pencereyi açık tutup tekrar deneyin.'); e.code = 'CLOSED'; throw e; }
    if (isAbout(page.url()) && toLogin < 3) {
      toLogin++;
      log('Google hesabınızda oturum açık değil; giriş sayfası açılıyor. Açılan pencerede Flow kullandığınız Google hesabıyla giriş yapın.');
      await page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
      continue;
    }
    const onLogin = /accounts\.google\.com/.test(page.url()) || isAbout(page.url());
    if (!onLogin) {
      await skipTour(page);
      const ok = await visible(page.locator('button, a').filter({ hasText: SEL.newProject })).count().catch(() => 0)
        || await visible(page.locator('button').filter({ hasText: SEL.projectsTab })).count().catch(() => 0);
      if (ok) return page;
    }
    const sec = Math.round((Date.now() - t0) / 1000);
    if (sec >= 45 && helped < 1) { helped = 1; log(onLogin ? 'Hâlâ Google giriş sayfasındasınız. Açılan pencerede e-posta ve şifrenizi girin.' : 'Flow sayfası açık ama "Yeni proje" düğmesi görünmüyor. Pencerede giriş yaptığınızdan ve Flow ana sayfasının açıldığından emin olun.'); }
    if (sec >= 120 && helped < 2) { helped = 2; log('Sayfa: ' + String(page.url()).slice(0, 80) + ' — Giriş olmuyorsa "Vazgeç" deyip Chrome kurun/güncelleyin ve tekrar deneyin.'); }
  }
  const e = new Error('Flow ana sayfası görünmedi (sayfa: ' + String(page.url()).slice(0, 100) + '). Giriş yaptığınızdan emin olun ve tekrar deneyin.');
  e.code = 'LOGIN_TIMEOUT'; throw e;
}

async function openProject(log) {
  if (session.page && !session.page.isClosed() && session.projectUrl) return session.page;
  const page = await browser.getPage(SITE, HOME, { forceGoto: true });
  await browser.sleep(2500);
  await ensureLoggedIn(page);
  log('Flow: yeni proje açılıyor...');
  await skipTour(page);
  const btn = visible(page.locator('button').filter({ hasText: SEL.newProject })).first();
  // Yeni Flow ana sayfasında "Yeni proje" düğmesi "Projeler" sekmesinin altında; sekme açılır.
  if (!(await btn.count().catch(() => 0))) {
    const tab = visible(page.locator('button, [role="tab"]').filter({ hasText: SEL.projectsTab })).first();
    await tab.waitFor({ timeout: 15000 }).catch(() => {});
    await tab.click({ timeout: 5000 }).catch(() => {});
    await browser.sleep(1500);
  }
  await btn.waitFor({ timeout: 30000 }).catch(() => { const e = new Error('Flow\'da "Yeni proje" düğmesi bulunamadı. Flow arayüzü değişmiş olabilir; programı güncelleyin.'); e.code = 'UI_CHANGED'; throw e; });
  await btn.click();
  // İlk kez Flow kullananlara (ör. Windows üyesi) "hoş geldiniz/şartlar" penceresi çıkabilir; proje sayfası açılana kadar
  // bu tür pencerelerin onay düğmesine basılır, hâlâ açılmazsa "Yeni proje" tekrar denenir.
  const t0 = Date.now(); let reclicked = 0;
  while (!/\/project\//.test(page.url()) && Date.now() - t0 < 60000) {
    await browser.sleep(2000);
    const ok = visible(page.locator('[role="dialog"] button, [role="alertdialog"] button, button').filter({ hasText: OK_RE })).first();
    if (await ok.count().catch(() => 0)) { log('Flow: açılan pencere onaylanıyor...'); await ok.click().catch(() => {}); continue; }
    if (Date.now() - t0 > 20000 && reclicked < 2) { reclicked++; await btn.click().catch(() => {}); }
  }
  if (!/\/project\//.test(page.url())) {
    const dlg = await guard(page.evaluate(() => {
      const d = document.querySelector('[role="dialog"], [role="alertdialog"]');
      return (d ? 'Pencere: ' : 'Sayfa: ') + (d || document.body).innerText.replace(/\s+/g, ' ').slice(0, 200);
    }), 5000, '');
    const e = new Error('Flow\'da yeni proje açılmadı (adres: ' + String(page.url()).slice(0, 80) + '). ' + dlg); e.code = 'PROJECT_OPEN'; throw e;
  }
  // Proje sayfası yavaş bilgisayarda geç yüklenebilir ya da üstünde tanıtım penceresi olabilir.
  const t1 = Date.now();
  while (!(await visible(page.locator(SEL.promptBox)).count().catch(() => 0))) {
    if (Date.now() - t1 > 90000) {
      const e = new Error('Flow proje sayfasında yazı kutusu görünmedi. ' + (await pageHint(page))); e.code = 'PROJECT_OPEN'; throw e;
    }
    if (await dismissPopups(page)) log('Flow: açılan pencere kapatıldı.');
    await browser.sleep(2000);
  }
  await dismissPopups(page);
  await leaveAgent(page, log);
  session = { page, projectUrl: page.url(), assets: {}, uploaded: {} };
  return page;
}

async function openSettings(page) {
  const btn = visible(page.locator(SEL.settings)).first();
  const t0 = Date.now();
  while (!(await btn.count().catch(() => 0))) {
    if (Date.now() - t0 > 45000) { const e = new Error('Flow ayar düğmesi bulunamadı. ' + (await pageHint(page))); e.code = 'UI_CHANGED'; throw e; }
    await dismissPopups(page); await leaveAgent(page); await browser.sleep(1500);
  }
  for (let i = 0; i < 4; i++) {
    await dismissPopups(page);
    await btn.click({ timeout: 8000 }).catch(() => {});
    try { await visible(page.locator('button[role="radio"]')).first().waitFor({ timeout: 5000 }); await browser.sleep(400); return; }
    catch (_) { await page.keyboard.press('Escape').catch(() => {}); await browser.sleep(1000); }
  }
  const e = new Error('Flow ayar menüsü açılmadı. ' + (await pageHint(page))); e.code = 'UI_CHANGED'; throw e;
}

// Süre kaydırıcısı: değer = saniye - 3 (5 -> 8 sn, 12 -> 15 sn).
async function setDuration(page, seconds) {
  const v = Math.max(1, Math.min(12, Math.round(seconds) - 3));
  await page.evaluate((val) => {
    const i = document.querySelector('input[type="range"]');
    if (!i) return;
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(i, String(val));
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.dispatchEvent(new Event('change', { bubbles: true }));
  }, v);
  await browser.sleep(500);
}

const radio = (page, rx) => visible(page.locator('button[role="radio"]').filter({ hasText: rx })).first();
async function pick(page, rx) {
  const r = radio(page, rx);
  if (await r.count()) { await r.click(); await browser.sleep(250); return true; }
  return false;
}

// Görsel modeli: Nano Banana 3 (görsel ayarlarında 0 kredi). Listede yoksa Flow'un seçili modeli kalır.
const IMAGE_MODEL = /Nano Banana 3/i;
const menuItem = (page, rx) => visible(page.locator('[role="menuitem"], [role="menuitemradio"]').filter({ hasText: rx })).first();
// Açılır menüyü açıp seçenek seçer. Seçenek yoksa yalnızca açılan menüyü kapatır, false döner.
async function chooseFromMenu(page, trigger, rx) {
  const t = visible(page.locator(trigger)).first();
  if (!(await t.count())) return false;
  if (rx.test(await t.innerText().catch(() => ''))) return true;
  await t.click({ timeout: 8000 }).catch(() => {});
  const item = menuItem(page, rx);
  const ok = await item.waitFor({ timeout: 5000 }).then(() => true).catch(() => false);
  if (ok) await item.click({ timeout: 8000 }).catch(() => {}); else await page.keyboard.press('Escape').catch(() => {});
  await browser.sleep(600);
  return ok;
}
const MODEL_BTN = 'button[aria-label="Model ailesi seçin"], button[aria-label*="model" i][aria-haspopup]';
// Video modeli her üretimde seçilir: üyenin Flow'unda başka model kalmışsa süre/maliyet şaşmasın.
const VIDEO_MODELS = { omni: /Omni[^\n]*Flash/i, lite: /Veo[^\n]*Lite/i };
const overlayText = (page) => guard(page.evaluate(() => (document.querySelector('.cdk-overlay-container') || document.body).innerText), 5000, '');
const ASPECT_BTN = 'button[aria-label^="En-boy"], button[aria-label^="Aspect" i]';

async function configure(page, { kind, aspect, useIngredients, seconds, model = 'omni', log = () => {} }) { // useIngredients=false -> Kareler (başlangıç karesi)
  await openSettings(page);
  await pick(page, kind === 'image' ? SEL.image : SEL.video);
  if (kind === 'video') {
    const ok = await chooseFromMenu(page, MODEL_BTN, VIDEO_MODELS[model] || VIDEO_MODELS.omni);
    if (!ok && (model === 'lite' || (seconds || 8) > 8)) {
      const e = new Error((model === 'lite' ? 'Flow\'da "Veo Lite" modeli bulunamadı.' : 'Flow\'da "Omni Flash" modeli bulunamadı; bu süre diğer modelle üretilemez.') + ' Kredi harcanmadı.'); e.code = 'UI_CHANGED'; throw e;
    }
    // model menüsü ayar penceresini kapatmış olabilir
    if (!(await visible(page.locator('button[role="radio"]')).count().catch(() => 0))) await openSettings(page);
  }
  if (kind === 'video') await pick(page, useIngredients ? SEL.ingredients : SEL.frames);
  if (kind === 'image' && !(await chooseFromMenu(page, MODEL_BTN, IMAGE_MODEL))) log('Flow: Nano Banana 3 listede yok, seçili görsel modeli kullanılıyor.');
  // En-boy: videoda düğme, görselde açılır menü
  const ratio = new RegExp(aspect);
  if (!(await pick(page, ratio)) && !(await chooseFromMenu(page, ASPECT_BTN, ratio))) {
    const e = new Error(`Flow ayarlarında ${aspect} en-boy seçeneği bulunamadı. ` + (await pageHint(page))); e.code = 'UI_CHANGED'; throw e;
  }
  if (kind === 'video') await pick(page, /720p/);
  await pick(page, /^\s*x1\s*$/);
  let cost = null;
  if (kind === 'video') {
    const want = Math.max(4, Math.min(15, Math.round(seconds || 8)));
    if (model !== 'lite') await setDuration(page, want);
    const txt = await overlayText(page);
    // Üretmeden ÖNCE doğrula: süre yanlışsa kredi harcanmaz
    const got = txt.match(/(?:Süre|Duration)\s*(\d+)\s*(?:sn|s\b|sec)/i);
    if (model !== 'lite' && got && +got[1] !== want) { const e = new Error(`Flow'da video süresi ${want} sn yapılamadı (görünen: ${got[1]} sn). Kredi harcanmadı; tekrar deneyin.`); e.code = 'UI_CHANGED'; throw e; }
    const c = txt.match(/(\d+)\s*kredi|(\d+)\s*credits?/i);
    if (c) { cost = +(c[1] || c[2]); log(`Flow: bu klip ${cost} kredi harcayacak.`); }
  }
  await page.keyboard.press('Escape');
  await browser.sleep(400);
  return { cost };
}

const closeDialog = async (page) => {
  const k = visible(page.locator('button[aria-label="Kapat"], button[aria-label="Close"]')).first();
  if (await k.count()) await k.click().catch(() => {}); else await page.keyboard.press('Escape');
  await browser.sleep(500);
};

// Açık seçim penceresinde dosyayı yükler, hazır olunca seçer ve "İsteme ekle" der.
async function uploadAndAdd(page, file, log) {
  log('Flow: ' + path.basename(file) + ' yükleniyor...');
  // Pencere son açılan sekmeyi (ör. Avatarlar) hatırlar; yükleme düğmesi orada yoktur.
  if (!(await visible(page.locator('button').filter({ hasText: SEL.upload })).count())) {
    await visible(page.locator(MEDIA_TAB).filter({ hasText: /Yüklemeler|Uploads/i })).first().click().catch(() => {});
    await browser.sleep(1000);
  }
  const [fc] = await Promise.all([
    page.waitForEvent('filechooser', { timeout: 15000 }),
    visible(page.locator('button').filter({ hasText: SEL.upload })).first().click()
  ]);
  await fc.setFiles(file);
  const name = path.basename(file);
  const item = visible(page.locator('button[role="option"]').filter({ hasText: name })).first();
  await item.waitFor({ timeout: 30000 });
  // Yükleme bitince öğe adı "Yükleniyor X" -> "image X" -> "X" şeklinde değişir; sabitlenmesini bekle.
  const t0 = Date.now();
  let calm = 0, last = '';
  while (Date.now() - t0 < 90000) {
    const txt = ((await item.innerText({ timeout: 3000 }).catch(() => '')) || '').trim();
    // Bazı arayüzlerde "image X" yazısı (simge adı) kalıcıdır: yazı ~8 sn değişmezse de hazır sayılır.
    if (txt && !/Yükleniyor|Uploading/i.test(txt) && (!/^image\s/i.test(txt) || txt === last)) { if (++calm >= (/^image\s/i.test(txt) ? 10 : 2)) break; } else calm = 0;
    last = txt;
    await browser.sleep(800);
  }
  // Doğru öğenin seçili olduğundan emin ol. Başka öğe seçiliyse ona tıkla (zaten seçiliyse tıklama: kapanır).
  const isActive = () => item.evaluate((e) => e.getAttribute('aria-selected') === 'true' || e.classList.contains('asset-item-active'), { timeout: 3000 }).catch(() => false);
  if (!(await isActive())) {
    await item.click({ timeout: 8000 }).catch(() => {});
    await browser.sleep(900);
  }
  await visible(page.locator('button').filter({ hasText: SEL.addToPrompt })).first().click({ timeout: 15000 });
  await browser.sleep(800);
  session.uploaded[file] = name; // aynı görsel sonraki üretimlerde yeniden yüklenmeden seçilir
}

// Daha önce bu projeye yüklenmiş referans görseli "Yüklemeler"den seçip isteme ekler (tekrar yüklemez).
async function addUploaded(page, file, log) {
  const name = session.uploaded[file];
  if (!name) return false;
  // Aynı adlı iki farklı dosya karışmasın
  if (Object.entries(session.uploaded).some(([f, n]) => f !== file && n === name)) return false;
  log('Flow: ' + name + ' zaten yüklü, tekrar yüklenmeden seçiliyor...');
  const tab = visible(page.locator(MEDIA_TAB).filter({ hasText: /Yüklemeler|Uploads/i })).first();
  if (await tab.count()) { await tab.click(); await browser.sleep(1000); }
  const item = visible(page.locator('button[role="option"]').filter({ hasText: name })).first();
  try { await item.waitFor({ timeout: 8000 }); } catch (_) { return false; }
  const isActive = () => item.evaluate((e) => e.getAttribute('aria-selected') === 'true' || e.classList.contains('asset-item-active'), { timeout: 3000 }).catch(() => false);
  if (!(await isActive())) { await item.click({ timeout: 8000 }); await browser.sleep(900); }
  await visible(page.locator('button').filter({ hasText: SEL.addToPrompt })).first().click({ timeout: 15000 });
  await browser.sleep(800);
  return true;
}

const AVATAR_TAB = (page) => visible(page.locator(MEDIA_TAB).filter({ hasText: /Avatarlar|Avatars/i })).first();

// Flow hesabındaki avatarı isteme ekler. Avatar yoksa NO_AVATAR hatası verir.
async function addAvatar(page, log) {
  log('Flow: avatarınız ekleniyor...');
  await visible(page.locator(SEL.addMedia)).first().click();
  await browser.sleep(1000);
  const tab = AVATAR_TAB(page);
  if (!(await tab.count())) { await closeDialog(page); const e = new Error('Flow hesabınızda avatar bulunamadı.'); e.code = 'NO_AVATAR'; throw e; }
  await tab.click();
  await browser.sleep(1200);
  if (!(await visible(page.locator('button[role="option"]')).count())) { await closeDialog(page); const e = new Error('Flow hesabınızda avatar bulunamadı.'); e.code = 'NO_AVATAR'; throw e; }
  await visible(page.locator('button').filter({ hasText: SEL.addToPrompt })).first().click();
  await browser.sleep(800);
}

// Önceki üretimden kalan öğeleri (ingredient/başlangıç kareleri) temizler: yanlış referans kullanılmasın.
async function clearComposer(page) {
  const x = visible(page.locator('button[aria-label="İstemi temizle"], button[aria-label="Clear prompt"]')).first();
  if (await x.count()) { await x.click().catch(() => {}); await browser.sleep(700); }
}

// Flow'da zaten üretilmiş görseli kütüphaneden seçip isteme ekler (indirip tekrar yüklemeden).
async function addFromLibrary(page, base, log, label) {
  log('Flow: ' + (label || 'görsel') + ' Flow kütüphanesinden ekleniyor...');
  const tab = visible(page.locator(MEDIA_TAB).filter({ hasText: /Resimler|Images/i })).first();
  if (await tab.count()) { await tab.click(); await browser.sleep(1000); }
  const key = base.slice(0, 120);
  const item = visible(page.locator('button[role="option"]').filter({ has: page.locator(`img[src*="${key}"]`) })).first();
  try { await item.waitFor({ timeout: 12000 }); } catch (_) { return false; }
  const isActive = () => item.evaluate((e) => e.getAttribute('aria-selected') === 'true' || e.classList.contains('asset-item-active'), { timeout: 3000 }).catch(() => false);
  // Bu penceredeki seçim bazen başka öğede başlar; hedefe tıklayıp seçili olduğunu doğrula
  if (!(await isActive())) { await item.click({ timeout: 8000 }); await browser.sleep(900); }
  await visible(page.locator('button').filter({ hasText: SEL.addToPrompt })).first().click({ timeout: 15000 });
  await browser.sleep(800);
  return true;
}

async function attach(page, files, log) {
  for (const f of files) {
    if (f === 'flow:avatar') { await addAvatar(page, log); continue; }
    await visible(page.locator(SEL.addMedia)).first().click();
    await browser.sleep(1000);
    const base = session.assets[f];
    if (base && (await addFromLibrary(page, base, log, path.basename(f)))) continue;
    if (await addUploaded(page, f, log)) continue;
    await uploadAndAdd(page, f, log);
  }
}

async function attachStartFrame(page, file, log) {
  const slot = visible(page.locator('button').filter({ hasText: /^\s*(Başlat|Start)\s*$/ })).first();
  await slot.waitFor({ timeout: 20000 }).catch(async () => {
    // Kareler modu seçilmemiş olabilir: ayarlardan tekrar seç
    await openSettings(page); await pick(page, SEL.frames); await page.keyboard.press('Escape'); await browser.sleep(800);
  });
  await slot.click({ timeout: 15000 });
  await browser.sleep(1000);
  if (await addUploaded(page, file, log)) return; // aynı kare projeye bir kez yüklenir
  await uploadAndAdd(page, file, log);
}

// Avatar kontrolü: avatar var mı, varsa önizlemesini kaydeder (sohbete tarif için).
async function checkAvatar(saveTo, log = () => {}) {
  const page = await openProject(log);
  await configure(page, { kind: 'video', aspect: '9:16', useIngredients: true });
  await clearComposer(page);
  await visible(page.locator(SEL.addMedia)).first().click();
  await browser.sleep(1000);
  const tab = AVATAR_TAB(page);
  if (!(await tab.count())) { await closeDialog(page); return { found: false }; }
  await tab.click();
  await browser.sleep(1500);
  if (!(await visible(page.locator('button[role="option"]')).count())) { await closeDialog(page); return { found: false }; }
  const src = await page.evaluate(() => {
    const im = [...document.querySelectorAll('img')].filter((m) => m.naturalWidth > 100 && m.getBoundingClientRect().width > 100)[0];
    return im ? im.src : null;
  });
  await closeDialog(page);
  if (src && src.startsWith('data:')) {
    fs.mkdirSync(path.dirname(saveTo), { recursive: true });
    fs.writeFileSync(saveTo, Buffer.from(src.split(',')[1], 'base64'));
    return { found: true, file: saveTo };
  }
  return { found: true, file: null };
}

const SNAP = `() => {
  const v = [...document.querySelectorAll('video')].map((x) => x.currentSrc || x.src).filter(Boolean);
  const i = [...document.querySelectorAll('img')].filter((m) => m.naturalWidth >= 256 && m.complete && /^https?:|^blob:|^data:image/.test(m.src)).map((m) => m.src);
  return { v, i };
}`;
const ALERTS = `() => [...document.querySelectorAll('[role="alert"],[role="status"],snack-bar-container,simple-snack-bar,[class*="snack" i],[class*="toast" i]')].map((e) => (e.innerText || '').trim()).filter(Boolean).join(' | ').slice(0, 400)`;

async function download(page, url, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  let buf;
  if (/^data:image/.test(url)) {
    buf = Buffer.from(url.split(',')[1], 'base64');
  } else if (/^blob:/.test(url)) {
    const b64 = await page.evaluate(async (u) => {
      const blob = await (await fetch(u)).blob();
      return await new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(',')[1]); f.onerror = rej; f.readAsDataURL(blob); });
    }, url);
    buf = Buffer.from(b64, 'base64');
  } else {
    let r = await page.context().request.get(url).catch(() => null);
    if (r && r.ok()) buf = await r.body();
    else { // yedek: sayfanın kendi oturumuyla (çerezlerle) indir
      const b64 = await page.evaluate(async (u) => {
        const resp = await fetch(u, { credentials: 'include' });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const blob = await resp.blob();
        return await new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(',')[1]); f.onerror = rej; f.readAsDataURL(blob); });
      }, url).catch((err) => { throw new Error('İndirme hatası ' + (r ? r.status() : String(err.message).slice(0, 80))); });
      buf = Buffer.from(b64, 'base64');
    }
  }
  if (/\.png$/i.test(dest) && !(buf[0] === 0x89 && buf[1] === 0x50)) { // webp/jpeg -> png
    const tmp = dest + '.tmp';
    fs.writeFileSync(tmp, buf);
    await require('./stitch').toPng(tmp, dest);
    fs.unlinkSync(tmp);
  } else fs.writeFileSync(dest, buf);
  return dest;
}

// ---- Video yakalama ----
// Flow ızgarasında videolar <video> değil, küçük resimli "flow-video-tile" olarak durur.
// Yeni biten video = daha önce görülmeyen ve %ilerleme yazısı olmayan kare. Sonra karoya tıklanıp
// "Medyayı indir > 720p Orijinal boyut" ile (kredi harcamadan) indirilir.
const normSrc = (u) => String(u || '').split('=')[0];
function tilesSnapshot() {
  return [...document.querySelectorAll('flow-video-tile')].map((t) => { const im = t.querySelector('img.thumbnail'); return im ? im.src : ''; }).filter(Boolean);
}
function markFreshTile(seenArr) {
  const seen = new Set(seenArr);
  document.querySelectorAll('[data-avk-new]').forEach((e) => e.removeAttribute('data-avk-new'));
  for (const t of document.querySelectorAll('flow-video-tile')) {
    const im = t.querySelector('img.thumbnail');
    if (!im || !im.src || seen.has(im.src.split('=')[0])) continue;
    if (/%\s*\d+/.test(t.innerText || '')) continue; // hâlâ üretiliyor
    if (!(im.complete && im.naturalWidth > 20)) continue;
    t.setAttribute('data-avk-new', '1');
    return im.src;
  }
  return null;
}

async function backToProject(page) {
  if (!/\/edit\//.test(page.url())) return;
  await page.goto(session.projectUrl, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  await page.locator(SEL.promptBox).first().waitFor({ state: 'visible', timeout: 30000 }).catch(() => {});
}

async function downloadVideoViaUi(page, dest, log) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tile = page.locator('[data-avk-new="1"]').first();
  await tile.scrollIntoViewIfNeeded().catch(() => {});
  await tile.click({ timeout: 15000 });
  await page.waitForURL(/\/edit\//, { timeout: 20000 });
  await browser.sleep(2500);
  let got = null;
  const onDl = (d) => { got = d; };
  page.on('download', onDl);
  try {
    const dl = visible(page.locator('button[aria-label="Medyayı indir"], button[aria-label="Download media"], button[aria-label*="indir" i]')).first();
    await dl.waitFor({ timeout: 20000 });
    await dl.click();
    // Menü açılırsa 720p (orijinal, ücretsiz) seçilir. Yükseltilmiş seçenekler kredi harcar, onlara dokunulmaz.
    const item = visible(page.locator('[role="menuitem"]').filter({ hasText: /720p/ })).first();
    if (await item.waitFor({ timeout: 5000 }).then(() => true).catch(() => false)) await item.click({ timeout: 10000 });
    const t0 = Date.now();
    while (!got && Date.now() - t0 < 90000) await browser.sleep(500);
    if (!got) throw new Error('Video indirilemedi.');
    await guard(got.saveAs(dest), 120000, null);
  } finally { page.off('download', onDl); }
  if (!fs.existsSync(dest) || fs.statSync(dest).size < 10000) throw new Error('İndirilen video dosyası bozuk görünüyor.');
  return dest;
}

// kind: 'image' | 'video'; files: yüklenecek referans görseller
// Dış koruma: içerideki herhangi bir adım takılsa bile süre dolunca veya "Durdur" denince işlem biter.
async function generate(opts) {
  const t = opts.timeout || (opts.kind === 'video' ? 12 * 60 * 1000 : 5 * 60 * 1000);
  const cancelled = opts.cancelled || (() => false);
  const hardMs = t + 6 * 60 * 1000;
  let timer;
  const watchdog = new Promise((_, rej) => {
    const t0 = Date.now();
    timer = setInterval(() => {
      if (cancelled()) { clearInterval(timer); const e = new Error('Durduruldu.'); e.code = 'CANCELLED'; rej(e); }
      else if (Date.now() - t0 > hardMs) {
        clearInterval(timer);
        const e = new Error('Flow zaman aşımı: sayfa yanıt vermedi. Flow penceresinde video oluşmuşsa oradan elle indirebilirsiniz; yoksa tekrar deneyin.');
        e.code = 'TIMEOUT'; rej(e);
      }
    }, 2000);
  });
  try { return await Promise.race([generateInner({ ...opts, timeout: t, cancelled }), watchdog]); }
  catch (e) { if (e.code === 'TIMEOUT' || e.code === 'CANCELLED') newSession(); throw e; }
  finally { clearInterval(timer); }
}

async function generateInner({ kind, prompt, files = [], startFrame = null, outFile, aspect, seconds, model, dryRun = false, log = () => {}, timeout, cancelled = () => false }) {
  const t = timeout;
  const page = await openProject(log);
  aspect = aspect || '9:16';
  log(kind === 'video' ? 'Flow: video ayarları yapılıyor...' : 'Flow: görsel ayarları yapılıyor...');
  await configure(page, { kind, aspect, useIngredients: !startFrame, seconds, model, log });
  await clearComposer(page);
  if (startFrame) await attachStartFrame(page, startFrame, log);
  else if (files.length) await attach(page, files, log);
  const box = visible(page.locator(SEL.promptBox)).first();
  await box.click();
  await browser.sleep(300);
  await page.keyboard.insertText(prompt);
  await browser.jitter(400, 900);
  if (dryRun) { // test: her şey hazırlanır, "Oluştur"a basılmaz (kredi harcanmaz)
    const ready = await visible(page.locator(SEL.generate)).first().isEnabled().catch(() => false);
    return { dry: true, ready };
  }

  const snap = await page.evaluate(`(${SNAP})()`).catch(() => ({ v: [], i: [] }));
  const seen = new Set([...snap.v, ...snap.i]);
  const seenBase = new Set(snap.i.map((u) => baseOf(u).slice(0, 300)));
  const seenTiles = kind === 'video' ? (await page.evaluate(tilesSnapshot).catch(() => [])).map(normSrc) : [];
  const gen = visible(page.locator(SEL.generate)).first();
  await gen.click();
  log(kind === 'video' ? 'Flow: video üretiliyor (birkaç dakika sürebilir)...' : 'Flow: görsel üretiliyor...');

  const t0 = Date.now();
  let lastAlert = '';
  let videoSeenAt = 0, badUrls = new Set(), dlTries = 0;
  while (Date.now() - t0 < t) {
    await browser.sleep(4000);
    if (cancelled()) { const e = new Error('Durduruldu.'); e.code = 'CANCELLED'; throw e; }
    if (page.isClosed()) { const e = new Error('Flow penceresi kapandı. Pencereyi açık tutup tekrar deneyin.'); e.code = 'CLOSED'; throw e; }
    if (kind === 'video') {
      // 1) Asıl yol: biten video karosunu bul, arayüzden indir
      const tileSrc = await guard(page.evaluate(markFreshTile, seenTiles), 20000, null);
      if (tileSrc) {
        await browser.sleep(3000);
        try {
          log('Flow: video hazır, indiriliyor...');
          await downloadVideoViaUi(page, outFile, log);
          await backToProject(page);
          return { file: outFile, url: tileSrc };
        } catch (err) {
          dlTries++;
          await backToProject(page);
          if (dlTries >= 3) { const e = new Error('Video Flow\'da hazır ama bilgisayara indirilemedi. Videoyu Flow\'dan elle indirebilirsiniz. (' + String(err.message).split('\n')[0] + ')'); e.code = 'DOWNLOAD'; throw e; }
          log('İndirme tekrar deneniyor (' + dlTries + '/3)...');
          await browser.sleep(4000);
          continue;
        }
      }
      // 2) Yedek yol: eski usul <video> adresi (karo bulunamazsa)
      const now = await guard(page.evaluate(`(${SNAP})()`), 20000, { v: [], i: [] });
      const fv = now.v.filter((u) => !seen.has(u) && !badUrls.has(u));
      if (fv.length) {
        if (!videoSeenAt) videoSeenAt = Date.now();
        if (Date.now() - videoSeenAt > 30000) {
          try { await browser.sleep(1500); const saved = await download(page, fv[0], outFile); return { file: saved, url: fv[0] }; }
          catch (_) { badUrls.add(fv[0]); videoSeenAt = 0; }
        }
      }
    } else {
      const now = await guard(page.evaluate(`(${SNAP})()`), 20000, { v: [], i: [] });
      const fresh = now.i.filter((u) => !seen.has(u) && !seenBase.has(baseOf(u).slice(0, 300)));
      if (fresh.length) {
        await browser.sleep(2500);
        // Izgaradaki adres küçük resimdir (=s512-rw); =s0 tam boyutu verir.
        const full = /^https?:.*=[swh]\d+[^=/]*$/.test(fresh[0]) ? fresh[0].replace(/=[^=/]*$/, '=s0') : fresh[0];
        const saved = await download(page, full, outFile).catch(() => download(page, fresh[0], outFile));
        session.assets[saved] = baseOf(fresh[0]);
        return { file: saved, url: fresh[0] };
      }
    }
    if (Date.now() - t0 > 15000) {
      const a = await guard(page.evaluate(`(${ALERTS})()`), 20000, '');
      if (a && a !== lastAlert && (ERR_RE.test(a) || CREDIT_RE.test(a))) {
        const e = new Error('Flow hata verdi: ' + a);
        e.code = CREDIT_RE.test(a) ? 'NO_CREDIT' : 'REJECTED';
        throw e;
      }
      lastAlert = a;
    }
  }
  try {
    const fin = await guard(page.evaluate(`(${SNAP})()`), 15000, { v: [], i: [] });
    log('Teşhis: sayfada ' + fin.i.length + ' görsel, ' + fin.v.length + ' video; yeni sayılan: ' + fin.i.filter((u) => !seen.has(u)).length);
  } catch (_) {}
  const e = new Error(kind === 'video' ? 'Flow zaman aşımı: video zamanında gelmedi. Flow penceresinde video oluşmuşsa oradan elle indirebilirsiniz.' : 'Flow zaman aşımı: sonuç gelmedi.');
  e.code = 'TIMEOUT';
  throw e;
}

// Kurulum testi: yeni proje açıp tüm düğmelerin bulunduğunu doğrular (kredi harcamaz).
async function selfTest(log = () => {}) {
  newSession();
  const page = await openProject(log);
  await openSettings(page);
  for (const [name, rx] of Object.entries({ 'Resim': SEL.image, 'Video': SEL.video })) {
    if (!(await radio(page, rx).count())) { const e = new Error(`Flow ayarlarında "${name}" seçeneği bulunamadı.`); e.code = 'UI_CHANGED'; throw e; }
  }
  await page.keyboard.press('Escape');
  await browser.sleep(400);
  // En-boy görselde açılır menü, videoda düğme: üretimde kullanılan yolun aynısıyla denenir
  for (const kind of ['image', 'video']) await configure(page, { kind, aspect: '9:16', useIngredients: true, seconds: 8, log });
  if (!(await visible(page.locator(SEL.generate)).count())) { const e = new Error('Flow "Oluştur" düğmesi bulunamadı.'); e.code = 'UI_CHANGED'; throw e; }
  newSession();
  return true;
}

module.exports = { _t: { openSettings, openProject: (l) => openProject(l), configure, attachStartFrame, attach, clear: clearComposer, markFreshTile, tilesSnapshot, downloadVideoViaUi, addUploaded, session: () => session }, _download: download, SITE, HOME, connect, generate, newSession, selfTest, checkAvatar };
