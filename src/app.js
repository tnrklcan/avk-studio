/* AVK Studio arayüzü - sade, adım adım. Metinler "siz" diliyle, düz a harfiyle yazılır. */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
const call = (n, a) => window.avk.call(n, a);
const S = { user: null, info: {}, setup: {}, update: null };


// ---------- bildirimler ----------
const NKEY = 'avk_notes', MKEY = 'avk_mute';
const loadNotes = () => { try { return JSON.parse(localStorage.getItem(NKEY) || '[]'); } catch (_) { return []; } };
const saveNotes = (n) => { try { localStorage.setItem(NKEY, JSON.stringify(n.slice(0, 50))); } catch (_) { /* sessiz */ } };
const isMuted = () => { try { return localStorage.getItem(MKEY) === '1'; } catch (_) { return false; } };
let audioCtx;
function chime(kind) {
  try {
    if (isMuted()) return;
    audioCtx = audioCtx || new AudioContext();
    audioCtx.resume();
    const t = audioCtx.currentTime;
    (kind === 'error' ? [330, 247] : [660, 880]).forEach((f, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.17);
      g.gain.exponentialRampToValueAtTime(0.28, t + i * 0.17 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.17 + 0.35);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t + i * 0.17); o.stop(t + i * 0.17 + 0.4);
    });
  } catch (_) { /* ses çalınamazsa sessiz geç */ }
}
function notify(kind, title, text) {
  const n = loadNotes();
  n.unshift({ id: Date.now() + Math.random(), kind, title, text: text || '', time: Date.now(), read: false });
  saveNotes(n);
  chime(kind);
  toast(title);
  call('notify', { title: 'AVK Sinema · ' + title, body: text || '' }).catch(() => {});
  refreshBell();
}
function bellEl() {
  const wrap = h('div', { class: 'bell' });
  const draw = () => {
    const notes = loadNotes();
    const unread = notes.filter((x) => !x.read).length;
    const menu = h('div', { class: 'bell-menu hidden' },
      h('div', { class: 'row', style: 'justify-content:space-between;padding:4px 6px 10px' },
        h('b', {}, 'Bildirimler'),
        h('div', { class: 'row', style: 'gap:6px' },
          h('button', { class: 'btn ghost small', onclick: (e) => { e.stopPropagation(); try { localStorage.setItem(MKEY, isMuted() ? '0' : '1'); } catch (_) {} refreshBell(true); } }, isMuted() ? '🔇 Ses kapalı' : '🔔 Ses açık'),
          h('button', { class: 'btn ghost small', onclick: (e) => { e.stopPropagation(); saveNotes([]); refreshBell(true); } }, 'Bildirimleri sil'))),
      notes.length ? h('div', { class: 'bell-list' }, notes.map((x) => h('div', { class: 'bell-item ' + (x.kind === 'error' ? 'err' : '') },
        h('div', { class: 'bt' }, (x.kind === 'error' ? '⚠️ ' : '✅ ') + x.title),
        x.text ? h('div', { class: 'bx' }, x.text.slice(0, 180)) : null,
        h('div', { class: 'bm' }, new Date(x.time).toLocaleString('tr-TR')))))
        : h('div', { class: 'muted small', style: 'padding:14px 6px' }, 'Henüz bildirim yok.'));
    const btn = h('button', { class: 'btn ghost small bell-btn', title: 'Bildirimler', onclick: (e) => {
      e.stopPropagation();
      const open = menu.classList.toggle('hidden') === false;
      if (open) { const all = loadNotes(); all.forEach((x) => { x.read = true; }); saveNotes(all); badge.remove(); }
    } }, svg(ICONS.bell));
    const badge = h('span', { class: 'badge-n' }, String(unread));
    wrap.replaceChildren(...[btn, unread ? badge : null, menu].filter(Boolean));
    if (wrap.dataset.open === '1') menu.classList.remove('hidden');
  };
  wrap._draw = draw;
  draw();
  return wrap;
}
function refreshBell(keepOpen) {
  document.querySelectorAll('.bell').forEach((b) => { b.dataset.open = keepOpen ? '1' : '0'; if (b._draw) b._draw(); });
}
document.addEventListener('click', () => document.querySelectorAll('.bell-menu').forEach((m) => m.classList.add('hidden')));

function confirmBox({ title, text, ok = 'Sil', tone = 'danger' }) {
  return new Promise((res) => {
    const done = (v) => { o.remove(); res(v); };
    const o = h('div', { class: 'busy' }, h('div', { class: 'box', style: 'text-align:left' },
      h('h2', {}, title), h('p', { class: 'sub' }, text),
      h('div', { class: 'row right' }, h('button', { class: 'btn ghost', onclick: () => done(false) }, 'Vazgeç'), h('button', { class: 'btn ' + tone, onclick: () => done(true) }, ok))));
    document.body.append(o);
  });
}

// ---------- ortak yardımcılar ----------
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 3500); }
const mount = (...nodes) => { const a = $('#app'); a.replaceChildren(...nodes.flat().filter(Boolean)); window.scrollTo(0, 0); };
const svg = (markup, cls) => h('span', { class: cls || 'ic', html: markup });
const brand = (size) => h('div', { class: 'brand' }, svg(brandMark(size), 'bm'),
  h('div', { class: 'wm' }, h('b', {}, 'AI Video ', h('span', { class: 'grad' }, 'Kulübü')), h('small', {}, 'SİNEMA STÜDYOSU')));

const busyBox = { logs: [], onStop: null };
window.avk.on((e) => {
  if (e.type === 'log') { busyBox.logs.push(e.message); renderBusyLogs(); }
  else if (e.type === 'clip') { busyBox.clip = e; renderBusyLogs(); if (e.state === 'done') notify('ok', `Klip ${e.index + 1}/${e.total} hazır`, ''); }
  else if (e.type === 'anim') { const st = $('#busy .status'), bar = $('#busy .bar i'); if (st) st.textContent = e.label; if (bar) bar.style.width = Math.round(e.pct * 100) + '%'; }
  else if (e.type === 'update') { S.update = e; renderUpdateBanner(); if (e.state !== 'downloading') notify('ok', 'Yeni sürüm var: ' + e.version, 'Güncelleme hazır.'); }
});
function renderBusyLogs() {
  const b = $('#busy .logbox'); if (!b) return;
  b.textContent = busyBox.logs.slice(-6).join('\n');
  b.scrollTop = b.scrollHeight;
  const c = null, k = busyBox.clip;
  const st = $('#busy .status');
  if (k && $('#busy .bar i')) $('#busy .bar i').style.width = Math.round(((k.index + (k.state === 'done' ? 1 : 0.3)) / k.total) * 100) + '%';
  if (k && st && !c) st.textContent = `Klip ${k.index + 1}/${k.total} ${k.state === 'done' ? 'tamamlandı' : 'üretiliyor'}`;
}

async function job(title, fn, { stoppable = false, hint = '', giveUp = false } = {}) {
  busyBox.logs = []; busyBox.clip = null;
  const el = $('#busy');
  el.replaceChildren(h('div', { class: 'box' },
    h('div', { class: 'spin' }), h('h2', {}, title),
    h('div', { class: 'status muted' }, hint || 'Lütfen bekleyin...'),
    h('div', { class: 'bar' }, h('i')),
    h('div', { class: 'logbox' }),
    stoppable ? h('button', { class: 'btn danger small', onclick: () => { call('job.cancel'); toast('Durduruluyor...'); } }, 'Durdur') : null,
    giveUp ? h('button', { class: 'btn ghost small', style: 'margin-top:12px', onclick: () => { call('setup.cancel'); toast('Vazgeçiliyor...'); } }, 'Vazgeç') : null));
  el.classList.remove('hidden');
  try { return await fn(); }
  finally { el.classList.add('hidden'); }
}

function errBox(e) {
  const needs = e && e.code === 'NEEDS_CALIBRATION';
  return h('div', { class: 'err-box' }, e.message || String(e),
    e.detail ? h('div', { style: 'margin-top:10px' }, h('button', { class: 'btn small', onclick: async (ev) => {
      try { await navigator.clipboard.writeText(e.detail); ev.target.textContent = 'Kopyalandı ✓'; } catch (_) { toast('Kopyalanamadı'); }
    } }, 'Hata raporunu kopyala'), h('button', { class: 'btn small', style: 'margin-left:8px', onclick: reportBox }, 'Hata raporu dosyası kaydet'), h('span', { class: 'muted small', style: 'margin-left:8px' }, 'Dosyayı bize gönderin')) : null);
}
async function safe(fn, host) {
  try { return await fn(); }
  catch (e) {
    if (e.code === 'CANCELLED') { toast('Durduruldu.'); return null; }
    window.lastErrDetail = e.detail || null;
    notify('error', 'Bir sorun oluştu', e.message);
    const box = errBox(e);
    if (host) { host.querySelector('.err-box')?.remove(); host.append(box); } else toast(e.message);
    return null;
  }
}

function renderUpdateBanner() {
  const old = $('#upd'); if (old) old.remove();
  const u = S.update; if (!u) return;
  const b = h('div', { class: 'banner', id: 'upd' },
    h('div', {}, h('b', {}, `Yeni sürüm var: ${u.version}. `), u.state === 'downloading' ? 'İndiriliyor...' : u.state === 'ready' ? 'Hazır, yeniden başlatarak kurabilirsiniz.' : 'İndirme sayfasından yeni sürümü kurun.'),
    u.state === 'ready' ? h('button', { class: 'btn small', onclick: () => window.avk.installUpdate() }, 'Güncelle ve yeniden başlat')
      : u.state === 'manual' ? h('button', { class: 'btn small', onclick: () => call('files.openDir', { path: u.url }) }, 'Yeni sürümü indir') : null);
  const w = $('.wrap'); if (w) w.prepend(b);
}

// ---------- hata bildir ----------
function reportBox() {
  document.querySelector('.modal-bg')?.remove();
  const note = h('textarea', { rows: '3', placeholder: 'Örn: Sinematik modunda video üretirken hata verdi.' });
  const close = () => bg.remove();
  const btn = h('button', { class: 'btn', onclick: async () => {
    btn.disabled = true;
    try {
      const p = await call('report.save', { note: note.value.trim(), user: S.user ? (S.user.full_name || '') : '' });
      if (p) { close(); toast('Hata raporu kaydedildi. Dosyayı bize gönderin.'); }
    } catch (e) { toast(e.message); }
    finally { btn.disabled = false; }
  } }, 'Hata raporunu kaydet');
  const bg = h('div', { class: 'modal-bg', onclick: (e) => { if (e.target === bg) close(); } },
    h('div', { class: 'modal' },
      h('h3', {}, 'Hata bildir'),
      h('p', { class: 'muted' }, 'Program, son adımlarını ve hata anındaki ekran görüntülerini tek bir dosyada (ZIP) toplar. Bu dosyayı kaydedip topluluktan bize gönderin. Şifreniz dosyaya yazılmaz.'),
      h('label', { class: 'f' }, 'Ne yapıyordunuz? (isteğe bağlı)'), note,
      h('div', { class: 'row', style: 'margin-top:14px;gap:10px' }, btn, h('button', { class: 'btn ghost', onclick: close }, 'Vazgeç'))));
  document.body.append(bg);
  note.focus();
}

const nav = (fn) => () => { document.querySelector('.modal-bg')?.remove(); fn(); };
function sidebar(active) {
  const on = VIDEO_PAGES.includes(active) ? 'video' : active;
  const item = (id, ico, label, fn) => h('button', { class: 'nav' + (on === id ? ' on' : ''), title: label, onclick: nav(fn) }, svg(ICONS[ico]), h('span', {}, label));
  const group = (t) => h('div', { class: 'nav-group' }, t);
  const ready = S.setup.ready;
  return h('aside', { class: 'side' },
    h('nav', {},
      ready ? [item('home', 'home', 'Ana sayfa', viewHome),
        group('Oluştur'),
        item('studio', 'image', 'Görsel Oluşturma', () => viewStudio()),
        item('video', 'cine', 'Video Oluşturma', () => viewVideo()),
        group('Arşiv'),
        item('gallery', 'gallery', 'Görsellerim', () => viewGallery()),
        item('library', 'film', 'Videolarım', viewLibrary)] : null),
    h('div', { class: 'side-foot' },
      S.user.is_admin ? item('admin', 'users', 'Yönetici', viewAdmin) : null,
      item('setup', 'link', 'Bağlantılar', () => viewSetup(!S.setup.ready)),
      ready ? item('settings', 'gear', 'Ayarlar', viewSettings) : null,
      h('button', { class: 'nav', title: 'Hata bildir', onclick: reportBox }, svg(ICONS.alert), h('span', {}, 'Hata bildir'))));
}
const VIDEO_PAGES = ['video', 'zero', 'ugc', 'product', 'history', 'cine', 'anim'];
const PAGE_TITLES = { video: 'Video Oluşturma', zero: 'Sıfırdan Video', home: 'Ana sayfa', studio: 'Görsel Oluşturma', ugc: 'UGC Video', product: 'Ürün Tanıtımı', history: 'Zaman Yolculuğu', cine: 'Sinematik Film', anim: 'Animasyon', gallery: 'Görsellerim', library: 'Videolarım', setup: 'Bağlantılar', settings: 'Ayarlar', admin: 'Yönetici paneli' };
const isMac = () => S.info.platform === 'mac';
function topbar(extra, active) {
  if (!S.user) return h('div', { class: 'top plain' }, brand(32), h('div', { class: 'right' }, extra));
  const name = S.user.full_name || S.user.email;
  return [sidebar(active), h('header', { class: 'top' + (isMac() ? ' mac' : '') }, brand(30),
    h('div', { class: 'page-title' }, PAGE_TITLES[active] || ''),
    h('div', { class: 'right' }, extra,
      h('button', { class: 'pill', title: 'Bağlantılar', onclick: nav(() => viewSetup(!S.setup.ready)) }, h('i', { class: 'dot-s' + (S.setup.ready ? ' ok' : '') }), S.setup.ready ? 'Flow bağlı' : 'Flow bağlı değil'),
      bellEl(),
      h('button', { class: 'av', title: name, onclick: nav(viewSettings) }, name.trim().charAt(0).toLocaleUpperCase('tr-TR'))))];
}

