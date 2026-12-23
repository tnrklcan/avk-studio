// Görsel stüdyosu: her araç bir ya da birkaç Flow görsel üretimine çevrilir.
// Promptlar Skool "Bölüm 2 - Görsel Oluşturma" derslerine dayanır (Nano Banana).
const fs = require('fs');
const path = require('path');
const flow = require('./flow');
const chat = require('./chat');
const stitch = require('./stitch');
const pipeline = require('./pipeline');
const store = require('./store');
const T = require('./templates');
const { KIT_SHEET, fromPhoto } = require('./kit');

let cancelled = false;
const cancel = () => { cancelled = true; };

const RATIOS = ['16:9', '4:3', '1:1', '3:4', '9:16'];
const nearestRatio = (w, h) => {
  if (!w || !h) return '1:1';
  const v = (r) => { const [a, b] = r.split(':').map(Number); return a / b; };
  return RATIOS.reduce((best, r) => (Math.abs(Math.log(v(r) / (w / h))) < Math.abs(Math.log(v(best) / (w / h))) ? r : best));
};

const REAL = 'Photorealistic, looks like a real photograph taken with a real camera: visible skin pores and fine lines, natural facial asymmetry, imperfect worn materials, slightly lived-in environment, physically correct directional light with natural shadows, subtle sensor grain. No plastic skin, no beauty retouching, no CGI look.';
const IDENTITY = 'Preserve the identity 1:1 with absolute fidelity: identical pore texture, skin tone, bone structure, facial proportions, nose shape, lip shape, eye shape, eyelid weight, eyebrow spacing, hairline, hairstyle, facial asymmetry, and age. All defining identity markers must remain unchanged and clearly visible. Lighting, mood and realism must remain the same as the reference: realistic skin texture, natural imperfections, no beauty lighting, no smoothing.';
const NOTEXT = 'No text, captions, logos or watermarks added.';
const GRID = 'Generate a 2x2 grid layout showing four clearly distinct variations of the same core concept; each quadrant must differ in composition and camera angle, maintaining the same subject identity and theme, but pushing creative divergence so each quadrant reads as a unique direction.';

const ANGLES = {
  genis: ['Geniş çekim', 'Wide establishing shot, the subject small in frame inside the full environment, shot on a 24mm lens.'],
  boy: ['Tam boy', 'Full shot, the subject visible from head to toe with the environment around, 50mm lens.'],
  orta: ['Orta çekim', 'Medium shot framed from the waist up, 50mm lens.'],
  yakin: ['Yakın çekim', 'Close-up framed from the neck up, 85mm lens, shallow depth of field.'],
  detay: ['Aşırı yakın', 'Extreme close-up framed tightly around the eyes (or, if there is no person, the most important detail of the object), 100mm macro lens.'],
  omuz: ['Omuz üstü', 'Over-the-shoulder shot: a shoulder and head dominate the blurred foreground, looking toward the main subject, strong depth separation.'],
  alt: ['Alçak açı', 'Low angle shot, camera positioned well below the subject’s waist angled upward, the subject towers over the camera.'],
  ust: ['Yüksek açı', 'High-angle shot, camera above looking down at the subject.'],
  pov: ['Bakış açısı (POV)', 'POV shot: show what the subject is seeing, from their own eyes, handheld feel.'],
  tepe: ['Tepeden', 'Top-down overhead shot, camera directly above looking straight down.'],
  yan: ['Profil', 'Clean side profile shot at eye level, 50mm lens.'],
  cerceve: ['Çerçeveli', 'Framed shot: the subject seen through a doorway, window or foreground objects that create a natural frame.']
};

const upscalePrompt = 'Ultra-high-resolution 4K enhancement based strictly on the provided reference image. Absolute fidelity to original facial anatomy, proportions, and identity. Preserve expression, gaze, pose, camera angle, framing, and perspective with zero deviation. Clothing, hair, skin, and background elements must remain unchanged in structure, placement, and design. Recover fine-grain detail with natural realism: pores, fine lines, hair strands, eyelashes, fabric weave, seams and material edges, without stylization. Maintain original color science, white balance and tonal relationships. Lighting direction, intensity, contrast and shadow behavior must match the source exactly, only clearer. No relighting, no reshaping. Remove grain, compression artifacts and noise while retaining authentic texture. No smoothing, no plastic skin. Negative constraints: no warping, no facial drift, no added or missing anatomy, no altered hands, no perspective shift, no text or graphics, no hallucinated detail.';

const SWAP = 'The first attached image is the base photo, the other attached images are the character reference. Change only the identity of the person in the base photo to match the character reference. Transfer only the character’s facial identity and body composition; ignore the character reference’s own lighting, background and texture. Re-render the new identity so it is lit, textured and graded exactly like the base photo: match its light direction and hardness, color temperature, grain and sharpness. Do not re-pose, change the expression, zoom or recrop. Natural skin texture with visible pores, no smoothing, no pasted-on or composite look.';

