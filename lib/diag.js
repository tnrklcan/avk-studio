// Hata kaydı: programın adımlarını ve hataları kullanıcının bilgisayarında saklar (logs/ klasörü).
// Hata anında açık tarayıcı sekmelerinin ekran görüntüsü + sayfa özeti alınır. "Hata bildir" bunları tek ZIP yapar.
// Şifre ve e-posta yazılmaz.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

let dir = null;
const LOG = () => path.join(dir, 'avk-kayit.txt');
const ERR = () => path.join(dir, 'hatalar.txt');
const MAX_SHOTS = 8;

function init(userData) {
  dir = path.join(userData, 'logs');
  fs.mkdirSync(dir, { recursive: true });
  // Dosyalar büyümesin: 1 MB'ı geçince son yarısı kalır.
  for (const f of [LOG(), ERR()]) {
    try { const b = fs.readFileSync(f); if (b.length > 1e6) fs.writeFileSync(f, b.subarray(b.length - 5e5)); } catch (_) { /* yok */ }
  }
  line('--- Program açıldı ---');
}

const now = () => new Date().toLocaleString('tr-TR');
const clean = (t) => String(t).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[e-posta]');

function line(m) {
  if (!dir) return;
  try { fs.appendFileSync(LOG(), now() + '  ' + clean(m) + '\n'); } catch (_) { /* sessiz */ }
}

const withTimeout = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise((r) => setTimeout(() => r(null), ms))]);

// Hata raporunu yazar, açık sekmelerin görüntüsünü ve sayfa özetini ekler.
async function error(detail, pages = []) {
  if (!dir) return;
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const parts = ['\n========== HATA ' + now() + ' ==========', clean(detail)];
  for (const [site, page] of pages) {
    const hint = await withTimeout(page.evaluate(() => {
      const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const dlg = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"], [aria-modal="true"]')].filter(vis)
        .map((d) => d.innerText.replace(/\s+/g, ' ').slice(0, 300));
      const btns = [...document.querySelectorAll('button')].filter(vis)
        .map((b) => (b.getAttribute('aria-label') || b.innerText).replace(/\s+/g, ' ').trim().slice(0, 40)).filter(Boolean).slice(0, 40);
      return 'Adres: ' + location.href.slice(0, 150) + '\nPencere boyutu: ' + innerWidth + 'x' + innerHeight +
        '\nAçık pencereler: ' + (dlg.join(' || ') || '-') + '\nGörünen düğmeler: ' + btns.join(' · ') +
        '\nSayfa metni: ' + document.body.innerText.replace(/\s+/g, ' ').slice(0, 400);
    }), 6000);
    parts.push('--- Sekme: ' + site + ' ---', clean(hint || '(sayfa okunamadı)'));
    const buf = await withTimeout(page.screenshot({ type: 'jpeg', quality: 60, timeout: 8000 }), 10000);
    if (buf) { try { fs.writeFileSync(path.join(dir, 'ekran-' + ts + '-' + site + '.jpg'), buf); } catch (_) { /* sessiz */ } }
  }
  try { fs.appendFileSync(ERR(), parts.join('\n') + '\n'); } catch (_) { /* sessiz */ }
  // Eski ekran görüntülerini sil.
  try {
    const shots = fs.readdirSync(dir).filter((f) => f.startsWith('ekran-')).sort();
    for (const f of shots.slice(0, Math.max(0, shots.length - MAX_SHOTS))) fs.unlinkSync(path.join(dir, f));
  } catch (_) { /* sessiz */ }
}

// Basit ZIP yazıcı (ek paket gerekmez).
function zip(files) {
  const local = [], central = []; let off = 0;
  for (const { name, data } of files) {
    const nm = Buffer.from(name, 'utf8'), comp = zlib.deflateRawSync(data), crc = zlib.crc32(data);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(off, 42);
    local.push(h, nm, comp); central.push(c, nm); off += 30 + nm.length + comp.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...local, cd, end]);
}

const tail = (f, n) => { try { return fs.readFileSync(f, 'utf8').split('\n').slice(-n).join('\n'); } catch (_) { return '(kayıt yok)'; } };

function saveZip(dest, head) {
  const report = [
    head, '',
    '################ HATALAR (en yenisi en altta) ################', tail(ERR(), 400), '',
    '################ PROGRAM ADIMLARI (son 500 satır) ################', tail(LOG(), 500)
  ].join('\n');
  const files = [{ name: 'rapor.txt', data: Buffer.from(clean(report), 'utf8') }];
  try {
    for (const f of fs.readdirSync(dir).filter((x) => x.startsWith('ekran-')).sort()) files.push({ name: f, data: fs.readFileSync(path.join(dir, f)) });
  } catch (_) { /* sessiz */ }
  fs.writeFileSync(dest, zip(files));
  line('Hata raporu kaydedildi: ' + path.basename(dest));
}

module.exports = { init, line, error, saveZip };
