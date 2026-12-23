// "Video Oluşturma" bölümü ve "Sıfırdan Video" sihirbazı. Metinler "siz" diliyle.
'use strict';

const CAMERA_CHOICES = [
  ['', 'Yapay zeka seçsin'], ['dollyIn', 'Yaklaşma'], ['dollyOut', 'Uzaklaşma'], ['static', 'Sabit'], ['handheld', 'Elde kamera'],
  ['orbit', 'Etrafında dönüş'], ['tracking', 'Takip'], ['craneUp', 'Yukarı yükselme'], ['truck', 'Yana kayma'], ['tilt', 'Yukarı bakış'], ['drone', 'Drone']
];
const cameraPicker = (form, key = 'camera') => h('div', {}, h('label', { class: 'f' }, 'Kamera hareketi'),
  chips(CAMERA_CHOICES.map(([v, t]) => ({ v, t })), () => form[key] || '', (v) => { form[key] = v; }),
  h('div', { class: 'hint' }, 'Emin değilseniz "Yapay zeka seçsin" bırakın.'));

const CREDIT_TIPS = [
  'Önce planı okuyun; cümleyi ve sahneyi ücretsizken düzeltin.',
  'Görseller kredi harcamaz. Beğenmediğiniz kareyi video yapmadan önce yenileyin.',
  'Birden fazla klipte önce "1 klip dene" düğmesini kullanın.',
  'Her klipte tek mekan, en fazla iki basit hareket, kısa cümle.',
  'Flow\'da video oluşup programa inmediyse yeniden üretmeyin: indirip programa ekleyin.'
];

const seriesList = (list, box, redraw) => list.map((d) => h('div', { class: 'card row', style: 'justify-content:space-between;margin-bottom:10px' },
  h('div', {}, h('h3', { style: 'margin:0' }, (d.state.story || d.state.title || 'Film').slice(0, 70)),
    h('div', { class: 'muted small' }, `${d.state.allClips.length} bölüm · ${new Date(d.date).toLocaleString('tr-TR')}`)),
  h('div', { class: 'row' },
    h('button', { class: 'btn small', onclick: () => resumeDraft(d) }, 'Yeni bölüm çek'),
    h('button', { class: 'btn ghost small', onclick: async () => {
      if (!(await confirmBox({ title: 'Listeden kaldır', text: 'Bu seri listeden kaldırılacak. Videolarınız bilgisayarınızda ve Videolarım\'da kalır.', ok: 'Kaldır' }))) return;
      await call('draft.clear', { dir: d.dir }); redraw();
    } }, 'Kaldır'))));
const isSeries = (d) => d.state.id === 'cine' && d.state.allClips && d.state.allClips.length && !d.state.review;

async function drawSeries(box) {
  const list = (await call('draft.list')).filter(isSeries);
  box.replaceChildren(...(list.length ? [h('div', { class: 'section-head' }, h('h2', {}, 'Devam serileriniz'))] : []), ...seriesList(list, box, () => drawSeries(box)));
}