// Kullanıcının (Türkçe) isteğini yapay zekaya İngilizce görsel promptuna çevirtir.
async function enhance(kind, idea, refs, provider, log) {
  log('Prompt yazılıyor...');
  const j = await chat.askJson(provider, T.imagePrompt({ kind, idea, hasRefs: refs.length > 0 }), refs.slice(0, 3), { log });
  return j.prompt;
}

// Araç + girdiler -> üretilecek işler listesi
async function plan(tool, p, ctx) {
  const refs = p.refs || [];
  const idea = (p.idea || '').trim();
  const smart = (kind, fallback) => (p.smart && idea ? enhance(kind, idea, refs, ctx.provider, ctx.log) : Promise.resolve(fallback));
  const extra = (s) => [s, p.real ? REAL : '', p.grid ? GRID : ''].filter(Boolean).join('\n\n');
  const one = (label, prompt, files = refs, aspect = p.aspect || '9:16') => [{ label, prompt, files, aspect }];
  switch (tool) {
    case 'create':
      return one(p.grid ? '4 varyasyon' : 'Yeni görsel', extra(await smart('a new image', idea)));
    case 'character':
      return one('Yeni karakter', extra(await smart('a portrait of a NEW fictional character' + (refs.length ? ' inspired by the reference photo (same style, mood and type of person, but a clearly different individual)' : ''),
        `Create a new fictional person${refs.length ? ' inspired by the style and mood of the attached reference photo, clearly a different individual' : ''}. ${idea}`)));
    case 'kit': {
      const who = refs.length ? fromPhoto : `The person: ${idea}`;
      const notes = refs.length && idea ? `\nExtra notes about the person or outfit (Turkish): ${idea}` : '';
      const size = [p.height ? `height ${p.height} cm` : '', p.weight ? `weight ${p.weight} kg` : ''].filter(Boolean).join(', ');
      const body = size ? `\nBody: ${size}. Both full-body figures must realistically show this height and weight: matching build, body fat, shoulder, waist and leg proportions. Do not slim down or idealize the body. Do not write any numbers on the image.` : '';
      return one('Karakter kiti', `${KIT_SHEET}\n\n${who}${notes}${body}`, refs, '16:9');
    }
    case 'scene': // karakter kiti referanslarıyla yeni sahne
      return one('Karakterle sahne', extra(`${await smart('a scene featuring the exact person in the attached character reference images', idea)}\n\nThe person must be exactly the one in the attached reference images. ${IDENTITY.split('Lighting, mood')[0]} Take only the identity from the references; lighting and background follow the new scene.`));
    case 'product': {
      const hasModel = (p.model || []).length > 0;
      const files = [...refs, ...(p.model || [])];
      const base = `Professional product photograph. The product is the one in the ${hasModel ? 'first' : 'attached'} reference image(s): keep its shape, proportions, colors, material, label and printed text exactly identical. ${hasModel ? 'The last reference image is the person who presents the product naturally; keep their identity exactly. ' : ''}Scene and style: ${p.style}. ${idea ? 'User request (Turkish): ' + idea : ''} Realistic contact shadows and reflections, correct scale, commercial quality, real photograph, no CGI look. ${NOTEXT}`;
      return Array.from({ length: p.count || 1 }, (_, i) => ({ label: 'Ürün görseli' + (p.count > 1 ? ' ' + (i + 1) : ''), files, aspect: p.aspect, prompt: extra(base + (i ? ` Variation ${i + 1}: use a clearly different composition and camera angle.` : '')) }));
    }
    case 'edit':
      return one('Düzenleme', `Edit the attached image (the first one). Apply only this change: ${idea || p.preset}. Any additional attached images are references for the change. Keep everything else exactly as it is: identity, face, pose, composition, framing, colors, lighting, grain and sharpness. Photorealistic, seamless, no composite look. ${NOTEXT}`, refs, p.aspect);
    case 'merge':
      return one('Birleştirme', extra(`Combine the attached reference images into one single coherent photograph. The images are numbered in the order attached. Instructions (may be Turkish): ${idea}. Keep each referenced person or object identical to its reference. Unified lighting, perspective and color so nothing looks pasted on. ${NOTEXT}`));
    case 'swap':
      return one('Gerçek fotoğrafa yerleştirme', SWAP, [...p.base, ...refs], p.aspect);
    case 'angles':
      return p.angles.filter((k) => ANGLES[k]).map((k) => ({ label: ANGLES[k][0], files: refs, aspect: p.aspect, prompt: `Re-shoot the exact same scene and subject as the attached image from a new camera angle. ${ANGLES[k][1]} Keep the same person or object, clothing, location, lighting, time of day, color and mood; only the camera position and framing change. Photorealistic film still. ${idea} ${NOTEXT}` }));
    case 'upscale':
      return one('Yüksek çözünürlük', upscalePrompt, refs, p.aspect);
    default:
      throw new Error('Bilinmeyen araç: ' + tool);
  }
}