function stepper(names, cur) {
  return h('div', { class: 'steps' }, names.map((n, i) => {
    const can = i < cur && W && W.nav && W.nav[i];
    return h(can ? 'button' : 'div', { class: 's ' + (i === cur ? 'on' : i < cur ? 'done' : '') + (can ? ' click' : ''), onclick: can ? () => W.nav[i]() : null, title: can ? 'Bu adıma dön' : null },
      h('b', {}, i < cur ? '✓' : String(i + 1)), n);
  }));
}

function fileDrop({ multi = false, files, onChange, label }) {
  const thumbs = h('div', { class: 'thumbs' });
  const draw = () => {
    thumbs.replaceChildren(...files.map((f, i) => h('div', { class: 't' }, h('img', { src: f.dataUrl || '' }),
      h('button', { class: 'x', onclick: () => { files.splice(i, 1); draw(); onChange && onChange(); } }, '×'))));
  };
  const drop = h('div', {
    class: 'drop', onclick: async () => {
      const picked = await call('files.pick', { multi });
      if (!picked.length) return;
      if (multi) files.push(...picked); else files.splice(0, files.length, picked[0]);
      draw(); onChange && onChange();
    }
  }, label || (multi ? 'Görselleri seçmek için tıklayın' : 'Görsel seçmek için tıklayın'));
  draw();
  return h('div', {}, drop, thumbs);
}

function chips(options, value, onPick) {
  const wrap = h('div', { class: 'chips' });
  const draw = () => wrap.replaceChildren(...options.map((o) => h('button', { class: 'chip ' + (o.v === value() ? 'on' : ''), onclick: () => { onPick(o.v); draw(); } }, o.t)));
  draw();
  return wrap;
}

// ---------- açılış ----------
// Logo animasyonu: program arkada yüklenirken oynar, tıklayınca geçilir.
function intro() {
  const letters = (text, cls, from) => h('span', { class: cls }, [...text].map((c, i) => h('i', { style: `animation-delay:${(1.05 + (from + i) * 0.045).toFixed(3)}s` }, c === ' ' ? '\u00a0' : c)));
  const done = () => { if (el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => el.remove(), 600); };
  const el = h('div', { class: 'intro', onclick: done },
    h('div', { class: 'i-mark' }, h('span', { class: 'ring' }), h('span', { class: 'ring r2' }), svg(brandMark(150), 'bm')),
    h('div', { class: 'i-word' }, letters('AI Video ', 'w', 0), letters('Kulübü', 'w g', 9)),
    h('div', { class: 'i-sub' }, 'SİNEMA STÜDYOSU'));
  document.body.append(el);
  setTimeout(done, 3200);
}

async function boot() {
  intro();
  S.info = await call('app.info');
  window.avk.on(() => {});
  const u = await safe(() => call('auth.restore'));
  if (u && u.blocked) { toast('Üyeliğiniz aktif değil.'); return viewLogin(); }
  if (u && u.email) { S.user = u; return afterLogin(); }
  viewLogin();
}

async function afterLogin() {
  S.setup = await call('setup.status');
  if (!S.setup.ready) return viewSetup(true);
  viewHome();
}

// ---------- giriş ----------
function viewLogin(tab = 'login') {
  const err = h('div');
  const email = h('input', { type: 'email', placeholder: 'ornek@mail.com', autocomplete: 'username' });
  const pass = h('input', { type: 'password', placeholder: 'Şifreniz', autocomplete: 'current-password' });
  const pass2 = h('input', { type: 'password', placeholder: 'Şifreyi tekrar yazın' });
  const first = tab === 'first';
  const submit = async () => {
    err.replaceChildren();
    if (!email.value.includes('@')) return err.append(h('div', { class: 'err-box' }, 'Geçerli bir e-posta yazın.'));
    if (pass.value.length < 6) return err.append(h('div', { class: 'err-box' }, 'Şifre en az 6 karakter olmalı.'));
    if (first && pass.value !== pass2.value) return err.append(h('div', { class: 'err-box' }, 'Şifreler aynı değil.'));
    const r = await safe(() => job(first ? 'Hesabınız hazırlanıyor' : 'Giriş yapılıyor', () => call(first ? 'auth.signup' : 'auth.login', { email: email.value, password: pass.value })), err);
    if (r) { S.user = r; afterLogin(); }
  };
  [email, pass, pass2].forEach((i) => i.addEventListener('keydown', (e) => e.key === 'Enter' && submit()));
  const shots = ['cine', 'ugc', 'product', 'history', 'anim', 'car', 'villa', 'fly', 'fire'];
  mount(h('div', { class: 'login' },
    h('div', { class: 'show' },
      h('div', { class: 'wall' }, [0, 1, 2].map((col) => { const set = shots.slice(col * 3, col * 3 + 3); return h('div', { class: 'col c' + col }, set.concat(set).map((n) => h('img', { src: art(n), alt: '' }))); })),
      h('div', { class: 'show-text' }, h('h1', {}, 'Hayalinizi ', h('span', { class: 'grad' }, 'filme'), ' dönüştürün'), h('p', {}, 'Karakterden sese, sahneden kurguya: tek programda yapay zeka video stüdyosu.'))),
    h('div', { class: 'form' }, h('div', { class: 'form-in' }, brand(52),
    h('div', { class: 'card' },
      h('div', { class: 'tabs' },
        h('button', { class: first ? '' : 'on', onclick: () => viewLogin('login') }, 'Giriş yap'),
        h('button', { class: first ? 'on' : '', onclick: () => viewLogin('first') }, 'İlk giriş')),
      h('div', { class: 'stack' },
        first ? h('p', { class: 'muted small', style: 'margin:0' }, 'Skool\'da kullandığınız e-postayı yazın ve kendinize bir şifre belirleyin. Bunu sadece bir kez yapacaksınız.') : null,
        h('div', {}, h('label', { class: 'f' }, 'E-posta'), email),
        h('div', {}, h('label', { class: 'f' }, 'Şifre'), pass),
        first ? h('div', {}, h('label', { class: 'f' }, 'Şifre (tekrar)'), pass2) : null,
        h('button', { class: 'btn', style: 'width:100%', onclick: submit }, first ? 'Şifremi belirle ve gir' : 'Giriş yap'),
        err)),
    S.info.dev ? h('p', { class: 'hint' }, 'Geliştirici modu (Supabase bağlı değil)') : null,
    !S.info.configured && !S.info.dev ? h('div', { class: 'err-box' }, 'Program henüz sunucuya bağlanmamış (config.json eksik).') : null,
    h('p', { class: 'hint center' }, `Sürüm ${S.info.version}`)))));
  email.focus();
}

// ---------- kurulum ----------
async function viewSetup(first) {
  S.setup = await call('setup.status');
  const st = S.setup;
  const err = h('div');
  const provName = st.provider === 'claude' ? 'Claude' : 'ChatGPT';

  const connect = (site, title) => async () => {
    err.replaceChildren();
    const r = await safe(() => job(title, () => call('setup.connect', { site }),
      { giveUp: site === 'flow', hint: 'Açılan Chrome penceresinde gerekirse giriş yapın. Gerisini program yapar.' }), err);
    if (r && r.message) toast(r.message);
    viewSetup(first);
  };

  const item = (n, ok, title, desc, actions) => h('div', { class: 'check ' + (ok ? 'ok' : '') },
    h('div', { class: 'dot' }, ok ? '✓' : String(n)),
    h('div', { class: 'body' }, h('h3', {}, title), h('div', { class: 'muted small', style: 'margin-bottom:10px' }, desc), h('div', { class: 'row' }, actions)));

  mount(topbar(h('button', { class: 'btn ghost small', onclick: () => (st.ready ? viewHome() : logout()) }, st.ready ? 'Geri' : 'Çıkış'), 'setup'),
    h('div', { class: 'wrap narrow', style: 'max-width:760px' },
      h('h1', {}, first ? 'Hoş geldiniz! Önce kısa bir kurulum.' : 'Bağlantılar'),
      h('p', { class: 'sub' }, 'Program, bilgisayarınızdaki Chrome üzerinden Google Flow ve yapay zeka sohbetini kullanır. Her biri için sadece "Bağlan" demeniz yeterli. Giriş gerekirse Chrome\'da yaparsınız, gerisini program halleder.'),
      h('div', { class: 'card' },
        item(1, st.flowTested, 'Google Flow',
          'Chrome açılır, Google hesabınızla giriş yapın (Google AI Pro/Ultra üyeliği gerekir). Program Flow\'u otomatik kontrol eder.',
          [h('button', { class: 'btn small', onclick: connect('flow', 'Google Flow\'a bağlanılıyor') }, st.flowTested ? 'Yeniden bağlan' : 'Flow\'a bağlan'),
            st.flowTested ? h('span', { class: 'badge ok' }, 'Hazır') : null]),
        item(2, st.chatTested, 'Prompt yazan yapay zeka (' + provName + ')',
          'Promptlar İngilizce olarak ' + provName + ' ile otomatik yazdırılır. Hangisini kullanacağınızı seçin. (ChatGPT ücretsiz sürümünde birden fazla görsel yüklenemez; bu durumda yalnızca ilk görsel kullanılır.)',
          [chips([{ v: 'chatgpt', t: 'ChatGPT' }, { v: 'claude', t: 'Claude' }], () => st.provider, async (v) => { await call('settings.set', { provider: v }); viewSetup(first); }),
            h('div', { style: 'flex-basis:100%' }),
            h('button', { class: 'btn small', onclick: connect(st.provider, provName + '\'a bağlanılıyor') }, st.chatTested ? 'Yeniden bağlan' : provName + '\'a bağlan'),
            st.chatTested ? h('span', { class: 'badge ok' }, 'Hazır') : null]),
        h('div', { class: 'check ' + (st.ready ? 'ok' : '') }, h('div', { class: 'dot' }, st.ready ? '✓' : '3'),
          h('div', { class: 'body' }, h('h3', {}, st.ready ? 'Her şey hazır!' : 'Son adım'),
            h('div', { class: 'muted small', style: 'margin-bottom:10px' }, st.ready ? 'Artık video üretebilirsiniz.' : 'İki bağlantı da hazır olunca program açılır.'),
            h('button', { class: 'btn', disabled: !st.ready, onclick: viewHome }, 'Programı kullanmaya başla')))),
      err));
}

async function logout() { await call('auth.logout'); S.user = null; viewLogin(); }

// ---------- ana ekran ----------
const art = (n) => '../assets/art/' + n + '.jpg';
const MODES = [
  { id: 'ugc', t: 'UGC Video', tag: 'Konuşan karakter', d: 'Gerçekçi, Türkçe konuşan karakter. İsterseniz ürününüzü de tanıtsın.' },
  { id: 'product', t: 'Ürün Tanıtımı', tag: 'Reklam', d: 'Ürün fotoğraflarınızdan profesyonel tanıtım videosu.' },
  { id: 'history', t: 'Zaman Yolculuğu', tag: 'Hikaye', d: 'Osmanlı, antik çağlar... Kendinizi tarihin içinde anlatın.' },
  { id: 'cine', t: 'Sinematik Film', tag: 'Storyboard', d: 'Hayalinizdeki karakter ve hikaye. İstediğiniz kadar uzatın.' },
  { id: 'anim', t: 'Animasyon', tag: 'Flow kredisi harcamaz', d: 'Konsepti seçin; Gemini fikri, senaryoyu, sesi ve animasyonu hazırlasın.' }
];

