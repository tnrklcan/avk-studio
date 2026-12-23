// Görsel stüdyosunu gerçek Flow ile uçtan uca dener (görsel üretimi 0 kredi). electron test/diag-studio.js <klasör> [ad...]
const { app } = require('electron');
const fs = require('fs'); const path = require('path');
app.setPath('userData', path.join(app.getPath('appData'), 'AVK Studio'));
const store = require('../lib/store'); store.init(app.getPath('userData'));
const browser = require('../lib/browser'); const studio = require('../lib/studio');
const out = process.argv[2]; const only = process.argv.slice(3);
const at = (n) => path.join(out, n + '.png');
const base = { refs: [], base: [], model: [], idea: '', angles: ['alt'] };
const STEPS = [
  ['create', 'create', () => ({ idea: 'Wide shot of a lone explorer standing at the edge of a massive canyon at sunrise, fog in the valley, golden light, film still', aspect: '4:3', real: true })],
  ['person', 'create', () => ({ idea: 'Sahilde bir terasta telefonla çekilmiş portre: 25 yaşında, koyu dalgalı saçlı, buğday tenli hayali bir Türk kadını, lacivert askılı bluz, öğle güneşi', aspect: '3:4', real: true, smart: true })],
  ['newchar', 'character', () => ({ refs: [at('person')], idea: 'same style but a 45 year old man, grey hair, a chef in his restaurant kitchen', aspect: '3:4', real: true })],
  ['sheet', 'kit', () => ({ refs: [at('person')] })],
  ['sheet2', 'kit', () => ({ idea: '35 yaşında, kısa koyu saçlı, sakallı ve bıyıklı bir adam; gri fermuarlı örgü kazak, içinde beyaz tişört, siyah pantolon, siyah deri ayakkabı' })],
  ['sheet3', 'kit', () => ({ refs: [at('person')], height: 160, weight: 85 })],
  ['kit', 'kit', () => ({ refs: [at('person')] })],
  ['scene', 'scene', () => ({ refs: [at('sheet')], idea: 'Lüks bir teknenin güvertesinde, büyük beyaz havluya sarılı, ufka bakıyor, ikindi güneşi', aspect: '3:4', real: true })],
  ['bottle', 'create', () => ({ idea: 'An amber glass cosmetic serum bottle with a black dropper and a plain cream paper label, standing on a kitchen table, casual phone photo', aspect: '1:1' })],
  ['product', 'product', () => ({ refs: [at('bottle')], style: 'luxury dark marble surface, moody rim light, elegant reflections, premium advertising', aspect: '3:4', count: 1 })],
  ['edit', 'edit', () => ({ refs: [at('person')], idea: 'Arka planı yağmurlu bir Tokyo gece sokağı ve neon ışıkları yap', aspect: '' })],
  ['upscale', 'upscale', () => ({ refs: [at('person')], aspect: '' })],
  ['angles', 'angles', () => ({ refs: [at('create')], aspect: '' })],
  ['cafe', 'create', () => ({ idea: 'Candid phone photo of a man in his thirties drinking coffee at a small cafe table by a window', aspect: '3:4', real: true })],
  ['swap', 'swap', () => ({ base: [at('cafe')], refs: [at('sheet')], aspect: '' })],
  ['merge', 'merge', () => ({ refs: [at('person'), at('bottle')], idea: '1. görseldeki kadın 2. görseldeki serum şişesini elinde tutup kameraya gösteriyor, aydınlık banyo', aspect: '3:4', real: true })]
];
app.whenReady().then(async () => {
  for (const [name, tool, params] of STEPS) {
    if ((only.length && !only.includes(name)) || fs.existsSync(at(name))) continue;
    const t = Date.now();
    try {
      const r = await studio.run(tool, { ...base, ...params() }, { provider: store.get('settings').provider || 'chatgpt', log: console.log, progress: () => {} });
      r.forEach((x, i) => { fs.copyFileSync(x.file, at(name + (i ? '-' + (i + 1) : ''))); studio.remove(x.id); });
      console.log('TAMAM', name, r.map((x) => x.w + 'x' + x.h).join(' '), Math.round((Date.now() - t) / 1000) + ' sn');
    } catch (e) { console.log('HATA', name, e.code || '', e.message.slice(0, 400)); }
  }
  await browser.closeBrowser().catch(() => {}); app.quit();
});
