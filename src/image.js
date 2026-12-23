/* Görsel stüdyosu ekranları. app.js'teki yardımcıları kullanır. */
'use strict';

const fileUrl = (p) => 'file://' + encodeURI(p).replace(/#/g, '%23').replace(/\?/g, '%3F');

// badge: karttaki küçük etiket; need: en az kaç referans
const TOOLS = [
  { id: 'create', ico: 'spark', t: 'Sıfırdan görsel', d: 'Hayalinizi yazın, fotoğraf gibi gerçek olsun.', art: 'img-create', badge: 'Başlangıç' },
  { id: 'kit', ico: 'kit', t: 'Karakter kiti', d: 'Yakın plan, önden ve arkadan boy tek sayfada: karakteriniz hiç değişmesin.', art: 'img-kit', badge: 'Popüler' },
  { id: 'character', ico: 'userPlus', t: 'Yeni karakter', d: 'Referans fotoğraftan ilham alan bambaşka bir karakter.', art: 'img-character' },
  { id: 'scene', ico: 'scene', t: 'Karakterle sahne', d: 'Kitinizdeki kişiyi istediğiniz yere götürün.', art: 'img-scene' },
  { id: 'product', ico: 'product', t: 'Ürün görseli', d: 'Ürün fotoğrafınız stüdyo reklamına dönüşsün.', art: 'img-product', badge: 'Reklam' },
  { id: 'edit', ico: 'edit', t: 'Görseli düzenle', d: 'Arka plan, kıyafet, poz, ışık: yazın, değişsin.', art: 'img-edit' },
  { id: 'upscale', ico: 'upscale', t: '4K büyüt', d: 'Detayları yenileyin, 4096 piksele çıkarın.', art: 'img-upscale' },
  { id: 'angles', ico: 'camera', t: 'Kamera açıları', d: 'Aynı sahneyi 12 farklı açıdan çekin.', art: 'img-angles' },
  { id: 'swap', ico: 'swap', t: 'Gerçek fotoğrafa yerleştir', d: 'En yüksek gerçekçilik: gerçek kareye karakterinizi koyun.', art: 'img-swap' },
  { id: 'merge', ico: 'layers', t: 'Referansları birleştir', d: 'Kişi, kıyafet, mekan: birkaç görselden tek kare.', art: 'img-merge' }
];
const toolOf = (id) => TOOLS.find((t) => t.id === id);

const ANGLE_CHOICES = [['genis', 'Geniş çekim'], ['boy', 'Tam boy'], ['orta', 'Orta çekim'], ['yakin', 'Yakın çekim'], ['detay', 'Aşırı yakın'], ['omuz', 'Omuz üstü'], ['alt', 'Alçak açı'], ['ust', 'Yüksek açı'], ['pov', 'Bakış açısı (POV)'], ['tepe', 'Tepeden'], ['yan', 'Profil'], ['cerceve', 'Çerçeveli']];
const PRODUCT_STYLES = [
  ['Beyaz stüdyo', 'clean seamless white studio, soft box lighting, subtle shadow, e-commerce hero shot'],
  ['Lüks', 'luxury dark marble surface, moody rim light, elegant reflections, premium advertising'],
  ['Doğal yaşam', 'warm lived-in home setting, soft morning window light, natural props'],
  ['Açık hava', 'outdoor on natural stone, golden hour sunlight, soft nature background'],
  ['Canlı sosyal medya', 'bold saturated color backdrop, hard flash, playful dynamic composition'],
  ['Elde tutulan (UGC)', 'held in a real hand, casual smartphone photo at home, natural light']
];
const EDIT_PRESETS = [
  ['Arka planı değiştir', 'Arka planı şununla değiştir: '], ['Kıyafeti değiştir', 'Kıyafeti şununla değiştir: '], ['Pozu değiştir', 'Pozu şöyle değiştir: '],
  ['Işığı değiştir', 'Işığı gün batımı sıcak ışığı yap'], ['Nesneyi kaldır', 'Şunu görselden kaldır: '], ['Kadrajı genişlet', 'Kadrajı yeni en-boy oranını dolduracak şekilde doğal biçimde genişlet']
];
const CREATE_IDEAS = [
  'Ayna selfie: evde bol örgü kazaklı, doğal saçlı genç bir kadın, öğleden sonra pencere ışığı',
  'Maç arasında iplere yaslanmış yorgun bir boksör, terli, eski eldivenler, salon ışığı',
  'Sabah sisinde dev bir kanyonun kenarında duran yalnız bir gezgin, sinematik geniş çekim',
  'Yağmurlu İstanbul sokağında şemsiyesiyle yürüyen yaşlı bir adam, akşam ışıkları'
];

// Araçların girdileri oturum boyunca hatırlanır
const FORMS = {};
const formOf = (id) => (FORMS[id] = FORMS[id] || { refs: [], base: [], model: [], idea: '', aspect: id === 'product' ? '1:1' : ['edit', 'upscale', 'swap', 'angles'].includes(id) ? '' : '9:16', smart: true, real: true, grid: false, angles: ['yakin', 'genis', 'alt'], style: PRODUCT_STYLES[0][1], count: 1, results: [] });

// Sürükle-bırak, dosya seçme ve galeriden seçme
function refDrop(list, { max = 1, label, hint, onChange } = {}) {
  const box = h('div', { class: 'refs' });
  const add = (items) => {
    if (max === 1) list.splice(0, list.length, ...items.slice(0, 1));
    else { list.push(...items.filter((x) => !list.some((y) => y.path === x.path))); list.splice(max); }
    draw(); onChange && onChange();
  };
  const pick = async () => add(await call('files.pick', { multi: max > 1 }));
  const fromGallery = async (e) => {
    e.stopPropagation();
    const all = await call('image.list');
    if (!all.length) return toast('Henüz görseliniz yok.');
    const bg = h('div', { class: 'modal-bg', onclick: (ev) => { if (ev.target === bg) bg.remove(); } },
      h('div', { class: 'modal wide' }, h('h3', {}, 'Görsellerimden seç'),
        h('div', { class: 'pick-grid' }, all.slice(0, 60).map((r) => h('img', { src: fileUrl(r.file), loading: 'lazy', title: r.label, onclick: async () => { bg.remove(); const info = await call('image.info', { path: r.file }); add(max === 1 ? [info] : [info]); } })))));
    document.body.append(bg);
  };
  const draw = () => {
    const zone = h('div', {
      class: 'drop' + (list.length ? ' mini' : ''), tabindex: '0', role: 'button', onclick: pick,
      onkeydown: (e) => { if (e.key === 'Enter') pick(); },
      ondragover: (e) => { e.preventDefault(); zone.classList.add('over'); },
      ondragleave: () => zone.classList.remove('over'),
      ondrop: async (e) => {
        e.preventDefault(); zone.classList.remove('over');
        const paths = [...e.dataTransfer.files].map((f) => window.avk.pathOf(f)).filter((p) => /\.(png|jpe?g|webp)$/i.test(p));
        if (!paths.length) return toast('PNG, JPG ya da WEBP görsel bırakın.');
        add(await Promise.all(paths.map((p) => call('image.info', { path: p }))));
      }
    }, list.length ? (max > 1 ? '+ Görsel ekle' : 'Değiştir') : h('div', {}, svg(ICONS.image, 'ic big'), h('b', {}, label || 'Görsel ekleyin'), h('small', {}, hint || 'Sürükleyip bırakın ya da tıklayın')),
      h('button', { class: 'link', onclick: fromGallery }, 'Görsellerimden seç'));
    box.replaceChildren(...[
      list.length ? h('div', { class: 'thumbs' }, list.map((f, i) => h('div', { class: 't' }, h('img', { src: f.dataUrl || fileUrl(f.path) }), max > 1 ? h('span', { class: 'no' }, String(i + 1)) : null,
        h('button', { class: 'x', title: 'Kaldır', onclick: () => { list.splice(i, 1); draw(); onChange && onChange(); } }, '×')))) : null,
      zone].filter(Boolean));
  };
  draw();
  return box;
}

function seg(options, value, onPick) {
  const wrap = h('div', { class: 'seg' });
  const draw = () => wrap.replaceChildren(...options.map(([v, t]) => h('button', { class: v === value() ? 'on' : '', onclick: () => { onPick(v); draw(); } }, t)));
  draw();
  return wrap;
}
function multiChips(options, list) {
  const wrap = h('div', { class: 'chips' });
  const draw = () => wrap.replaceChildren(...options.map(([v, t]) => h('button', { class: 'chip ' + (list.includes(v) ? 'on' : ''), onclick: () => { const i = list.indexOf(v); if (i < 0) list.push(v); else list.splice(i, 1); draw(); } }, t)));
  draw();
  return wrap;
}
const toggle = (label, hint, form, key) => {
  const cb = h('input', { type: 'checkbox', checked: !!form[key], onchange: () => { form[key] = cb.checked; } });
  return h('label', { class: 'switch' }, cb, h('i'), h('span', {}, h('b', {}, label), hint ? h('small', {}, hint) : null));
};
const numInput = (form, key, placeholder) => {
  const el = h('input', { type: 'number', inputmode: 'numeric', min: '1', placeholder, oninput: () => { form[key] = el.value; } });
  el.value = form[key] || '';
  return el;
};
const field = (label, ...kids) => h('div', { class: 'field' }, label ? h('label', { class: 'f' }, label) : null, ...kids);

// ---------- stüdyo giriş ekranı ----------
async function viewStudio(id, preset) {
  if (id) return viewTool(id, preset);
  const recent = h('div');
  const idea = h('textarea', { rows: '2', placeholder: 'Ne görmek istiyorsunuz? Örn: Sahilde kahve içen 30 yaşında bir adam, gün batımı...' });
  const go = () => viewTool('create', { idea: idea.value });
  idea.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } });
  mount(topbar(null, 'studio'), h('div', { class: 'wrap' },
    h('section', { class: 'studio-hero' },
      h('h1', {}, 'Hayal edebiliyorsanız, ', h('span', { class: 'grad' }, 'oluşturabilirsiniz.')),
      h('p', {}, 'Karakterler, ürün reklamları, sinematik kareler. Nano Banana ile, Flow kredisi harcamadan.'),
      h('div', { class: 'prompt-bar' }, idea, h('button', { class: 'btn', onclick: go }, svg(ICONS.spark), 'Oluştur')),
      h('div', { class: 'chips center' }, CREATE_IDEAS.slice(0, 3).map((t) => h('button', { class: 'chip soft', onclick: () => { idea.value = t; idea.focus(); } }, t.split(':')[0].split(',')[0])))),
    h('h4', {}, 'Ne yapmak istersiniz?'),
    h('div', { class: 'tool-grid' }, TOOLS.map((t) => h('button', { class: 'tool', onclick: () => viewTool(t.id) },
      h('div', { class: 'thumb' }, h('img', { src: art(t.art), alt: '' }), t.badge ? h('span', { class: 'tag' }, t.badge) : null),
      h('div', { class: 'info' }, svg(ICONS[t.ico], 'ico'), h('div', {}, h('b', {}, t.t), h('small', {}, t.d)))))),
    recent));
  drawRecent(recent).catch(() => {});
}