// ---------- yarım kalan işler ----------
const WIZ_NAMES = { zero: 'Sıfırdan Video', ugc: 'UGC Video', product: 'Ürün Tanıtımı', history: 'Zaman Yolculuğu', cine: 'Sinematik Film', anim: 'Animasyon' };
async function checkpoint() {
  const w = W;
  await ensureDir(w.title || WIZ_NAMES[w.id]);
  const { nav, ...state } = w;
  await call('draft.save', { dir: w.dir, state });
}
async function finishDraft() {
  if (!W || !W.dir) return;
  W.review = null;
  await call('draft.clear', { dir: W.dir });
}
function resumeDraft(d) {
  call('task.start').catch(() => {});
  W = { ...d.state, nav: [] };
  ({ zero: wZero, ugc: wUgc, product: wProduct, history: wHistory, cine: wCine, anim: wAnim })[W.id](true);
}
async function drawDrafts(box) {
  const list = (await call('draft.list')).filter((d) => !isSeries(d));
  box.replaceChildren(...(list.length ? [h('div', { class: 'section-head' }, h('h2', {}, 'Yarım kalan işleriniz'))] : []),
    ...list.map((d) => h('div', { class: 'card row', style: 'justify-content:space-between;margin-bottom:10px' },
      h('div', {}, h('h3', { style: 'margin:0' }, d.state.title || WIZ_NAMES[d.state.id]),
        h('div', { class: 'muted small' }, `${WIZ_NAMES[d.state.id]} · ${new Date(d.date).toLocaleString('tr-TR')}`)),
      h('div', { class: 'row' },
        h('button', { class: 'btn small', onclick: () => resumeDraft(d) }, 'Kaldığım yerden devam et'),
        h('button', { class: 'btn ghost small', onclick: async () => {
          if (!(await confirmBox({ title: 'Listeden kaldır', text: 'Bu yarım iş listeden kaldırılacak. Üretilmiş dosyalar bilgisayarınızda kalır.', ok: 'Kaldır' }))) return;
          await call('draft.clear', { dir: d.dir }); drawDrafts(box);
        } }, 'Kaldır')))));
}

function viewHome() {
  const first = (S.user.full_name || '').trim().split(' ')[0];
  const drafts = h('div'), recent = h('div');
  drawDrafts(drafts).catch(() => {});
  drawRecent(recent).catch(() => {});
  const start = (ico, tone, title, text, fn) => h('button', { class: 'start', onclick: fn }, svg(ICONS[ico], 'ico ' + tone), h('div', {}, h('b', {}, title), h('small', {}, text)));
  const area = (ico, tone, title, text, fn) => h('button', { class: 'area', onclick: fn }, svg(ICONS[ico], 'ico ' + tone), h('div', {}, h('b', {}, title), h('small', {}, text)));
  mount(topbar(null, 'home'), h('div', { class: 'wrap' },
    h('div', { class: 'home-top' },
      h('div', {}, h('h4', {}, first ? `Merhaba ${first}` : 'Merhaba'),
        h('section', { class: 'hero' },
          h('span', { class: 'eyebrow' }, '✦ Yeni: Görsel Oluşturma'),
          h('h1', {}, 'Bugün ne ', h('span', { class: 'grad' }, 'yaratıyoruz?')),
          h('p', {}, 'Karakter kiti, ürün fotoğrafı, düzenleme, 4K büyütme ve video: hepsi tek programda.'),
          h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => viewStudio() }, 'Görsel oluştur'), h('button', { class: 'btn ghost', onclick: () => viewVideo() }, 'Video oluştur')),
          h('div', { class: 'hero-art' }, ['img-character', 'img-product', 'img-scene'].map((n, i) => h('img', { class: 'f' + i, src: art(n), alt: '' }))))),
      h('div', {}, h('h4', {}, 'Oluşturmaya başla'),
        h('div', { class: 'start-list' },
          start('kit', 'violet', 'Karakter kiti', 'Aynı yüzü her sahnede koruyun.', () => viewStudio('kit')),
          start('product', 'teal', 'Ürün görseli', 'Tek fotoğraftan reklam karesi.', () => viewStudio('product')),
          start('edit', 'pink', 'Görseli düzenle', 'Yazarak değiştirin.', () => viewStudio('edit')),
          start('upscale', 'amber', '4K büyüt', 'Netleştirin ve büyütün.', () => viewStudio('upscale'))))),
    drafts,
    h('h4', {}, 'Video stüdyoları'),
    h('div', { class: 'areas' }, area('spark', 'pink', 'Sıfırdan Video', 'Rehberli: plan, kareler, video. Yeni başlayanlar için.', () => startMode('zero')),
      MODES.map((m, i) => area(m.id, ['violet', 'teal', 'amber', 'pink', 'blue'][i], m.t, m.d, () => startMode(m.id))),
      area('film', 'violet', 'Videolarım', 'İzleyin, tek filmde birleştirin.', viewLibrary)),
    recent));
  renderUpdateBanner();
}

// ---------- ayarlar ----------
function passwordBox() {
  const oldPw = h('input', { type: 'password', placeholder: 'Mevcut şifre', autocomplete: 'current-password' });
  const newPw = h('input', { type: 'password', placeholder: 'Yeni şifre (en az 6 karakter)', autocomplete: 'new-password' });
  const newPw2 = h('input', { type: 'password', placeholder: 'Yeni şifre (tekrar)', autocomplete: 'new-password' });
  const msg = h('div');
  const save = async () => {
    msg.replaceChildren();
    if (!oldPw.value) return msg.append(h('div', { class: 'err-box' }, 'Mevcut şifrenizi yazın.'));
    if (newPw.value.length < 6) return msg.append(h('div', { class: 'err-box' }, 'Yeni şifre en az 6 karakter olmalı.'));
    if (newPw.value !== newPw2.value) return msg.append(h('div', { class: 'err-box' }, 'Yeni şifreler aynı değil.'));
    try {
      await call('auth.changePassword', { oldPw: oldPw.value, newPw: newPw.value });
      oldPw.value = newPw.value = newPw2.value = '';
      toast('Şifreniz değiştirildi ✓');
      msg.append(h('div', { class: 'muted small' }, 'Şifreniz değiştirildi. Bir sonraki girişte yeni şifrenizi kullanın.'));
    } catch (e) { msg.append(h('div', { class: 'err-box' }, e.message)); }
  };
  return h('div', {}, h('label', { class: 'f' }, 'Şifre değiştir'),
    h('div', { class: 'stack' }, oldPw, newPw, newPw2, h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: save }, 'Şifreyi değiştir')), msg));
}

async function viewSettings() {
  const info = await call('app.info');
  const st = await call('setup.status');
  mount(topbar(null, 'settings'), h('div', { class: 'wrap narrow', style: 'max-width:760px' },
    h('h1', {}, 'Ayarlar'),
    h('div', { class: 'card stack' },
      h('div', {}, h('label', { class: 'f' }, 'Videoların kaydedileceği klasör'),
        h('div', { class: 'row' }, h('code', {}, info.outputDir), h('button', { class: 'btn ghost small', onclick: async () => { await call('settings.pickOutput'); viewSettings(); } }, 'Değiştir'))),
      h('div', {}, h('label', { class: 'f' }, 'Bağlantılar'),
        h('div', { class: 'row' }, h('button', { class: 'btn ghost small', onclick: () => viewSetup(false) }, 'Bağlantıları yönet'),
          h('span', { class: 'muted small' }, st.ready ? 'Her şey hazır.' : 'Eksik adımlar var.'))),
      h('div', {}, h('label', { class: 'f' }, 'Hesap'), h('div', { class: 'row' }, h('span', {}, S.user.email), h('button', { class: 'btn danger small', onclick: logout }, 'Çıkış yap'))),
      passwordBox(),
      h('div', { class: 'muted small' }, `AVK Sinema sürüm ${info.version} · ${info.platform === 'mac' ? 'Mac' : 'Windows'}`))));
}

// ---------- kütüphane ----------
async function viewLibrary() {
  const list = await call('projects.list');
  const picked = []; // seçim sırası = birleştirme sırası
  const delOne = async (p) => {
    if (!(await confirmBox({ title: 'Videoyu sil', text: `"${p.title || 'Video'}" ile ilgili tüm dosyalar (klipler, karakter görseli, storyboard) bilgisayarınızdan silinecek. Silmek istediğinize emin misiniz?` }))) return;
    await safe(() => call('projects.delete', { id: p.id })); toast('Silindi'); viewLibrary();
  };
  const delAll = async () => {
    if (!(await confirmBox({ title: 'Tüm dosyaları sil', text: 'Tüm dosyalar silinecek. Üretilen bütün videolar, karakter kitleri ve görseller bilgisayarınızdan kalıcı olarak kaldırılır. Silmek istediğinize emin misiniz?', ok: 'Hepsini sil' }))) return;
    await safe(() => call('projects.deleteAll')); toast('Tüm dosyalar silindi'); viewLibrary();
  };
  const smooth = h('input', { type: 'checkbox', checked: true });
  const bar = h('div', { class: 'card stack', style: 'margin-bottom:18px' });
  const drawBar = () => {
    bar.replaceChildren(
      h('div', {}, h('b', {}, 'Render: videoları tek filmde birleştirin'),
        h('div', { class: 'muted small' }, picked.length ? `${picked.length} video seçildi (seçim sırasıyla birleşir)` : 'Aşağıdan birleştirmek istediğiniz videoları seçin.')),
      h('label', { class: 'row small' }, smooth, 'Akıcı bağla (klipler kesintisiz, süre kaybı olmaz)'),
      h('button', { class: 'btn', disabled: picked.length < 1, onclick: async () => {
        const files = picked.flatMap((p) => (p.parts && p.parts.length ? p.parts : [p.final]));
        const out = await safe(() => job('Render alınıyor', () => call('video.render', { files, title: 'Film', smooth: smooth.checked }), { hint: 'Videolar birleştiriliyor, birkaç dakika sürebilir.' }));
        if (out) { notify('ok', 'Render hazır 🎬', 'Birleşik film kaydedildi.'); viewResult({ final: out, title: 'Film' }, viewLibrary); }
      } }, 'Render al'));
  };
  const cards = list.map((p) => {
    const cb = h('input', { type: 'checkbox', style: 'width:20px;height:20px', onchange: () => {
      const i = picked.indexOf(p);
      if (cb.checked && i < 0) picked.push(p); else if (!cb.checked && i >= 0) picked.splice(i, 1);
      drawBar(); num.textContent = picked.indexOf(p) >= 0 ? '#' + (picked.indexOf(p) + 1) : '';
    } });
    const num = h('span', { class: 'badge run' }, '');
    return h('div', { class: 'card row', style: 'justify-content:space-between' },
      h('div', { class: 'row' }, cb, h('div', {}, h('h3', { style: 'margin:0' }, p.title || 'Video'),
        h('div', { class: 'muted small' }, new Date(p.date).toLocaleString('tr-TR') + (p.parts && p.parts.length > 1 ? ` · ${p.parts.length} klip` : '')))),
      h('div', { class: 'row' }, num,
        h('button', { class: 'btn small', onclick: () => viewResult({ final: p.final, dir: p.dir, title: p.title }, viewLibrary) }, 'İzle'),
        h('button', { class: 'btn ghost small', onclick: () => call('files.reveal', { path: p.final || p.dir }) }, 'Klasörde göster'),
        h('button', { class: 'btn danger small', onclick: () => delOne(p) }, 'Sil')));
  });
  drawBar();
  mount(topbar(null, 'library'), h('div', { class: 'wrap' },
    h('div', { class: 'row', style: 'justify-content:space-between' }, h('h1', {}, 'Videolarım'),
      list.length ? h('button', { class: 'btn danger small', onclick: delAll }, 'Tüm dosyaları sil') : null),
    list.length ? h('div', {}, bar, h('div', { class: 'stack' }, cards)) : h('p', { class: 'sub' }, 'Henüz video üretmediniz.')));
}

