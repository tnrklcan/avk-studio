// Çöp Adam Animasyonu: Gemini (AI Studio) ile fikir → senaryo → seslendirme → HTML animasyon → MP4.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function ffmpegPath() {
  let p = require('ffmpeg-static');
  if (p.includes('app.asar')) p = p.replace('app.asar', 'app.asar.unpacked');
  return p;
}
function ff(args, { input } = {}) {
  return new Promise((resolve, reject) => {
    const c = spawn(ffmpegPath(), ['-y', '-hide_banner', ...args]);
    let err = '';
    c.stderr.on('data', (d) => { err += d; if (err.length > 200000) err = err.slice(-100000); });
    c.on('error', reject);
    c.on('close', (code) => (code === 0 ? resolve(err) : reject(new Error('ffmpeg hata: ' + err.slice(-400)))));
    if (input) input(c.stdin);
  });
}

// ---------- seçenekler (PDF menüsü) ----------
const CONCEPTS = [
  'Tarihin inanılmaz gerçek olayları', 'Bilim, mühendislik ve icatların sırları', 'Hayvanlar ve şaşırtıcı doğa olayları',
  'Psikoloji ve insan davranışları', 'Para, iş dünyası ve sıra dışı başarı hikayeleri', 'Gizemler, efsaneler ve tuhaf olaylar',
  'Komedi, kurgu ve ters köşeli hikayeler', 'Alternatif tarih ve "Ya şöyle olsaydı?" senaryoları',
  'Karışık: farklı kategorilerden en güçlü fikirler', 'Kişisel gelişim ve hayat dersleri', 'Ekonomi, para ve finansal okuryazarlık',
  'Uzay ve evrenin sırları', 'İnsan vücudunun içinde neler oluyor?', 'Mitoloji ve destanlar', 'Türk tarihinden kahramanlık hikayeleri',
  'Çocuklar için eğitici hikayeler', 'Sağlık, uyku ve alışkanlıklar', 'Spor tarihinin unutulmaz anları', 'Günlük eşyaların gizli hikayesi',
  'İşletmeler için ürün / hizmet açıklayıcı video', 'Teknoloji ve yapay zeka sade anlatım', '1 dakikada bir meslek / bir ülke'
];
const LANGS = ['Türkçe', 'İngilizce', 'Almanca', 'İspanyolca', 'Fransızca', 'Hintçe'];

let MASTER = null;
const master = () => MASTER || (MASTER = fs.readFileSync(path.join(__dirname, '..', 'assets', 'cizgi-prompt.txt'), 'utf8'));

const fmtOf = (format) => (format === 'shorts' ? { w: 1080, h: 1920, label: 'Shorts (9:16 — 1080×1920)' } : { w: 1920, h: 1080, label: 'Yatay video (16:9 — 1920×1080)' });

// ---------- Gemini mesajları ----------
function ideasPrompt({ concept, language, format, seconds }) {
  return `${master()}

=== AVK SİNEMA OTOMASYON MODU ===
Bu sohbet "AVK Sinema" masaüstü programı tarafından otomatik yürütülüyor. Kullanıcı seçimlerini programda yaptı; Bölüm 1'deki menüyü ve soruları SORMA.
Seçimler: konsept = "${concept}" | video dili = ${language} | format = ${fmtOf(format).label} | hedef süre = ${seconds} saniye.
Şimdi Bölüm 2'yi (TOPIC DEVELOPMENT) uygula ve cevabı SADECE aşağıdaki JSON olarak, tek bir \`\`\`json kod bloğu içinde ver (başka metin yok). Açıklama alanları Türkçe olsun; "title" video dilinde olsun.
{"ideas":[{"no":1,"hook":"2-4 kelimelik kapak kancası (video dilinde)","title":"kısa başlık (video dilinde)","title_tr":"Türkçe karşılığı","first_line":"ilk konuşma cümlesi (video dilinde)","reveal":"merkezi sürpriz (Türkçe)","beats":["çizilebilir aksiyon 1","aksiyon 2","aksiyon 3"],"status":"belgelenmiş | tartışmalı | efsane | kurgu"}],"picks":[3,7],"pick_reason":"iki editör seçiminin görsel potansiyeli (Türkçe, 2-3 cümle)"}
Tam olarak 10 fikir ver.`;
}