// ---------- tek araç ekranı ----------
function viewTool(id, preset) {
  const tool = toolOf(id), f = formOf(id);
  if (preset) { Object.assign(f, preset); if (preset.refs || preset.base) f.results = []; }
  const err = h('div');
  const results = h('div', { class: 'canvas' });
  const idea = h('textarea', { oninput: () => { f.idea = idea.value; } });
  idea.value = f.idea || '';
  const ideaField = (label, placeholder) => { idea.placeholder = placeholder; return field(label, idea); };
  const aspect = (auto) => field('En-boy oranı', seg([...(auto ? [['', 'Aynı']] : []), ['9:16', '9:16'], ['3:4', '3:4'], ['1:1', '1:1'], ['4:3', '4:3'], ['16:9', '16:9']], () => f.aspect, (v) => { f.aspect = v; }));
  const smart = () => toggle('Akıllı prompt', 'İsteğinizi yapay zeka profesyonel prompta çevirir', f, 'smart');
  const real = () => toggle('Ultra gerçekçilik', 'Gözenek, doğal ışık, küçük kusurlar', f, 'real');
  const grid = () => toggle('4 varyasyon (2×2)', 'Tek üretimde dört farklı fikir', f, 'grid');

  let form = [];
  if (id === 'create') form = [ideaField('Ne görmek istiyorsunuz?', 'Sahneyi anlatın: kim, nerede, ne yapıyor, hangi ışık...'),
    h('div', { class: 'chips' }, CREATE_IDEAS.map((t) => h('button', { class: 'chip soft', onclick: () => { idea.value = f.idea = t; } }, t.split(':')[0].split(',')[0]))),
    aspect(), smart(), real(), grid()];
  if (id === 'kit') form = [field('Karakterin fotoğrafı (varsa)', refDrop(f.refs, { label: 'Yüzü net bir fotoğraf ekleyin', hint: 'Fotoğraf yoksa aşağıya tarif yazın' })),
    ideaField('Tarif / not', 'Örn: 28 yaşında, kısa siyah saçlı, sıcak gülümseyen bir kadın'),
    h('div', { class: 'pair' },
      field('Boy (cm)', numInput(f, 'height', 'Örn: 178')),
      field('Kilo (kg)', numInput(f, 'weight', 'Örn: 82'))),
    h('div', { class: 'hint' }, 'İsteğe bağlı. Boy fotoğraflarındaki vücut yapısı buna göre çizilir.'),
    h('div', { class: 'note' }, h('b', {}, 'Kit düzeni:'), ' tek yatay görselde solda büyük yakın plan, ortada önden boy (yüz bulanık), sağda arkadan boy.')];
  if (id === 'character') form = [field('Referans fotoğraf', refDrop(f.refs, { max: 3, label: 'İlham alınacak fotoğraf', hint: '1-3 görsel' })),
    ideaField('Nasıl biri olsun?', 'Örn: aynı tarzda ama 40 yaşında, kır saçlı bir şef'), aspect(), smart(), real(), grid()];
  if (id === 'scene') form = [field('Karakter kiti görselleri', refDrop(f.refs, { max: 4, label: 'Karakterinizi ekleyin', hint: 'En iyisi: karakter kiti görseliniz' })),
    ideaField('Sahne', 'Örn: lüks bir teknenin güvertesinde, omzunda havlu, ufka bakıyor'), aspect(), smart(), real(), grid()];
  if (id === 'product') form = [field('Ürün fotoğrafları', refDrop(f.refs, { max: 3, label: 'Ürününüzü ekleyin', hint: '1-3 net fotoğraf' })),
    field('Tanıtan kişi (isteğe bağlı)', refDrop(f.model, { label: 'Karakter ekleyin' })),
    field('Sahne tarzı', seg(PRODUCT_STYLES.map(([t, v]) => [v, t]), () => f.style, (v) => { f.style = v; })),
    ideaField('Ek istek (isteğe bağlı)', 'Örn: yanında taze lavanta dalları olsun'),
    field('Kaç görsel?', seg([[1, '1'], [2, '2'], [4, '4']], () => f.count, (v) => { f.count = v; })), aspect(), real()];
  if (id === 'edit') form = [field('Düzenlenecek görsel', refDrop(f.refs, { max: 4, label: 'Görseli ekleyin', hint: 'İlk görsel düzenlenir; diğerleri referans olur' })),
    h('div', { class: 'chips' }, EDIT_PRESETS.map(([t, v]) => h('button', { class: 'chip soft', onclick: () => { idea.value = f.idea = v; idea.focus(); } }, t))),
    ideaField('Ne değişsin?', 'Örn: arka planı yağmurlu bir Tokyo sokağı yap'), aspect(true),
    h('div', { class: 'hint' }, 'En iyi sonuç için her seferinde tek bir değişiklik isteyin.')];
  if (id === 'upscale') form = [field('Büyütülecek görsel', refDrop(f.refs, { label: 'Görseli ekleyin' })),
    h('div', { class: 'note' }, h('b', {}, 'Nasıl çalışır?'), ' Nano Banana kadrajı ve yüzü değiştirmeden detayları yeniler, program uzun kenarı 4096 piksele büyütür.')];
  if (id === 'angles') form = [field('Sahne görseli', refDrop(f.refs, { label: 'Açısı değişecek görsel' })),
    field('Hangi açılar? (her biri ayrı görsel)', multiChips(ANGLE_CHOICES, f.angles)),
    ideaField('Ek not (isteğe bağlı)', 'Örn: akşam atmosferi korunsun'), aspect(true)];
  if (id === 'swap') form = [field('1. Gerçek fotoğraf (temel)', refDrop(f.base, { label: 'Gerçek bir fotoğraf ekleyin', hint: 'Işığı ve açısı istediğinize yakın olsun' })),
    field('2. Karakteriniz', refDrop(f.refs, { max: 4, label: 'Karakter görselleri' })), aspect(true)];
  if (id === 'merge') form = [field('Görseller (sırayla numaralanır)', refDrop(f.refs, { max: 6, label: '2-6 görsel ekleyin' })),
    ideaField('Nasıl birleşsin?', 'Örn: 1. görseldeki kadın, 2. görseldeki ceketi giysin ve 3. görseldeki sokakta yürüsün'), aspect(), real(), grid()];

  const invalid = () => {
    if (id === 'create' && f.idea.trim().length < 4) return 'Ne görmek istediğinizi yazın.';
    if (id === 'kit' && !f.refs.length && f.idea.trim().length < 8) return 'Bir fotoğraf ekleyin ya da karakteri tarif edin.';
    if (id === 'kit' && f.height && !(f.height >= 50 && f.height <= 230)) return 'Boyu santimetre olarak yazın (50-230).';
    if (id === 'kit' && f.weight && !(f.weight >= 10 && f.weight <= 250)) return 'Kiloyu kg olarak yazın (10-250).';
    if (id === 'character' && !f.refs.length) return 'Referans fotoğraf ekleyin.';
    if (id === 'scene' && (!f.refs.length || f.idea.trim().length < 4)) return 'Karakter görseli ekleyin ve sahneyi yazın.';
    if (['product', 'edit', 'upscale', 'angles'].includes(id) && !f.refs.length) return 'Lütfen bir görsel ekleyin.';
    if (id === 'edit' && f.idea.trim().length < 4) return 'Ne değişeceğini yazın.';
    if (id === 'angles' && !f.angles.length) return 'En az bir açı seçin.';
    if (id === 'swap' && (!f.base.length || !f.refs.length)) return 'Hem gerçek fotoğrafı hem karakteri ekleyin.';
    if (id === 'merge' && (f.refs.length < 2 || f.idea.trim().length < 4)) return 'En az 2 görsel ekleyin ve nasıl birleşeceğini yazın.';
    return null;
  };

  const run = async () => {
    err.replaceChildren();
    const bad = invalid();
    if (bad) return err.append(h('div', { class: 'err-box' }, bad));
    if (!S.setup.ready) return viewSetup(true);
    const paths = (l) => l.map((x) => x.path);
    const params = { idea: f.idea, refs: paths(f.refs), base: paths(f.base), model: paths(f.model), aspect: f.aspect, smart: f.smart, real: f.real, grid: f.grid, angles: f.angles, style: f.style, count: f.count, height: Math.round(+f.height) || null, weight: Math.round(+f.weight) || null };
    f.results = []; drawResults();
    const r = await safe(() => job(tool.t + ' hazırlanıyor', () => call('image.run', { tool: id, params }), { stoppable: true, hint: 'Açılan Chrome penceresini kapatmayın. Her görsel yaklaşık 1 dakika sürer.' }), err);
    if (r) { f.results = r; notify('ok', r.length > 1 ? `${r.length} görsel hazır` : 'Görseliniz hazır', tool.t); }
    else f.results = (await call('image.list')).filter((x) => f.results.some((y) => y.id === x.id)); // yarıda kalırsa bitenler görünsün
    drawResults();
  };

  function drawResults() {
    if (!f.results.length) {
      results.replaceChildren(h('div', { class: 'empty' }, h('img', { src: art(tool.art), alt: '' }), h('h2', {}, tool.t), h('p', {}, tool.d), h('small', {}, 'Sonuçlar burada görünecek.')));
      return;
    }
    results.replaceChildren(h('div', { class: 'shots' + (f.results.length === 1 ? ' single' : '') }, f.results.map((r) => shot(r, async () => { f.results = (await call('image.list')).filter((x) => f.results.some((y) => y.id === x.id)); drawResults(); }, (more) => { f.results = [...more, ...f.results]; drawResults(); }))));
    if (id === 'kit' && f.results.length) results.append(h('div', { class: 'row', style: 'justify-content:center;margin-top:16px' },
      h('button', { class: 'btn', onclick: () => useIn('scene', f.results) }, 'Bu karakterle sahne oluştur →')));
  }
  S.onImage = (rec) => { if (!f.results.some((x) => x.id === rec.id)) f.results.push(rec); drawResults(); };

  mount(topbar(h('button', { class: 'btn ghost small', onclick: () => viewStudio() }, '← Tüm araçlar'), 'studio'),
    h('div', { class: 'work' },
      h('aside', { class: 'panel' },
        h('div', { class: 'tool-tabs' }, TOOLS.map((t) => h('button', { class: t.id === id ? 'on' : '', title: t.t, onclick: () => viewTool(t.id) }, svg(ICONS[t.ico])))),
        h('div', { class: 'panel-body' }, h('h2', {}, tool.t), h('p', { class: 'muted small' }, tool.d), ...form),
        h('div', { class: 'panel-foot' }, err, h('button', { class: 'btn wide', onclick: run }, svg(ICONS.spark), 'Oluştur'), h('small', {}, 'Flow görsel üretimi kredi harcamaz'))),
      results));
  drawResults();
  const active = document.querySelector('.tool-tabs .on'); if (active) active.scrollIntoView({ block: 'nearest', inline: 'center' });
}