function viewResult(res, back) {
  mount(topbar(h('button', { class: 'btn ghost small', onclick: back || viewHome }, 'Geri')), h('div', { class: 'wrap narrow', style: 'max-width:640px' },
    h('h1', {}, 'Videonuz hazır 🎉'),
    h('video', { class: 'player', controls: true, src: 'file://' + encodeURI(res.final).replace(/#/g, '%23') }),
    h('div', { class: 'row', style: 'margin-top:18px' },
      h('button', { class: 'btn', onclick: () => call('files.reveal', { path: res.final }) }, 'Klasörde göster'),
      h('button', { class: 'btn ghost', onclick: viewHome }, 'Ana sayfa'))));
}

// ---------- üretim sihirbazları ----------
let W = null;
function startMode(id) {
  call('task.start').catch(() => {}); // yeni görev: yeni Flow projesi ve yeni sohbet, görev boyunca aynıları kullanılır
  W = { id, step: 0, files: { ref: [], product: [] }, desc: '', kind: 'photo', nav: [], dir: null, aspect: '9:16' };
  ({ zero: wZero, ugc: wUgc, product: wProduct, history: wHistory, cine: wCine, anim: wAnim })[id]();
}
// Video yönü seçici (dikey 9:16 / yatay 16:9)
function aspectPicker() {
  return h('div', {}, h('label', { class: 'f' }, 'Video yönü'),
    chips([{ v: '9:16', t: '📱 Dikey (9:16)' }, { v: '16:9', t: '🖥️ Yatay (16:9)' }], () => W.aspect, (v) => { W.aspect = v; }),
    h('div', { class: 'hint' }, 'Dikey: Reels, TikTok, Shorts. Yatay: YouTube, sunum, TV.'));
}
const charRef = () => (W.kind === 'avatar' ? 'flow:avatar' : W.kit);
const wFrame = (title, names, step, body) => mount(
  topbar(null, W && W.id),
  h('div', { class: 'wrap narrow', style: 'max-width:820px' },
    h('div', { class: 'row', style: 'margin-bottom:10px' },
      h('button', { class: 'btn ghost small', onclick: () => { for (let i = step - 1; i >= 0; i--) if (W.nav[i]) return W.nav[i](); return viewVideo(); } }, '← Geri')),
    h('h1', {}, title), stepper(names, step), body));
const ensureDir = async (name) => { if (!W.dir) W.dir = await call('project.create', { name }); return W.dir; };
// Süre yazısı: 90 -> "1 dk 30 sn"
const fmtDur = (sec) => (sec < 60 ? sec + ' sn' : Math.floor(sec / 60) + ' dk' + (sec % 60 ? ' ' + (sec % 60) + ' sn' : ''));
// Toplam süreyi 15 sn'lik klip parçalarına böler. Son klip kalanı tamamlar; Flow en az 4 sn üretir,
// kalan 4 sn'den azsa bir önceki klip kısaltılır ki toplam TAM tutsun. Örn: 300 -> 20x15 | 100 -> 6x15+10 | 61 -> 15,15,15,12,4
function planClips(total) {
  total = Math.max(4, Math.round(total));
  const full = Math.floor(total / 15), rem = total - full * 15;
  const a = Array(full).fill(15);
  if (rem >= 4) a.push(rem);
  else if (rem > 0) { if (a.length) a[a.length - 1] = 15 - (4 - rem); a.push(4); }
  return a;
}
const planText = (p) => {
  const last = p[p.length - 1], n15 = p.filter((x) => x === 15).length;
  return n15 === p.length ? `${p.length} klip × 15 sn` : n15 === p.length - 1 ? `${n15} klip × 15 sn + 1 klip × ${last} sn` : p.map((x) => x + ' sn').join(' + ');
};
const freeNote = () => h('div', { class: 'hint' }, 'ℹ️ ChatGPT\'nin ücretsiz sürümünü kullanıyorsanız birden fazla görsel yükleyemezsiniz; bu durumda yapay zekaya yalnızca ilk görsel gösterilir (Flow\'a hepsi gönderilir). Birden fazla görsel için ChatGPT Plus gerekir.');
const NO_AVATAR = 'Programda avatarınız bulunamadı. Google Flow\'da "Avatarlar" bölümünden bir avatar oluşturun, sonra tekrar deneyin.';

// Karakter adımı (UGC ve Zaman Yolculuğu için ortak)
function characterStep(opts) {
  const { title, hint, names, next, step = 0, noAspect, noAvatar } = opts;
  const self = () => characterStep(opts);
  W.nav[step] = self;
  const err = h('div');
  if (W.kit && W.kitDone) return kitPreview();
  const desc = h('textarea', { placeholder: 'Örn: 28 yaşında, kısa siyah saçlı, sıcak gülümseyen bir kadın. Beyaz tişört giyiyor.' });
  desc.value = W.desc || '';
  const kindBox = h('div');
  const goBtn = h('button', { class: 'btn' });
  if (W.kind === 'ready') W.kind = 'photo'; // eski kayıtlar
  // Yüklenen görsel olduğu gibi kullanılır; yeni görsel yalnız kullanıcı isterse üretilir.
  const direct = () => W.kind === 'photo' && !W.makeKit;
  const drawKind = () => {
    goBtn.textContent = direct() ? 'İleri' : 'Karakter kitini oluştur';
    const kitBox = h('input', { type: 'checkbox', checked: !!W.makeKit, onchange: () => { W.makeKit = kitBox.checked; goBtn.textContent = direct() ? 'İleri' : 'Karakter kitini oluştur'; } });
    kindBox.replaceChildren(
      chips([{ v: 'photo', t: 'Görselim var' }, { v: 'text', t: 'Tarif edeceğim' }, ...(noAvatar ? [] : [{ v: 'avatar', t: 'Flow avatarımı kullan' }])], () => W.kind, (v) => { W.desc = desc.value; W.kind = v; drawKind(); }),
      h('div', { style: 'margin-top:16px' },
        W.kind === 'photo' ? h('div', {}, h('label', { class: 'f' }, 'Karakter görseliniz'), fileDrop({ files: W.files.ref }),
          h('div', { class: 'hint' }, 'Görseliniz olduğu gibi kullanılır, yeni görsel üretilmez.' + (hint ? ' ' + hint : '')),
          h('label', { class: 'row small', style: 'margin-top:8px' }, kitBox, 'Fotoğrafımdan ayrıca karakter kiti üret (isteğe bağlı)')) : null,
        W.kind === 'avatar' ? h('div', { class: 'hint' }, 'Google Flow hesabınızdaki avatarınız kullanılır. Avatarınız yoksa program sizi uyarır.') : null,
        h('div', { style: 'margin-top:14px' }, h('label', { class: 'f' }, W.kind === 'text' ? 'Karakteri anlatın' : 'Kısa not (isteğe bağlı)'), desc)));
  };
  drawKind();
  const go = async () => {
    err.replaceChildren();
    W.desc = desc.value.trim();
    if (W.kind === 'photo' && !W.files.ref.length) return err.append(h('div', { class: 'err-box' }, 'Lütfen bir görsel seçin.'));
    if (W.kind === 'text' && W.desc.length < 8) return err.append(h('div', { class: 'err-box' }, 'Lütfen karakteri biraz daha anlatın.'));
    let refPaths = W.files.ref.map((f) => f.path);
    if (direct()) { // ChatGPT/Flow açılmadan doğrudan sonraki adım
      W.kit = refPaths[0]; W.kitDone = true;
      W.charDesc = 'the exact person shown in the attached character reference image (same face, hair and outfit)' + (W.desc ? '. User note: ' + W.desc : '');
      await checkpoint();
      return next();
    }
    const r = await safe(() => job('Karakteriniz hazırlanıyor', async () => {
      const dir = await ensureDir(W.title || 'Video');
      if (W.kind === 'avatar') {
        const a = await call('flow.checkAvatar', { dir });
        if (!a.found) { const e = new Error(NO_AVATAR); throw e; }
        refPaths = a.file ? [a.file] : [];
      }
      const j = await call('chat.json', { template: 'characterKit', params: { description: W.desc, hasReference: W.kind === 'photo' || W.kind === 'avatar' }, files: refPaths });
      W.charDesc = j.short_description;
      W.kit = await call('flow.image', { prompt: j.prompt, files: W.kind === 'photo' ? refPaths : W.kind === 'avatar' ? ['flow:avatar'] : [], dir, name: 'karakter-kiti.png', aspect: '16:9' });
    }, { stoppable: true, hint: 'Önce prompt yazılır, sonra Flow görseli üretir. Bu 1-3 dakika sürebilir.' }), err);
    if (r !== null) { W.kitDone = true; await checkpoint(); notify('ok', 'Karakter kitiniz hazır', 'Beğenip devam edebilirsiniz.'); kitPreview(); }
  };
  goBtn.onclick = go;
  function kitPreview() {
    call('files.dataUrl', { path: W.kit }).then((du) => wFrame(title, names, step, h('div', { class: 'card stack' },
      h('h2', {}, 'Karakter kitiniz'), h('img', { class: 'preview', src: du }),
      h('p', { class: 'muted small' }, W.charDesc),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: next }, 'Beğendim, devam et'),
        h('button', { class: 'btn ghost', onclick: () => { W.kit = null; W.kitDone = false; self(); } }, direct() ? 'Başka görsel seç' : 'Yeniden üret')))));
  }
  wFrame(title, names, step, h('div', { class: 'card stack' },
    h('h2', {}, 'Karakteriniz kim?'), kindBox, noAspect ? null : aspectPicker(),
    goBtn, err));
}

// Klip inceleme + üretim (ortak). Kredi yalnız burada, onaydan sonra harcanır.
async function clipsReview(args) {
  const { title, names, step, clips, refs, chain, startFrame, onDone, extraTop } = args;
  W.nav[step] = () => clipsReview(args);
  W.review = { ...(args.save || {}), clips };
  await checkpoint();
  const files = await call('draft.doneClips', { dir: W.dir, clips });
  const ready = files.length;
  const frames = await Promise.all(clips.map((c) => (c.frame ? call('files.dataUrl', { path: c.frame }) : null)));
  const liteOk = clips.every((c) => CLIPS.clipSec(c) <= 8);
  if (!liteOk) W.model = 'omni';
  W.model = W.model || 'omni';
  const err = h('div'), estimateBox = h('p', { class: 'hint', style: 'margin:0' }), buttons = h('div', { class: 'row' });
  const todo = () => clips.slice(ready);
  const credit = (list) => CLIPS.totalCredit(list, W.model);

  const list = h('div', {}, clips.map((c, i) => {
    const done = i < ready;
    const warn = h('div', { class: 'warn' });
    const checkLine = () => { warn.textContent = !done && CLIPS.tooLong(c) ? `Cümle uzun: en fazla ${CLIPS.maxWords(CLIPS.clipSec(c))} kelime yazın, yoksa konuşma yarım kalır.` : ''; };
    const prompt = h('textarea', { disabled: done, oninput: (e) => { c.prompt = e.target.value; }, onchange: () => checkpoint() }, c.prompt);
    const line = h('input', { type: 'text', disabled: done, onchange: () => { CLIPS.setLine(c, line.value); prompt.value = c.prompt; checkLine(); checkpoint(); } });
    line.value = c.turkish_line || '';
    checkLine();
    return h('div', { class: 'clip' },
      h('span', { class: 'badge' }, `Klip ${i + 1} · ${CLIPS.clipSec(c)} sn`), done ? h('span', { class: 'badge ok' }, '✓ Üretildi') : null,
      frames[i] ? h('img', { class: 'clip-frame', src: frames[i] }) : null,
      c.turkish_line ? h('div', { style: 'margin-top:8px' }, h('label', { class: 'f' }, 'Söylenecek cümle'), line) : h('span', { class: 'muted' }, 'Konuşma yok'),
      warn,
      done ? h('div', {}, h('video', { class: 'player small-player', controls: true, src: fileUrl(files[i]) }),
        h('button', { class: 'btn ghost small', onclick: async () => {
          const again = clips.slice(i, ready);
          if (!(await confirmBox({ title: 'Yeniden üret', text: `Klip ${i + 1}${again.length > 1 ? ' ve sonrasındaki klipler' : ''} yeniden üretilecek (yaklaşık ${credit(again)} kredi). Eski dosyalar silinmez.`, ok: 'Yeniden üretime al' }))) return;
          await call('draft.dropFrom', { dir: W.dir, clips, index: i }); clipsReview(args);
        } }, 'Beğenmedim, yeniden üret')) : null,
      h('details', {}, h('summary', {}, 'İngilizce promptu gör / düzenle'), prompt));
  }));

  const go = async (limit) => {
    err.replaceChildren();
    const long = todo().findIndex(CLIPS.tooLong);
    if (long >= 0) return err.append(h('div', { class: 'err-box' }, `Klip ${ready + long + 1} cümlesi çok uzun. Kısaltın; yoksa video yarım cümleyle çıkar ve krediniz boşa gider.`));
    const now = limit ? todo().slice(0, limit - ready) : todo();
    if (now.length && !(await confirmBox({ title: 'Kredi harcanacak', text: `${now.length} klip üretilecek, yaklaşık ${credit(now)} Flow kredisi harcanacak. Cümleleri ve görselleri kontrol ettiniz mi?`, ok: 'Evet, üret', tone: 'primary' }))) return;
    const r = await safe(() => job('Videonuz üretiliyor', async () => {
      const dir = await ensureDir(W.title || 'Video');
      return call('flow.clips', { clips, refs, chain, startFrame, aspect: W.aspect, model: W.model, limit, dir, title: W.title || 'video' });
    }, { stoppable: true, hint: 'Her klip birkaç dakika sürer. Chrome penceresini kapatmayın.' }), err);
    if (!r) { // biten klipler görünsün, hata kutusu kaybolmasın
      const box = err.firstChild;
      if ((await call('draft.doneClips', { dir: W.dir, clips })).length > ready) { await clipsReview(args); if (box) $('.wrap .card').append(box); }
      return;
    }
    if (r.partial) { notify('ok', 'Deneme klibi hazır', 'İzleyip beğenirseniz kalanları üretin.'); return clipsReview(args); }
    notify('ok', 'Videonuz hazır 🎉', W.title || ''); onDone(r);
  };

  const draw = () => {
    const left = todo();
    estimateBox.textContent = left.length
      ? `${left.length} klip üretilecek · toplam ${fmtDur(left.reduce((a, c) => a + CLIPS.clipSec(c), 0))} · yaklaşık ${credit(left)} Flow kredisi · bekleme ${left.length * 3}-${left.length * 6} dk`
      : 'Bütün klipler hazır. Birleştirmek kredi harcamaz.';
    buttons.replaceChildren(...[
      h('button', { class: 'btn', onclick: () => go() }, !left.length ? 'Videoyu birleştir' : ready ? 'Kalanları üret' : 'Videoyu üret'),
      left.length > 1 ? h('button', { class: 'btn ghost', onclick: () => go(ready + 1) }, `Önce 1 klip dene (${credit(left.slice(0, 1))} kredi)`) : null,
      left.length ? h('button', { class: 'btn ghost small', title: 'Video Flow\'da oluştu ama programa inmediyse', onclick: async () => {
        const n = await safe(() => call('draft.adopt', { dir: W.dir, clips }), err);
        if (n != null) { toast('Video eklendi, kredi harcanmadı.'); clipsReview(args); }
      } }, `Flow'dan indirdiğim videoyu klip ${ready + 1} yap`) : null
    ].filter(Boolean));
  };
  draw();
  wFrame(title, names, step, h('div', { class: 'card stack' },
    h('h2', {}, `${clips.length} klip hazırlandı`),
    ready ? h('div', { class: 'hint' }, `✓ ${ready} klip üretildi, tekrar kredi harcanmaz.`) : null,
    extraTop,
    liteOk ? h('div', {}, h('label', { class: 'f' }, 'Video modeli'), chips([{ v: 'omni', t: 'Kalite (Omni, 8 sn ≈ 24 kredi)' }, { v: 'lite', t: 'Ekonomik (Veo Lite, 10 kredi)' }], () => W.model, (v) => { W.model = v; draw(); checkpoint(); })) : null,
    estimateBox,
    h('p', { class: 'sub', style: 'margin:0' }, 'Üretmeden önce söylenecek cümleleri okuyun. İngilizce prompta bilmiyorsanız dokunmayın.'),
    list, buttons, err));
}

