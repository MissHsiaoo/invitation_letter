/* Adapted from Agent-Hub-Community/agent-hub-community.github.io, src/GenesisHero.jsx @ 6dcca77. */
(() => {
  const HANDS_SPLIT = .495;
  // Similar visual densities preserve shading without turning flat areas into
  // long strings of the same character. Every glyph is printable ASCII.
  const GLYPH_BANDS = [".,:'`", ':;!|il', 'irslt/\\', 'vxzc+=*', 'aeknu235', 'AXYhHZ4', 'GMODU69', 'SW%Q8B&', '@#MWB8&'];

  function cellNoise(seed) {
    let value = Math.imul(seed ^ (seed >>> 16), 0x21f0aaad);
    value = Math.imul(value ^ (value >>> 15), 0x735a2d97);
    return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
  }
  let charset = [];
  let poolIndices = [];
  function compileBands(input) {
    const bands = Array.isArray(input) && input.length >= 4 ? input : GLYPH_BANDS;
    const nextCharset = [];
    const charIndex = new Map();
    const nextPools = bands.map(band => {
      const arr = new Uint8Array(band.length);
      for (let i = 0; i < band.length; i++) {
        const ch = band[i];
        let idx = charIndex.get(ch);
        if (idx === undefined) { idx = nextCharset.length; charIndex.set(ch, idx); nextCharset.push(ch); }
        arr[i] = idx;
      }
      return arr;
    });
    charset = nextCharset;
    poolIndices = nextPools;
  }
  compileBands(GLYPH_BANDS);
  const host = document.querySelector(".hands-field");
  const canvases = Array.from(host.querySelectorAll("canvas"));
  const contexts = canvases.map(canvas => canvas.getContext('2d'));
  if (contexts.some(context => !context)) return;
  const sample = document.createElement('canvas');
  const sampler = sample.getContext('2d', { willReadFrequently: true });
  if (!sampler) return;
  const atlases = [document.createElement('canvas'), document.createElement('canvas')];
  const atlasContexts = atlases.map(canvas => canvas.getContext('2d'));
  const alphaLut = new Float32Array(256);
  const source = new Image();
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let fields = [[], []], width = 0, height = 0, cellX = 0, cellY = 0, ratio = 1;
  let spriteW = 0, spriteH = 0, bw = 0, bh = 0;
  const handColors = ['#c5d6e8', '#efece4'], glyphWeight = 500, opacityFloor = .18;
  let frame = 0, clock = 0, last = 0, lastDraw = 0, loaded = false, visible = true;
  let paused = preference.matches, active = true;

  function rebuildAlphaLut() {
    const span = .98 - opacityFloor;
    for (let i = 0; i < 256; i++) {
      alphaLut[i] = Math.min(.98, opacityFloor + Math.pow(i / 255, .75) * span);
    }
  }
  function rebuildAtlases() {
    if (!loaded || !cellY) return;
    spriteW = Math.max(8, Math.ceil(cellX * 1.6));
    spriteH = Math.max(8, Math.ceil(cellY * 1.6));
    bw = Math.ceil(spriteW * ratio);
    bh = Math.ceil(spriteH * ratio);
    const font = `${glyphWeight} ${cellY * .82}px SFMono-Regular, Consolas, monospace`;
    for (let hand = 0; hand < 2; hand++) {
      const atlas = atlases[hand], ctx = atlasContexts[hand];
      atlas.width = charset.length * bw;
      atlas.height = bh;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, charset.length * spriteW, spriteH);
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = handColors[hand];
      const cy = spriteH * .5;
      for (let i = 0; i < charset.length; i++) {
        ctx.fillText(charset[i], (i + .5) * spriteW, cy);
      }
    }
  }
  function breathe() {
    const amplitude = Math.min(8, Math.max(3, width * .004));
    canvases.forEach((canvas, hand) => {
      // The inner canvas breathes independently of its parent's scroll motion.
      // A slight phase offset keeps the two hands from moving in lockstep.
      const phase = clock * Math.PI * 2 / 7.8 + hand * .42;
      const breath = paused ? 0 : Math.sin(phase);
      const turn = breath * (hand ? -.24 : .28);
      canvas.style.transform = `translate3d(0, ${(-breath * amplitude).toFixed(2)}px, 0) rotate(${turn.toFixed(3)}deg)`;
    });
  }
  function draw() {
    const t1 = clock * .8, t2 = clock * .4, t3 = clock * .6;
    for (let hand = 0; hand < 2; hand++) {
      const context = contexts[hand], atlas = atlases[hand], list = fields[hand];
      context.clearRect(0, 0, width, height);
      for (let i = 0; i < list.length; i++) {
        const point = list[i];
        if (!paused && clock >= point.nextChange) {
          point.revision += 1;
          const random = cellNoise(point.seed + point.revision * 104729);
          point.glyph = (point.glyph + 1 + Math.floor(random * (point.pool.length - 1))) % point.pool.length;
          point.nextChange = clock + 3.5 + cellNoise(point.seed + point.revision * 130363) * 5;
        }
        const wave = Math.sin(point.kx - t1) * Math.sin(point.ky + t2);
        const li = ((point.light + wave * .025) * 255) | 0;
        context.globalAlpha = alphaLut[li < 0 ? 0 : li > 255 ? 255 : li];
        const si = point.pool[point.glyph];
        context.drawImage(atlas, si * bw, 0, bw, bh,
          point.dx0 + Math.sin(t3 + point.phase) * .3,
          point.dy0 + wave * .35, spriteW, spriteH);
      }
      context.globalAlpha = 1;
    }
  }
  function resize() {
    if (!loaded) return;
    width = host.clientWidth;
    if (!width) return;
    height = width * source.height / source.width;
    // Bound the backing bitmap, not the composition's CSS width, on large displays.
    ratio = Math.min(devicePixelRatio || 1, 2, 4096 / width);
    canvases.forEach((canvas, index) => {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      contexts[index].setTransform(ratio, 0, 0, ratio, 0, 0);
    });
    const columns = Math.max(100, Math.min(380, Math.round(width / 5.2)));
    const rows = Math.round(columns * source.height / source.width * .55);
    cellX = width / columns; cellY = height / rows;
    rebuildAtlases();
    const halfW = spriteW * .5, halfH = spriteH * .5;
    sample.width = columns; sample.height = rows; sampler.drawImage(source, 0, 0, columns, rows);
    const pixels = sampler.getImageData(0, 0, columns, rows).data;
    fields = [[], []];
    for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
      const i = (y * columns + x) * 4;
      const light = (pixels[i] * .2126 + pixels[i + 1] * .7152 + pixels[i + 2] * .0722) / 255;
      if (light < .055) continue;
      const shade = Math.pow(light, .82);
      const pool = poolIndices[Math.min(poolIndices.length - 1, Math.floor(shade * poolIndices.length))];
      const seed = x + y * columns + 1;
      const px = (x + .5) * cellX, py = (y + .5) * cellY;
      fields[(x + .5) / columns < HANDS_SPLIT ? 0 : 1].push({
        dx0: px - halfW, dy0: py - halfH, kx: px * .012, ky: py * .014, light: shade,
        phase: cellNoise(seed + 3571) * Math.PI * 2, pool, seed,
        glyph: Math.floor(cellNoise(seed) * pool.length), revision: 0,
        nextChange: clock + .5 + cellNoise(seed + 7919) * 8,
      });
    }
    breathe(); draw(); host.classList.add('is-ready');
  }
  function tick(now) {
    frame = 0;
    if (!visible || !active || paused || document.hidden || !loaded) return;
    clock += Math.min(now - (last || now), 100) / 1000; last = now;
    breathe();
    // Smooth whole-hand motion at display refresh rate; redraw the characters
    // at about 20 fps to avoid rasterizing two large canvases on every frame.
    if (now - lastDraw > 48) { lastDraw = now; draw(); }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame); last = 0; lastDraw = 0;
    if (loaded) {
      breathe(); draw();
      if (!paused && active && visible && !document.hidden) frame = requestAnimationFrame(tick);
    }
  }

  rebuildAlphaLut();
  document.addEventListener('invitation:cover-active', event => {
    if (active !== event.detail) { active = event.detail; sync(); }
  });
  const change = event => { paused = event.matches; sync(); };
  if (preference.addEventListener) preference.addEventListener('change', change);
  else preference.addListener(change);
  document.addEventListener('visibilitychange', sync);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
  else window.addEventListener('resize', resize);
  source.onload = () => { loaded = true; resize(); sync(); };
  source.src = host.querySelector('img').src;
})();