function scriptsPrompt({ idea, revision }) {
  const head = revision
    ? `Kullanıcı senaryolarda şu değişikliği istiyor: "${revision}". Bölüm 3 kurallarını koruyarak iki senaryoyu yeniden yaz.`
    : `Kullanıcı ${idea} numaralı fikri seçti. Şimdi Bölüm 3'ü (NARRATION) uygula: iki tam senaryo yaz (A: sohbet havasında hikaye anlatımı, B: daha keskin, merak odaklı tempo).`;
  return `${head}
Seçilen hedef süreye uy (dakikada ~150 kelime, dile göre ayarla). Anlatım metninde sahne yönergesi, selamlama, "abone ol" yok; sayılar okunduğu gibi yazılsın.
Cevabı SADECE şu JSON olarak, tek bir \`\`\`json kod bloğunda ver:
{"title":"video başlığı (video dilinde)","scripts":{"A":{"text":"tam anlatım metni","words":0,"seconds":0},"B":{"text":"...","words":0,"seconds":0}},"recommended":"A","why":"neden bu sürüm daha iyi (Türkçe, 1-2 cümle)","visual_plan":"kısa görsel plan (Türkçe)","sources":"kaynak / doğruluk notları (Türkçe)"}`;
}

function htmlPrompt({ script, duration, timeline, format, withAudio }) {
  const f = fmtOf(format);
  const lines = timeline.map((p) => `[${p.start.toFixed(2)} – ${p.end.toFixed(2)}] ${p.text}`).join('\n');
  return `seslendirme
${withAudio ? 'Seslendirme kaydı bu mesaja eklendi (MP3). Kaydı dinle; ana saat odur. Ayrıca program sessizlik analiziyle tahmini cümle zamanlarını çıkardı (aşağıda); kaydı dinleyerek gerekirse düzelt.' : 'Kayıt bu sohbete yüklenemedi; kayıttan ses analiziyle tahmin edilmiş ZAMANLI DÖKÜM aşağıda, geçici ana zaman çizelgesi olarak kullan.'}
Kaydın gerçek süresi: ${duration.toFixed(2)} saniye. Çözünürlük: ${f.w}×${f.h}, 30 fps.

ONAYLI METİN:
${script}

ZAMANLI DÖKÜM:
${lines}

Şimdi Bölüm 4–9'u uygula ve tam, kesintisiz, tek dosyalık HTML uygulamasını FINAL OUTPUT OVERRIDE kuralına göre ver (tek \`\`\`html kod bloğu).

AVK ENTEGRASYON SÖZLEŞMESİ (zorunlu ek kurallar — program videoyu bu fonksiyonlarla kendisi render edecek):
1. window.DURATION = ${duration.toFixed(3)} (saniye) olarak tanımla; window.renderAt(t) verilen mutlak zamanın TAM karesini ana video canvas'ına SENKRON ve deterministik olarak çizsin (Promise döndürmesin, ses çalmasın).
2. window.AVK = { canvas: <ana video canvas'ı (${f.w}×${f.h})>, ready: <kaynaklar hazır olunca çözülen Promise>, renderBed: async () => <müzik + ses efektleri miksi, ANLATIM HARİÇ> } tanımla. renderBed OfflineAudioContext ile tüm süreyi (48000 Hz, stereo) render etsin ve { sampleRate, left: Float32Array, right: Float32Array } döndürsün. Müzik/efekt seviyeleri Bölüm 8'deki anlatıma göre seviyeleri izlesin (anlatım ayrıca eklenecek); tepe değer 0.5'i geçmesin.
3. Sayfa açılırken hiçbir ağ kaynağı yükleme (font, görsel, kütüphane yok); kullanıcı etkileşimi olmadan kare 0 çizilsin. Ses dosyası seçici ve MP4/HTML indirme düğmeleri kalabilir ama renderAt ve renderBed bunlara bağımlı olmasın.
4. Kod eksiksiz olmalı ve </html> ile bitmeli.

ÇİZİM TEMİZLİĞİ VE KOMPOZİSYON (zorunlu — önceki videolarda bu hatalar oldu):
5. Canvas'ta restore() mevcut yolu GERİ GETİRMEZ. Bir şekli doldurup clip() ile içine gölge çizdiysen, dış çizgiyi çizmeden önce şeklin yolunu YENİDEN oluştur (beginPath + aynı şekil) ya da Path2D nesnesi kullanıp stroke(path) de. Her şekle beginPath ile başla; artık kalan yol asla stroke/fill edilmesin. Kafaların, gövdelerin ve hayvanların etrafında fazladan halka, kaymış dış çizgi, kılavuz çizgi, IK/iskelet çizgisi veya hata ayıklama şekli OLMASIN.
6. Her karakter tek parça ve TAM OPAK çizilsin (globalAlpha'yı karakter çizerken 1 yap, sonra geri al). Bir çöp adam ile bir hayvan/karakter asla iç içe geçmesin: karakterler arasında en az bir kafa genişliği boşluk bırak; yalnızca el sıkışma, taşıma gibi temas aksiyonlarında eller değsin. Hayvanlar insan kuklasının üstüne bindirilmiş kostüm değil, kendi türüne özgü ayrı bir gövde olsun.
7. Tabela, damga, yazı, balon ve belge hiçbir karakterin yüzünü veya gövdesini örtmesin; boş alana yerleştir. Işık hüzmesi/parıltı çizgileri karakterin üstünden geçmesin (karakterin arkasında kalsın).
8. Ekranın altına anlatımın tam altyazısını YAZMA (Bölüm 6: istenmedikçe altyazı yok); yalnızca kısa, vurgulu pop yazılar, etiketler ve sayılar kullan.
9. Çizim sırası (arka → ön) tutarlı olsun: arka plan, uzak dekor, karakterlerin gölgesi, karakterler (arkadaki önce), ön plan nesneleri, yazılar.
10. HIZ: renderAt(t) her t için SABİT ve kısa sürede çalışsın (hedef kare başına 60 ms altı), videonun sonunda da başındaki kadar hızlı olsun. 0'dan t'ye adım adım simülasyon, geçmiş kareleri tekrar hesaplayan döngü veya durum biriktirme YOK: her nesnenin konumu doğrudan t'den (ve seed'li rastgelelikten) hesaplansın. Video uzun olabilir (${Math.round(duration)} sn = ${Math.ceil(duration * 30)} kare).`;
}