// 1) UGC
function wUgc(resume) {
  const names = ['Karakter', 'Video', 'Sahneler', 'Sonuç'];
  const step1 = () => characterStep({ title: 'UGC Video', hint: 'Net, yüzü açık bir görsel en iyi sonucu verir.', names, next: step2, again: step1 });
  const step2 = () => {
    W.nav[1] = step2;
    const err = h('div');
    const script = h('textarea', { style: 'min-height:170px', placeholder: 'Videoda ne anlatılacak? Konuşma metnini ya da sadece fikri yazın.\nÖrn: Bu cilt serumunu 2 haftadır kullanıyorum ve cildimde şaşırtıcı bir fark gördüm...' });
    script.value = W.script || '';
    const note = h('input', { type: 'text', placeholder: 'Ürün hakkında kısa not (isteğe bağlı)' });
    note.value = W.note || '';
    wFrame('UGC Video', names, 1, h('div', { class: 'card stack' },
      h('h2', {}, 'Video konusu veya senaryosu'), script, cameraPicker(W),
      h('div', {}, h('label', { class: 'f' }, 'Ürün tanıtacaksa ürün görseli (isteğe bağlı)'), fileDrop({ files: W.files.product }), freeNote(), h('div', { style: 'margin-top:10px' }, note)),
      h('button', {
        class: 'btn', onclick: async () => {
          W.script = script.value.trim(); W.note = note.value;
          if (W.script.length < 10) return err.replaceChildren(h('div', { class: 'err-box' }, 'Lütfen konuyu biraz daha yazın.'));
          W.review = null; await checkpoint();
          const r = await safe(() => job('Sahneler hazırlanıyor', () => call('chat.json', {
            template: 'ugcScenes', params: { characterDesc: W.charDesc, script: W.script, hasProduct: W.files.product.length > 0, productNote: note.value, aspect: W.aspect, camera: W.camera },
            files: [W.kit, ...W.files.product.map((f) => f.path)]
          }), { hint: 'Yapay zeka senaryonuzu klip klip planlıyor...' }), err);
          if (!r) return;
          W.title = r.title || 'UGC Video';
          step3(r.clips);
        }
      }, 'Sahneleri hazırla'), err));
  };
  const step3 = (clips) => clipsReview({
    title: 'UGC Video', names, step: 2, clips, refs: [charRef(), ...W.files.product.map((f) => f.path)], chain: false,
    onDone: async (r) => { await finishDraft(); viewResult(r); }
  });
  if (!resume) return step1();
  W.nav[0] = step1; W.nav[1] = step2;
  if (W.review) step3(W.review.clips); else if (W.kitDone) step2(); else step1();
}

// 2) Ürün tanıtımı
function wProduct(resume) {
  const names = ['Ürün', 'Sahneler', 'Sonuç'];
  const STYLES = ['Lüks ve şık', 'Minimal beyaz stüdyo', 'Sosyal medya (canlı, enerjik)', 'Sinematik', 'Doğal ve sıcak yaşam tarzı'];
  W.style = W.style || STYLES[0]; W.count = W.count || 3;
  const err = h('div');
  W.nav[0] = () => wProduct();
  const review = (clips) => clipsReview({ title: 'Ürün Tanıtımı', names, step: 1, clips, refs: W.files.product.map((f) => f.path), chain: false, onDone: async (x) => { await finishDraft(); viewResult(x); } });
  if (resume && W.review) return review(W.review.clips);
  const note = h('input', { type: 'text', placeholder: 'Ürün nedir? (örn: lavanta kokulu el kremi)' });
  note.value = W.note || '';
  const custom = h('input', { type: 'text', placeholder: 'Veya kendi tarzınızı yazın (örn: Apple reklamı gibi sade)' });
  wFrame('Ürün Tanıtımı', names, 0, h('div', { class: 'card stack' },
    h('h2', {}, 'Ürün görselleriniz'), fileDrop({ multi: true, files: W.files.product, label: 'Ürün fotoğraflarını seçin (1-4 adet)' }), freeNote(), note,
    h('div', {}, h('label', { class: 'f' }, 'Nasıl bir tarz istersiniz?'), chips(STYLES.map((s) => ({ v: s, t: s })), () => W.style, (v) => { W.style = v; custom.value = ''; }), h('div', { style: 'margin-top:10px' }, custom)),
    h('div', {}, h('label', { class: 'f' }, 'Kaç sahne?'), chips([2, 3, 4].map((n) => ({ v: n, t: n + ' sahne' })), () => W.count, (v) => { W.count = v; })),
    aspectPicker(), cameraPicker(W),
    h('button', {
      class: 'btn', onclick: async () => {
        if (!W.files.product.length) return err.replaceChildren(h('div', { class: 'err-box' }, 'Lütfen en az bir ürün görseli seçin.'));
        W.note = note.value; W.review = null; await checkpoint();
        const r = await safe(() => job('Sahneler hazırlanıyor', () => call('chat.json', {
          template: 'productShots', params: { style: custom.value.trim() || W.style, productNote: note.value, count: W.count, aspect: W.aspect, camera: W.camera }, files: W.files.product.map((f) => f.path)
        })), err);
        if (!r) return;
        W.title = r.title || 'Ürün Tanıtımı';
        review(r.clips);
      }
    }, 'Sahneleri hazırla'), err));
}

// 3) Zaman yolculuğu
const HISTORY_LENGTHS = [
  ['15', '15 saniye'], ['30', '30 saniye'], ['45', '45 saniye'], ['60', '1 dakika'], ['120', '2 dakika'],
  ['300', '5 dakika'], ['600', '10 dakika'], ['900', '15 dakika'], ['custom', 'Özel süre (saniye yazın)']
];
const setBusyStatus = (t) => { const st = $('#busy .status'); if (st) st.textContent = t; };
// Yapay zekanın yazdığı klipleri plana uydurur: sayı ve süreler plandaki gibi olmalı
function fitClips(list, durs) {
  if (!Array.isArray(list) || list.length < durs.length) throw new Error('Yapay zeka eksik sahne yazdı. Lütfen tekrar deneyin.');
  return list.slice(0, durs.length).map((c, i) => ({ ...c, seconds: durs[i], turkish_line: c.turkish_line || '', prompt: String(c.prompt || '') }));
}
async function writeHistoryClips(durs) {
  const base = { characterDesc: W.charDesc, story: W.story, aspect: W.aspect };
  if (durs.length <= 5) { // kısa: tek istekte
    const r = await call('chat.json', { template: 'historyScenes', params: { ...base, durations: durs }, files: [W.kit] });
    return { title: r.title, clips: fitClips(r.clips, durs) };
  }
  // uzun: önce hikayeyi bölümlere ayır, sonra 4'erli gruplar halinde klip promptlarını yazdır
  setBusyStatus('Hikaye bölümlere ayrılıyor...');
  const o = await call('chat.json', { template: 'historyOutline', params: { story: W.story, durations: durs } });
  const beats = Array.isArray(o.beats) ? o.beats.slice(0, durs.length) : [];
  while (beats.length < durs.length) beats.push(beats[beats.length - 1] || W.story);
  const clips = []; let prevNote = '';
  for (let i = 0; i < durs.length; i += 4) {
    const to = Math.min(i + 4, durs.length);
    setBusyStatus(`Sahneler yazılıyor: klip ${i + 1}-${to} / ${durs.length}`);
    const params = { ...base, title: o.title || '', beats, from: i, to, durations: durs, prevNote };
    let got;
    for (let attempt = 0; ; attempt++) {
      try { const r = await call('chat.json', { template: 'historyBatch', params, files: i === 0 ? [W.kit] : [] }); got = fitClips(r.clips, durs.slice(i, to)); break; }
      catch (e) { if (attempt >= 1) throw e; }
    }
    clips.push(...got);
    prevNote = beats[to - 1];
  }
  return { title: o.title, clips };
}

function wHistory(resume) {
  const names = ['Karakter', 'Hikaye', 'Sahneler', 'Sonuç'];
  const step1 = () => characterStep({ title: 'Zaman Yolculuğu', hint: 'Fotoğrafınızı da seçebilirsiniz.', names, next: step2, again: step1 });
  const step2 = () => {
    W.nav[1] = step2;
    const err = h('div');
    W.lenSel = W.lenSel || '30';
    const story = h('textarea', { style: 'min-height:130px', placeholder: 'Hangi anı canlandıralım? Örn: Şehzade Mustafa\'nın son gecesi, Konya Ereğlisi, 1553' });
    story.value = W.story || '';
    const era = h('input', { type: 'text', placeholder: 'Dönem (isteğe bağlı): Osmanlı, Roma, Selçuklu...' });
    const ideasBox = h('div', { class: 'stack' });
    const suggest = async () => {
      const r = await safe(() => job('Hikaye fikirleri aranıyor', () => call('chat.json', { template: 'historyIdeas', params: { era: era.value } }), { hint: 'Yapay zeka size hikaye öneriyor...' }), err);
      if (!r) return;
      ideasBox.replaceChildren(...r.ideas.map((i) => h('div', { class: 'clip', style: 'cursor:pointer', onclick: () => { story.value = `${i.title} (${i.era}). ${i.hook}`; toast('Seçildi'); } },
        h('div', { class: 'line' }, i.title), h('div', { class: 'muted small' }, `${i.era} · ${i.hook}`))));
    };
    // Uzunluk: açılır menü + özel süre (saniye). Klip planı otomatik hesaplanır.
    const sel = h('select', { onchange: () => { W.lenSel = sel.value; drawPlan(); } }, HISTORY_LENGTHS.map(([v, t]) => h('option', { value: v, selected: v === W.lenSel }, t)));
    const custom = h('input', { type: 'number', min: '4', max: '1800', step: '1', placeholder: 'Süre (saniye). Örn: 90', style: 'margin-top:10px' });
    custom.value = W.customSec || '';
    const planBox = h('div', { class: 'hint' });
    const totalSec = () => (W.lenSel === 'custom' ? Math.round(+custom.value || 0) : +W.lenSel);
    function drawPlan() {
      custom.style.display = W.lenSel === 'custom' ? '' : 'none';
      const t = totalSec();
      if (!t || t < 4) { planBox.textContent = 'Toplam süreyi saniye olarak yazın (en az 4 sn).'; return; }
      if (t > 1800) { planBox.textContent = 'En fazla 30 dakika (1800 sn) üretilebilir.'; return; }
      const p = planClips(t);
      planBox.textContent = `${fmtDur(t)} (${t} sn) için: ${planText(p)}. Flow'da tek video en fazla 15 sn üretildiği için video parçalara bölünür, üretilen klipler toplamı tam ${t} sn eder. Yaklaşık ${CLIPS.totalCredit(p.map((seconds) => ({ seconds })))} Flow kredisi harcanır.`;
    }
    custom.addEventListener('input', () => { W.customSec = custom.value; drawPlan(); });
    drawPlan();
    wFrame('Zaman Yolculuğu', names, 1, h('div', { class: 'card stack' },
      h('h2', {}, 'Hangi hikayeyi anlatalım?'), story,
      h('div', {}, h('label', { class: 'f' }, 'Öneri istiyorsanız'), era, h('div', { style: 'margin-top:10px' }, h('button', { class: 'btn ghost small', onclick: suggest }, '✨ Bana hikaye öner'))),
      ideasBox,
      h('div', {}, h('label', { class: 'f' }, 'Uzunluk'), sel, custom, planBox),
      h('button', {
        class: 'btn', onclick: async () => {
          W.story = story.value.trim();
          if (W.story.length < 10) return err.replaceChildren(h('div', { class: 'err-box' }, 'Lütfen bir hikaye yazın veya öneriden seçin.'));
          const t = totalSec();
          if (!t || t < 4 || t > 1800) return err.replaceChildren(h('div', { class: 'err-box' }, 'Lütfen 4 ile 1800 saniye arasında bir süre seçin veya yazın.'));
          const durs = planClips(t);
          W.review = null; await checkpoint();
          const r = await safe(() => job('Sahneler hazırlanıyor', () => writeHistoryClips(durs), { hint: durs.length > 5 ? 'Uzun hikaye bölümlere ayrılıp klip klip yazılıyor, birkaç dakika sürebilir...' : 'Yapay zeka sahneleri yazıyor...' }), err);
          if (!r) return;
          W.title = r.title || 'Zaman Yolculuğu';
          step3(r.clips);
        }
      }, 'Sahneleri hazırla'), err));
  };
  const step3 = (clips) => clipsReview({ title: 'Zaman Yolculuğu', names, step: 2, clips, refs: [charRef()], chain: true, onDone: async (x) => { await finishDraft(); viewResult(x); } });
  if (!resume) return step1();
  W.nav[0] = step1; W.nav[1] = step2;
  if (W.review) step3(W.review.clips); else if (W.kitDone) step2(); else step1();
}

