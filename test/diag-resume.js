// Yarım kalan üretim testi (kredisiz, sahte Flow): node test/diag-resume.js
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const stub = (m, exports) => { const id = require.resolve(m); require.cache[id] = { id, filename: id, loaded: true, exports }; };
let made = [], failAt = 2;
stub('../lib/flow', { generate: async ({ prompt, outFile }) => {
  if (made.length === failAt) { fs.writeFileSync(outFile, 'yarim'); throw new Error('elektrik gitti'); }
  made.push(prompt); fs.writeFileSync(outFile, 'video');
} });
stub('../lib/chat', {});
stub('../lib/stitch', { lastFrame: async (_v, out) => fs.writeFileSync(out, 'kare'), render: async (f, out) => fs.writeFileSync(out, 'final') });
const p = require('../lib/pipeline');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avk-'));
  const clips = ['a', 'b', 'c', 'd'].map((prompt) => ({ prompt, seconds: 15 }));
  const run = () => p.runClips({ clips, dir, title: 't', log: () => {}, progress: () => {} });
  await assert.rejects(run(), /elektrik/);
  assert.strictEqual(p.doneClips(dir, clips).length, 2);
  failAt = -1;
  const res = await run();
  assert.deepStrictEqual(made, ['a', 'b', 'c', 'd']); // a ve b tekrar üretilmedi
  assert.strictEqual(res.clips.length, 4);
  assert.strictEqual(p.doneClips(dir, clips).length, 0);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('TAMAM');
})();