window.avk.on((e) => {
  if (e.type !== 'image') return;
  const st = $('#busy .status'), bar = $('#busy .bar i');
  if (st) st.textContent = `${e.label} (${e.index + 1}/${e.total})`;
  if (bar) bar.style.width = Math.round(((e.index + (e.record ? 1 : 0.35)) / e.total) * 100) + '%';
  if (e.record && S.onImage) S.onImage(e.record);
});

// ---------- sonuç kartı ve büyük görünüm ----------
async function useIn(toolId, recs) {
  const refs = await Promise.all(recs.slice(0, 4).map((r) => call('image.info', { path: r.file })));
  document.querySelector('.modal-bg')?.remove();
  viewTool(toolId, { refs, ...(toolId === 'edit' ? { idea: '', aspect: '' } : {}) });
}

function actions(r, onDelete, onMore) {
  const b = (ico, label, fn, cls) => h('button', { class: 'act ' + (cls || ''), title: label, onclick: (e) => { e.stopPropagation(); fn(); } }, svg(ICONS[ico]), h('span', {}, label));
  return [
    b('edit', 'Düzenle', () => useIn('edit', [r])),
    b('upscale', '4K büyüt', () => useIn('upscale', [r])),
    b('camera', 'Açılar', () => useIn('angles', [r])),
    b('scene', 'Sahne', () => useIn('scene', [r])),
    /2x2 grid/.test(r.prompt) && b('layers', "4'e böl", async () => { const more = await safe(() => call('image.split', { id: r.id })); if (more) { document.querySelector('.modal-bg')?.remove(); onMore(more); } }),
    b('folder', 'Klasörde', () => call('files.reveal', { path: r.file })),
    b('trash', 'Sil', async () => {
      if (!(await confirmBox({ title: 'Görseli sil', text: 'Bu görsel bilgisayarınızdan kalıcı olarak silinecek.' }))) return;
      await call('image.delete', { id: r.id }); document.querySelector('.modal-bg')?.remove(); onDelete();
    }, 'danger')
  ].filter(Boolean);
}