// 5) Animasyon (Google AI Studio / Gemini)
const ANIM_CONCEPTS = [
  'Tarihin inanılmaz gerçek olayları', 'Bilim, mühendislik ve icatların sırları', 'Hayvanlar ve şaşırtıcı doğa olayları',
  'Psikoloji ve insan davranışları', 'Para, iş dünyası ve sıra dışı başarı hikayeleri', 'Gizemler, efsaneler ve tuhaf olaylar',
  'Komedi, kurgu ve ters köşeli hikayeler', 'Alternatif tarih ve "Ya şöyle olsaydı?" senaryoları',
  'Karışık: farklı kategorilerden en güçlü fikirler', 'Kişisel gelişim ve hayat dersleri', 'Ekonomi, para ve finansal okuryazarlık',
  'Uzay ve evrenin sırları', 'İnsan vücudunun içinde neler oluyor?', 'Mitoloji ve destanlar', 'Türk tarihinden kahramanlık hikayeleri',
  'Çocuklar için eğitici hikayeler', 'Sağlık, uyku ve alışkanlıklar', 'Spor tarihinin unutulmaz anları', 'Günlük eşyaların gizli hikayesi',
  'İşletmeler için ürün / hizmet açıklayıcı video', 'Teknoloji ve yapay zeka sade anlatım', '1 dakikada bir meslek / bir ülke'
];
const ANIM_LANGS = ['Türkçe', 'İngilizce', 'Almanca', 'İspanyolca', 'Fransızca', 'Hintçe'];
const ANIM_DUR = {
  shorts: [[25, '20-30 sn'], [40, '30-45 sn'], [55, '45-60 sn']],
  wide: [[180, '3 dk'], [300, '5 dk'], [480, '8 dk'], [600, '10 dk']]
};
const ANIM_VOICES = [
  { v: '', t: 'Varsayılan' }, { v: 'Koda', t: 'Koda · net, orta-kalın' }, { v: 'Tova', t: 'Tova · tok, yatıştırıcı' },
  { v: 'Bodi', t: 'Bodi · sakin, kalın' }, { v: 'Lumi', t: 'Lumi · sıcak, kalın' }, { v: 'Nika', t: 'Nika · sıcak, orta' },
  { v: 'Elio', t: 'Elio · sakin, orta' }, { v: 'Sola', t: 'Sola · yumuşak, ince' }
];
const ANIM_STYLES = [
  { v: 'Narration', t: '🎬 Belgesel anlatıcı' }, { v: 'Friendly', t: '😊 Samimi' }, { v: 'Podcast', t: '🎙️ Sakin, ölçülü' }, { v: 'Promote', t: '⚡ Enerjik' }
];
const audioSrc = (p) => 'file://' + encodeURI(p).replace(/#/g, '%23') + '?v=' + Date.now();

function wAnim(resume) {
  const names = ['Konsept', 'Fikir', 'Senaryo', 'Seslendirme', 'Animasyon'];
  const T = 'Animasyon';
  const A = W.anim = W.anim || { concept: ANIM_CONCEPTS[0], language: 'Türkçe', format: null, seconds: null };

  // 1) Konsept, dil, format, süre
  const step0 = () => {
    W.nav[0] = step0;
    const err = h('div');
    const ownConcept = h('input', { type: 'text', placeholder: 'Kendi konseptinizi yazın (örn: Futbol tarihinin tuhaf anları)' });
    ownConcept.value = A.ownConcept || '';
    const ownLang = h('input', { type: 'text', placeholder: 'Başka bir dil yazın (örn: Arapça)' });
    ownLang.value = A.ownLang || '';
    const customSec = h('input', { type: 'number', min: '10', max: '1800', placeholder: 'Özel süre (saniye)' });
    const durBox = h('div');
    const drawDur = () => {
      if (!A.format) { durBox.replaceChildren(h('div', { class: 'hint' }, 'Önce formatı seçin.')); return; }
      const opts = ANIM_DUR[A.format].map(([v, t]) => ({ v, t }));
      durBox.replaceChildren(chips(opts, () => A.seconds, (v) => { A.seconds = v; customSec.value = ''; }), h('div', { style: 'margin-top:10px' }, customSec),
        h('div', { class: 'hint' }, 'Öneriler sınır değildir; istediğiniz süreyi saniye olarak yazabilirsiniz. Gerçek süre seslendirmeye göre belirlenir.'));
    };
    customSec.addEventListener('input', () => { A.seconds = Math.round(+customSec.value) || null; });
    drawDur();
    wFrame(T, names, 0, h('div', { class: 'card stack' },
      h('p', { class: 'muted' }, 'Gemini (Google AI Studio) size fikir ve senaryo yazar, seslendirir ve mürekkep-kağıt tarzında animasyonunu çizer. Flow kredisi harcanmaz.'),
      h('div', {}, h('label', { class: 'f' }, 'Hangi konseptte animasyon üretmek istersiniz?'),
        chips([...ANIM_CONCEPTS.map((c) => ({ v: c, t: c })), { v: 'own', t: '✍️ Kendi konseptim' }], () => A.concept, (v) => { A.concept = v; ownConcept.style.display = v === 'own' ? '' : 'none'; }),
        h('div', { style: 'margin-top:10px' }, ownConcept)),
      h('div', {}, h('label', { class: 'f' }, 'Videonun dili hangisi olsun?'),
        chips([...ANIM_LANGS.map((c) => ({ v: c, t: c })), { v: 'own', t: 'Başka bir dil' }], () => A.language, (v) => { A.language = v; ownLang.style.display = v === 'own' ? '' : 'none'; }),
        h('div', { style: 'margin-top:10px' }, ownLang)),
      h('div', {}, h('label', { class: 'f' }, 'Videonuz hangi formatta olsun?'),
        chips([{ v: 'wide', t: '🖥️ Yatay video (16:9 — 1920×1080)' }, { v: 'shorts', t: '📱 Shorts (9:16 — 1080×1920)' }], () => A.format, (v) => { if (A.format !== v) A.seconds = null; A.format = v; drawDur(); })),
      h('div', {}, h('label', { class: 'f' }, 'Videonuz kaç saniye veya dakika uzunluğunda olsun?'), durBox),
      h('button', {
        class: 'btn', onclick: async () => {
          A.ownConcept = ownConcept.value.trim(); A.ownLang = ownLang.value.trim();
          const concept = A.concept === 'own' ? A.ownConcept : A.concept;
          const language = A.language === 'own' ? A.ownLang : A.language;
          const bad = (m) => err.replaceChildren(h('div', { class: 'err-box' }, m));
          if (!concept) return bad('Lütfen kendi konseptinizi yazın.');
          if (!language) return bad('Lütfen videonun dilini yazın.');
          if (!A.format) return bad('Lütfen formatı seçin (yatay veya Shorts).');
          if (!A.seconds || A.seconds < 10) return bad('Lütfen videonun süresini seçin veya yazın (en az 10 sn).');
          Object.assign(A, { conceptText: concept, languageText: language });
          const r = await safe(() => job('Fikirler hazırlanıyor', () => call('anim.ideas', { concept, language, format: A.format, seconds: A.seconds }),
            { stoppable: true, hint: 'Google AI Studio açılıyor, Gemini 10 fikir yazıyor (1-3 dk)...' }), err);
          if (!r) return;
          if (!r.ideas || !r.ideas.length) return bad('Gemini fikir listesi döndürmedi, tekrar deneyin.');
          A.ideas = r;
          notify('ok', 'Fikirler hazır', '10 fikirden birini seçin.');
          step1();
        }
      }, 'Fikirleri getir'), err));
    ownConcept.style.display = A.concept === 'own' ? '' : 'none';
    ownLang.style.display = A.language === 'own' ? '' : 'none';
  };

  // 2) 10 fikir
  const step1 = () => {
    W.nav[1] = step1;
    const err = h('div');
    const r = A.ideas, picks = r.picks || [];
    const pick = async (i) => {
      const s = await safe(() => job('Senaryolar yazılıyor', () => call('anim.scripts', { idea: i.no }), { stoppable: true, hint: 'Gemini iki farklı senaryo yazıyor (1-3 dk). Google yoğunsa program bekleyip kendisi tekrar dener.' }), err);
      if (!s) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      A.idea = i; A.scripts = s; A.choice = s.recommended === 'B' ? 'B' : 'A';
      notify('ok', 'Senaryolar hazır', 'Birini seçin veya değişiklik isteyin.');
      step2();
    };
    wFrame(T, names, 1, h('div', { class: 'stack' },
      err,
      r.pick_reason ? h('div', { class: 'hint' }, '⭐ Editör seçimleri: ' + r.pick_reason) : null,
      ...r.ideas.map((i) => h('div', { class: 'card', style: 'cursor:pointer', onclick: () => pick(i) },
        h('div', { class: 'row', style: 'justify-content:space-between;align-items:baseline' },
          h('h3', { style: 'margin:0' }, `${i.no}. ${i.title}`, picks.includes(i.no) ? ' ⭐' : ''),
          h('span', { class: 'muted small' }, i.status || '')),
        i.title_tr && i.title_tr !== i.title ? h('div', { class: 'muted small' }, i.title_tr) : null,
        h('div', { style: 'margin-top:6px' }, h('b', {}, 'Kanca: '), i.hook || ''),
        h('div', { class: 'small', style: 'margin-top:4px' }, h('b', {}, 'İlk cümle: '), i.first_line || ''),
        h('div', { class: 'small', style: 'margin-top:4px' }, h('b', {}, 'Sürpriz: '), i.reveal || ''),
        i.beats && i.beats.length ? h('div', { class: 'muted small', style: 'margin-top:4px' }, '🎬 ' + i.beats.join(' → ')) : null)),
      h('div', { class: 'hint' }, 'Bir fikre tıklayın; Gemini o fikir için iki senaryo yazar.')));
  };

  // 3) Senaryo A / B
  const step2 = () => {
    W.nav[2] = step2;
    const err = h('div');
    const s = A.scripts;
    const ta = h('textarea', { style: 'min-height:260px' });
    const meta = h('div', { class: 'muted small' });
    const draw = () => {
      const sc = (s.scripts && s.scripts[A.choice]) || {};
      ta.value = A.edited && A.edited[A.choice] != null ? A.edited[A.choice] : (sc.text || '');
      const words = ta.value.trim().split(/\s+/).filter(Boolean).length;
      meta.textContent = `${words} kelime · tahmini ${Math.round(words / 2.5)} sn (gerçek süre seslendirmeye göre belirlenir)`;
    };
    ta.addEventListener('input', () => { A.edited = A.edited || {}; A.edited[A.choice] = ta.value; const w = ta.value.trim().split(/\s+/).filter(Boolean).length; meta.textContent = `${w} kelime · tahmini ${Math.round(w / 2.5)} sn`; });
    const rev = h('input', { type: 'text', placeholder: 'Değişiklik isteyin (örn: daha esprili olsun, sonu daha çarpıcı)' });
    draw();
    wFrame(T, names, 2, h('div', { class: 'card stack' },
      h('h2', {}, s.title || A.idea.title),
      h('div', {}, h('label', { class: 'f' }, 'Senaryo sürümü'),
        chips([{ v: 'A', t: 'A · Sohbet havasında' + (s.recommended === 'A' ? ' ⭐' : '') }, { v: 'B', t: 'B · Merak odaklı' + (s.recommended === 'B' ? ' ⭐' : '') }], () => A.choice, (v) => { A.choice = v; draw(); })),
      s.why ? h('div', { class: 'hint' }, '⭐ Öneri: ' + s.why) : null,
      ta, meta,
      s.visual_plan ? h('details', {}, h('summary', {}, 'Görsel plan'), h('div', { class: 'small' }, s.visual_plan)) : null,
      s.sources ? h('details', {}, h('summary', {}, 'Kaynak ve doğruluk notları'), h('div', { class: 'small' }, s.sources)) : null,
      h('div', { class: 'row' }, rev, h('button', {
        class: 'btn ghost small', onclick: async () => {
          if (!rev.value.trim()) return toast('Ne değişsin, yazın.');
          const r = await safe(() => job('Senaryo yeniden yazılıyor', () => call('anim.scripts', { revision: rev.value.trim() }), { stoppable: true }), err);
          if (!r) return;
          A.scripts = r; A.edited = null; A.choice = r.recommended === 'B' ? 'B' : 'A'; step2();
        }
      }, 'Değiştir')),
      h('button', {
        class: 'btn', onclick: () => {
          if (ta.value.trim().split(/\s+/).length < 15) return err.replaceChildren(h('div', { class: 'err-box' }, 'Senaryo çok kısa.'));
          A.script = ta.value.trim(); A.title = s.title || A.idea.title; W.title = A.title; A.voice = null; checkpoint().then(step3);
        }
      }, 'Bu senaryoyla devam et'), err));
  };

  // 4) Seslendirme: yapay zeka sesi veya kendi kaydı
  const step3 = () => {
    W.nav[3] = step3;
    const err = h('div');
    const ready = A.voice ? h('div', { class: 'card stack' },
      h('b', {}, `✓ Seslendirme hazır (${fmtDur(Math.round(A.voice.duration))})`),
      h('audio', { controls: true, src: audioSrc(A.voice.file), style: 'width:100%' })) : null;
    const tts = async () => {
      const dir = await ensureDir(A.title || T);
      const v = await safe(() => job('Seslendirme üretiliyor', () => call('anim.tts', { text: A.script, dir, voice: A.ttsVoice || '', style: A.ttsStyle || 'Narration' }), { stoppable: true, hint: 'Gemini senaryoyu sesli okuyor (Google AI Studio). Uzun metin parça parça üretilir...' }), err);
      if (!v) return;
      A.voice = v; await checkpoint(); notify('ok', 'Seslendirme hazır', ''); step3();
    };
    const own = async () => {
      const files = await call('files.pickAudio');
      if (!files.length) return;
      const dir = await ensureDir(A.title || T);
      const v = await safe(() => job('Ses kaydı hazırlanıyor', () => call('anim.useAudio', { files: files.map((f) => f.path), dir })), err);
      if (!v) return;
      A.voice = v; await checkpoint(); step3();
    };
    const make = async () => {
      const dir = await ensureDir(A.title || T);
      const r = await safe(() => job('Animasyon hazırlanıyor', () => call('anim.make', { script: A.script, narration: A.voice.file, duration: A.voice.duration, format: A.format, dir, title: A.title }),
        { stoppable: true, hint: 'Gemini kaydı dinleyip animasyonu kodluyor (5-15 dk). Program kareleri çizip MP4 yapar, sonra Gemini kareleri kontrol edip kusur varsa düzeltir. Toplam 10-25 dk sürebilir; bilgisayarı kapatmayın.' }), err);
      if (!r) return;
      await finishDraft();
      notify('ok', 'Animasyon hazır 🎉', A.title || '');
      viewResult(r);
    };
    wFrame(T, names, 3, h('div', { class: 'stack' },
      h('div', { class: 'card stack' },
        h('h2', {}, 'Seslendirme'),
        h('p', { class: 'muted' }, 'Animasyon seslendirmeye göre zamanlanır. Kendi sesinizi (ya da ElevenLabs kaydını) yükleyebilir veya Gemini\'nin yapay zeka sesini kullanabilirsiniz.'),
        h('div', {}, h('label', { class: 'f' }, 'Yapay zeka sesi: konuşmacı'), chips(ANIM_VOICES, () => A.ttsVoice || '', (v) => { A.ttsVoice = v; })),
        h('div', {}, h('label', { class: 'f' }, 'Okuma stili'), chips(ANIM_STYLES, () => A.ttsStyle || 'Narration', (v) => { A.ttsStyle = v; })),
        h('div', { class: 'row' },
          h('button', { class: 'btn ghost', onclick: tts }, A.voice ? '🔁 Yapay zeka sesiyle yeniden seslendir' : '🤖 Yapay zeka sesiyle seslendir'),
          h('button', { class: 'btn ghost', onclick: own }, '🎙️ Kendi ses kaydımı yükle')),
        h('div', { class: 'hint' }, 'Kayıt: tek anlatıcı, müziksiz, MP3/WAV/M4A. Birden fazla parça seçerseniz ad sırasıyla birleştirilir.'),
        h('details', {}, h('summary', {}, 'Okunacak metin'), h('div', { class: 'small', style: 'white-space:pre-wrap' }, A.script))),
      ready,
      A.voice ? h('button', { class: 'btn', onclick: make }, '🎬 Animasyonu yap') : null,
      err));
  };

  if (resume && A.script) step3(); else step0();
}

// 4) Sinematik
function wCine(resume) {
  const names = ['Karakter', 'Hikaye', 'Sahneler', 'Sonuç'];
  W.allClips = W.allClips || []; W.storyLog = W.storyLog || '';
  const step1 = () => {
    W.nav[0] = () => (W.kit ? preview() : step1());
    const err = h('div'), seriesBox = h('div');
    drawSeries(seriesBox).catch(() => {});
    const idea = h('textarea', { placeholder: 'Hayalinizdeki karakteri yazın. Örn: Ayda savaşan fütüristik bir Türk askeri. Kararlı bakışlı, 35 yaşında.' });
    idea.value = W.idea || '';
    wFrame('Sinematik Film', names, 0, h('div', {}, h('div', { class: 'card stack' },
      h('h2', {}, 'Karakterinizi hayal edin'), idea, aspectPicker(),
      h('div', {}, h('label', { class: 'f' }, 'Referans görsel (isteğe bağlı)'), fileDrop({ files: W.files.ref })),
      h('button', {
        class: 'btn', onclick: async () => {
          W.idea = idea.value.trim();
          if (W.idea.length < 8) return err.replaceChildren(h('div', { class: 'err-box' }, 'Lütfen karakteri biraz daha anlatın.'));
          const refs = W.files.ref.map((f) => f.path);
          const r = await safe(() => job('Karakteriniz oluşturuluyor', async () => {
            const dir = await ensureDir('Sinematik');
            const j = await call('chat.json', { template: 'cinematicCharacter', params: { idea: W.idea, aspect: W.aspect }, files: refs });
            W.charDesc = j.short_description;
            W.kit = await call('flow.image', { prompt: j.prompt, files: refs, dir, name: 'karakter.png', aspect: W.aspect });
          }, { stoppable: true, hint: 'Önce sahne promptu yazılır, sonra Flow görseli üretir.' }), err);
          if (r !== null) { await checkpoint(); notify('ok', 'Karakteriniz hazır', 'Beğenip hikayeye geçebilirsiniz.'); preview(); }
        }
      }, 'Karakteri oluştur'), err), seriesBox, importBox()));
  };
  // Elindeki videoya devam bölümü: video + karakter görseli + kısa özet
  const importBox = () => {
    const err = h('div'), video = { path: null }, img = [];
    const summary = h('input', { type: 'text', placeholder: 'Videoda şu ana kadar ne oldu? (bir cümle)' });
    const vbtn = h('button', { class: 'btn ghost small', onclick: async () => { const v = await call('files.pickVideo'); if (v) { video.path = v.path; vbtn.textContent = '✓ ' + v.name; } } }, 'Videoyu seç');
    return h('details', { class: 'card', style: 'margin-top:16px' }, h('summary', {}, 'Elimde bir video var, devamını çekmek istiyorum'),
      h('div', { class: 'stack', style: 'margin-top:12px' }, vbtn, h('label', { class: 'f' }, 'Videodaki karakterin görseli'), fileDrop({ files: img }), summary, aspectPicker(),
        h('button', { class: 'btn', onclick: async () => {
          if (!video.path || !img.length || summary.value.trim().length < 8) return err.replaceChildren(h('div', { class: 'err-box' }, 'Videoyu ve karakter görselini seçin, kısa özeti yazın.'));
          const r = await safe(() => job('Karakter inceleniyor', () => call('chat.json', { template: 'describeCharacter', params: {}, files: [img[0].path] })), err);
          if (!r) return;
          await ensureDir('Sinematik');
          Object.assign(W, { kit: img[0].path, charDesc: r.short_description, story: summary.value.trim(), storyLog: summary.value.trim(), allClips: [video.path], final: video.path, lastSb: null, prevPanels: null, part: 1, title: 'Sinematik Film' });
          await checkpoint();
          step4({ clips: W.allClips, final: W.final });
        } }, 'Devam bölümüne geç'), err));
  };
  const preview = async () => {
    const du = await call('files.dataUrl', { path: W.kit });
    wFrame('Sinematik Film', names, 0, h('div', { class: 'card stack' }, h('h2', {}, 'Karakteriniz'), h('img', { class: 'preview', src: du }), h('p', { class: 'muted small' }, W.charDesc),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: step2 }, 'Beğendim, hikayeye geç'), h('button', { class: 'btn ghost', onclick: () => { W.kit = null; step1(); } }, 'Yeniden üret'))));
  };
  const boardView = async (panels, sbImg, note) => {
    const sbUrl = sbImg ? await call('files.dataUrl', { path: sbImg }) : null;
    return h('div', { class: 'stack' },
      sbUrl ? h('img', { class: 'preview', src: sbUrl }) : null,
      h('table', {}, h('tr', {}, h('th', {}, 'Zaman'), h('th', {}, 'Plan')),
        ...panels.map((p) => h('tr', {}, h('td', {}, p.time), h('td', {}, h('b', {}, p.title + ': '), p.action)))),
      h('p', { class: 'hint' }, note || 'Video 15 saniye olarak üretilir (Flow\'da yaklaşık 60 kredi). Karakter görseli ve bu storyboard referans olarak eklenir.'));
  };
  const step2 = () => {
    W.nav[1] = step2;
    const err = h('div');
    const story = h('textarea', { placeholder: 'Hikayeyi bir cümleyle anlatın. Örn: Karakter terk edilmiş bir ay üssünde gizemli bir ışığı fark eder.' });
    story.value = W.story || '';
    const genre = h('div', {}, h('label', { class: 'f' }, 'Tür ve duygu'), chips(['Destansı', 'Gerilim', 'Duygusal', 'Aksiyon', 'Gizem', 'Huzurlu'].map((g) => ({ v: g, t: g })), () => W.genre, (v) => { W.genre = W.genre === v ? '' : v; }));
    wFrame('Sinematik Film', names, 1, h('div', { class: 'card stack' },
      h('h2', {}, 'Hikayeniz'), story, genre, cameraPicker(W),
      h('div', { class: 'hint' }, 'En temiz sonuç: tek mekan, tek karakter, bir olay. Dövüş, kalabalık ve kan içeren sahneler Flow tarafından reddedilebilir.'),
      h('button', {
        class: 'btn', onclick: async () => {
          W.story = story.value.trim();
          if (W.story.length < 10) return err.replaceChildren(h('div', { class: 'err-box' }, 'Lütfen hikayeyi bir cümleyle yazın.'));
          W.review = null; await checkpoint();
          const r = await safe(() => job('Storyboard hazırlanıyor', async () => {
            const dir = await ensureDir('Sinematik');
            const sb = await call('chat.json', { template: 'cinematicStoryboard', params: { characterDesc: W.charDesc, story: W.story, aspect: W.aspect, genre: W.genre }, files: [W.kit] });
            // Karakter görseli Flow'da zaten var: kütüphaneden referans olarak eklenir
            const sbImg = await call('flow.image', { prompt: sb.storyboard_image_prompt, files: [W.kit], dir, name: 'storyboard-1.png', aspect: W.aspect });
            const vp = await call('chat.json', { template: 'cinematicVideo', params: { characterDesc: W.charDesc, panels: sb.panels, isContinuation: false, aspect: W.aspect, camera: W.camera }, files: [W.kit, sbImg] });
            return { sb, sbImg, vp };
          }, { stoppable: true, hint: 'Storyboard planlanıyor, görseli Flow\'da üretiliyor ve 15 saniyelik video promptu yazılıyor...' }), err);
          if (!r) return;
          W.title = 'Sinematik Film'; W.storyLog = W.story; W.part = 1; W.lastSb = r.sbImg; W.prevPanels = r.sb.panels;
          notify('ok', 'Storyboard hazır', 'Sahneyi inceleyip videoyu üretebilirsiniz.');
          sceneReview({ title: 'Sinematik Film', clips: [{ seconds: 15, turkish_line: '', prompt: r.vp.prompt }], refs: [W.kit, r.sbImg], panels: r.sb.panels, sbImg: r.sbImg });
        }
      }, 'Storyboard ve sahneyi hazırla'), err));
  };
  // İlk sahne ve devam sahneleri için ortak inceleme ekranı
  const sceneReview = async (v) => clipsReview({
    title: v.title, names, step: 2, clips: v.clips, refs: v.refs, chain: false, save: v,
    extraTop: await boardView(v.panels, v.sbImg, v.note),
    onDone: async (x) => {
      W.allClips = [...W.allClips, ...x.clips]; W.final = x.final; W.review = null;
      await checkpoint();
      step4({ clips: W.allClips, final: x.final });
    }
  });
  // Hikayeyi devam ettirme: ilk storyboard'un devamı olan yeni storyboard + 15 sn video, aynı Flow projesinde
  const step4 = (res) => {
    W.nav[3] = () => step4(res);
    const err = h('div');
    const renderSmooth = h('input', { type: 'checkbox', checked: true });
    const renderAll = async () => {
      const out = await safe(() => job('Render alınıyor', () => call('video.render', { files: W.allClips, title: 'Sinematik Film', smooth: renderSmooth.checked }), { hint: 'Bölümler birleştiriliyor, birkaç dakika sürebilir.' }), err);
      if (out) { notify('ok', 'Render hazır 🎬', 'Birleşik film kaydedildi.'); viewResult({ final: out, title: 'Sinematik Film' }, () => step4(res)); }
    };
    const dirInput = h('textarea', { style: 'min-height:90px', placeholder: 'Sonraki bölüm nasıl devam etsin? (boş bırakırsanız yapay zeka karar verir)' });
    const ideas = h('div', { class: 'chips' });
    const suggest = async () => {
      const r = await safe(() => job('Fikirler aranıyor', () => call('chat.json', { template: 'nextStoryIdeas', params: { storySoFar: W.storyLog } })), err);
      if (r) ideas.replaceChildren(...r.options.map((o) => h('button', { class: 'chip', onclick: () => { dirInput.value = o; } }, o)));
    };
    const more = async () => {
      const r = await safe(() => job('Devam storyboard\'u hazırlanıyor', async () => {
        const lastFrame = await call('video.lastFrame', { file: W.allClips[W.allClips.length - 1], dir: W.dir });
        const nx = await call('chat.json', { template: 'cinematicStoryboardNext', params: { characterDesc: W.charDesc, storySoFar: W.storyLog, prevPanels: W.prevPanels, userDirection: dirInput.value.trim(), aspect: W.aspect }, files: [W.lastSb || lastFrame] });
        // Karakter görseli ve önceki storyboard Flow kütüphanesinden referans olarak eklenir
        const sbImg = await call('flow.image', { prompt: nx.storyboard_image_prompt, files: [W.kit, W.lastSb || lastFrame], dir: W.dir, name: `storyboard-${(W.part || 1) + 1}-${Date.now().toString(36)}.png`, aspect: W.aspect });
        const vp = await call('chat.json', { template: 'cinematicVideo', params: { characterDesc: W.charDesc, panels: nx.panels, isContinuation: true, aspect: W.aspect, camera: W.camera }, files: [W.kit, sbImg, lastFrame] });
        return { nx, sbImg, vp, lastFrame };
      }, { stoppable: true, hint: 'Devam storyboard\'u üretiliyor ve 15 saniyelik video promptu yazılıyor...' }), err);
      if (!r) return;
      W.part = (W.part || 1) + 1;
      W.storyLog += ' | ' + (r.nx.summary_tr || dirInput.value);
      const prevSb = W.lastSb; W.lastSb = r.sbImg; W.prevPanels = r.nx.panels;
      notify('ok', 'Devam storyboard\'u hazır', 'Sahneyi inceleyip videoyu üretebilirsiniz.');
      sceneReview({
        title: 'Hikayeyi devam ettir', clips: [{ seconds: 15, turkish_line: '', prompt: r.vp.prompt }],
        refs: [W.kit, r.sbImg, r.lastFrame], panels: r.nx.panels, sbImg: r.sbImg,
        note: 'Bu storyboard öncekinin devamıdır. Referanslar: karakter, bu storyboard ve önceki klibin son karesi. Video 15 saniye (yaklaşık 60 kredi).'
      });
    };
    mount(topbar(h('button', { class: 'btn ghost small', onclick: viewHome }, 'Ana sayfa')), h('div', { class: 'wrap narrow', style: 'max-width:820px' },
      h('div', { class: 'row', style: 'margin-bottom:10px' }, h('button', { class: 'btn ghost small', onclick: () => W.nav[2] && W.nav[2]() }, '← Geri')),
      h('h1', {}, 'Filminiz hazır 🎬'), stepper(names, 3),
      h('div', { class: 'card stack' },
        h('video', { class: 'player', controls: true, src: 'file://' + encodeURI(res.final).replace(/#/g, '%23') }),
        h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => call('files.reveal', { path: res.final }) }, 'Klasörde göster')),
        h('div', { class: 'row small muted' }, `${W.allClips.length} bölüm üretildi. Bölümler: `,
          ...W.allClips.map((f, i) => h('button', { class: 'btn ghost small', onclick: () => step4({ clips: W.allClips, final: f }) }, 'Bölüm ' + (i + 1))))),
      h('div', { class: 'card stack', style: 'margin-top:20px' },
        h('h2', {}, 'Render: tüm bölümleri tek filmde birleştir 🎞️'),
        h('p', { class: 'sub', style: 'margin:0' }, 'Bölümler, akışı bozmadan birleştirilir: bir önceki bölümün son karesi ile sonraki bölümün başı yumuşak geçişle (görüntü ve ses) birbirine eklenir.'),
        h('label', { class: 'row small' }, renderSmooth, 'Yumuşak geçiş (önerilen)'),
        h('button', { class: 'btn', onclick: renderAll }, 'Render al (tek video)')),
      h('div', { class: 'card stack', style: 'margin-top:20px' },
        h('h2', {}, 'Hikaye burada bitmesin 🚀'), h('p', { class: 'sub', style: 'margin:0' }, 'İstediğiniz kadar uzatabilirsiniz. Her bölüm için öncekinin devamı olan yeni bir storyboard ve 15 saniyelik video üretilir.'),
        dirInput, cameraPicker(W), h('div', { class: 'row' }, h('button', { class: 'btn ghost small', onclick: suggest }, '✨ Bana fikir ver'), ideas),
        h('button', { class: 'btn', onclick: more }, 'Hikayeyi devam ettir'), err)));
  };
  if (!resume) return step1();
  W.nav[0] = () => (W.kit ? preview() : step1()); W.nav[1] = step2;
  if (W.review) sceneReview(W.review);
  else if (W.allClips.length) step4({ clips: W.allClips, final: W.final });
  else if (W.story) step2();
  else if (W.kit) preview();
  else step1();
}