// Kalite kontrolü için örnek zamanlar: her cümlenin ortası (en fazla 8 kare).
function qaTimes(timeline, duration) {
  let ts = timeline.map((p) => (p.start + p.end) / 2);
  if (ts.length < 8) { const extra = []; for (let i = 0; i < 8 - ts.length; i++) extra.push(((i + 0.5) / (8 - ts.length)) * duration); ts = ts.concat(extra); }
  ts.sort((a, b) => a - b);
  if (ts.length > 8) ts = Array.from({ length: 8 }, (_, i) => ts[Math.round((i * (ts.length - 1)) / 7)]);
  return ts.map((t) => Math.min(Math.max(0.2, t), duration - 0.2));
}

const qaPrompt = (times) => `Ekteki görsel, oluşturduğun animasyonun program tarafından render edilmiş videosundan 8 karedir (soldan sağa, yukarıdan aşağıya; zamanlar: ${times.map((t, i) => `${i + 1}) ${t.toFixed(1)} sn`).join(', ')}).
Kareleri dikkatle incele ve SADECE ciddi görsel kusurları listele: karakterlerin etrafında fazladan halka/çizgi, iç içe geçmiş veya birbirine karışmış karakterler, yarı saydam karakter, yüzü örten yazı/tabela/damga, kesilmiş yüz, boş/siyah kare, okunmayan yazı, anlatımla ilgisiz sahne.
Cevabı SADECE JSON olarak, tek \`\`\`json kod bloğunda ver: {"ok": true|false, "issues": [{"frame": 1, "time": 0.0, "problem": "kusur (Türkçe)", "fix": "kodda ne değişmeli"}]}
Kusur yoksa {"ok": true, "issues": []} yaz.`;

const qaFixPrompt = (issues) => `Bu kusurları düzelt:
${issues.slice(0, 12).map((i, k) => `${k + 1}. [${i.time != null ? Number(i.time).toFixed(1) + ' sn' : 'kare ' + (i.frame || '?')}] ${i.problem}${i.fix ? ' → ' + i.fix : ''}`).join('\n')}
Diğer her şeyi (zamanlama, sahneler, ses, AVK ENTEGRASYON SÖZLEŞMESİ ve çizim kuralları 5-9) aynen koru. TAM HTML belgesini tek \`\`\`html kod bloğunda ver.`;