function lightbox(r, onDelete, onMore) {
  document.querySelector('.modal-bg')?.remove();
  const bg = h('div', { class: 'modal-bg', onclick: (e) => { if (e.target === bg) bg.remove(); } },
    h('div', { class: 'light' },
      h('div', { class: 'light-img' }, h('img', { src: fileUrl(r.file) })),
      h('div', { class: 'light-side' },
        h('div', { class: 'row', style: 'justify-content:space-between' }, h('h3', {}, r.label), h('button', { class: 'btn ghost small', onclick: () => bg.remove() }, 'Kapat')),
        h('div', { class: 'muted small' }, `${r.w}×${r.h} · ${new Date(r.date).toLocaleString('tr-TR')}`),
        h('div', { class: 'acts' }, actions(r, onDelete, onMore)),
        h('details', {}, h('summary', {}, 'Kullanılan prompt'), h('p', { class: 'small muted' }, r.prompt)))));
  document.body.append(bg);
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelector('.modal-bg')?.remove(); });

function shot(r, onDelete, onMore) {
  return h('figure', { class: 'shot', tabindex: '0', onclick: () => lightbox(r, onDelete, onMore), onkeydown: (e) => { if (e.key === 'Enter') lightbox(r, onDelete, onMore); } },
    h('img', { src: fileUrl(r.file), loading: 'lazy' }),
    h('figcaption', {}, h('span', {}, r.label), h('small', {}, `${r.w}×${r.h}`)),
    h('div', { class: 'quick' }, actions(r, onDelete, onMore).slice(0, 3)));
}

// ---------- galeri ----------
async function drawRecent(box) {
  const all = await call('image.list');
  if (!all.length) return box.replaceChildren();
  const again = () => drawRecent(box);
  box.replaceChildren(h('div', { class: 'section-head' }, h('h4', {}, 'Son görselleriniz'), h('button', { class: 'link', onclick: () => viewGallery() }, 'Hepsi →')),
    h('div', { class: 'strip' }, all.slice(0, 6).map((r) => shot(r, again, () => viewGallery()))));
}

async function viewGallery() {
  const all = await call('image.list');
  S.onImage = null;
  mount(topbar(null, 'gallery'), h('div', { class: 'wrap wide' },
    all.length ? h('div', { class: 'gallery' }, all.map((r) => shot(r, viewGallery, viewGallery)))
      : h('div', { class: 'empty' }, h('img', { src: art('img-create'), alt: '' }), h('h2', {}, 'Henüz görsel yok'), h('button', { class: 'btn', onclick: () => viewStudio() }, 'İlk görselinizi oluşturun'))));
}
