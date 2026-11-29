// AVK çizim koruması: Gemini kodlarında sık görülen hatayı düzeltir.
// Hata: şekil doldurulur, clip() ile kırpılır, içine yeni yol (gölge vb.) çizilir, restore() sonrası
// stroke() çağrılır. Canvas'ta restore() yolu geri getirmediği için dış çizgi yerine gölge yolu çizilir
// (kafaların etrafında kaymış halkalar, gövdede fazladan çizgiler). Bu koruma, clip() anındaki yolu
// restore() sonrasında geri yükler; yalnızca clip'ten sonra yol değiştirilmişse devreye girer.
(function () {
  if (window.__avkGuard) return; window.__avkGuard = true;
  const protos = [window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype];
  if (typeof OffscreenCanvasRenderingContext2D !== 'undefined') protos.push(OffscreenCanvasRenderingContext2D.prototype);
  const OPS = ['moveTo', 'lineTo', 'arc', 'arcTo', 'ellipse', 'rect', 'roundRect', 'quadraticCurveTo', 'bezierCurveTo', 'closePath'];
  const state = new WeakMap();
  const S = (c) => { let s = state.get(c); if (!s) { s = { ops: [], stack: [], replay: false }; state.set(c, s); } return s; };
  for (const pr of protos) {
    if (!pr) continue;
    const o = {};
    ['beginPath', 'save', 'restore', 'clip', ...OPS].forEach((k) => { o[k] = pr[k]; });
    OPS.forEach((k) => {
      if (!o[k]) return;
      pr[k] = function (...a) {
        const s = S(this);
        if (!s.replay && s.ops.length < 4000) s.ops.push([k, a, this.getTransform()]);
        return o[k].apply(this, a);
      };
    });
    pr.beginPath = function () {
      const s = S(this);
      s.ops = [];
      for (const f of s.stack) if (f.clipOps) f.dirty = true;
      return o.beginPath.call(this);
    };
    pr.save = function () { S(this).stack.push({}); return o.save.call(this); };
    pr.clip = function (...a) {
      const s = S(this);
      const f = s.stack[s.stack.length - 1];
      if (f && !(a[0] instanceof Path2D) && s.ops.length) { f.clipOps = s.ops.slice(); f.dirty = false; }
      return o.clip.apply(this, a);
    };
    pr.restore = function () {
      const s = S(this);
      const f = s.stack.pop();
      const r = o.restore.call(this);
      if (f && f.clipOps && f.dirty) {
        const m = this.getTransform();
        s.replay = true;
        o.beginPath.call(this);
        for (const [k, a, t] of f.clipOps) { this.setTransform(t); o[k].apply(this, a); }
        this.setTransform(m);
        s.replay = false;
        s.ops = f.clipOps.slice();
      }
      return r;
    };
  }
})();
