// Klip promptlarının üretimden ÖNCE denetlenmesi ve kredi hesabı (kredi boşa gitmesin).
// Arayüz (src) ve ana süreç aynı kuralları kullanır.
(function (root) {
  // Flow "Omni Flash" ayar penceresinde okunan gerçek maliyetler; Veo Lite sabit 10 kredi, 8 sn.
  const OMNI = { 4: 12, 5: 15, 6: 18, 7: 21, 8: 24, 9: 27, 10: 30, 11: 38, 12: 42, 13: 48, 14: 54, 15: 60 };
  const clipSec = (c) => Math.max(4, Math.min(15, Math.round(+c.seconds || 8)));
  const creditOf = (c, model) => (model === 'lite' ? 10 : OMNI[clipSec(c)]);
  const totalCredit = (clips, model) => clips.reduce((a, c) => a + creditOf(c, model), 0);
  // Türkçe rahat konuşma: saniyede yaklaşık 2 kelime
  const maxWords = (sec) => Math.max(6, Math.floor(sec * 2.2));
  const words = (t) => String(t || '').trim().split(/\s+/).filter(Boolean).length;
  const tooLong = (c) => words(c.turkish_line) > maxWords(clipSec(c));

  const TAIL = 'Stable face throughout. No morphing. No deformation. No flickering. No ghosting. No subtitles, no text on screen.';
  const SPEECH_TAIL = 'Natural Turkish speech with accurate lip sync.';
  const MAX = 3900;

  function cleanPrompt(prompt, line) {
    let p = String(prompt || '').replace(/```[a-z]*/gi, '').trim();
    // Video modeli kurgu yapamaz: "cut to" sahneyi bozar
    p = p.replace(/\b(then\s+)?(hard |smash |jump )?cut(s|ting)? to\b/gi, 'the camera continues to');
    const q = String(line || '').trim().replace(/^["“]|["”]$/g, '');
    if (q && !p.includes(q)) p += `\nSpoken line, lip-synced, says in Turkish, "${q}"`;
    const tail = TAIL + (q ? ' ' + SPEECH_TAIL : '');
    const has = /no morphing/i.test(p) && /no (subtitles|text on screen)/i.test(p);
    if (!has) p = p.slice(0, MAX - tail.length - 1) + '\n' + tail;
    else if (p.length > MAX) p = p.slice(0, MAX - tail.length - 1) + '\n' + tail;
    return p;
  }

  // Türkçe konuşma cümlesi değişince prompt içindeki karşılığı da değişir
  function setLine(clip, next) {
    const prev = String(clip.turkish_line || '').trim();
    const v = String(next || '').replace(/["“”]/g, '').trim();
    let p = String(clip.prompt || '');
    if (prev && p.includes(prev)) p = p.split(prev).join(v);
    else if (v) p += `\nThe spoken line is exactly this and nothing else, says in Turkish, "${v}"`;
    clip.prompt = p;
    clip.turkish_line = v;
  }

  // Yapay zekanın yazdığı listeyi üretime uygun hale getirir; kullanılamayacak cevap hata verir
  function lint(list, seconds) {
    if (!Array.isArray(list) || !list.length) throw new Error('Yapay zeka sahne yazamadı. Lütfen tekrar deneyin.');
    return list.map((c, i) => {
      if (String((c && c.prompt) || '').trim().length < 60) throw new Error(`Yapay zeka ${i + 1}. sahneyi eksik yazdı. Lütfen tekrar deneyin.`);
      const sec = clipSec({ seconds: seconds || c.seconds });
      return { ...c, seconds: sec, turkish_line: String(c.turkish_line || '').replace(/^["“]|["”]$/g, '').trim(), prompt: cleanPrompt(c.prompt, c.turkish_line) };
    });
  }

  const api = { creditOf, totalCredit, maxWords, words, tooLong, cleanPrompt, setLine, lint, clipSec };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CLIPS = api;
})(this);
