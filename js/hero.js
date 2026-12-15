/* Scroll-Hero HeusenMESH: überflutete Siedlung, eine Familie sitzt auf dem Dach.
   Beim Scrollen bleibt der Hero stehen (GSAP ScrollTrigger, pin) und erzählt in vier Schritten:
   1 Kein Netz  2 Nachricht per Funk (Sprechblase am Handy, Funkwellen)  3 Funkstrecke zum Repeater auf dem Hochhaus
   und weiter aus dem Bild  4 Antwort eines Nachbarn, dann landet die Bildfolge aus dem Higgsfield-Video (Hubschrauber).
   Alles ist eine reine Funktion des Scrollfortschritts, kein Abfangen von Mausrad oder Wischen.
   Quer ("d"): ganzes Bild. Hochkant ("m"): Ausschnitt mit Hochhaus und Familie (tools/build_frames.py), unten bündig,
   darüber Himmelsfarbe. Touchgeräte: jedes 2. Bild, einmal entpackt und in Anzeigegröße vorgerendert (max. ~150 MB). */
(() => {
  const hero = document.querySelector('[data-hero]');
  if (!hero) return;
  const N = +hero.dataset.n || 1, NM = +hero.dataset.nm || N;
  const M_X0 = 0.10, M_W = 0.52;                     // Handy-Ausschnitt in Anteilen der vollen Bildbreite (wie build_frames.py)
  // Punkte im vollen Bild (Anteile von Breite/Höhe), gemessen am ersten Videobild
  const P_HANDY = [0.533, 0.555], P_REPEATER = [0.193, 0.146], P_RAUS = [-0.06, 0.06];
  // Zeitplan über den Scrollfortschritt p (0 bis 1)
  const T = { s1: 0.09, s2: 0.25, s3: 0.43, s4: 0.62, vid0: 0.64, vid1: 0.90 };
  const portraitMQ = matchMedia('(max-aspect-ratio: 11/10), (max-width: 759px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;
  const STEP = touch ? 3 : 1, MEM = 130e6;          // Safari begrenzt Canvas-Speicher, deutlich darunter bleiben            // Touch: jedes 3. Bild (die Bildfolge läuft nur im letzten Viertel)
  const ORANGE = '232,89,12';

  const stage = hero.querySelector('.hero-stage');
  const canvas = hero.querySelector('[data-canvas]');
  const poster = hero.querySelector('[data-poster]');
  const ctx = canvas.getContext('2d');
  const steps = [...hero.querySelectorAll('[data-step]')];
  const bubbles = [...hero.querySelectorAll('[data-bubble]')];

  const pickMode = () => (portraitMQ.matches ? 'm' : 'd');
  let mode = pickMode();
  const total = () => (mode === 'm' ? NM : N);
  const files = () => { const n = total(), l = []; for (let i = 0; i < n; i += STEP) l.push(i); if (l[l.length - 1] !== n - 1) l.push(n - 1); return l; };
  let list = files();
  const count = () => list.length;
  const src = (m, k) => `frames/${m}/f_${String(list[k] + 1).padStart(3, '0')}.webp`;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * (3 - 2 * t);

  poster.src = src(mode, reduced ? count() - 1 : 0);

  // Geometrie: immer bildschirmfüllend. Quer oben eher beschneiden. Hochkant folgt die Ansicht der Geschichte
  // (Kamerafahrt): erst die Familie, dann Schwenk zum Hochhaus mit dem Repeater, zuletzt Hubschrauber und Familie.
  const fokusM = p => {
    const F = (P_HANDY[0] - M_X0) / M_W, R = (P_REPEATER[0] - M_X0) / M_W + 0.06, H = 0.62;
    if (p < T.s3) return F;
    if (p < T.s4) return F + (R - F) * ease(clamp((p - T.s3) / 0.11));
    return R + (H - R) * ease(clamp((p - T.s4) / 0.12));
  };
  function fit(iw, ih) {
    const s = Math.max(cw / iw, ch / ih);
    const dw = iw * s, dh = ih * s;
    const dx = mode === 'd' ? (cw - dw) * 0.5 : clamp(cw / 2 - fokusM(prog) * dw, cw - dw, 0);
    return { dw, dh, dx, dy: mode === 'd' ? (ch - dh) * 0.7 : (ch - dh) * 0.5 };
  }
  // Punkt im vollen Bild -> Bildschirmkoordinate (CSS-Pixel)
  let geo = null;
  function pt(p) {
    if (!geo) return [0, 0];
    const fx = mode === 'm' ? (p[0] - M_X0) / M_W : p[0];
    return [geo.dx + fx * geo.dw, geo.dy + p[1] * geo.dh];
  }

  function prerender(img, anzahl) {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    let w = Math.min(iw, Math.ceil(fit(iw, ih).dw * dpr));
    const maxPx = anzahl ? 12e6 / 4 : MEM / 4 / count();
    if (w * (w * ih / iw) > maxPx) w = Math.floor(Math.sqrt(maxPx * iw / ih));
    const c = document.createElement('canvas');
    c.width = w; c.height = Math.round(w * ih / iw);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  let frames = [], loadToken = 0, skyColor = '#3A4552', still = null;
  function loadStill() {
    still = null; const m = mode, img = new Image();
    img.onload = async () => {
      try { await img.decode(); } catch (e) {}
      if (m !== mode) return;
      if (touch) { if (!cw) resize(); still = prerender(img, 1); } else still = img;   // Touch: einmal entpackt, kein Neu-Dekodieren beim Zeichnen
      dirty = true;
    };
    img.src = `frames/${m}/still.webp`;
  }
  function load() {
    list = files();
    const token = ++loadToken, n = count();
    frames = new Array(n);
    const order = [0, n - 1];
    for (const s of [8, 4, 2, 1]) for (let i = 0; i < n; i += s) if (!order.includes(i)) order.push(i);
    let next = 0;
    const pump = () => {
      if (token !== loadToken || next >= order.length) return;
      const i = order[next++], img = new Image();
      img.decoding = 'async';
      let tries = 0;
      img.onload = async () => {
        if (token !== loadToken) return;
        if (touch) { try { await img.decode(); } catch (e) {} if (token !== loadToken) return; if (!cw) resize(); frames[i] = prerender(img); }
        else frames[i] = img;
        if (i === 0) { sampleSky(frames[0]); hero.classList.add('is-ready'); resize(); }
        dirty = true; pump();
      };
      img.onerror = () => { if (token === loadToken && ++tries < 3) setTimeout(() => { img.src = src(mode, i) + '?r=' + tries; }, 400 * tries); else pump(); };
      img.src = src(mode, i);
    };
    for (let k = 0; k < 6; k++) pump();
  }
  // Farbe der obersten Bildzeile, damit der Himmel über dem Bild (hochkant) nahtlos weitergeht
  function sampleSky(img) {
    try {
      const c = document.createElement('canvas'); c.width = 16; c.height = 1;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, wOf(img), 4, 0, 0, 16, 1);
      const d = x.getImageData(0, 0, 16, 1).data; let r = 0, g = 0, b = 0;
      for (let i = 0; i < 64; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      skyColor = `rgb(${r / 16 | 0},${g / 16 | 0},${b / 16 | 0})`;
    } catch (e) {}
  }

  let cw = 0, ch = 0, dpr = 1, dirty = true, prog = reduced ? 1 : 0;
  function resize() {
    const ndpr = Math.min(window.devicePixelRatio || 1, 2);
    const nw = stage.clientWidth, nh = stage.clientHeight;
    if (nw === cw && nh === ch && ndpr === dpr) return;   // iOS-Adressleiste: Bühne bleibt gleich
    const grew = touch && cw && nw > cw * 1.25;
    dpr = ndpr; cw = nw; ch = nh;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    dirty = true;
    if (grew) load();
  }
  function nearest(i) {
    if (frames[i]) return frames[i];
    for (let d = 1; d < frames.length; d++) { if (frames[i - d]) return frames[i - d]; if (frames[i + d]) return frames[i + d]; }
    return null;
  }
  const wOf = img => img.naturalWidth || img.width, hOf = img => img.naturalHeight || img.height;

  // Funkwellen und Funkstrecke auf der Leinwand
  function rings(p, t, alpha) {
    for (let k = 0; k < 3; k++) {
      const ph = ((t / 1600) + k / 3) % 1;
      ctx.beginPath(); ctx.arc(p[0], p[1], 8 + ph * 70, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${ORANGE},${(1 - ph) * 0.9 * alpha})`; ctx.lineWidth = 2.5; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, Math.PI * 2); ctx.fillStyle = `rgba(${ORANGE},${alpha})`; ctx.fill();
  }
  function bogen(a, b, lift, upto, alpha, t) {
    if (upto <= 0) return;
    const c = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - lift];
    const q = s => [(1 - s) ** 2 * a[0] + 2 * (1 - s) * s * c[0] + s * s * b[0], (1 - s) ** 2 * a[1] + 2 * (1 - s) * s * c[1] + s * s * b[1]];
    ctx.save();
    ctx.setLineDash([10, 9]); ctx.lineDashOffset = -t / 40;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]);
    const n = 48; for (let i = 1; i <= n * upto; i++) { const r = q(i / n); ctx.lineTo(r[0], r[1]); }
    const e = q(upto); ctx.lineTo(e[0], e[1]);
    ctx.strokeStyle = `rgba(${ORANGE},${0.95 * alpha})`; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    if (upto < 1) { ctx.beginPath(); ctx.arc(e[0], e[1], 6, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,190,140,${alpha})`; ctx.shadowColor = `rgba(${ORANGE},1)`; ctx.shadowBlur = 16; ctx.fill(); ctx.shadowBlur = 0; }
  }

  function draw(t) {
    const p = prog;
    const fv = clamp((p - T.vid0) / (T.vid1 - T.vid0));
    const n = count(), i0 = Math.round(fv * (n - 1));
    const a = i0 === 0 && still ? still : nearest(i0);   // ruhiger Teil: scharfes Standbild
    if (!a || !cw) return false;
    geo = fit(wOf(a), hOf(a));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (geo.dy > 0) { ctx.fillStyle = skyColor; ctx.fillRect(0, 0, cw, geo.dy + 2); }
    ctx.drawImage(a, geo.dx, geo.dy, geo.dw, geo.dh);
    if (geo.dy > 0) {                                  // weicher Übergang vom Bild in die Himmelsfarbe
      const g = ctx.createLinearGradient(0, geo.dy, 0, geo.dy + geo.dh * 0.12);
      g.addColorStop(0, skyColor); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, geo.dy, cw, geo.dh * 0.12);
    }
    // Overlays: Funk vom Handy (Schritt 2), Strecke zum Repeater und weiter (Schritt 3), ausblenden mit dem Hubschrauber
    const handy = pt(P_HANDY), rep = pt(P_REPEATER), raus = pt(P_RAUS);
    const aus = 1 - clamp((p - T.s4) / 0.05);
    let animiert = false;
    if (p > T.s2 && aus > 0) {
      const ein = clamp((p - T.s2) / 0.04);
      rings(handy, t, ein * aus); animiert = true;
      const l1 = ease(clamp((p - T.s3) / 0.08)), l2 = ease(clamp((p - T.s3 - 0.09) / 0.08));
      bogen(handy, rep, ch * 0.10, l1, aus, t);
      if (l1 >= 1) rings(rep, t + 500, aus);
      bogen(rep, raus, ch * 0.04, l2, aus, t);
    }
    // Sprechblasen an das Handy heften (links beginnend, am Rand begrenzt)
    for (const b of bubbles) {
      const w = b.offsetWidth;
      const x = clamp(handy[0] + (mode === 'd' ? cw * 0.035 : -w * 0.5), 12, cw - w - 12);   // quer rechts neben der Familie, die Funkstrecke läuft nach links
      b.style.left = x + 'px'; b.style.top = Math.max(handy[1] - (mode === 'd' ? 26 : ch * 0.15), b.offsetHeight + 70) + 'px';
    }
    return animiert;
  }

  function setStates() {
    const p = prog;
    const s = p < T.s1 ? 0 : p < T.s2 ? 1 : p < T.s3 ? 2 : p < T.s4 ? 3 : 4;
    steps.forEach(el => el.classList.toggle('is-aktiv', +el.dataset.step === s));
    bubbles[0] && bubbles[0].classList.toggle('is-aktiv', p > T.s2 + 0.03 && p < (mode === 'd' ? T.s4 - 0.02 : T.s3 + 0.03));
    bubbles[1] && bubbles[1].classList.toggle('is-aktiv', p > T.s4 + 0.01 && p < T.vid0 + 0.1);
  }

  let lastP = -1, anim = false;
  function render(t) {
    if (dirty || anim) { anim = draw(t); dirty = false; }
    if (prog !== lastP) { setStates(); lastP = prog; }
    requestAnimationFrame(render);
  }

  addEventListener('resize', () => { resize(); dirty = true; }, { passive: true });
  portraitMQ.addEventListener('change', () => {
    if (pickMode() === mode) return;
    mode = pickMode(); list = files();
    poster.src = src(mode, reduced ? count() - 1 : 0);
    hero.classList.remove('is-ready'); load(); loadStill(); cw = 0; resize();
  });
  window.__heroStats = () => { const f = frames.filter(Boolean); return { mode, touch, dpr, frames: f.length, of: count(), prog, mb: Math.round([...f, still].reduce((a, x) => a + (x && x.getContext ? x.width * x.height * 4 : 0), 0) / 1e6) }; };
  window.__heroSet = v => { prog = v; dirty = true; };           // nur für Tests
  load(); loadStill(); resize(); requestAnimationFrame(render);
  if (/[?&]debug/.test(location.search)) {           // Diagnose: ?debug an die Adresse hängen
    const d = document.createElement('pre'); d.style.cssText = 'position:fixed;z-index:99;left:4px;top:80px;margin:0;padding:6px;font:11px/1.3 monospace;background:rgba(0,0,0,.75);color:#0f0;pointer-events:none;white-space:pre-wrap;max-width:96vw';
    document.body.appendChild(d); const errs = []; addEventListener('error', e => errs.push(e.message));
    let fr = 0, last = performance.now(), worst = 0;
    const tick = t => { worst = Math.max(worst, t - last); last = t; fr++; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    setInterval(() => { d.textContent = JSON.stringify(__heroStats()) + `\nfps ${fr} worst ${worst | 0}ms y ${scrollY | 0} ih ${innerHeight} cw ${cw}x${ch}\n` + errs.slice(-3).join('\n'); fr = 0; worst = 0; }, 1000);
  }
  if (reduced) { hero.classList.add('is-reduziert'); return; }

  const start = () => {
    const gsap = window.gsap, ST = window.ScrollTrigger;
    if (!gsap || !ST) {
      const upd = () => { prog = clamp(scrollY / (innerHeight * 4)); dirty = true; };
      addEventListener('scroll', upd, { passive: true }); upd();
      return;
    }
    gsap.registerPlugin(ST);
    const state = { p: 0 };
    gsap.to(state, {
      p: 1, ease: 'none',
      onUpdate: () => { prog = state.p; dirty = true; },   // hochkant ändert sich mit prog auch der Ausschnitt
      scrollTrigger: {
        trigger: hero, pin: true, start: 'top top',
        end: () => '+=' + Math.round(innerHeight * (portraitMQ.matches ? 4.2 : 4.6)),
        scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true,
      },
    });
    addEventListener('load', () => ST.refresh());
  };
  if (document.readyState === 'complete') start(); else addEventListener('DOMContentLoaded', start);
})();