const fixPrompt = (errs) => `Program HTML'i açtığında şu hatalar oluştu:
${errs.slice(0, 8).join('\n').slice(0, 3000)}
Hataları düzelt ve AVK ENTEGRASYON SÖZLEŞMESİ'ne uyan TAM HTML belgesini yine tek \`\`\`html kod bloğu içinde ver.`;

const continuePrompt = 'Cevabın yarıda kesildi (</html> yok). Aynı uygulamayı daha kısa ve sıkı kodla, eksiksiz olarak yeniden yaz; tek ```html kod bloğu, </html> ile bitsin.';

// ---------- ses ----------
async function toMp3(file, out) { await ff(['-i', file, '-ac', '1', '-b:a', '96k', out]); return out; }

// Videodan verilen zamanlardaki kareleri 4x2 tek görselde birleştirir (Gemini'ye kalite kontrolü için).
async function contactSheet(video, times, out, format) {
  const w = format === 'shorts' ? 270 : 480;
  const ins = times.flatMap((t) => ['-ss', t.toFixed(2), '-i', video]);
  const sc = times.map((_, i) => `[${i}:v]scale=${w}:-2,setsar=1,pad=iw+8:ih+8:4:4:white[v${i}]`).join(';');
  await ff([...ins, '-filter_complex', `${sc};${times.map((_, i) => `[v${i}]`).join('')}xstack=inputs=${times.length}:layout=${times.map((_, i) => `${(i % 4) ? Array.from({ length: i % 4 }, () => 'w0').join('+') : '0'}_${i >= 4 ? 'h0' : '0'}`).join('|')}[o]`, '-map', '[o]', '-frames:v', '1', '-q:v', '3', out]);
  return out;
}
async function probeDuration(file) {
  const out = await ff(['-i', file, '-f', 'null', '-']).catch((e) => String(e.message));
  const m = [...String(out).matchAll(/time=(\d+):(\d+):([\d.]+)/g)].pop();
  if (m) return +m[1] * 3600 + +m[2] * 60 + +m[3];
  const d = String(out).match(/Duration: (\d+):(\d+):([\d.]+)/);
  if (d) return +d[1] * 3600 + +d[2] * 60 + +d[3];
  throw new Error('Ses dosyasının süresi okunamadı. Geçerli bir MP3/WAV/M4A seçin.');
}