// ---------- yönetici ----------
function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const rows = []; const seen = new Set();
  const split = (l) => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if ((ch === ',' || ch === ';' || ch === '\t') && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()); };
  const head = split(lines[0]).map((x) => x.toLowerCase());
  const nameIdx = head.findIndex((x) => /^(name|full ?name|ad ?soyad|isim)$/.test(x));
  const fIdx = head.findIndex((x) => /first/.test(x)), lIdx = head.findIndex((x) => /last/.test(x));
  for (const l of lines) {
    const m = l.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    if (!m) continue;
    const email = m[0].toLowerCase(); if (seen.has(email)) continue; seen.add(email);
    const c = split(l);
    let name = nameIdx >= 0 ? c[nameIdx] : [fIdx >= 0 ? c[fIdx] : '', lIdx >= 0 ? c[lIdx] : ''].join(' ').trim();
    if (name && name.includes('@')) name = '';
    rows.push({ email, name: name || '' });
  }
  return rows;
}

async function viewAdmin(tab = 'members') {
  const body = h('div', { class: 'card' }, 'Yükleniyor...');
  const tabs = h('div', { class: 'tabs' },
    ['members:Üyeler', 'import:CSV yükle', 'manual:Manuel ekle'].map((t) => { const [k, n] = t.split(':'); return h('button', { class: tab === k ? 'on' : '', onclick: () => viewAdmin(k) }, n); }));
  mount(topbar(null, 'admin'), h('div', { class: 'wrap' }, h('h1', {}, 'Yönetici paneli'), tabs, body));
  const err = h('div');
  if (tab === 'members') {
    const list = await safe(() => call('admin.list'), body);
    if (!list) return;
    const q = h('input', { type: 'text', placeholder: 'E-posta veya isim ara...' });
    const tbl = h('div');
    const draw = () => {
      const f = q.value.toLowerCase();
      tbl.replaceChildren(h('table', {}, h('tr', {}, ['E-posta', 'İsim', 'Durum', 'Son görülme', 'Sürüm', ''].map((x) => h('th', {}, x))),
        ...list.filter((m) => !f || (m.email + ' ' + (m.full_name || '')).toLowerCase().includes(f)).map((m) => h('tr', {},
          h('td', {}, m.email), h('td', {}, m.full_name || ''),
          h('td', {}, h('span', { class: 'badge ' + (m.active ? 'ok' : '') }, m.active ? 'Aktif' : 'Pasif')),
          h('td', {}, m.last_seen ? new Date(m.last_seen).toLocaleDateString('tr-TR') : '-'), h('td', {}, m.app_version || '-'),
          h('td', {}, m.is_admin ? 'Yönetici' : h('button', { class: 'btn ghost small', onclick: async () => { await safe(() => call('admin.setActive', { email: m.email, active: !m.active })); viewAdmin('members'); } }, m.active ? 'Kapat' : 'Aç'))))));
    };
    q.addEventListener('input', draw); draw();
    body.replaceChildren(h('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:12px' }, h('b', {}, `${list.length} üye · ${list.filter((m) => m.active).length} aktif`), h('div', { style: 'width:280px' }, q)), tbl);
  } else if (tab === 'import') {
    let rows = null;
    const deact = h('input', { type: 'checkbox', checked: true });
    const out = h('div');
    const pick = async () => {
      const t = await call('files.csv'); if (!t) return;
      rows = parseCsv(t);
      out.replaceChildren(h('p', {}, h('b', {}, rows.length + ' e-posta bulundu.'), ' İlk 5: ' + rows.slice(0, 5).map((r) => r.email).join(', ')),
        h('label', { class: 'row' }, deact, 'Listede olmayan üyeleri kapat (Skool\'dan ayrılanlar)'),
        h('button', { class: 'btn', onclick: async () => {
          const r = await safe(() => job('Üyeler yükleniyor', () => call('admin.import', { rows, deactivateMissing: deact.checked })), err);
          if (r) toast(`${r.added} yeni, ${r.reactivated} yeniden açıldı, ${r.deactivated} kapatıldı`);
        } }, 'Üyeleri kaydet'));
    };
    body.replaceChildren(h('div', { class: 'stack' }, h('h2', {}, 'Skool üye listesini yükleyin'),
      h('p', { class: 'sub', style: 'margin:0' }, 'Skool\'dan indirdiğiniz CSV dosyasını seçin. İçindeki e-postalar otomatik üye olur.'),
      h('button', { class: 'btn', onclick: pick }, 'CSV dosyası seç'), out, err));
  } else if (tab === 'manual') {
    const em = h('input', { type: 'text', placeholder: 'ornek@gmail.com' });
    const nm = h('input', { type: 'text', placeholder: 'İsim (isteğe bağlı)' });
    const add = async () => {
      const email = em.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return toast('Geçerli bir e-posta yazın');
      const r = await safe(() => call('admin.import', { rows: [{ email, name: nm.value.trim() }], deactivateMissing: false }), err);
      if (r) { toast(r.added ? 'Üye eklendi' : r.reactivated ? 'Üye yeniden açıldı' : 'Bu üye zaten aktif'); em.value = ''; nm.value = ''; }
    };
    body.replaceChildren(h('div', { class: 'stack' }, h('h2', {}, 'Üyeyi elle ekleyin'),
      h('p', { class: 'sub', style: 'margin:0' }, 'Skool listesinde olmayan birini tek tek ekleyin. Diğer üyeler etkilenmez.'),
      em, nm, h('button', { class: 'btn', onclick: add }, 'Üyeyi ekle'), err));
  } else if (false) {
    const ta = h('textarea', { style: 'min-height:240px;font-family:monospace;font-size:13px', placeholder: '[ {"key":"promptBox","label":"..."}, ... ]' });
    body.replaceChildren(h('div', { class: 'stack' }, h('h2', {}, 'Düğme listesini uzaktan güncelle'),
      h('p', { class: 'sub', style: 'margin:0' }, 'Google Flow arayüzü değişirse, kalibrasyon adım listesini buradan tüm üyelere gönderebilirsiniz (JSON). Üyeler bir sonraki kalibrasyonda yeni listeyi kullanır.'),
      ta, h('button', { class: 'btn', onclick: async () => {
        let v; try { v = JSON.parse(ta.value); } catch (_) { return toast('Geçerli JSON değil'); }
        const r = await safe(() => call('admin.setConfig', { key: 'flow_steps', value: v }), err); if (r !== null) toast('Kaydedildi');
      } }, 'Kaydet'), err));
  }
}

boot();