function viewVideo() {
  W = null;
  const series = h('div'), drafts = h('div');
  drawSeries(series).catch(() => {});
  drawDrafts(drafts).catch(() => {});
  const card = (id, ico, img, title, text, tag) => h('button', { class: 'tool', onclick: () => startMode(id) },
    h('div', { class: 'thumb' }, h('img', { src: art(img), alt: '' }), tag ? h('span', { class: 'tag' }, tag) : null),
    h('div', { class: 'info' }, svg(ICONS[ico], 'ico'), h('div', {}, h('b', {}, title), h('small', {}, text))));
  mount(topbar(null, 'video'), h('div', { class: 'wrap' },
    h('section', { class: 'studio-hero' },
      h('h1', {}, 'Fikrinizden ', h('span', { class: 'grad' }, 'bitmiş videoya.')),
      h('p', {}, 'İlk videonuzsa "Sıfırdan Video" ile başlayın: program sizi adım adım yönlendirir, krediniz ancak siz onaylayınca harcanır.'),
      h('button', { class: 'btn', onclick: () => startMode('zero') }, svg(ICONS.spark), 'Sıfırdan video yap')),
    h('h4', {}, 'Ne tür bir video?'),
    h('div', { class: 'tool-grid video-grid' },
      card('zero', 'spark', 'img-scene', 'Sıfırdan Video', 'Fikirden filme rehberli yol: plan, kareler, video.', 'Yeni başlayanlar'),
      card('cine', 'cine', 'cine', 'Sinematik Film', 'Karakter, storyboard, 15 sn sahne ve devam serisi.', 'Seri'),
      card('ugc', 'ugc', 'ugc', 'UGC Video', 'Türkçe konuşan gerçekçi karakter, isterseniz ürünüyle.'),
      card('product', 'product', 'product', 'Ürün Tanıtımı', 'Ürün fotoğrafından reklam videosu.'),
      card('history', 'history', 'history', 'Zaman Yolculuğu', 'Kendinizi tarihin içinde anlatın.'),
      card('anim', 'anim', 'anim', 'Animasyon', 'Gemini ile çizgi animasyon. Flow kredisi harcamaz.', 'Kredisiz')),
    h('div', { class: 'card', style: 'margin-top:18px' }, h('h3', { style: 'margin-top:0' }, 'Kredinizi koruyan 5 kural'),
      h('ol', { class: 'tips' }, CREDIT_TIPS.map((t) => h('li', {}, t)))),
    series, drafts));
}

// ---------- Sıfırdan video ----------
const ZERO_STEPS = ['Fikir', 'Karakter', 'Plan', 'Kareler', 'Video'];
const PURPOSES = ['Tanıtım / reklam', 'Bilgi verme', 'Kısa hikaye', 'Eğlenceli sosyal medya'];