const list = () => (store.get('images') || []).filter((x) => fs.existsSync(x.file));
function save(rec) { store.set('images', [rec, ...(store.get('images') || [])].slice(0, 500)); return rec; }
function record(file, tool, label, prompt, w, h) {
  return save({ id: path.basename(file) + '-' + Date.now().toString(36), file, tool, label, prompt: String(prompt || '').slice(0, 4000), w, h, date: new Date().toISOString() });
}

function dir() {
  const d = path.join(pipeline.outputRoot(), 'Gorseller');
  fs.mkdirSync(d, { recursive: true });
  return d;
}
const newFile = (tool, i = 0) => path.join(dir(), `${tool}-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}-${i}.png`);

// 4K: uzun kenar 4096 piksele büyütülür (detayı önce Nano Banana yeniler).
async function to4k(file) {
  const { w, h } = await stitch.probeImage(file);
  if (Math.max(w, h) >= 4096) return file;
  const out = file.replace(/\.png$/i, '') + '-4K.png';
  await stitch.scaleImage(file, out, w >= h ? '4096:-2' : '-2:4096');
  return out;
}

async function run(tool, params, { provider, log, progress }) {
  cancelled = false;
  const check = () => { if (cancelled) { const e = new Error('Durduruldu.'); e.code = 'CANCELLED'; throw e; } };
  for (const f of [...(params.refs || []), ...(params.base || []), ...(params.model || [])]) {
    if (!fs.existsSync(f)) throw new Error('Seçilen görsel bulunamadı (silinmiş ya da taşınmış): ' + path.basename(f));
  }
  if (tool === 'upscale' || tool === 'edit' || tool === 'swap' || tool === 'angles') {
    const src = tool === 'swap' ? params.base[0] : params.refs[0];
    if (!params.aspect) { const s = await stitch.probeImage(src); params = { ...params, aspect: nearestRatio(s.w, s.h) }; }
  }
  flow.newSession(); chat.resetTask();
  const jobs = await plan(tool, params, { provider, log });
  const out = [];
  for (let i = 0; i < jobs.length; i++) {
    check();
    const j = jobs[i];
    progress({ index: i, total: jobs.length, label: j.label });
    log(`${j.label} üretiliyor (${i + 1}/${jobs.length})...`);
    const files = j.files;
    let file = newFile(tool, i);
    const gen = (prompt) => flow.generate({ kind: 'image', prompt, files, outFile: file, aspect: j.aspect, log, cancelled: () => cancelled });
    try {
      // Görsel üretimi kredi harcamaz: sayfa anlık takılırsa yeni Flow projesinde bir kez daha denenir.
      await gen(j.prompt).catch((e) => {
        if (e.code === 'CANCELLED' || !/Timeout \d+ms exceeded/i.test(String(e.message))) throw e;
        log('Flow sayfası takıldı, yeniden deneniyor...'); flow.newSession(); return gen(j.prompt);
      });
    } catch (e) {
      if (e.code !== 'REJECTED') throw e;
      log('Flow isteği reddetti, prompt yumuşatılıp yeniden deneniyor...');
      const s = await chat.askJson(provider, T.softenPrompt({ prompt: j.prompt, reason: e.message }), [], { log });
      await gen(s.prompt);
    }
    if (tool === 'upscale') { log('4K boyutuna getiriliyor...'); const small = file; file = await to4k(small); if (file !== small) fs.rmSync(small, { force: true }); }
    const size = await stitch.probeImage(file);
    const rec = record(file, tool, j.label, j.prompt, size.w, size.h);
    out.push(rec);
    progress({ index: i, total: jobs.length, label: j.label, record: rec });
  }
  return out;
}

// 2x2 ızgarayı dört ayrı görsele böler
async function split(id) {
  const x = list().find((r) => r.id === id);
  if (!x) throw new Error('Görsel bulunamadı.');
  const out = [];
  const pos = ['0:0', 'iw/2:0', '0:ih/2', 'iw/2:ih/2'];
  for (let i = 0; i < 4; i++) {
    const file = newFile('parca', i);
    await stitch.cropImage(x.file, file, `iw/2:ih/2:${pos[i]}`);
    const s = await stitch.probeImage(file);
    out.push(record(file, 'split', `Varyasyon ${i + 1}`, x.prompt, s.w, s.h));
  }
  return out;
}

function remove(id) {
  const all = store.get('images') || [];
  const x = all.find((r) => r.id === id);
  // Yalnız programın kendi görsel klasöründeki dosya silinir
  if (x && path.resolve(x.file).startsWith(path.resolve(dir()) + path.sep)) fs.rmSync(x.file, { force: true });
  store.set('images', all.filter((r) => r.id !== id));
  return true;
}

module.exports = { run, cancel, list, split, remove, plan, to4k, nearestRatio, ANGLES, RATIOS };
