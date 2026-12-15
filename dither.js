(() => {
  const TILE = 256, FRAME_MS = 83, MAX_CELLS = 130000;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.className = 'dither-sky';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;image-rendering:pixelated;opacity:0;transition:opacity 1.2s ease;';
  document.body.insertBefore(canvas, document.body.firstChild);

  // Palette: index 0 darkest (sky), 3 brightest cloud. Packed ABGR for little-endian Uint32 writes.
  const fallback = ['#020102', '#241a17', '#4a372d', '#7a604f'];
  const palette = new Uint32Array(4);
  const loadPalette = () => {
    const css = getComputedStyle(document.documentElement);
    fallback.forEach((fb, i) => {
      let v = css.getPropertyValue('--dither-' + i).trim();
      if (!/^#[0-9a-f]{6}$/i.test(v)) v = fb;
      const n = parseInt(v.slice(1), 16);
      palette[i] = (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
    });
  };
  loadPalette();

  // 8x8 Bayer matrix, standard recursive order.
  let bayer = [[0]];
  while (bayer.length < 8) {
    const n = bayer.length, m = [];
    for (let y = 0; y < 2 * n; y++) {
      m.push([]);
      for (let x = 0; x < 2 * n; x++) {
        const q = [0, 2, 3, 1][(y >= n ? 2 : 0) + (x >= n ? 1 : 0)];
        m[y].push(4 * bayer[y % n][x % n] + q);
      }
    }
    bayer = m;
  }

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // Tileable fractal value noise: lattice periods divide TILE, so every octave wraps.
  const noise = new Float32Array(TILE * TILE);
  (() => {
    let s = 1337;
    const rnd = () => { // mulberry32
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    [8, 16, 32, 64].forEach((p, o) => {
      const lat = Array.from({ length: p * p }, rnd), amp = 0.5 ** o, k = p / TILE;
      for (let y = 0; y < TILE; y++) {
        const fy = y * k, y0 = Math.floor(fy), ty = smooth(0, 1, fy - y0);
        for (let x = 0; x < TILE; x++) {
          const fx = x * k, x0 = Math.floor(fx), tx = smooth(0, 1, fx - x0);
          const g = (i, j) => lat[(j % p) * p + (i % p)];
          const top = g(x0, y0) + (g(x0 + 1, y0) - g(x0, y0)) * tx;
          const bot = g(x0, y0 + 1) + (g(x0 + 1, y0 + 1) - g(x0, y0 + 1)) * tx;
          noise[y * TILE + x] += amp * (top + (bot - top) * ty);
        }
      }
    });
    let lo = Infinity, hi = -Infinity;
    for (const v of noise) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (let i = 0; i < noise.length; i++) noise[i] = (noise[i] - lo) / (hi - lo);
  })();

  const N = (u, v) => { // bilinear sample with wrap-around
    const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
    const xa = x0 & 255, ya = y0 & 255, xb = (xa + 1) & 255, yb = (ya + 1) & 255; // TILE is 256
    const top = noise[ya * TILE + xa] * (1 - fx) + noise[ya * TILE + xb] * fx;
    const bot = noise[yb * TILE + xa] * (1 - fx) + noise[yb * TILE + xb] * fx;
    return top * (1 - fy) + bot * fy;
  };

  let img, px, w, h;
  const size = () => {
    // Whole-pixel cells: 3px, larger on big screens so one frame stays near 10 ms.
    const cell = Math.max(3, Math.ceil(Math.sqrt(innerWidth * innerHeight / MAX_CELLS)));
    w = canvas.width = Math.ceil(innerWidth / cell);
    h = canvas.height = Math.ceil(innerHeight / cell);
    img = ctx.createImageData(w, h);
    px = new Uint32Array(img.data.buffer);
  };

  const draw = () => {
    const t = (Date.now() / 1000) % 100000;
    for (let y = 0, i = 0; y < h; y++) {
      const ny = y / h, row = bayer[y & 7], my = 0.5 * smooth(0.3, 1, ny);
      for (let x = 0; x < w; x++, i++) {
        const nx = x / w;
        const v = 0.65 * N(x * 0.5 + t * 1.2, y * 0.5 + t * 0.35) + 0.35 * N(x * 0.9 - t * 0.7, y * 0.9 + 40 + t * 0.2);
        const m = my + 0.5 * ((nx - 0.5) * 2) ** 2;
        const level = Math.min(1, Math.max(0, (v - 0.55 + 0.6 * m) * 2.2));
        px[i] = palette[Math.min(3, Math.floor(level * 3 + (row[x & 7] + 0.5) / 64))];
      }
    }
    ctx.putImageData(img, 0, 0);
  };

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0, last = 0, shown = false, resizing = 0;
  const show = () => {
    if (shown) return;
    shown = true;
    if (reduce.matches) canvas.style.transition = 'none';
    canvas.style.opacity = '1';
  };
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    if (now - last < FRAME_MS) return;
    last = now;
    draw();
    show();
  };
  const sync = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (reduce.matches) { draw(); show(); } else raf = requestAnimationFrame(loop);
  };

  size();
  sync();
  new MutationObserver(() => {
    loadPalette();
    draw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  reduce.addEventListener('change', sync);
  addEventListener('resize', () => {
    if (resizing) return;
    resizing = requestAnimationFrame(() => { resizing = 0; size(); draw(); });
  });
})();