function wZero(resume) {
  const Z = W.zero = W.zero || { idea: '', purpose: PURPOSES[0], count: 2, who: 'char', speech: 'talk', camera: '', plan: null, frames: [] };
  const steps = ZERO_STEPS;
  const bad = (err, m) => err.replaceChildren(h('div', { class: 'err-box' }, m));

  // 1) Fikir
  const step1 = () => {
    W.nav[0] = step1;
    const err = h('div');
    const idea = h('textarea', { placeholder: 'Videonuz ne anlatacak? Bir iki cümle yeter.\nÖrn: El yapımı sabunlarımı tanıtan sıcak, samimi bir video.' });
    idea.value = Z.idea;
    idea.addEventListener('input', () => { Z.idea = idea.value; });
    const note = h('input', { type: 'text', placeholder: 'Ürün nedir? (örn: lavantalı el yapımı sabun)' });
    note.value = W.note || '';
    const pick = (label, opts, key) => h('div', {}, h('label', { class: 'f' }, label), chips(opts.map(([v, t]) => ({ v, t })), () => Z[key], (v) => { Z[key] = v; }));
    wFrame('Sıfırdan Video', steps, 0, h('div', { class: 'card stack' },
      h('h2', {}, 'Fikrinizi anlatın'), idea,
      pick('Amaç', PURPOSES.map((p) => [p, p]), 'purpose'),
      pick('Videoda kim var?', [['char', 'Bir karakter (ben ya da kurgu)'], ['none', 'Karakter yok (ürün, mekan, manzara)']], 'who'),
      pick('Konuşma', [['talk', 'Karakter konuşsun'], ['voice', 'Dış ses anlatsın'], ['none', 'Konuşma yok']], 'speech'),
      h('div', {}, pick('Uzunluk', [[1, '8 sn'], [2, '16 sn'], [3, '24 sn'], [4, '32 sn'], [6, '48 sn']], 'count'), h('div', { class: 'hint' }, 'İlk denemede 8 ya da 16 sn önerilir. Her 8 sn yaklaşık 24 Flow kredisidir.')),
      aspectPicker(), cameraPicker(Z),
      h('div', {}, h('label', { class: 'f' }, 'Ürün görünecekse fotoğrafı (isteğe bağlı)'), fileDrop({ files: W.files.product }), h('div', { style: 'margin-top:10px' }, note)),
      h('button', { class: 'btn', onclick: async () => {
        Z.idea = idea.value.trim(); W.note = note.value.trim();
        if (Z.idea.length < 10) return bad(err, 'Fikrinizi biraz daha anlatın.');
        if (Z.who === 'none' && Z.speech === 'talk') return bad(err, 'Karakter yoksa konuşma için "Dış ses" ya da "Konuşma yok" seçin.');
        W.title = Z.idea.slice(0, 40); W.review = null; Z.plan = null; Z.frames = [];
        await checkpoint();
        Z.who === 'char' ? step2() : step3();
      } }, 'Devam'), err));
  };

  // 2) Karakter
  const step2 = () => characterStep({ title: 'Sıfırdan Video', hint: 'Net, yüzü açık bir görsel en iyi sonucu verir.', names: steps, step: 1, noAspect: true, noAvatar: true, next: step3 });

  // 3) Plan (ücretsiz)
  const writePlan = async (err, revision) => {
    const r = await safe(() => job(revision ? 'Plan güncelleniyor' : 'Video planlanıyor', () => call('chat.json', {
      template: 'zeroPlan',
      params: { idea: Z.idea, purpose: Z.purpose, count: Z.count, aspect: W.aspect, hasCharacter: Z.who === 'char', characterDesc: W.charDesc, hasProduct: !!W.files.product.length, productNote: W.note, speech: Z.speech, camera: Z.camera, revision, previous: revision ? Z.plan : null },
      files: [...(Z.who === 'char' ? [W.kit] : []), ...W.files.product.map((f) => f.path)]
    }), { hint: 'Yapay zeka sahne sahne planlıyor. Bu adım kredi harcamaz.' }), err);
    if (!r) return;
    Z.plan = { title: r.title, scenes: r.scenes.slice(0, Z.count) }; Z.frames = []; W.title = r.title || W.title;
    await checkpoint(); step3();
  };
  const step3 = () => {
    W.nav[2] = step3;
    const err = h('div');
    if (!Z.plan) {
      return wFrame('Sıfırdan Video', steps, 2, h('div', { class: 'card stack' }, h('h2', {}, 'Sahne planı'),
        h('p', { class: 'sub', style: 'margin:0' }, `${Z.count} sahnelik (${Z.count * 8} sn) bir plan hazırlanacak. Planı okuyup onaylamadan hiçbir şey üretilmez.`),
        h('button', { class: 'btn', onclick: () => writePlan(err) }, 'Planı hazırla'), err));
    }
    const rev = h('input', { type: 'text', placeholder: 'Değişiklik isteyin (örn: ilk sahne daha çarpıcı olsun)' });
    wFrame('Sıfırdan Video', steps, 2, h('div', { class: 'card stack' },
      h('h2', {}, Z.plan.title || 'Sahne planı'),
      h('p', { class: 'sub', style: 'margin:0' }, 'Konuşma cümlelerini buradan düzeltebilirsiniz. Kısa cümle en temiz sonucu verir.'),
      h('div', {}, Z.plan.scenes.map((s, i) => {
        const warn = h('div', { class: 'warn' });
        const check = () => { warn.textContent = CLIPS.tooLong(s) ? `Cümle uzun: en fazla ${CLIPS.maxWords(8)} kelime yazın, yoksa yarım kalabilir.` : ''; };
        const line = h('input', { type: 'text', onchange: () => { CLIPS.setLine(s, line.value); Z.frames[i] = Z.frames[i] || null; check(); checkpoint(); } });
        line.value = s.turkish_line || '';
        check();
        return h('div', { class: 'clip' }, h('span', { class: 'badge' }, `Sahne ${i + 1}`), h('b', {}, s.title || ''),
          h('div', { class: 'small', style: 'margin:6px 0' }, s.what || ''), Z.speech === 'none' ? null : line, warn);
      })),
      h('div', { class: 'row' }, rev, h('button', { class: 'btn ghost small', onclick: () => (rev.value.trim() ? writePlan(err, rev.value.trim()) : toast('Ne değişsin, yazın.')) }, 'Planı değiştir')),
      h('button', { class: 'btn', onclick: () => {
        const long = Z.plan.scenes.findIndex(CLIPS.tooLong);
        if (long >= 0) return bad(err, `Sahne ${long + 1} cümlesi çok uzun. Kısaltın.`);
        step4();
      } }, 'Planı onaylıyorum'), err));
  };

  // 4) Başlangıç kareleri (ücretsiz)
  const framePrompt = (s, change) => `${s.image_prompt}${Z.who === 'char' ? '\nThe person is the one in the attached character reference image: exact same face, hair and outfit. Output one single full-frame photo: never a reference sheet, split panels or a blurred face.' : ''}${W.files.product.length ? '\nKeep the product exactly as in the attached product photo (shape, color, label).' : ''}${change ? '\nRequested change (Turkish): ' + change : ''}\nNo text, captions, logos or watermarks.`;
  const makeFrame = async (i, change) => {
    const dir = await ensureDir(W.title || 'Video');
    Z.frames[i] = await call('flow.image', { prompt: framePrompt(Z.plan.scenes[i], change), files: [...(Z.who === 'char' ? [W.kit] : []), ...W.files.product.map((f) => f.path)], dir, name: `kare-${i + 1}-${Date.now().toString(36)}.png`, aspect: W.aspect });
    W.review = null; await checkpoint();
  };
  const step4 = async () => {
    W.nav[3] = step4;
    const err = h('div');
    const n = Z.plan.scenes.length;
    const missing = () => Z.plan.scenes.map((_, i) => i).filter((i) => !Z.frames[i]);
    const run = async (list, change) => {
      await safe(() => job('Kareler hazırlanıyor', async () => {
        for (const i of list) { setBusyStatus(`Kare ${i + 1} / ${n} üretiliyor (kredi harcamaz)...`); await makeFrame(i, change); }
      }, { stoppable: true }), err);
      const failed = err.firstChild;
      await step4();
      if (failed) $('.wrap .card').append(failed);
    };
    const urls = await Promise.all(Z.plan.scenes.map((_, i) => (Z.frames[i] ? call('files.dataUrl', { path: Z.frames[i] }) : null)));
    wFrame('Sıfırdan Video', steps, 3, h('div', { class: 'card stack' },
      h('h2', {}, 'Başlangıç kareleri'),
      h('p', { class: 'sub', style: 'margin:0' }, 'Video bu karelerden başlayacak. Yüz, el, ürün ve yazılar düzgün mü bakın. Kare yenilemek ücretsizdir, hatalı videoyu yenilemek kredi harcar.'),
      h('div', { class: 'frames' }, Z.plan.scenes.map((s, i) => {
        const change = h('input', { type: 'text', placeholder: 'Ne değişsin? (isteğe bağlı)' });
        return h('div', { class: 'frame' }, urls[i] ? h('img', { src: urls[i] }) : h('div', { class: 'empty' }, `Sahne ${i + 1}`),
          h('div', { class: 'small' }, h('b', {}, `${i + 1}. `), s.what || ''),
          Z.frames[i] ? [change, h('button', { class: 'btn ghost small', onclick: () => run([i], change.value.trim()) }, 'Bu kareyi yenile')] : null);
      })),
      missing().length
        ? h('button', { class: 'btn', onclick: () => run(missing()) }, `${missing().length} kareyi üret (ücretsiz)`)
        : h('button', { class: 'btn', onclick: step5 }, 'Kareler tamam, videoya geç'), err));
  };

  // 5) Video (kredi)
  const step5 = () => {
    const clips = (W.review && W.review.clips) || Z.plan.scenes.map((s, i) => ({ seconds: 8, turkish_line: s.turkish_line || '', prompt: s.prompt, frame: Z.frames[i] }));
    clipsReview({ title: 'Sıfırdan Video', names: steps, step: 4, clips, refs: [], chain: false, onDone: async (r) => { await finishDraft(); viewResult(r); } });
  };

  if (!resume) return step1();
  W.nav[0] = step1;
  if (Z.who === 'char') W.nav[1] = step2;
  if (W.review) { W.nav[2] = step3; W.nav[3] = step4; step5(); }
  else if (Z.plan && Z.frames.length) { W.nav[2] = step3; step4(); }
  else if (Z.plan) step3();
  else if (Z.who === 'char' && !W.kitDone) step2();
  else if (Z.idea) step3();
  else step1();
}