// Bir veya birden çok ses dosyasını (sırayla, boşluk eklemeden) tek 48 kHz stereo WAV yapar.
async function prepareNarration(files, outFile) {
  const ins = files.flatMap((f) => ['-i', f]);
  const filt = files.map((_, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo[a${i}]`).join(';') + ';' + files.map((_, i) => `[a${i}]`).join('') + `concat=n=${files.length}:v=0:a=1[out]`;
  await ff([...ins, '-filter_complex', filt, '-map', '[out]', '-c:a', 'pcm_s16le', outFile]);
  const duration = await probeDuration(outFile);
  if (duration < 1) throw new Error('Ses kaydı çok kısa ya da bozuk.');
  return { file: outFile, duration };
}

async function silences(file) {
  const out = await ff(['-i', file, '-af', 'silencedetect=n=-35dB:d=0.18', '-f', 'null', '-']);
  const res = [];
  let s = null;
  for (const line of out.split('\n')) {
    const a = line.match(/silence_start: ([\d.]+)/); if (a) s = +a[1];
    const b = line.match(/silence_end: ([\d.]+)/); if (b && s != null) { res.push([s, +b[1]]); s = null; }
  }
  return res;
}

// Metni cümlelere böler, cümle zamanlarını sessizlik analizinden tahmin eder (ölçülmüş kelime zamanı DEĞİL).
async function align(script, file, duration) {
  const sents = script.replace(/\s+/g, ' ').trim().split(/(?<=[.!?…:;])\s+/).filter((x) => x.trim());
  const sil = (await silences(file)).filter(([a, b]) => b > a);
  // Konuşma aralıkları
  const speech = [];
  let t = 0;
  for (const [a, b] of sil) { if (a > t + 0.05) speech.push([t, a]); t = Math.max(t, b); }
  if (duration > t + 0.05) speech.push([t, duration]);
  if (!speech.length) speech.push([0, duration]);
  const total = speech.reduce((x, [a, b]) => x + (b - a), 0);
  const toReal = (st) => { let acc = 0; for (const [a, b] of speech) { if (acc + (b - a) >= st) return a + (st - acc); acc += b - a; } return duration; };
  const w = sents.map((s) => Math.max(1, s.replace(/[^\p{L}\p{N}]/gu, '').length));
  const W = w.reduce((a, b) => a + b, 0);
  const mids = sil.map(([a, b]) => (a + b) / 2);
  let cum = 0, prev = 0;
  const res = sents.map((text, i) => {
    cum += w[i];
    let end = i === sents.length - 1 ? duration : toReal((cum / W) * total);
    if (i < sents.length - 1) {
      // en yakın duraklamaya yasla
      let best = null;
      for (const m of mids) if (m > prev + 0.3 && Math.abs(m - end) < 0.9 && (best == null || Math.abs(m - end) < Math.abs(best - end))) best = m;
      if (best != null) end = best;
    }
    const start = i === 0 ? 0 : prev;
    prev = end;
    return { start: Math.round(start * 100) / 100, end: Math.round(end * 100) / 100, text };
  });
  return res;
}

// Çizim korumasını HTML'in en başına ekler (bkz. assets/canvas-guard.js).
function withGuard(html) {
  if (html.includes('__avkGuard')) return html;
  const g = '<script>' + fs.readFileSync(path.join(__dirname, '..', 'assets', 'canvas-guard.js'), 'utf8') + '</script>';
  const m = html.match(/<head[^>]*>/i);
  if (m) return html.replace(m[0], m[0] + g);
  const h = html.match(/<html[^>]*>/i);
  if (h) return html.replace(h[0], h[0] + g);
  return g + html;
}

// ---------- render (gizli pencere + ffmpeg) ----------
async function loadAnim(htmlFile, { w, h, log }) {
  const { BrowserWindow } = require('electron');
  const win = new BrowserWindow({
    show: false, width: Math.min(w, 1280), height: Math.min(h, 1280), paintWhenInitiallyHidden: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, offscreen: false }
  });
  const errs = [];
  win.webContents.on('console-message', (...a) => {
    const ev = a[0];
    const level = ev && ev.level !== undefined ? ev.level : a[1];
    const message = ev && ev.message !== undefined ? ev.message : a[2];
    if (level === 3 || level === 'error') errs.push(String(message).slice(0, 400));
  });
  win.webContents.on('render-process-gone', () => errs.push('Sayfa çöktü.'));
  await win.loadFile(htmlFile).catch((e) => errs.push('Yükleme: ' + e.message));
  const probe = await win.webContents.executeJavaScript(`(async () => {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    for (let i = 0; i < 100 && !(window.renderAt && window.DURATION); i++) await wait(200);
    if (!window.renderAt) return { ok: false, why: 'window.renderAt tanımlı değil' };
    try { if (window.AVK && window.AVK.ready) await Promise.race([window.AVK.ready, wait(20000)]); } catch (e) { return { ok: false, why: 'AVK.ready hata: ' + e.message }; }
    const cs = [...document.querySelectorAll('canvas')];
    const c = (window.AVK && window.AVK.canvas) || cs.sort((a, b) => b.width * b.height - a.width * a.height)[0];
    if (!c) return { ok: false, why: 'canvas bulunamadı' };
    window.__avkC = c;
    try { window.renderAt(0); window.renderAt(Math.min(1, window.DURATION / 2)); window.renderAt(0); } catch (e) { return { ok: false, why: 'renderAt hata: ' + (e && e.stack || e).toString().slice(0, 500) }; }
    return { ok: true, w: c.width, h: c.height, duration: +window.DURATION, bed: !!(window.AVK && window.AVK.renderBed) };
  })()`).catch((e) => ({ ok: false, why: 'Çalıştırma hatası: ' + e.message }));
  if (!probe.ok) { errs.unshift(probe.why); win.destroy(); return { ok: false, errs }; }
  log && log(`Animasyon yüklendi: ${probe.w}×${probe.h}, ${probe.duration.toFixed(1)} sn`);
  return { ok: true, win, probe, errs };
}

// Karenin tek renk olup olmadığını (boş/siyah) kontrol eder.
async function sampleCheck(win, duration) {
  const ts = [0.1, duration * 0.33, duration * 0.66, Math.max(0, duration - 0.2)];
  return win.webContents.executeJavaScript(`(() => { const c = window.__avkC; const out = [];
    const s = document.createElement('canvas'); s.width = 32; s.height = 32; const x = s.getContext('2d');
    const ms = [];
    for (const t of ${JSON.stringify(ts)}) { const a = performance.now(); try { window.renderAt(t); window.renderAt(t + 1 / 30); } catch (e) { return { err: String(e) }; } ms.push((performance.now() - a) / 2);
      x.drawImage(c, 0, 0, 32, 32); const d = x.getImageData(0, 0, 32, 32).data; let mn = 255, mx = 0;
      for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; mn = Math.min(mn, v); mx = Math.max(mx, v); } out.push(mx - mn); }
    return { spread: out, ms }; })()`);
}

async function renderMp4({ htmlFile, narration, duration, outFile, format, log = () => {}, progress = () => {}, cancelled = () => false }) {
  const f = fmtOf(format);
  const dir = path.dirname(outFile);
  const L = await loadAnim(htmlFile, { w: f.w, h: f.h, log });
  if (!L.ok) { const e = new Error('Animasyon açılamadı: ' + L.errs[0]); e.code = 'ANIM_LOAD'; e.errs = L.errs; throw e; }
  const { win, probe } = L;
  try {
    const chk = await Promise.race([sampleCheck(win, duration).catch(() => null), new Promise((r) => setTimeout(() => r({ err: 'renderAt 90 saniyede 8 kare çizemedi (sonsuz döngü ya da aşırı yavaş kod). renderAt her t için hızlı ve sabit sürede çalışsın.' }), 90000))]);
    if (chk && chk.err) { const e = new Error('Animasyon hatası: ' + chk.err); e.code = 'ANIM_LOAD'; e.errs = [chk.err, ...L.errs]; throw e; }
    if (chk && chk.ms) {
      const [m0, , , mEnd] = chk.ms;
      log(`Kare çizim süresi: başta ${m0.toFixed(0)} ms, sonda ${mEnd.toFixed(0)} ms`);
      // Uzun videoda kare süresi zamanla büyüyorsa (her karede 0'dan t'ye simülasyon) render saatler sürer.
      if (mEnd > 250 && mEnd > m0 * 4) { const e = new Error('Animasyon çok yavaş çiziliyor.'); e.code = 'ANIM_LOAD'; e.errs = [`renderAt(t) zamanla yavaşlıyor: t=0'da kare başına ${m0.toFixed(0)} ms, videonun sonunda ${mEnd.toFixed(0)} ms. renderAt her karede 0'dan t'ye kadar simülasyon/döngü çalıştırıyor olmalı. renderAt(t) her zaman için SABİT sürede çalışsın: geçmiş kareleri yeniden hesaplama, konumları doğrudan t'nin fonksiyonu olarak hesapla (seed'li rastgelelik, önceden hesaplanmış tablolar).`, ...L.errs]; throw e; }
      if (Math.max(...chk.ms) > 700) { const e = new Error('Animasyon çok yavaş çiziliyor.'); e.code = 'ANIM_LOAD'; e.errs = [`renderAt(t) çok yavaş: kare başına en fazla ${Math.max(...chk.ms).toFixed(0)} ms (hedef 60 ms altı). Statik katmanları bir kez offscreen canvas'a önbelleğe al, her karede pahalı filtre/blur/gradient yeniden oluşturma.`, ...L.errs]; throw e; }
    }
    if (chk && chk.spread && chk.spread.every((v) => v < 6)) { const e = new Error('Animasyon boş kare üretiyor.'); e.code = 'ANIM_LOAD'; e.errs = ['renderAt canvas üzerine hiçbir şey çizmiyor (tüm kareler tek renk).', ...L.errs]; throw e; }

    // 1) Müzik + efekt (isteğe bağlı)
    let bed = null;
    if (probe.bed) {
      log('Müzik ve ses efektleri hazırlanıyor...');
      const wav = await win.webContents.executeJavaScript(`(async () => { try {
        const r = await Promise.race([window.AVK.renderBed(), new Promise((_, j) => setTimeout(() => j(new Error('zaman aşımı')), 180000))]);
        if (!r || !r.left) return null; const L = r.left, R = r.right || r.left, n = L.length, sr = r.sampleRate || 48000;
        const buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf); const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
        ws(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); ws(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
        v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, n * 4, true);
        for (let i = 0, o = 44; i < n; i++, o += 4) { v.setInt16(o, Math.max(-1, Math.min(1, L[i] || 0)) * 32767, true); v.setInt16(o + 2, Math.max(-1, Math.min(1, R[i] || 0)) * 32767, true); }
        return new Uint8Array(buf); } catch (e) { return 'ERR ' + e.message; } })()`).catch(() => null);
      if (wav && typeof wav !== 'string' && wav.length > 1000) { bed = path.join(dir, 'muzik-efekt.wav'); fs.writeFileSync(bed, Buffer.from(wav)); }
      else log('Müzik/efekt üretilemedi; video yalnızca anlatımla hazırlanacak.');
    }

    // 2) Kareler → ffmpeg
    const total = Math.ceil(duration * 30);
    const tmpVideo = path.join(dir, 'video-sessiz.mp4');
    log(`${total} kare çiziliyor...`);
    let enc;
    const done = new Promise((resolve, reject) => {
      enc = spawn(ffmpegPath(), ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-',
        '-vf', `scale=${f.w}:${f.h}:force_original_aspect_ratio=decrease,pad=${f.w}:${f.h}:(ow-iw)/2:(oh-ih)/2,format=yuv420p`,
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-r', '30', tmpVideo]);
      let err = '';
      enc.stderr.on('data', (d) => (err += d));
      enc.on('error', reject);
      enc.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg hata: ' + err.slice(-400)))));
    });
    const write = (buf) => new Promise((res) => { if (enc.stdin.write(buf)) res(); else enc.stdin.once('drain', res); });
    const B = 8;
    const t0 = Date.now();
    for (let i = 0; i < total; i += B) {
      if (cancelled()) { enc.stdin.destroy(); enc.kill(); const e = new Error('Durduruldu.'); e.code = 'CANCELLED'; throw e; }
      const n = Math.min(B, total - i);
      const frames = await Promise.race([
        win.webContents.executeJavaScript(`(async () => { const out = []; const c = window.__avkC;
        for (let k = 0; k < ${n}; k++) { window.renderAt(${i} / 30 + k / 30);
          const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)); out.push(new Uint8Array(await b.arrayBuffer())); }
        return out; })()`),
        new Promise((_, j) => setTimeout(() => j(Object.assign(new Error('Animasyon ' + (i / 30).toFixed(1) + '. saniyede takıldı.'), { code: 'ANIM_LOAD', errs: [`renderAt(t) t≈${(i / 30).toFixed(1)} sn civarında 2 dakikada ${n} kare çizemedi (sonsuz döngü ya da aşırı yavaş kod). Bu zaman aralığındaki çizimi düzelt; renderAt her t için hızlı ve sabit sürede çalışsın.`] })), 120000))
      ]).catch((e) => { done.catch(() => {}); try { enc.stdin.destroy(); enc.kill(); } catch (_) { /* sessiz */ } throw e; });
      for (const fr of frames) await write(Buffer.from(fr));
      if (i % 90 < B) {
        const pct = (i + n) / total;
        const left = pct > 0.02 ? Math.round(((Date.now() - t0) / pct) * (1 - pct) / 1000) : null;
        progress({ pct, label: `Kare ${i + n}/${total}${left != null ? ` · kalan ~${left < 60 ? left + ' sn' : Math.round(left / 60) + ' dk'}` : ''}` });
      }
    }
    enc.stdin.end();
    await done;

    // 3) Ses birleştirme
    log('Ses ve görüntü birleştiriliyor...');
    const ins = ['-i', tmpVideo, '-i', narration, ...(bed ? ['-i', bed] : [])];
    const filt = bed ? '[1:a][2:a]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.89[a]' : '[1:a]alimiter=limit=0.89[a]';
    await ff([...ins, '-filter_complex', filt, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', (total / 30).toFixed(3), '-movflags', '+faststart', outFile]);
    try { fs.unlinkSync(tmpVideo); } catch (_) { /* sessiz */ }
    return outFile;
  } finally { if (!win.isDestroyed()) win.destroy(); }
}

// Seslendirmeden bitmiş MP4'e: Gemini kodlar (kayıt ekli) → render → hata düzeltme → görsel kalite kontrolü.
async function make({ script, narration, duration, format, dir, title, log = () => {}, cancelled = () => false, progress = () => {} }) {
  const aistudio = require('./aistudio');
  log('Ses kaydı analiz ediliyor (cümle zamanları)...');
  const timeline = await align(script, narration, duration);
  // Gemini kaydı dinleyebilsin diye küçük bir MP3 kopyası yüklenir (videodaki yöntem)
  const mp3 = await toMp3(narration, path.join(dir, 'anlatim-gemini.mp3')).catch(() => null);
  log(`${timeline.length} cümle zamanlandı. Gemini animasyonu kodluyor (5-15 dk sürebilir)...`);
  const opts = { log, cancelled, label: 'Gemini animasyonu kodluyor', timeout: 30 * 60 * 1000 };
  const getHtml = async (msg, files = []) => {
    let html = await aistudio.askHtml(msg, { ...opts, files });
    if (!html || !/<\/html>/i.test(html)) {
      log('Kod yarıda kesildi, Gemini\'den tamamı yeniden isteniyor...');
      html = await aistudio.askHtml(continuePrompt, opts);
    }
    if (!html || !/<\/html>/i.test(html)) throw new Error('Gemini tam animasyon kodunu veremedi. "Animasyonu yap" ile tekrar deneyin.');
    return withGuard(html);
  };
  const safeTitle = (title || 'Animasyon').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60) || 'Animasyon';
  const out = path.join(dir, `${safeTitle}.mp4`);
  let n = 0;
  // Kodu çalıştırır; açılış hatası olursa Gemini'ye en fazla 2 kez düzelttirir.
  const build = async (html, file) => {
    for (let attempt = 0; ; attempt++) {
      const htmlFile = path.join(dir, `animasyon-${++n}.html`);
      fs.writeFileSync(htmlFile, html);
      try {
        await renderMp4({ htmlFile, narration, duration, outFile: file, format, log, cancelled, progress });
        return html;
      } catch (e) {
        if (e.code !== 'ANIM_LOAD' || attempt >= 2) throw e;
        log(`Animasyonda hata bulundu (${(e.errs && e.errs[0] || e.message).slice(0, 120)}). Gemini düzeltiyor (${attempt + 1}/2)...`);
        html = await getHtml(fixPrompt(e.errs || [e.message]));
      }
    }
  };
  let html = await getHtml(htmlPrompt({ script, duration, timeline, format, withAudio: !!mp3 }), mp3 ? [mp3] : []);
  html = await build(html, out);

  // Görsel kalite kontrolü: bitmiş videodan kareler Gemini'ye gösterilir, ciddi kusur varsa bir kez düzelttirilir.
  try {
    const times = qaTimes(timeline, duration);
    const sheet = await contactSheet(out, times, path.join(dir, 'kontrol-kareleri.jpg'), format);
    log('Kalite kontrolü: kareler Gemini\'ye gösteriliyor...');
    const qa = await aistudio.askJson(qaPrompt(times), { log, cancelled, label: 'Gemini kareleri kontrol ediyor', timeout: 8 * 60 * 1000, files: [sheet] });
    const issues = (qa && Array.isArray(qa.issues) ? qa.issues : []).filter((i) => i && i.problem);
    if (qa && qa.ok === false && issues.length) {
      log(`Gemini ${issues.length} görsel kusur buldu, düzeltiyor...`);
      const fixed = path.join(dir, `${safeTitle}-duzeltilmis.mp4`);
      const h2 = await getHtml(qaFixPrompt(issues));
      await build(h2, fixed);
      fs.renameSync(out, path.join(dir, `${safeTitle}-ilk-surum.mp4`));
      fs.renameSync(fixed, out);
    } else log('Kalite kontrolü: ciddi kusur bulunmadı.');
  } catch (e) {
    if (e.code === 'CANCELLED') throw e;
    log('Kalite kontrolü atlandı (' + String(e.message).slice(0, 100) + '); ilk video kullanılıyor.');
  }
  return { final: out, title: safeTitle };

}

module.exports = { make, toMp3, contactSheet, qaTimes, qaPrompt, qaFixPrompt, withGuard, CONCEPTS, LANGS, fmtOf, ideasPrompt, scriptsPrompt, htmlPrompt, fixPrompt, continuePrompt, prepareNarration, align, renderMp4, probeDuration };
