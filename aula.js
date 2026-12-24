/*
 * The page is a short course: eight activities, each one opens a flower of the
 * araguaney, and the flowers open the threads of the sky from the night to the dawn.
 * No library and no request to anyone: what the visitor does stays in this browser.
 */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (selector, from = document) => from.querySelector(selector);
  const $$ = (selector, from = document) => [...from.querySelectorAll(selector)];
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const smooth = k => k * k * (3 - 2 * k);
  const RAD = Math.PI / 180;
  const SVG = 'http://www.w3.org/2000/svg';

  function el(name, attributes = {}, parent) {
    const node = document.createElement(name);
    for (const [key, value] of Object.entries(attributes)) node[key] = value;
    parent?.append(node);
    return node;
  }
  function draw(name, attributes, parent) {
    const node = document.createElementNS(SVG, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    parent?.append(node);
    return node;
  }
  /** The same drawing for everyone: no Math.random in the scenery. */
  function seeded(seed) {
    let state = seed;
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /** A smooth curve through a list of points of any size. */
  function spline(points, t) {
    const at = clamp(t, 0, 1) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(at));
    const k = at - i;
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    return b.map((_, n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * k + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * k * k + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * k ** 3));
  }
  /** Sizes a canvas to its box and returns the pixels of the screen for each one of the page. */
  function fit(canvas, most = 2) {
    const ratio = Math.min(most, devicePixelRatio || 1);
    const box = canvas.getBoundingClientRect();
    const width = Math.round(box.width * ratio), height = Math.round(box.height * ratio);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    return ratio;
  }

  /** How much the page has grown on a big monitor: what is drawn grows the same. */
  const grown = () => parseFloat(getComputedStyle(root).fontSize) / 16;
  const NARROW = matchMedia('(max-width: 58.6875em)'), LOW = matchMedia('(max-height: 32.5em) and (min-width: 38.8125em)');
  /** Zooming in makes the window smaller, and on a big monitor the page follows the window: without this, the zoom would change nothing. */
  const frame = {};
  function holdZoom() {
    root.style.fontSize = '';
    if (outerWidth !== frame.width || outerHeight !== frame.height) {
      Object.assign(frame, { width: outerWidth, height: outerHeight, ratio: devicePixelRatio, size: grown() });
    } else if (devicePixelRatio > frame.ratio) {
      const size = Math.min(frame.size, innerWidth / 1024);
      if (size > grown()) root.style.fontSize = `${size * 16}px`;
    }
  }
  holdZoom();
  addEventListener('resize', holdZoom);

  // ---- The course ----

  /** The activities in the order of the page, and what the button that leads to each one says. */
  const STEPS = [
    { id: 'inicio' },
    { id: 'equipo', leads: 'asignar un curso' },
    { id: 'seguir', leads: 'seguir donde ibas' },
    { id: 'pregunta', leads: 'los exámenes' },
    { id: 'juego', leads: 'cuánto juego hay' },
    { id: 'marca', leads: 'tu marca' },
    { id: 'datos', leads: 'qué datos recibe' },
    { id: 'certificado', leads: 'el certificado' },
  ];
  const STORE = 'aula-core-flores';

  /** Kept in the order in which they were lit. */
  const lit = new Set();
  const isDone = () => lit.size === STEPS.length;
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? '[]');
      for (const id of Array.isArray(saved) ? saved : []) if (STEPS.some(item => item.id === id)) lit.add(id);
    } catch { /* A browser that blocks storage only forgets the flowers. */ }
  }
  function save() {
    try {
      if (lit.size) localStorage.setItem(STORE, JSON.stringify([...lit]));
      else localStorage.removeItem(STORE);
    } catch { /* Same as above. */ }
  }

  // ---- Movement ----

  const wantsCalm = matchMedia('(prefers-reduced-motion: reduce)');
  let moving = !wantsCalm.matches;
  const onMotion = [];
  function setMotion(on) {
    moving = on;
    root.classList.toggle('motion', on);
    $('.hud [data-motion]').setAttribute('aria-pressed', String(on));
    if (!on) interrupt();
    for (const listener of onMotion) listener();
  }
  /** Calls `frame(now)` while the element is on the screen and the visitor allows movement. */
  function animate(element, frame) {
    let id = 0, visible = false;
    const step = now => {
      id = 0;
      if (!visible || !moving) return;
      frame(now / 1000, false);
      id = requestAnimationFrame(step);
    };
    const wake = () => {
      if (visible && moving) id ||= requestAnimationFrame(step);
      else if (!moving) frame(performance.now() / 1000, true);
    };
    // Without the margin, a picture that only touches the edge of the screen would go on drawing.
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }, { rootMargin: '-1px' }).observe(element);
    onMotion.push(wake);
    return wake;
  }

  // ---- Sound: the last flower plays the end of a piece for two guitars, with recorded instruments ----

  let audio = null, music = null, voice = null, wish = null;
  let soundOn = true;
  /** Safari only opens the sound inside a touch, so the touch that may open the last flower opens it. */
  function openSound() {
    if (!window.AudioContext) return false;
    audio ??= new AudioContext();
    if (audio.state !== 'running') audio.resume().catch(() => {});
    return true;
  }
  /** The music travels in a file of its own, and only to whoever is about to hear it. */
  function loadMusic() {
    if (!music) {
      music = new Promise((resolve, reject) => {
        const file = document.createElement('script');
        file.src = 'cancion.js';
        file.onload = () => resolve(window.Cancion);
        file.onerror = () => { file.remove(); reject(); };
        document.head.append(file);
      }).then(async pieces => {
        // Decoded apart from the player, which a browser keeps closed until the first touch.
        const reader = new OfflineAudioContext(2, 1, 48000);
        const read = base64 => reader.decodeAudioData(Uint8Array.from(atob(base64), letter => letter.charCodeAt(0)).buffer);
        const [song, tuning] = await Promise.all([read(pieces.song), read(pieces.tuning)]);
        return { song, tuning };
      });
      music.catch(() => { music = null; });
    }
    return music;
  }
  function silence() {
    wish = null;
    root.classList.remove('is-singing');
    if (!voice) return;
    voice.volume.gain.setTargetAtTime(0, audio.currentTime, 0.04);
    voice.source.stop(audio.currentTime + 0.25);
    voice = null;
  }
  function play(piece) {
    silence();
    const source = audio.createBufferSource(), volume = audio.createGain();
    source.buffer = piece;
    source.connect(volume).connect(audio.destination);
    source.onended = () => {
      if (voice?.source !== source) return;
      voice = null;
      root.classList.remove('is-singing');
    };
    voice = { source, volume };
    source.start();
    root.classList.add('is-singing');
  }
  /** A browser that keeps the sound closed opens it with some later touch: by then the music is out of place. */
  function perform(name, patience, { started, failed } = {}) {
    if (!soundOn || !openSound()) return;
    const until = performance.now() + patience, mine = wish = {};
    Promise.all([loadMusic(), audio.resume()]).then(([pieces]) => {
      if (wish !== mine) return;
      wish = null;
      if (performance.now() > until) return;
      play(pieces[name]);
      started?.();
    }, () => {
      if (wish !== mine) return;
      wish = null;
      failed?.();
    });
  }
  const PLAYS = ' Suena música de guitarra: la detienes con el botón Música o con Escape.';
  function sing(patience = 1500) {
    const button = $('[data-song]'), status = $('[data-announce]');
    perform('song', patience, {
      started() {
        button.textContent = 'Oír la música';
        status.textContent = status.textContent.replace(PLAYS, '') + PLAYS;
      },
      failed() { button.textContent = 'No se pudo cargar la música. Probar otra vez'; },
    });
  }
  /** «Cam, bur, pin, tón»: how a cuatro is tuned, on the same guitar, to answer whoever turns the sound on. */
  const tune = () => perform('tuning', 5000);
  function setSound(on) {
    soundOn = on;
    $('[data-sound]').setAttribute('aria-pressed', String(on));
    if (!on) return silence();
    // An iPhone in silent mode mutes a page's music unless it says that it is what the person asked for.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  }

  // ---- Macaws in the air: every bird follows a curve through the picture ----

  const LENS = 40;
  const HALF = Math.tan((LENS / 2) * RAD);
  /** For a browser without WebGL, the flat macaw of the page. */
  let flatParts = null;
  function flatMacaw(context, x, y, size, heading, beat) {
    flatParts ??= $$('#macaw path, #macaw circle').map(node => {
      const path = node.tagName === 'circle' ? new Path2D() : new Path2D(node.getAttribute('d'));
      if (node.tagName === 'circle') path.arc(node.getAttribute('cx'), node.getAttribute('cy'), node.getAttribute('r'), 0, 7);
      return { path, fill: node.getAttribute('fill'), wing: Boolean(node.closest('.macaw__wing')) };
    });
    context.save();
    context.translate(x, y);
    context.scale(size * Math.sign(heading || 1), size);
    context.translate(-150, -78);
    for (const { path, fill, wing } of flatParts) {
      context.save();
      if (wing) { context.translate(0, 78); context.scale(1, 0.2 + 0.8 * Math.cos(beat)); context.translate(0, -78); }
      context.fillStyle = fill;
      context.fill(path);
      context.restore();
    }
    context.restore();
  }
  function createFlock() {
    let birds = [];
    /** x and y go in screens, from the top left corner; the depth, in wing lengths. */
    const place = ({ path, shift }, t, aspect) => {
      const [x, y, depth] = spline(path, t);
      return [(x * 2 - 1) * HALF * aspect * depth + shift[0], (1 - y * 2) * HALF * depth + shift[1], shift[2] - depth];
    };
    const heading = (from, to) => Math.atan2(to[0] - from[0], to[2] - from[2]);
    return {
      flying: () => birds.length,
      /** Macaws mate for life and fly side by side. */
      pair(path, kind, now, seconds = 9) {
        if (birds.length < 12) [[0, 0, 0], [1.8, -0.8, -1.8]].forEach((shift, i) => birds.push({ path, kind, seconds, shift, born: now + i * 0.2, phase: i * 1.9 }));
      },
      paint(context, width, height, now, daylight) {
        birds = birds.filter(bird => now < bird.born + bird.seconds);
        const aspect = width / height;
        const list = birds.filter(bird => now >= bird.born).map(bird => {
          const age = now - bird.born;
          const t = age / bird.seconds, step = 0.012;
          const [before, here, after] = [t - step, t, t + step].map(at => place(bird, at, aspect));
          const turn = heading(here, after) - heading(before, here);
          const bend = Math.atan2(Math.sin(turn), Math.cos(turn)) / (step * bird.seconds);
          const forward = after.map((n, i) => n - before[i]);
          return {
            kind: bird.kind, place: here, forward, frame: Guacamayas.frame(forward, clamp(bend * 0.8, -1.1, 1.1)),
            beat: age * 11.5 + bird.phase, sway: age * 3,
            // A few wingbeats and a glide.
            power: 0.28 + 0.72 * smooth(clamp(Math.sin(age * 1.15 + bird.phase) * 1.5 + 1, 0, 1)),
          };
        });
        if (!list.length) return;
        if (Guacamayas.ready()) {
          const fine = Math.min(1, Math.sqrt(2.4e6 / (width * height)));
          const camera = { eye: [0, 0, 0], target: [0, 0, -1], field: LENS, light: [0.35, 0.8, 0.5] };
          context.drawImage(Guacamayas.paint(Math.round(width * fine), Math.round(height * fine), camera, list, daylight), 0, 0, width, height);
          return;
        }
        for (const bird of list) {
          const [x, y, z] = bird.place;
          const unit = height / 2 / HALF / -z;
          flatMacaw(context, width / 2 + x * unit, height / 2 - y * unit, (unit * 2.4) / 240, bird.forward[0], bird.beat);
        }
      },
    };
  }

  // ---- The sky: a screen of fine threads in front of the night, each one a slit through which the dawn is seen ----

  /** The ridge from west to east: the Humboldt hotel, the two peaks of the Silla and Naiguatá. */
  const RIDGE = [0.34, 0.38, 0.45, 0.5, 0.58, 0.63, 0.57, 0.5, 0.48, 0.53, 0.61, 0.7, 0.82, 0.88, 0.8, 0.73, 0.79, 0.91, 0.98, 0.9, 0.79, 0.73, 0.71, 0.77, 0.87, 0.95, 1, 0.94, 0.85, 0.77, 0.72, 0.68];
  const FAR_RIDGE = [0.5, 0.62, 0.7, 0.6, 0.72, 0.86, 0.78, 0.66, 0.8, 0.95, 0.82, 0.7, 0.76, 0.66];
  const HILL = [0.6, 0.4, 0.7, 0.5, 0.35, 0.6, 0.8, 0.5, 0.65, 0.45, 0.7, 0.55];
  function ridgeAt(x, points = RIDGE) {
    const at = clamp(x, 0, 1) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(at));
    const f = (1 - Math.cos((at - i) * Math.PI)) / 2;
    return points[i] * (1 - f) + points[i + 1] * f;
  }
  const WIDE_FLIGHTS = [
    [[1.02, 0.6, 52], [0.86, 0.47, 34], [0.68, 0.34, 20], [0.62, 0.17, 12.5], [0.79, 0.12, 8.6], [1.3, 0.24, 5.4]],
    [[1.3, 0.2, 6.2], [0.9, 0.14, 9], [0.66, 0.28, 14], [0.7, 0.45, 25], [0.86, 0.52, 44], [1.02, 0.56, 70]],
  ];
  const NARROW_FLIGHTS = [
    [[-0.3, 0.62, 12], [0.12, 0.5, 14.5], [0.5, 0.4, 14.5], [0.9, 0.44, 12], [1.45, 0.4, 8]],
    [[1.4, 0.52, 10], [0.86, 0.42, 14], [0.44, 0.42, 19], [0.22, 0.5, 32], [0.36, 0.53, 64]],
  ];
  /** How far the light reaches with 0 to 7 flowers, in radii of the moon: where it stops being whole and where it ends. */
  const LIGHT = [[-1.1, 1.5], [-0.35, 1.85], [0, 2.15], [0.35, 2.45], [0.75, 2.75], [1, 3.05], [1.25, 3.45], [1.55, 4]];
  /** The threads barely change along their height: they are drawn this many times shorter, and stretched. */
  const SHORT = 5;
  /** A colour on the way from the night to the dawn, through the one of the first light. */
  function tint(colors, light) {
    const at = clamp(light, 0, 1) * 2, i = at < 1 ? 0 : 1;
    const [a, b] = [colors[i], colors[i + 1]].map(hex => [1, 3, 5].map(n => parseInt(hex.slice(n, n + 2), 16)));
    return `rgb(${a.map((n, k) => Math.round(n + (b[k] - n) * (at - i))).join()})`;
  }

  const skies = [];
  function createSky(canvas, { text, openness, arc, full = false }) {
    const context = canvas.getContext('2d', { alpha: false });
    const [night, dawn, wall, front, earlier, slits, sides] = Array.from({ length: 7 }, () => document.createElement('canvas'));
    const screen = wall.getContext('2d');
    const flock = createFlock();
    const pointer = { x: -1, y: 0, power: 0, target: 0, phase: 0 };
    let width = 0, height = 0, base = 0, ratio = 1, born = 0, sun = null, words = null, narrow = false, unit = 1;
    let next = 1.3, turn = 0, detail = 2, late = 0, last = 0, before = null, risen = -99;
    let grid = null, disc = null, range = null, light = null, moonlight = null, crest = 0;
    let shown = 0, day = 0, dressed = -1, blend = 1, soil = 0;

    /** How much of the light passes: nothing behind the words, all of it from the sun on, along a curve that follows its shape. */
    function veil(x, y) {
      if (full || narrow) return 1;
      const from = words.right + 14 * unit, to = sun.x - sun.r * 0.5;
      return x < from ? 0 : smooth(clamp((x - from) / (to - from) - 0.13 * ((y - sun.y) / sun.r) ** 2, 0, 1));
    }

    /** The threads go by the pixels of the screen, so that all of them are equally sharp. */
    function string() {
      const pitch = Math.max(5, Math.round(clamp(width / 150, 7, 9.4 * unit) * ratio));
      const step = Math.max(10, Math.round(21 * unit * ratio));
      const foot = (base - sun.span * 0.055) * ratio;
      const middle = Math.round(sun.x * ratio) + (pitch % 2) / 2;
      const before = Math.ceil(middle / pitch);
      const columns = before + Math.ceil((canvas.width - middle) / pitch) + 1;
      const rows = Math.ceil(foot / step) + 1;
      const make = () => new Float32Array(columns * rows);
      grid = { pitch, step, columns, rows, xs: new Float32Array(columns), ys: new Float32Array(rows), far: make(), veils: make(), left: 0, stirred: null, dawn: make(), west: make(), east: make(), none: make(), most: 0 };
      for (let j = 0; j < rows; j++) grid.ys[j] = Math.min(foot, j * step);
      for (let i = 0; i < columns; i++) {
        const x = grid.xs[i] = middle + (i - before) * pitch;
        for (let j = 0; j < rows; j++) {
          const q = grid.far[i * rows + j] = Math.hypot(x / ratio - sun.x, grid.ys[j] / ratio - sun.y) / sun.r;
          grid.veils[i * rows + j] = veil(x / ratio, grid.ys[j] / ratio);
          if (q > grid.most) grid.most = q;
        }
      }
      const first = Math.floor(grid.veils.findIndex(share => share > 0) / rows);
      grid.left = clamp(Math.floor(grid.xs[first] - pitch), 0, canvas.width);
      for (const strip of [slits, sides]) {
        strip.width = canvas.width;
        strip.height = Math.ceil(canvas.height / SHORT);
      }
    }
    /** Fills every thread at once: long spindles that go `west` and `east` of their axis, in pixels. */
    function weave(c, west, east, fill, from = 0, to = canvas.width) {
      const { columns, rows, xs, ys } = grid;
      c.fillStyle = fill;
      c.beginPath();
      for (let i = 0; i < columns; i++) {
        const x = xs[i], at = i * rows;
        if (x < from - grid.pitch || x > to + grid.pitch) continue;
        for (let j = 0; j < rows; j++) {
          if (west[at + j] + east[at + j] < 0.02) continue;
          const top = j;
          while (j + 1 < rows && west[at + j + 1] + east[at + j + 1] >= 0.02) j++;
          c.moveTo(x, ys[Math.max(0, top - 1)]);
          // Where the width does not change, two points are enough.
          for (let k = top; k <= j; k++) if (k === top || k === j || east[at + k] !== east[at + k - 1] || east[at + k] !== east[at + k + 1]) c.lineTo(x + east[at + k], ys[k]);
          c.lineTo(x, ys[Math.min(rows - 1, j + 1)]);
          for (let k = j; k >= top; k--) if (k === top || k === j || west[at + k] !== west[at + k - 1] || west[at + k] !== west[at + k + 1]) c.lineTo(x - west[at + k], ys[k]);
          c.closePath();
        }
      }
      c.fill();
    }

    function ground(c, foot, points, bottom, rise, fill) {
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(0, foot);
      for (let x = 0; x <= width + 3; x += 3) c.lineTo(x, foot - sun.span * (bottom + rise * ridgeAt(x / width, points)));
      c.lineTo(width, foot);
      c.fill();
    }
    function paint(target, isDawn) {
      target.width = canvas.width;
      target.height = Math.round(base * ratio);
      const c = target.getContext('2d', { alpha: false });
      c.fillStyle = isDawn ? '#ff8c6b' : '#0e2f7a';
      c.fillRect(0, 0, target.width, target.height);
      // The halos are threads too: each colour thins out over the one behind it.
      const halos = isDawn
        ? [[4.6, 2.4, '#ffa27c'], [3.5, 1.9, '#ffb98a'], [2.6, 1.4, '#ffd19a'], [1.85, 1, '#ffe5b0']]
        : [[3.3, 1.2, '#12388c'], [2.05, 0.9, '#1a4aa6']];
      for (const [end, whole, fill] of halos) {
        const { far, veils, pitch, dawn: half } = grid;
        for (let n = 0; n < far.length; n++) half[n] = smooth(clamp((end - far[n]) / (end - whole), 0, 1)) * (isDawn ? 1 : veils[n]) * (pitch / 2 + 0.3);
        weave(c, half, half, fill);
      }
      c.scale(ratio, ratio);
      const { x: sx, y: sy, r, span } = sun;
      const rand = seeded(11);
      if (!isDawn) {
        c.fillStyle = '#c7d5fb';
        for (let i = 0; i < 130; i++) {
          const size = (rand() < 0.2 ? 2.6 : 1.6) * unit;
          const x = rand() * width, y = rand() * (base - span * 0.4);
          // A dot next to a letter reads as an accent.
          const gap = 14 * unit;
          if (x > words.left - gap && x < words.right + gap && y > words.top - gap && y < words.bottom + gap) continue;
          c.fillRect(x, y, size, size);
        }
      }
      c.fillStyle = isDawn ? '#ffc21a' : '#e9eeff';
      c.beginPath();
      c.arc(sx, sy, r, 0, Math.PI * 2);
      c.fill();
      if (!isDawn) {
        c.fillStyle = '#ccd8f8';
        for (const [dx, dy, s] of [[-0.35, -0.3, 0.2], [0.28, -0.05, 0.13], [-0.05, -0.55, 0.1], [0.45, -0.42, 0.08]]) {
          c.beginPath();
          c.arc(sx + r * dx, sy + r * dy, r * s, 0, Math.PI * 2);
          c.fill();
        }
      }
      ground(c, base, FAR_RIDGE, 0.2, 0.26, isDawn ? '#4fae83' : '#0c2b72');
      ground(c, base, RIDGE, 0.13, 0.35, isDawn ? '#0b6b4b' : '#0a2360');
      // The Humboldt hotel, the round tower on the ridge.
      const hx = width * (5 / (RIDGE.length - 1));
      const hy = base - span * (0.13 + 0.35 * RIDGE[5]);
      const hw = Math.max(5, width * 0.007);
      const floors = 11, floor = hw * 0.36;
      if (hx > words.right || hy - floors * floor > words.bottom || base < words.top) {
        c.fillStyle = isDawn ? '#fff6e6' : '#1d3f92';
        c.fillRect(hx - hw / 2, hy - floors * floor, hw, floors * floor + hw);
        c.fillRect(hx - hw * 0.62, hy - floors * floor - hw * 0.3, hw * 1.24, hw * 0.3);
        c.fillStyle = isDawn ? '#b9785a' : '#ffd76a';
        for (let i = 0; i < floors - 1; i++) c.fillRect(hx - hw / 2 + 1, hy - floors * floor + floor * (i + 0.45), hw - 2, floor * 0.42);
      }
    }

    const HILLS = ['#061845', '#0a3040', '#07402f'];
    /** Under the picture of a phone go the words: their ground stays blue until the sun is out. */
    const soilAt = level => smooth(clamp(level * 2 - 1, 0, 1));
    /** The hill, the araguaneyes and the city, whole in front of the threads: the light reaches them one by one, from the sun to the sides. */
    function dress(level) {
      const { x: sx, span, r } = sun;
      const scale = narrow ? 0.72 : unit;
      const tall = span * 0.19 + 45 * scale;
      crest = Math.max(0, Math.floor((base - tall) * ratio));
      front.width = canvas.width;
      front.height = night.height - crest;
      const c = front.getContext('2d');
      c.scale(ratio, ratio);
      const foot = front.height / ratio;
      const from = words.left + (words.right - words.left) * 0.6;
      const lightAt = x => clamp(level * 2 - Math.abs(x - sx) / Math.max(sx, width - sx), 0, 1) * (full || narrow ? 1 : smooth(clamp((x - from) / (sx - r - from), 0, 1)));
      let fill = tint(HILLS, soilAt(level));
      if (!narrow) {
        fill = c.createLinearGradient(0, 0, width, 0);
        for (let i = 0; i <= 16; i++) fill.addColorStop(i / 16, tint(HILLS, lightAt((i / 16) * width)));
      }
      ground(c, foot, HILL, 0.06, 0.12, fill);
      const place = seeded(29);
      for (let x = place() * 30; x < width; x += (34 + place() * 70) * scale) {
        const s = (6 + place() * 5) * scale;
        const y = foot - span * (0.055 + 0.1 * place());
        const bright = lightAt(x);
        c.fillStyle = tint(['#04102f', '#1c1a2c', '#3d2a1c'], bright);
        c.fillRect(x - s * 0.16, y - s * 1.6, s * 0.32, s * 1.8);
        for (const [dx, dy, k] of [[-0.85, -1.7, 0.72], [0.85, -1.7, 0.72], [0, -1.5, 0.8], [0.35, -2.4, 0.78], [-0.4, -2.5, 0.74]]) {
          c.fillStyle = tint(['#0c2b72', '#a8702f', dy < -2.4 ? '#ffd95e' : '#ffc21a'], bright);
          c.beginPath();
          c.arc(x + dx * s, y + dy * s, s * k, 0, Math.PI * 2);
          c.fill();
        }
      }
      const walls = [['#04102f', '#7d3a5e', '#fff6e6'], ['#061845', '#a34e58', '#ffe3c2'], ['#0a2054', '#8e4460', '#ffd2ae'], ['#04102f', '#b8605a', '#f4c7a0']];
      const u = scale;
      for (let x = -8, n = 0; x < width; n++) {
        const columns = 2 + Math.floor(place() * 4);
        const rows = 2 + Math.floor(place() * place() * 8);
        const w = (columns * 8 + 5) * u, h = (rows * 9 + 5) * u;
        const bright = lightAt(x + w / 2);
        const on = tint(['#ffd76a', '#ffd76a', '#c4835c'], bright), off = tint(['#12306f', '#5e2d58', '#c4835c'], bright);
        c.fillStyle = tint(walls[n % walls.length], bright);
        c.fillRect(x, foot - h, w, h);
        for (let row = 0; row < rows; row++) {
          for (let column = 0; column < columns; column++) {
            c.fillStyle = place() < 0.55 ? on : off;
            c.fillRect(x + (4 + column * 8) * u, foot - h + (4 + row * 9) * u, 4 * u, 5 * u);
          }
        }
        x += w + (place() < 0.2 ? 14 : 2) * u;
      }
    }

    function resize() {
      const box = canvas.getBoundingClientRect();
      if (!box.width) return;
      ratio = fit(canvas, detail);
      unit = grown();
      width = box.width;
      height = box.height;
      const rect = text().getBoundingClientRect();
      words = { left: rect.left - box.left, right: rect.right - box.left, top: rect.top - box.top, bottom: rect.bottom - box.top };
      // A phone on its side has no room above the words: it uses the picture of a computer.
      const low = LOW.matches;
      narrow = NARROW.matches && !low;
      // On a phone the picture goes above the words and its ground is their background.
      base = narrow ? words.top - 18 : height;
      const span = narrow ? Math.min(base * 0.8, width * 0.7) : height * 0.94;
      // Beside the words, the moon takes no more than the room they leave to it and to its branch.
      const r = narrow ? Math.min(base * 0.2, width * 0.17) : Math.min(span * (low ? 0.19 : 0.25), width * 0.165, (width - words.right) / 3);
      const reach = r * (narrow ? 1.55 : 1.5);
      const roof = $('.hud').getBoundingClientRect().bottom + 4;
      sun = { x: narrow ? width * 0.5 : Math.max(width * 0.72, words.right + r * 1.5), y: narrow ? Math.max(base - span * 0.52, roof + reach) : height - span * 0.52, r, span, reach };
      string();
      paint(night, false);
      paint(dawn, true);
      wall.width = night.width;
      wall.height = night.height;
      light = screen.createPattern(dawn, 'no-repeat');
      moonlight = screen.createPattern(night, 'no-repeat');
      // The part of the moon that the mountains leave to be seen, which no thread crosses.
      disc = new Path2D();
      const skyline = x => base - span * Math.max(0.2 + 0.26 * ridgeAt(x / width, FAR_RIDGE), 0.13 + 0.35 * ridgeAt(x / width));
      range = new Path2D();
      range.moveTo(0, wall.height);
      for (let x = 0; x <= width + 3; x += 3) range.lineTo(x * ratio, skyline(x) * ratio);
      range.lineTo(canvas.width, wall.height);
      const edge = [];
      for (let a = 0; a < 180; a++) {
        const x = sun.x + r * Math.cos(a * 2 * RAD), y = sun.y + r * Math.sin(a * 2 * RAD);
        edge.push([x * ratio, Math.min(y, skyline(x)) * ratio]);
      }
      edge.forEach(([x, y], i) => (i ? disc.lineTo(x, y) : disc.moveTo(x, y)));
      dressed = -1;
      arc?.(sun);
      render(performance.now() / 1000, true);
    }

    const ring = (q, at, thick) => Math.exp(-(((q - at) / thick) ** 2));
    /** Opens each thread to the light around it, and lays its two side threads where it leaves them room. */
    function open(seconds, now, still) {
      const { far, veils, xs, ys, rows, columns, pitch, most } = grid;
      const since = now - risen, rising = since < 3.6;
      const at = clamp(shown, 0, 1) * 8, i0 = Math.min(6, Math.floor(at));
      let [whole, end] = [0, 1].map(n => LIGHT[i0][n] + (LIGHT[i0 + 1][n] - LIGHT[i0][n]) * Math.min(1, at - i0));
      if (at > 7) { whole += (most - whole) * (at - 7); end += (most * 1.3 - end) * (at - 7); }
      // The waves that leave the sun: one when the page opens, three with the last flower, and from time to time.
      const waves = [];
      if (rising) {
        // The light holds its breath, and opens from the sun outwards.
        const k = clamp((since - 0.3) / 1.45, 0, 1), start = 2 - 0.9 * smooth(clamp(since / 0.3, 0, 1));
        whole = start + (most + 0.4 - start) * k * k * (1.6 - 0.6 * k);
        end = whole + 1.5;
        for (const wait of [0.75, 1.2, 1.65]) if (since > wait) waves.push([(since - wait) * most * 0.62, 0.5, 0.85 - wait * 0.22]);
      } else if (!still) {
        const first = seconds - 0.35, again = (seconds % 13) - 7;
        if (first > 0 && first < 3.2) waves.push([0.8 + first * 1.25, 0.42, 0.62 * smooth(1 - first / 3.2)]);
        else if (seconds > 7 && at > 0.5 && again > 0 && again < 5) waves.push([0.8 + again * most * 0.2, 0.6, 0.3 * (1 - again / 5)]);
      }
      const near = pointer.power > 0.01 ? pointer.power * 0.62 : 0;
      const px = pointer.x * width * ratio, py = pointer.y * base * ratio, spread = (sun.r * ratio * 0.95) ** 2;
      const time = still ? 1.2 : seconds * 0.35 + pointer.phase;
      const fill = 0.8 + 0.22 * smooth(clamp(at - 6, 0, 1));
      const half = pitch / 2;
      let isWhole = true, west = columns, east = -1, top = rows, bottom = -1;
      for (let i = 0; i < columns; i++) {
        const x = xs[i];
        for (let j = 0, n = i * rows; j < rows; j++, n++) {
          const q = far[n], veiled = veils[n];
          let s = veiled && q < end ? (q <= whole ? 1 : smooth((end - q) / (end - whole))) : 0;
          if (veiled) {
            if (s > 0 && s < 1) s += 0.34 * s * (1 - s) * Math.sin(q * 5.2 - time * 2.2);
            for (const [front, thick, force] of waves) if (Math.abs(q - front) < thick * 2.4) s += force * ring(q, front, thick) * ((rising ? 0.36 : 0.62) - s);
            if (near) s += near * Math.exp(-((x - px) ** 2 + (ys[j] - py) ** 2) / spread) * (0.6 - s);
            s *= veiled;
          }
          if (s < 0.004) { grid.dawn[n] = grid.west[n] = grid.east[n] = 0; isWhole = false; continue; }
          if (s > 0.985) { grid.dawn[n] = half + 0.35; grid.west[n] = grid.east[n] = 0; continue; }
          isWhole = false;
          if (i < west) west = i;
          if (i > east) east = i;
          if (j < top) top = j;
          if (j > bottom) bottom = j;
          grid.dawn[n] = s * (half + 0.35);
          // Which of the two colours wins drifts from thread to thread, as if a second screen beat against this one.
          const beat = 0.5 + 0.46 * Math.sin(i * 0.23 + ys[j] / rows / 9 + q * 1.3 - time * 2);
          const room = Math.min(1 - s, s * 1.7) * fill * pitch;
          grid.west[n] = s * half + room * beat;
          grid.east[n] = s * half + room * (1 - beat);
        }
      }
      // Outside of this box, every thread is still closed, or already whole.
      const stirred = east < 0 ? null : [xs[west] - pitch, ys[Math.max(0, top - 1)], xs[east] + pitch, bottom > rows - 3 ? wall.height : ys[bottom + 1]];
      return { isWhole, stirred, isRising: rising, lively: waves.length > 0 || near > 0 };
    }

    function hang(seconds, now, still) {
      const { isWhole, stirred, isRising, lively } = open(seconds, now, still);
      // The city changes in the whole picture, and the light, in all the threads; at rest, only the threads that move are drawn again.
      const all = still || blend < 1 || changing;
      let boxes = [stirred, grid.stirred].filter(Boolean);
      grid.stirred = stirred;
      changing = blend < 1;
      if (all || isRising || turning) boxes = [[0, 0, wall.width, wall.height]];
      if (!boxes.length) return 0.2;
      const c = screen, sunny = day > 0.995;
      const side = (n, pick) => Math.round(pick(...boxes.map(box => box[n])));
      const left = Math.max(grid.left, side(0, Math.min)), top = Math.max(0, side(1, Math.min));
      const wide = Math.min(wall.width, side(2, Math.max)) - left, tall = Math.min(wall.height, side(3, Math.max)) - top;
      c.save();
      c.beginPath();
      c.rect(left, top, wide, tall);
      c.clip();
      if (isWhole) c.drawImage(dawn, 0, 0);
      else {
        for (const [strip, threads] of [[slits, [[grid.dawn, grid.dawn, '#fff']]], [sides, [[grid.west, grid.none, '#3cc4cf'], [grid.none, grid.east, '#ff5a3c']]]]) {
          const thin = strip.getContext('2d');
          thin.setTransform(1, 0, 0, 1, 0, 0);
          thin.clearRect(0, 0, strip.width, strip.height);
          thin.scale(1, 1 / SHORT);
          for (const thread of threads) weave(thin, ...thread, left, left + wide);
        }
        // From front to back: the slits, the dawn that is seen through them, their side threads and the night.
        const lay = (picture, how) => { c.globalCompositeOperation = how; c.drawImage(picture, left, top, wide, tall, left, top, wide, tall); };
        const stretch = (strip, how) => { c.globalCompositeOperation = how; c.drawImage(strip, left, top / SHORT, wide, tall / SHORT, left, top, wide, tall); };
        c.clearRect(left, top, wide, tall);
        stretch(slits, 'source-over');
        lay(dawn, 'source-in');
        stretch(sides, 'destination-over');
        lay(night, 'destination-over');
        c.globalCompositeOperation = 'source-over';
        // At first the light is only behind the mountain, which wakes up little by little.
        const asleep = 1 - smooth(clamp(shown * 2.1, 0, 1));
        if (asleep) {
          c.globalAlpha = asleep;
          c.fillStyle = moonlight;
          c.fill(range);
          c.globalAlpha = 1;
        }
        c.fillStyle = sunny ? light : moonlight;
        c.fill(disc);
        if (!sunny && day > 0.005) {
          // The moon turns into the sun thread by thread, from its centre.
          c.save();
          c.clip(disc);
          c.fillStyle = light;
          const size = sun.r * ratio;
          for (const x of grid.xs) {
            const k = smooth(clamp(day * 2 - Math.abs(x - sun.x * ratio) / size, 0, 1));
            if (k > 0) c.fillRect(x - (grid.pitch / 2 + 0.35) * k, sun.y * ratio - size, (grid.pitch + 0.7) * k, size * 2);
          }
          c.restore();
        }
      }
      if (all) {
        c.restore();
        if (left) c.drawImage(night, 0, 0, left, tall, 0, 0, left, tall);
        if (changing) c.drawImage(earlier, 0, crest);
        c.globalAlpha = smooth(blend);
      }
      c.drawImage(front, 0, crest);
      c.globalAlpha = 1;
      if (!all) c.restore();
      return isRising || turning || changing ? 0 : lively ? 0.03 : 0.045;
    }

    // Seconds until the next change of the threads: at rest their colours drift so slowly that some twenty times per second are enough.
    let wait = 0, hung = 0, crossed = false, changing = false, turning = false;
    function render(now, still) {
      if (!width) return;
      if (!born && !still) born = now;
      const seconds = now - born;
      if (!still) {
        // A machine that cannot keep up draws fewer pixels.
        const gap = now - last;
        last = now;
        late = gap > 0.034 && gap < 0.3 ? late + 1 : Math.max(0, late - 1);
        if (late > 45 && detail > 1) { detail = 1; resize(); return; }
      }
      const level = openness();
      // The last flower brings the sun out, and the light opens from it towards the sides.
      if (before !== null && before < 1 && level === 1 && !still) {
        risen = now;
        next = seconds + 16;
        (narrow ? NARROW_FLIGHTS : WIDE_FLIGHTS).forEach((path, i) => flock.pair(path, i ? 'azul' : 'bandera', now + 1 + i * 2, narrow ? 8 : 10));
      }
      before = level;
      const noon = Number(level > 0.49);
      if (still) { shown = level; day = noon; soil = soilAt(level); pointer.power = 0; }
      else {
        shown = now - risen < 3.6 || Math.abs(level - shown) < 0.001 ? level : shown + (level - shown) * 0.05;
        if (dressed === level) soil += (soilAt(level) - soil) * 0.05;
        day = clamp(day + Math.sign(noon - day) * 0.016, Math.min(day, noon), Math.max(day, noon));
        pointer.power += (pointer.target - pointer.power) * 0.08;
        if (pointer.power < 0.01 && !pointer.target) pointer.power = 0;
      }
      if (dressed !== level && (still || now - risen > 0.55)) {
        blend = still || dressed < 0 ? 1 : 0;
        if (!blend) {
          earlier.width = front.width;
          earlier.height = front.height;
          earlier.getContext('2d').drawImage(front, 0, 0);
        }
        dress(level);
        dressed = level;
      }
      blend = Math.min(1, blend + 0.018);
      const moves = shown !== level || day !== noon;
      if (still || moves || turning || changing || blend < 1 || now - risen < 3.6 || now - hung > (pointer.power ? 0.03 : wait)) {
        turning ||= moves;
        wait = hang(seconds, now, still);
        turning = moves;
        hung = now;
      } else if (!crossed && !flock.flying()) return;
      crossed = flock.flying() > 0;
      context.drawImage(wall, 0, 0);
      if (wall.height < canvas.height) {
        context.fillStyle = tint(HILLS, soil);
        context.fillRect(0, wall.height, canvas.width, canvas.height - wall.height);
      }
      if (still) return;
      if (seconds > next && !flock.flying()) {
        const flights = narrow ? NARROW_FLIGHTS : WIDE_FLIGHTS;
        flock.pair(flights[turn % flights.length], turn % 2 ? 'azul' : 'bandera', now, narrow ? 8 : 10);
        turn++;
        next = seconds + 15;
      }
      flock.paint(context, canvas.width, night.height, now, level);
    }

    const wake = animate(canvas, render);
    const host = canvas.parentElement;
    const at = event => {
      const box = canvas.getBoundingClientRect();
      return [(event.clientX - box.left) / width, (event.clientY - box.top) / base];
    };
    host.addEventListener('pointermove', event => {
      if (!width) return;
      const [x, y] = at(event);
      // Whoever walks in front of the threads sees their colours change.
      if (pointer.target) pointer.phase += (x - pointer.x) * 7;
      pointer.x = x;
      pointer.y = y;
      pointer.target = 1;
    });
    host.addEventListener('pointerleave', () => { pointer.target = 0; });
    host.addEventListener('pointercancel', () => { pointer.target = 0; });
    host.addEventListener('click', event => {
      if (!moving || event.target.closest('a, button, h1, h2, p, .dawn__card')) return;
      const [x, y] = at(event);
      if (y > 1) return;
      const side = x > 0.5 ? 1 : -1;
      flock.pair([[x + side * 0.5, y + 0.2, 40], [x + side * 0.24, y + 0.09, 19], [x, y, 8.5], [x - side * 0.6, y - 0.1, 6], [x - side * 1.5, y - 0.16, 4.4]], turn++ % 2 ? 'azul' : 'bandera', performance.now() / 1000, 5.5);
    });
    const watch = new ResizeObserver(resize);
    watch.observe(canvas);
    watch.observe(text());
    skies.push(wake);
  }

  // ---- Celebrations: a handful of paper from one point ----

  const overlay = $('.overlay');
  const PAPERS = ['#e8402a', '#ffc21a', '#1668c7', '#3cc4cf', '#0b6b4b'];
  let papers = [], celebrating = 0;
  function celebrate() {
    if (celebrating) return;
    const context = overlay.getContext('2d');
    const ratio = fit(overlay, 1.5);
    let last = performance.now();
    const step = now => {
      const passed = Math.min(0.05, (now - last) / 1000);
      last = now;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, overlay.width, overlay.height);
      if (!moving) papers = [];
      context.scale(ratio, ratio);
      papers = papers.filter(paper => (paper.life -= passed) > 0);
      for (const paper of papers) {
        paper.vy += paper.fall * passed;
        paper.vx *= 1 - 1.7 * passed;
        paper.vy *= 1 - 1.5 * passed;
        paper.x += paper.vx * passed;
        paper.y += paper.vy * passed;
        paper.phase += paper.spin * passed;
        const size = paper.size * Math.min(1, paper.life * 3);
        context.save();
        context.translate(paper.x, paper.y);
        context.rotate(paper.phase);
        context.scale(1, Math.abs(Math.cos(paper.phase * 1.7)));
        context.fillStyle = paper.color;
        context.fillRect(-size * 0.35, -size, size * 0.7, size * 2);
        context.restore();
      }
      if (papers.length) { celebrating = requestAnimationFrame(step); return; }
      celebrating = 0;
      overlay.width = overlay.height = 0;
    };
    celebrating = requestAnimationFrame(step);
  }
  addEventListener('resize', () => { if (celebrating) fit(overlay, 1.5); });
  function burst(from, amount) {
    if (!moving) return;
    const box = from.getBoundingClientRect(), unit = grown();
    for (let i = 0; i < amount; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.3;
      const speed = (320 + Math.random() * 620) * unit;
      papers.push({
        x: box.left + box.width / 2, y: box.top + box.height / 2, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        size: (5 + Math.random() * 6) * unit, phase: Math.random() * 6, spin: 3 + Math.random() * 7, life: 1.1 + Math.random() * 0.8, fall: 1150 * unit, color: PAPERS[i % PAPERS.length],
      });
    }
    celebrate();
  }

  // ---- Flowers: each activity opens one in the header and a bunch on the branch ----

  const hudFlowers = $('.hud__flowers');
  function flower(parent) {
    const svg = draw('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, parent);
    draw('use', { href: '#flower' }, svg);
    return svg;
  }
  for (const _ of STEPS) flower(hudFlowers);

  /** The limbs of the branch, in hundredths of the radius of the moon: x, y and thickness. */
  const LIMBS = [
    [[640, -262, 17], [440, -212, 14], [300, -164, 11.5], [196, -128, 9.5], [104, -108, 8], [22, -70, 6.5], [-54, -68, 5], [-112, -44, 3.4], [-164, -58, 1.6]],
    [[196, -128, 6], [178, -88, 4.6], [186, -48, 3.2], [168, -18, 1.6]],
    [[104, -108, 5.5], [88, -124, 4], [84, -138, 2.6], [74, -148, 1.4]],
    [[22, -70, 4.6], [10, -36, 3.4], [22, -10, 2.4], [14, 12, 1.4]],
    [[-54, -68, 3.8], [-70, -102, 2.8], [-62, -130, 1.5]],
  ];
  /** Where each bunch grows, its size and its turn, in the order in which they open. */
  const BUNCHES = [
    [16, 6, 0.5, 170], [170, -26, 0.5, 14], [76, -142, 0.42, -20], [-160, -62, 0.5, -34],
    [142, -122, 0.52, 30], [-62, -122, 0.48, 8], [-104, -50, 0.44, 210], [44, -80, 0.6, -8],
  ];
  const branches = $$('.branch').map(svg => {
    const wood = LIMBS.map(limb => {
      const sides = [[], []];
      for (let i = 0; i <= 28; i++) {
        const t = i / 28, [x, y, thick] = spline(limb, t), [x0, y0] = spline(limb, Math.max(0, t - 0.01)), [x1, y1] = spline(limb, Math.min(1, t + 0.01));
        const long = Math.hypot(x1 - x0, y1 - y0) || 1;
        for (const side of [0, 1]) sides[side].push(`${(x + ((side ? 1 : -1) * (y1 - y0) * thick) / 2 / long).toFixed(1)} ${(y - ((side ? 1 : -1) * (x1 - x0) * thick) / 2 / long).toFixed(1)}`);
      }
      return `M${sides[0].join('L')}L${sides[1].reverse().join('L')}Z`;
    });
    draw('path', { class: 'branch__wood', d: wood.join('') }, svg);
    const bunches = BUNCHES.map(([x, y, size, turn]) => {
      const bunch = draw('g', { transform: `translate(${x} ${y}) rotate(${turn}) scale(${size})` }, svg);
      for (const [dx, dy, angle] of [[-13, -8, -40], [12, -12, 32], [0, -22, -4]]) draw('path', { class: 'bud', d: 'M0 9C-8 5 -9 -8 0 -19C9 -8 8 5 0 9Z', transform: `translate(${dx} ${dy}) rotate(${angle})` }, bunch);
      [[-34, 4, 0.72, -30], [32, -4, 0.78, 26], [2, -36, 0.8, 8], [0, 0, 1, 0]].forEach(([dx, dy, scale, angle], n) => {
        const one = draw('g', { class: 'bloom__flower' }, draw('g', { transform: `translate(${dx} ${dy}) rotate(${angle}) scale(${scale})` }, bunch));
        one.style.setProperty('--n', n);
        for (let i = 0; i < 5; i++) draw('use', { href: '#petal', x: -22, y: -46, width: 44, height: 52, transform: `rotate(${i * 72})` }, one);
        draw('circle', { class: 'bloom__heart', r: 6 }, one);
      });
      return bunch;
    });
    return { svg, bunches };
  });
  const perch = ({ svg }) => sun => {
    svg.style.setProperty('--x', `${sun.x}px`);
    svg.style.setProperty('--y', `${sun.y}px`);
    svg.style.setProperty('--r', `${sun.r}px`);
  };

  /** What follows a lesson: a flower that is still closed, first the ones below. */
  function following(id) {
    const i = STEPS.findIndex(item => item.id === id);
    return [...STEPS.slice(i + 1), ...STEPS.slice(0, i)].find(item => !lit.has(item.id));
  }
  /** Each lesson says inside itself that its flower is open, and leads to the next one. */
  const notices = $$('[data-toy]').map(toy => {
    const box = $('[data-next]', toy);
    const mark = el('p', { className: 'next__flower' }, box);
    flower(mark);
    const label = el('span', {}, mark);
    const link = el('a', { className: 'button next__go' }, box);
    const fill = el('i', {}, link);
    const words = el('span', {}, link);
    link.addEventListener('click', event => { event.preventDefault(); go(link.hash.slice(1), true); });
    return { id: toy.dataset.toy, toy, box, label, link, fill, words };
  });

  const SAMPLE = $('[data-note]').textContent;
  const isNear = () => lit.size === STEPS.length - 1;
  const sample = () => SAMPLE + (soundOn && isNear() && !lit.has('certificado') ? ' Con esta flor suena música de guitarra.' : '');
  /** The note of the certificate, unless it is asking for the name. */
  const describe = () => { if (!$('[data-person]').hasAttribute('aria-invalid')) $('[data-note]').textContent = sample(); };

  function refresh() {
    const count = lit.size, order = [...lit];
    root.classList.toggle('is-near', isNear());
    if (soundOn && count > 4 && !isDone()) loadMusic().catch(() => {});
    describe();
    root.classList.toggle('is-day', count >= STEPS.length / 2);
    $$('svg', hudFlowers).forEach((node, i) => node.classList.toggle('is-lit', i < count));
    for (const { bunches } of branches) bunches.forEach((node, i) => node.classList.toggle('is-open', i < count));
    hudFlowers.setAttribute('aria-label', `${count} de ${STEPS.length} flores`);
    $('[data-count]').textContent = count;
    for (const { id, toy, label, link, words } of notices) {
      const next = following(id);
      toy.classList.toggle('is-done', lit.has(id));
      label.textContent = `Flor ${order.indexOf(id) + 1} de ${STEPS.length}`;
      link.href = next ? `#${next.id}` : '#amanecer';
      words.textContent = next ? `Siguiente: ${next.leads}` : 'Ver el amanecer';
    }
    const left = STEPS.filter(item => !lit.has(item.id));
    const missing = $('[data-missing]');
    missing.hidden = !count || !left.length;
    if (left.length) {
      missing.href = `#${left[0].id}`;
      missing.textContent = left.length === 1 ? 'Te falta una actividad. Seguir' : `Te faltan ${left.length} actividades. Seguir`;
    }
    $('#t-amanecer').textContent = left.length ? 'Llévalo a tu equipo' : 'Amaneció. Llévalo a tu equipo';
    $('[data-song]').hidden = $('[data-restart]').hidden = left.length > 0;
    if (!heroInView) greet();
    sunrise();
    for (const wake of skies) wake();
  }
  /** The sun and the last flower wait for whoever finished the course to be there to see them come out. */
  let dawned = false, dawnInView = false;
  function sunrise() {
    if (dawned || !dawnInView || !isDone()) return;
    dawned = true;
    $('.dawn').classList.add('is-out');
  }
  /** The words of the first screen change when nobody sees them, because they move the picture. */
  let heroInView = true;
  /** The first screen welcomes back whoever already opened a flower. */
  function greet() {
    if (!lit.size) return;
    const next = STEPS.find(item => !lit.has(item.id));
    const start = $('[data-start]');
    start.textContent = next ? 'Seguir donde iba' : 'Ver el amanecer';
    start.href = next ? `#${next.id}` : '#amanecer';
    $('[data-progress]').textContent = next
      ? `Llevas ${lit.size} de ${STEPS.length} flores. Lo siguiente: ${next.leads}.`
      : 'El araguaney floreció completo y amaneció sobre El Ávila.';
  }

  /** Seconds to read what each activity answered before the page goes on. */
  const READING = { equipo: 6, seguir: 4, pregunta: 6, juego: 4, marca: 5, datos: 5, certificado: 5 };
  function award(id, from) {
    if (lit.has(id)) return;
    // Whoever went down without the first button did take the first step.
    lit.add('inicio').add(id);
    save();
    const count = lit.size, last = isDone();
    const slot = $$('svg', hudFlowers)[count - 1];
    const land = () => {
      refresh();
      const notice = notices.find(item => item.id === id);
      const next = following(id);
      $('[data-announce]').textContent = last
        ? 'El araguaney floreció completo y amaneció sobre El Ávila.'
        : `Flor ${count} de ${STEPS.length}.${notice && next ? ` Siguiente: ${next.leads}.` : ''}`;
      if (moving) {
        slot.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.55)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' });
        navigator.vibrate?.(18);
      }
      if (last) sing();
      if (!notice) return;
      notice.toy.classList.add('is-new');
      goOn(notice, READING[id]);
    };
    const start = from?.getBoundingClientRect();
    if (!moving || !start?.width) return land();
    const end = slot.getBoundingClientRect();
    const [x0, y0] = [start.left + start.width / 2, clamp(start.top + start.height / 2, 0, innerHeight)];
    const [x1, y1] = [end.left + end.width / 2, end.top + end.height / 2];
    const [cx, cy] = [x0 + (x1 - x0) * 0.25, Math.min(y0, y1) - 20];
    const comet = flower(document.body), half = 22 * grown();
    comet.classList.add('comet');
    comet.animate(Array.from({ length: 25 }, (_, i) => {
      const t = i / 24, k = smooth(t), m = 1 - k;
      const x = m * m * x0 + 2 * m * k * cx + k * k * x1, y = m * m * y0 + 2 * m * k * cy + k * k * y1;
      return { transform: `translate(${(x - half).toFixed(1)}px, ${(y - half).toFixed(1)}px) scale(${(0.5 + 0.6 * Math.sin(Math.PI * t)).toFixed(3)}) rotate(${Math.round(k * 432)}deg)` };
    }), 850).onfinish = () => { comet.remove(); land(); };
  }

  // ---- Going on: after each flower the page goes down by itself, and any gesture stops it ----

  const TYPING = 'input[type="text"]';
  /** Whoever touches these again is still playing: the count only starts over. */
  const PLAYING = '.tones, .swatches label:not(.any), .field';
  const byTouch = matchMedia('(pointer: coarse)');
  let clock = null, scrolling = 0, quiet = 0;
  /** Where the page was left by itself. */
  let parked = 0;
  /** The section where the page stopped by itself: turning the phone must not lose it. */
  let resting = null, width = innerWidth;
  /** The section in the middle of the window: when a change of the window changes the size of the page, it stays there. */
  let here = null, size = grown(), settling = 0, checking = 0;

  function stopClock() {
    clock?.cancel();
    clock = null;
  }
  function interrupt() {
    stopClock();
    cancelAnimationFrame(scrolling);
    scrolling = 0;
    resting = null;
  }
  /** The goal is asked in every step, because the page can change its shape on the way. */
  function glide(goal, done) {
    cancelAnimationFrame(scrolling);
    const from = scrollY;
    const way = () => clamp(goal(), 0, root.scrollHeight - innerHeight) - from;
    const time = clamp(460 + Math.abs(way()) * 0.24, 600, 1300);
    const begun = performance.now();
    const step = now => {
      const k = moving ? clamp((now - begun) / time, 0, 1) : 1;
      scrollTo({ top: from + way() * smooth(smooth(k)), behavior: 'instant' });
      if (k < 1) { scrolling = requestAnimationFrame(step); return; }
      scrolling = 0;
      parked = scrollY;
      done?.();
    };
    scrolling = requestAnimationFrame(step);
  }
  function bring(missing) {
    const top = scrollY + missing;
    glide(() => top);
  }
  const topOf = section => section.getBoundingClientRect().top + scrollY;
  /** Goes to a section and leaves it in the address, without filling the history of the browser. */
  function go(id, focus) {
    interrupt();
    const section = document.getElementById(id);
    if (document.activeElement?.matches(TYPING)) document.activeElement.blur();
    history.replaceState(null, '', `#${id}`);
    glide(() => topOf(section));
    resting = section;
    if (focus) $('h1, h2', section)?.focus({ preventScroll: true });
  }
  function startClock(seconds, id, fill, focus) {
    stopClock();
    parked = scrollY;
    clock = (fill ?? overlay).animate(fill ? [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }] : [], seconds * 1000);
    clock.onfinish = () => go(id, focus);
  }
  const hud = $('.hud');
  /** How much to go down so that nothing in the list is under the edge of the screen, and the bar cuts no line of words. */
  function room(toy, nodes) {
    const boxes = nodes.map(node => node.getBoundingClientRect()).filter(box => box.height > 1);
    const missing = Math.max(...boxes.map(box => box.bottom)) + 16 - innerHeight;
    if (missing <= 0) return missing;
    let way = missing;
    const bar = hud.getBoundingClientRect().bottom;
    const most = Math.min(...boxes.map(box => box.top)) - bar - 8;
    const words = $$('h2, .mission, legend, .lesson__text > p', toy.closest('.lesson')).map(node => node.getBoundingClientRect());
    for (const { top, bottom } of words.sort((a, b) => a.top - b.top)) if (top - way < bar + 2 && bottom - way > bar - 2) way = bottom - bar + 4;
    return Math.min(way, Math.max(most, missing));
  }
  function goOn(notice, seconds) {
    const { toy, box, link, fill } = notice;
    const id = link.hash.slice(1);
    const here = box.getBoundingClientRect();
    const missing = room(toy, [$('.result', toy), box]);
    const isBelow = document.getElementById(id).getBoundingClientRect().top > here.bottom;
    // On a low screen the button can be far below the activity: what counts is whether the visitor is still in the lesson.
    const isAway = here.bottom < 80 || toy.closest('.lesson').getBoundingClientRect().top > innerHeight * 0.5;
    const isWriting = byTouch.matches && document.activeElement?.matches(TYPING);
    if (!isBelow || isAway || document.hidden) return;
    if (isWriting) {
      document.activeElement.addEventListener('blur', () => setTimeout(() => goOn(notice, seconds), 350), { once: true });
      return;
    }
    // Without movement, or with the keyboard, the page only shows what the screen was cutting.
    if (!moving || root.classList.contains('keys')) { if (missing > 0) bring(missing); return; }
    const start = () => startClock(seconds, id, fill), top = scrollY + missing;
    if (missing > 0) glide(() => top, start);
    else start();
  }
  /** Writes what an activity answers. If the edge of the screen cuts it, brings it in with the room for its button. */
  function reply(toy, text, nodes = [$('.result', toy), $('[data-next]', toy)]) {
    nodes[0].textContent = text;
    const missing = room(toy, nodes);
    if (missing > 0 && missing < innerHeight * 0.5) bring(missing);
  }
  function watchGestures() {
    const isPlaying = event => clock && event.target.closest?.(PLAYING);
    addEventListener('wheel', interrupt, { passive: true });
    addEventListener('touchmove', interrupt, { passive: true });
    addEventListener('scroll', () => {
      // When something above the words grows, the browser moves the page a little to keep them in place.
      if (scrolling || performance.now() <= quiet || innerWidth !== width || Math.abs(scrollY - parked) < 60) return;
      stopClock();
      resting = null;
    }, { passive: true });
    const sections = $$('.hero, .lesson, .dawn, .screens, .benefits');
    const look = () => {
      clearTimeout(checking);
      const wait = quiet - performance.now();
      // Safari can tell that the page moved before it tells that the window changed.
      if (wait > 0 || settling || grown() !== size) { checking = setTimeout(look, Math.max(wait, 100)); return; }
      here = sections.find(section => {
        const { top, bottom } = section.getBoundingClientRect();
        return top <= innerHeight / 2 && bottom > innerHeight / 2;
      }) ?? here;
    };
    const middle = new IntersectionObserver(look, { rootMargin: '-50% 0px' });
    for (const section of sections) middle.observe(section);
    addEventListener('resize', () => {
      const before = size;
      size = grown();
      if (innerWidth === width && size === before) return;
      width = innerWidth;
      // The browser also moves the page when it turns: that is not the visitor.
      quiet = performance.now() + 700;
      const section = resting ?? (size === before ? null : here);
      if (!section) return;
      settling++;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        settling--;
        if ((resting ?? section) !== section || scrolling) return;
        scrollTo({ top: topOf(section), behavior: 'instant' });
        parked = scrollY;
      }));
    });
    addEventListener('pointerdown', event => {
      // Turning the music off is not a wish to stay.
      if (event.target.closest?.('[data-sound]')) return;
      if (isPlaying(event)) clock.currentTime = 0;
      else if (!event.target.closest?.('.next__go')) interrupt();
    });
    addEventListener('input', event => { if (isPlaying(event)) clock.currentTime = 0; });
    addEventListener('keydown', event => {
      if (event.key === 'Escape' && (voice || wish)) return silence();
      const isTyping = event.target.matches?.(TYPING) && event.key !== 'Tab';
      if (!isTyping) interrupt();
      // Safari forgets that the keyboard is in use when the arrows move between options.
      if (event.key === 'Tab' || (event.key.startsWith('Arrow') && !isTyping)) root.classList.add('keys');
    });
    addEventListener('pointerdown', () => root.classList.remove('keys'));
    addEventListener('click', event => {
      const link = event.target.closest?.('a[href^="#"]:not(.skip)');
      if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      go(link.hash.slice(1), true);
    });
    document.addEventListener('selectionchange', () => { if (clock && String(getSelection())) interrupt(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); });
    // The touch that opens the last flower has to find the sound open.
    for (const type of ['click', 'pointerup', 'keydown']) {
      addEventListener(type, () => { if (soundOn && isNear()) openSound(); }, { capture: true, passive: true });
    }
  }

  // ---- Lines: the ridge drawn only with very fine ones, for the edges and for the certificate ----

  /** Draws again when the box changes its width, because the lines keep their rhythm and not their number. */
  function onWidth(box, paint) {
    let width = 0;
    new ResizeObserver(([entry]) => {
      const now = entry.contentRect.width;
      if (!now || Math.abs(now - width) < 1) return;
      width = now;
      paint(now);
    }).observe(box);
  }

  /**
   * The edge between two fields: needles of the colour that follows, in front of others of two more
   * colours that are a little wider apart. The two rhythms fall in and out of step along the ridge, so
   * each colour shows only in some stretches, and one step sideways is enough to move all of them.
   */
  function edges() {
    const fields = $$('.hero, .lesson, .dawn, .screens, .benefits, .footer');
    fields.forEach((field, i) => {
      const next = fields[i + 1];
      // The sky needs no edge: its city stands on the field that follows.
      if (!next || field.matches('.hero, .dawn') || next.matches('.dawn')) return;
      const ridge = el('div', { className: 'ridge' }, field);
      ridge.setAttribute('aria-hidden', 'true');
      const color = next.matches('.field-brand') ? 'var(--brand)' : getComputedStyle(next).backgroundColor;
      ridge.style.setProperty('--next', color);
      const picture = draw('svg', { preserveAspectRatio: 'none' }, ridge);
      const layers = ['one', 'two', 'front'].map(name => draw('path', { class: `ridge__${name}` }, picture));
      onWidth(ridge, width => {
        // One unit of the drawing is one needle, so the styles can move a layer by needles.
        // Its width is an even number of pixels of the screen: any other would blur some points and not the rest.
        const ratio = devicePixelRatio || 1;
        const count = width * ratio / (2 * Math.round(clamp(width / 240, 4.2, 5.5) * grown() * ratio / 2));
        const beats = width < 700 ? 1.5 : 2.5;
        const needles = (step, phase, half, tall) => {
          let d = '';
          for (let n = -3; n * step < count + 3; n++) {
            const x = (n + phase) * step;
            const at = clamp(x / count, 0, 1);
            const top = 1 - tall * 0.86 * ridgeAt(i % 2 ? 1 - at : at) ** 1.4;
            d += `M${(x - half).toFixed(2)} 1V2h${(2 * half).toFixed(2)}V1L${(x + 0.08).toFixed(2)} ${top.toFixed(3)}h-0.16z`;
          }
          return d;
        };
        const wide = count / (count - beats);
        picture.setAttribute('viewBox', `0 0 ${count.toFixed(3)} 1`);
        layers[0].setAttribute('d', needles(wide, 0, 0.5, 1.16));
        layers[1].setAttribute('d', needles(wide, 0.5, 0.5, 1.16));
        layers[2].setAttribute('d', needles(1, 0.5, 0.66, 1));
      });
    });
  }

  // ---- Activity: the city, where each window is a person ----

  function city(toy) {
    const view = $('.city', toy);
    const around = [$('#t-equipo'), $('#equipo .lesson__text > p'), $('.panel', toy)];
    const departments = [
      { name: 'Ventas', color: '#ffc21a' },
      { name: 'Atención al cliente', color: '#ff8f73' },
      { name: 'Operaciones', color: '#5fe0e8' },
      { name: 'Administración', color: '#ffffff' },
    ];
    const lights = new Set();
    let windows = [], built = '', wide = 0;
    function build() {
      const frame = view.getBoundingClientRect();
      const { width: W, height: H } = frame;
      if (!W) return;
      const unit = grown();
      // On a computer the city passes behind the words and the panel, and no building reaches them.
      const blocks = around.map(node => node.getBoundingClientRect())
        .filter(box => box.top < frame.bottom - 1 && box.bottom > frame.top)
        .map(box => ({ left: box.left - frame.left - 20 * unit, right: box.right - frame.left + 20 * unit, room: Math.round(frame.bottom - box.bottom - 26 * unit) }));
      const key = [W, H, ...blocks.map(block => block.room)].join();
      if (key === built) return;
      built = key;
      wide = W;
      const roof = (from, to) => Math.min(H - 6, ...blocks.filter(block => block.left < to && block.right > from).map(block => block.room));
      const rand = seeded(23);
      const u = NARROW.matches ? 0.62 * unit : clamp(H / 420, 0.75, 1.12 * unit);
      view.replaceChildren();
      view.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const hill = (foot, rise, fill, from) => {
        let d = `M0 ${H}`;
        for (let x = 0; x <= W + 8; x += 8) d += `L${x} ${(H * (1 - foot) - H * rise * ridgeAt((from + (x / W) * (W < 700 ? 0.45 : 1)) % 1)).toFixed(1)}`;
        draw('path', { d: `${d}L${W} ${H}Z`, fill }, view);
      };
      hill(0.34, 0.6, '#0e2d78', 0);
      hill(0.2, 0.42, '#0c2768', 0.31);
      for (let x = -10; x < W;) {
        const w = (28 + rand() * 46) * u, h = Math.min((120 + rand() * rand() * 250) * u, roof(x, x + w));
        if (h > 8) draw('rect', { x: x.toFixed(1), y: (H - h).toFixed(1), width: w.toFixed(1), height: h.toFixed(1), fill: '#0b2261' }, view);
        x += w + rand() * 7 * u;
      }
      windows = [];
      for (let x = 6 * u, n = 0; x < W; n++) {
        const columns = 2 + Math.floor(rand() * 3);
        const w = (columns * 17 + 11) * u;
        const rows = Math.min(4 + Math.floor(rand() ** 1.25 * 12), Math.floor((roof(x, x + w) / u - 14) / 19));
        const h = (rows * 19 + 14) * u;
        if (rows > 0) draw('rect', { x: x.toFixed(1), y: (H - h).toFixed(1), width: w.toFixed(1), height: h.toFixed(1), fill: n % 2 ? '#04102f' : '#071b4d' }, view);
        for (let row = 0; row < rows; row++) {
          for (let column = 0; column < columns; column++) {
            const node = draw('rect', { class: 'window', x: (x + (9 + column * 17) * u).toFixed(1), y: (H - h + (11 + row * 19) * u).toFixed(1), width: (9 * u).toFixed(1), height: (11 * u).toFixed(1), rx: 1.5 }, view);
            const department = Math.floor(rand() * 4);
            windows.push({ node, department, at: x + column * 17 * u });
            if (lights.has(department)) node.style.fill = departments[department].color;
          }
        }
        x += w + (2 + rand() * 6) * u;
      }
    }
    const watch = new ResizeObserver(build);
    for (const node of [view, ...around]) watch.observe(node);

    const pills = $('[data-departments]', toy);
    departments.forEach((department, i) => {
      const label = el('label', {}, pills);
      el('input', { type: 'radio', name: 'departamento', value: String(i), checked: i === 0 }, label);
      el('span', { textContent: department.name }, label);
    });
    $('.assign', toy).addEventListener('submit', event => {
      event.preventDefault();
      const data = new FormData(event.target);
      const index = Number(data.get('departamento'));
      const chosen = windows.filter(({ department }) => department === index);
      lights.add(index);
      for (const { node, at } of chosen) {
        node.style.transitionDelay = moving ? `${Math.round((at / wide) * 1100)}ms` : '0ms';
        node.style.fill = departments[index].color;
      }
      const due = new Date();
      due.setDate(due.getDate() + Number(data.get('plazo')));
      const date = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' }).format(due);
      reply(toy, `${chosen.length} personas de ${departments[index].name} ya tienen el curso. Vence el ${date} y el recordatorio sale solo antes.`);
      setTimeout(() => award('equipo', $('[type=submit]', toy)), moving ? 1100 : 0);
    });
  }

  // ---- Activity: the lesson that remembers, a flight filmed around two macaws ----

  const FILM_SECONDS = 20;
  /** Where the camera is: turn around the birds, height and distance. */
  const SHOTS = [[64, 9, 5.8], [36, 14, 5.2], [6, 25, 5.4], [-48, 36, 6.2], [-122, 24, 6.6], [-168, 13, 6.8], [-206, 5, 7.6]];
  function createFilm(canvas) {
    const context = canvas.getContext('2d', { alpha: false });
    const rand = seeded(41);
    const forest = Array.from({ length: 420 }, () => ({ x: (rand() * 2 - 1) * 66, z: rand() * 150, r: 1.3 + rand() * 1.5, yellow: rand() < 0.16, tone: Math.floor(rand() * 3), depth: 0, sx: 0, sy: 0 }));
    const GREENS = [['#0b6b4b', '#0e7a56', '#095a40'], ['#2b8a66', '#2f936d', '#257d5b'], ['#5aa987', '#60b08d', '#54a17f']];
    const YELLOWS = ['#ffc21a', '#f7c645', '#ecce7c'];
    return seconds => {
      fit(canvas, 1.75);
      const W = canvas.width, H = canvas.height;
      if (!W) return;
      const field = W / H > 2 ? 34 : 40;
      const f = H / 2 / Math.tan((field / 2) * RAD);
      const [yaw, pitch, distance] = spline(SHOTS, seconds / FILM_SECONDS);
      const [a, b] = [yaw * RAD, pitch * RAD];
      const eye = [Math.sin(a) * Math.cos(b) * distance, Math.sin(b) * distance, Math.cos(a) * Math.cos(b) * distance];
      const target = [0.35, 0, -0.6];
      const back = eye.map((n, i) => n - target[i]);
      const size = Math.hypot(...back);
      back.forEach((n, i) => { back[i] = n / size; });
      const flat = Math.hypot(back[0], back[2]);
      const right = [back[2] / flat, 0, -back[0] / flat];
      const up = [back[1] * right[2], back[2] * right[0] - back[0] * right[2], -back[1] * right[0]];
      const horizon = H / 2 - Math.tan(Math.asin(back[1])) * f;
      const look = Math.atan2(-back[0], -back[2]);

      context.fillStyle = '#ff9f7c';
      context.fillRect(0, 0, W, H);
      for (const [above, fill] of [[0.62, '#ffb98a'], [0.34, '#ffcf9c'], [0.16, '#ffe0af']]) {
        context.fillStyle = fill;
        context.fillRect(0, horizon - f * above, W, H);
      }
      const azimuth = x => look + Math.atan((x - W / 2) / f) * -1;
      const sunAway = Math.atan2(Math.sin(0.32 - look), Math.cos(0.32 - look));
      if (Math.abs(sunAway) < 1.3) {
        const sx = W / 2 - Math.tan(sunAway) * f, sy = horizon - f * 0.17;
        for (const [scale, fill] of [[2.1, '#ffd28f'], [1.5, '#ffdc8a'], [1, '#ffc21a']]) {
          context.fillStyle = fill;
          context.beginPath();
          context.arc(sx, sy, f * 0.11 * scale, 0, 7);
          context.fill();
        }
      }
      const panorama = (points, foot, rise, fill, offset) => {
        context.fillStyle = fill;
        context.beginPath();
        context.moveTo(0, H);
        for (let x = 0; x <= W + 6; x += 6) {
          // The ridge goes round the horizon, so its last point is followed by the first.
          const at = ((((azimuth(x) / (Math.PI * 2)) * 2 + offset) % 1) + 1) % 1 * points.length;
          const i = Math.floor(at), k = smooth(at - i);
          context.lineTo(x, horizon - f * (foot + rise * (points[i] * (1 - k) + points[(i + 1) % points.length] * k)));
        }
        context.lineTo(W, H);
        context.fill();
      };
      panorama([0.5, 0.62, 0.7, 0.6, 0.72, 0.86, 0.78, 0.66, 0.8, 0.95, 0.82, 0.7, 0.76, 0.6], 0.03, 0.2, '#9cc9a3', 0.2);
      panorama(RIDGE, 0, 0.21, '#6fb592', 0.62);
      for (const [below, fill] of [[-0.012, '#63ad8a'], [0.035, '#57a480'], [0.085, '#4a9c78']]) {
        context.fillStyle = fill;
        context.fillRect(0, horizon + f * below, W, H);
      }

      const seen = [];
      for (const tree of forest) {
        const z = ((tree.z - seconds * 9.5 + 750) % 150) - 75;
        const dx = tree.x - eye[0], dy = -8.5 - eye[1], dz = z - eye[2];
        tree.depth = -(dx * back[0] + dy * back[1] + dz * back[2]);
        if (tree.depth < 3) continue;
        tree.sx = W / 2 + ((dx * right[0] + dz * right[2]) / tree.depth) * f;
        tree.sy = H / 2 - ((dx * up[0] + dy * up[1] + dz * up[2]) / tree.depth) * f;
        if (tree.sx > -90 && tree.sx < W + 90 && tree.sy < H + 90) seen.push(tree);
      }
      seen.sort((one, other) => other.depth - one.depth);
      for (const tree of seen) {
        const haze = tree.depth > 58 ? 2 : tree.depth > 32 ? 1 : 0;
        const r = (tree.r / tree.depth) * f;
        const crown = (dx, dy, k) => { context.moveTo(tree.sx + r * (dx + k), tree.sy + r * dy); context.arc(tree.sx + r * dx, tree.sy + r * dy, r * k, 0, 7); };
        context.fillStyle = tree.yellow ? YELLOWS[haze] : GREENS[haze][tree.tone];
        context.beginPath();
        if (haze === 2) crown(0, 0, 1);
        else for (let k = 0; k < 6; k++) crown(Math.cos(k * 1.05 + tree.x) * 0.5, Math.sin(k * 1.05 + tree.x) * 0.36, 0.56);
        context.fill();
        if (haze) continue;
        context.fillStyle = tree.yellow ? '#ffd75c' : '#17855f';
        context.beginPath();
        for (let k = 0; k < 4; k++) crown(-0.16 + Math.cos(k * 1.57 + tree.x) * 0.34, -0.3 + Math.sin(k * 1.57 + tree.x) * 0.2, 0.25);
        context.fill();
      }

      const birds = [['bandera', 0, 0, 0], ['azul', 1.75, -0.5, -1.7]].map(([kind, x, y, z], i) => {
        const beat = seconds * 9.6 + i * 2.1;
        return {
          kind, beat, sway: seconds * 3 + i, place: [x, y + Math.sin(beat - 1.2) * 0.05, z], forward: [0, 0, 1],
          frame: Guacamayas.frame([Math.sin(seconds * 0.7 + i) * 0.05, 0.03, 1], Math.sin(seconds * 0.7 + i * 0.6) * 0.16),
          power: 0.45 + 0.55 * smooth(clamp(Math.sin(seconds * 1.3 + i * 1.7) * 1.6 + 1.1, 0, 1)),
        };
      });
      if (Guacamayas.ready()) {
        context.drawImage(Guacamayas.paint(W, H, { eye, target, field, light: [0.5, 0.85, 0.35] }, birds, 1), 0, 0);
        return;
      }
      for (const [i, bird] of birds.entries()) flatMacaw(context, W * (0.5 - i * 0.24), H * (0.42 + i * 0.16), (W * (i ? 0.2 : 0.27)) / 240, 1, bird.beat);
    };
  }

  function player(toy) {
    const box = $('.player', toy);
    const film = createFilm($('.player__scene', toy));
    const time = seconds => `0:${String(Math.floor(seconds)).padStart(2, '0')}`;
    let now = 0, saved = 0, playing = false, last = 0;

    function show() {
      film(now);
      $('.track i', box).style.setProperty('--value', `${(now / FILM_SECONDS) * 100}%`);
      $('.track', box).setAttribute('aria-valuenow', String(Math.floor(now)));
      $('[data-now]', box).textContent = time(now);
    }
    function tick(at) {
      if (!playing) return;
      now = Math.min(FILM_SECONDS, now + (at - last) / 1000);
      last = at;
      show();
      if (now >= FILM_SECONDS) return setPlaying(false);
      requestAnimationFrame(tick);
    }
    function setPlaying(on) {
      if (on && now >= FILM_SECONDS) now = 0;
      playing = on;
      box.classList.toggle('is-playing', on);
      $('[data-play]', box).setAttribute('aria-label', on ? 'Pausar' : 'Reproducir');
      if (on) { last = performance.now(); requestAnimationFrame(tick); }
    }
    const toggle = () => { $('.result', toy).textContent = ''; setPlaying(!playing); };
    $('[data-play]', box).addEventListener('click', toggle);
    $('.player__scene', box).addEventListener('click', toggle);
    const bar = $('.player__bar', box);
    $('[data-leave]', box).addEventListener('click', () => {
      if (now < 1) { reply(toy, 'Primero dale play y deja correr el video un momento.'); return; }
      setPlaying(false);
      // Whoever saw it to the end comes back to its last second, not to the start.
      saved = Math.min(now, FILM_SECONDS - 1);
      $('[data-saved]', box).textContent = time(saved);
      $('.player__home', box).hidden = false;
      bar.inert = true;
      reply(toy, `Saliste en ${time(saved)}. Cuando vuelvas, sigue desde ahí.`);
      $('[data-resume]', box).focus({ preventScroll: true });
    });
    $('[data-resume]', box).addEventListener('click', () => {
      now = saved;
      $('.player__home', box).hidden = true;
      bar.inert = false;
      show();
      setPlaying(true);
      $('[data-play]', box).focus({ preventScroll: true });
      reply(toy, `Continúas en ${time(saved)}. Igual si vuelves desde otro dispositivo.`);
      setTimeout(() => award('seguir', $('[data-play]', box)), 700);
    });
    new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && playing) setPlaying(false); }).observe(box);
    new ResizeObserver(show).observe($('.player__scene', box));
  }

  // ---- Activity: the question, a tree with depth that blooms with the answer ----

  function createTree(canvas) {
    const context = canvas.getContext('2d');
    const CROWN = 1.3;
    const rand = seeded(19);
    const limbs = [], buds = [];
    const grow = (start, turn, lift, length, thick, level) => {
      let point = start;
      for (let i = 0; i < 3; i++) {
        turn += (rand() - 0.5) * 0.45;
        lift += (rand() - 0.5) * 0.28;
        const step = length / 3;
        const next = [point[0] + Math.cos(lift) * Math.cos(turn) * step, point[1] + Math.sin(lift) * step, point[2] + Math.cos(lift) * Math.sin(turn) * step];
        limbs.push({ a: point, b: next, thick: thick * (1 - i * 0.16) });
        point = next;
      }
      if (level === 3) {
        for (let i = 0; i < 4; i++) buds.push(point.map(n => n + (rand() - 0.5) * 0.3));
        return;
      }
      const [count, spread, ratio] = [[5, 0.62, 0.78], [3, 0.6, 0.62], [2, 0.55, 0.6]][level];
      for (let i = 0; i < count; i++) {
        const around = level === 0 ? (i / count) * Math.PI * 2 + rand() * 0.6 : turn + (i - (count - 1) / 2) * 1.05 + (rand() - 0.5) * 0.4;
        grow(point, around, level === 0 ? 0.72 + rand() * 0.45 : lift + (rand() - 0.3) * spread, length * ratio, thick * 0.56, level + 1);
      }
    };
    grow([0, 0, 0], 0, Math.PI / 2, 0.62, 0.1, 0);
    for (let i = 0; i < 190; i++) {
      const turn = rand() * Math.PI * 2, lift = Math.asin(rand() * 1.7 - 0.7), far = 0.78 + rand() * 0.22;
      buds.push([Math.cos(lift) * Math.cos(turn) * far * 0.98, CROWN + Math.sin(lift) * far * 0.56, Math.cos(lift) * Math.sin(turn) * far * 0.98]);
    }
    const flowers = buds.map(at => ({ at, size: 0.05 + rand() * 0.075, noise: rand() - 0.5, late: Math.hypot(at[0], (at[1] - CROWN) * 1.4, at[2]) * 0.75 + rand() * 0.25 }));

    let species = null, bloomed = -9, wide = 1, tall = 1, angle = 0.4, lean = 0, target = 0, petals = [], last = 0, rainUntil = 0, owed = 0;
    let carpet = [];
    const pop = k => { const x = clamp(k, 0, 1); return x === 0 ? 0 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };

    function render(now, still) {
      const ratio = fit(canvas);
      const W = canvas.width, H = canvas.height;
      if (!W) return;
      const passed = Math.min(0.05, now - last);
      last = now;
      const ease = still ? 1 : 0.07;
      lean += (target - lean) * ease;
      wide += ((species?.wide ?? 1) - wide) * ease;
      tall += ((species?.tall ?? 1) - tall) * ease;
      angle = 0.4 + lean * 0.9 + (still ? 0 : Math.sin(now * 0.32) * 0.3);
      const S = Math.min(H * 0.405, W * 0.41);
      const ox = W / 2, oy = H - S * 0.3;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const project = ([x, y, z]) => {
        const grown = y > 0.6 ? smooth(clamp((y - 0.6) / 0.5, 0, 1)) : 0;
        const px = x * (1 + (wide - 1) * grown), pz = z * (1 + (wide - 1) * grown);
        const py = y > CROWN ? CROWN + (y - CROWN) * tall : y;
        const depth = pz * cos - px * sin;
        const near = 1 / (1 - depth * 0.17);
        return [ox + (px * cos + pz * sin) * S * near, oy - py * S * near + depth * S * 0.13, depth, near];
      };
      context.clearRect(0, 0, W, H);
      context.fillStyle = '#085940';
      context.beginPath();
      context.ellipse(ox, oy + S * 0.04, Math.min(S * 1.32, W * 0.49), S * 0.24, 0, 0, 7);
      context.fill();
      for (const petal of carpet) {
        const [x, y] = project(petal.at);
        context.fillStyle = petal.color;
        context.beginPath();
        context.ellipse(x, y, petal.size * S, petal.size * S * 0.42, petal.turn, 0, 7);
        context.fill();
      }
      const items = [];
      for (const limb of limbs) {
        const [a, b] = [project(limb.a), project(limb.b)];
        items.push({ depth: (a[2] + b[2]) / 2 - 0.05, a, b, thick: limb.thick * S * a[3] });
      }
      if (species) {
        for (const flower of flowers) {
          const grown = still ? 1 : pop((now - bloomed - flower.late) / 0.55);
          if (grown <= 0) continue;
          const [x, y, depth, near] = project(flower.at);
          const light = ((flower.at[1] - CROWN) / 0.6) * 0.75 + depth * 0.4 + flower.noise * 0.7;
          items.push({ depth, x, y, r: flower.size * S * near * grown, color: species.shades[light > 0.3 ? 1 : light < -0.3 ? 2 : 0] });
        }
      }
      items.sort((one, other) => one.depth - other.depth);
      context.lineCap = 'round';
      for (const item of items) {
        if (item.a) {
          context.strokeStyle = item.depth > 0 ? '#6b4632' : '#553526';
          context.lineWidth = item.thick;
          context.beginPath();
          context.moveTo(item.a[0], item.a[1]);
          context.lineTo(item.b[0], item.b[1]);
          context.stroke();
        } else {
          context.fillStyle = item.color;
          context.beginPath();
          context.arc(item.x, item.y, item.r, 0, 7);
          context.fill();
        }
      }
      if (still || !species) return;
      // The araguaney drops its flowers at once and paints the ground.
      if (now < rainUntil) owed += passed * (now < rainUntil - 6 ? 46 : 5);
      for (; owed >= 1; owed--) {
        const [x, y, z] = flowers[Math.floor(Math.random() * flowers.length)].at;
        petals.push({ at: [x, y, z], fall: 0.34 + Math.random() * 0.26, phase: Math.random() * 6, size: 0.016 + Math.random() * 0.016, color: species.shades[Math.floor(Math.random() * 3)] });
      }
      petals = petals.filter(petal => {
        petal.at[1] -= petal.fall * passed;
        petal.phase += passed * 3;
        petal.at[0] += Math.sin(petal.phase) * 0.16 * passed;
        if (petal.at[1] > 0) {
          const [x, y] = project(petal.at);
          context.fillStyle = petal.color;
          context.beginPath();
          context.ellipse(x, y, petal.size * S, petal.size * S * (0.35 + 0.65 * Math.abs(Math.cos(petal.phase))), petal.phase, 0, 7);
          context.fill();
          return true;
        }
        petal.at[1] = 0;
        if (carpet.length < 320) carpet.push({ ...petal, turn: petal.phase });
        return false;
      });
      void ratio;
    }
    const wake = animate(canvas, render);
    new ResizeObserver(() => render(performance.now() / 1000, !moving)).observe(canvas);
    canvas.addEventListener('pointermove', event => {
      const box = canvas.getBoundingClientRect();
      target = ((event.clientX - box.left) / box.width) * 2 - 1;
    });
    canvas.addEventListener('pointerleave', () => { target = 0; });
    return {
      bloom(next) {
        species = next;
        bloomed = performance.now() / 1000 - 0.1;
        petals = [];
        carpet = [];
        rainUntil = next.right ? bloomed + 12 : 0;
        wake();
      },
    };
  }

  function question(toy) {
    const tree = createTree($('.tree', toy));
    const OPTIONS = [
      { name: 'Apamate', shades: ['#e58bb5', '#f5bbd5', '#cc5f93'], wide: 0.92, tall: 1.16, text: 'El apamate florece rosado. Prueba con otro.' },
      { name: 'Araguaney', shades: ['#ffc21a', '#ffd95e', '#f2a500'], wide: 1, tall: 1, right: true, text: 'Correcto. El araguaney pierde las hojas y florece de golpe. Es el árbol nacional desde 1948.' },
      { name: 'Bucare', shades: ['#f0661f', '#ff8f50', '#cf4c0b'], wide: 1.06, tall: 1.1, text: 'El bucare florece anaranjado y le da sombra al café y al cacao. Prueba con otro.' },
      { name: 'Samán', shades: ['#5aa86c', '#86cb93', '#3b8650'], wide: 1.3, tall: 0.62, text: 'El samán se luce por su copa ancha y verde. Prueba con otro.' },
    ];
    const options = $('.options', toy);
    let waiting = 0;
    const buttons = OPTIONS.map(option => {
      const button = el('button', { type: 'button', className: 'option' }, options);
      el('i', {}, button).style.setProperty('--petal', option.shades[0]);
      el('span', { textContent: option.name }, button);
      button.addEventListener('click', () => {
        clearTimeout(waiting);
        for (const other of buttons) other.classList.remove('is-right', 'is-wrong');
        button.classList.add(option.right ? 'is-right' : 'is-wrong');
        tree.bloom(option);
        reply(toy, option.text);
        if (option.right) waiting = setTimeout(() => award('pregunta', button), moving ? 1100 : 0);
      });
      return button;
    });
  }

  // ---- Activity: the three tones ----

  function tones(toy) {
    const COPY = {
      LUDICO: { level: 'Nivel 4: Paso firme', goal: '¡Meta del día cumplida!', note: 'Animaciones, nombre del nivel, cofres y confeti al cumplir la meta.' },
      SOBRIO: { level: 'Nivel 4', goal: 'Cumpliste tu meta de hoy.', note: 'Los mismos datos, sin animaciones ni confeti.' },
      OFF: { note: 'Solo el avance del curso. Los puntos se siguen registrando.' },
    };
    const board = $('.board', toy);
    $$('.syllabus li', toy).forEach((lesson, i) => lesson.style.setProperty('--n', i));
    const seen = new Set(['LUDICO']);
    $('.tones', toy).addEventListener('change', event => {
      const { level, goal, note } = COPY[event.target.value];
      board.dataset.tone = event.target.value;
      if (level) {
        $('[data-board-level]', toy).textContent = level;
        $('[data-board-goal]', toy).textContent = goal;
      }
      $('.result', toy).textContent = note;
      seen.add(event.target.value);
      if (seen.size === 3) setTimeout(() => award('juego', $('.tones', toy)), 500);
    });
  }

  // ---- Activity: the brand ----

  const channel = value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  const parse = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255);
  const luminance = rgb => 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
  const contrast = (a, b) => {
    const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  const css = rgb => `rgb(${rgb.map(value => Math.round(value * 255)).join(' ')})`;
  const INK = parse('#10204a');
  const PAPER = [1, 1, 1];
  const BLACK = [0, 0, 0];

  function brand(toy) {
    const COLORS = [['Guacamaya', '#c5301a'], ['Araguaney', '#ffc21a'], ['Ávila', '#0b6b4b'], ['Caribe', '#0a7f91'], ['Azul', '#1668c7'], ['Flor de mayo', '#a3307e']];
    const FIRST = '#a3307e';
    const input = $('[data-company]', toy);
    const covers = $$('.mock__cover', toy);
    let named = false, painted = false, waiting = 0;
    for (const cover of covers) for (let n = 0; n < 34; n++) el('i', {}, cover).style.setProperty('--n', n);

    function pattern(name) {
      covers.forEach((cover, k) => {
        let hash = 7 + k * 101;
        for (const letter of name) hash = (hash * 31 + letter.codePointAt(0)) | 0;
        const rand = seeded(hash);
        const wave = 0.13 + rand() * 0.24, shift = rand() * 6;
        $$('i', cover).forEach((bar, n) => bar.style.setProperty('--h', (0.42 + 0.34 * Math.sin(n * wave + shift) + rand() * 0.24).toFixed(2)));
      });
    }
    function paint(hex) {
      const color = parse(hex);
      const best = contrast(color, PAPER) >= contrast(color, INK) ? PAPER : INK;
      const on = contrast(color, best) >= 4.5 ? best : BLACK;
      let text = color;
      while (contrast(text, PAPER) < 4.5) text = text.map(value => value * 0.94);
      for (const [name, value] of [['--brand', css(color)], ['--on-brand', css(on)], ['--brand-text', css(text)]]) root.style.setProperty(name, value);
      return contrast(color, best);
    }
    /** The flower waits for the last letter: nobody writes the name of a company at once. */
    function check(wait) {
      clearTimeout(waiting);
      if (named && painted) waiting = setTimeout(() => award('marca', $('.swatches', toy)), wait);
    }
    const swatches = $('[data-swatches]', toy);
    const pick = (hex, name) => {
      const isClear = paint(hex) >= 4.5;
      painted = true;
      $('.result', toy).textContent = isClear ? `El color ${name} se lee bien. Ya está en toda tu plataforma.` : `El color ${name} se lee justo. Aula Core te avisaría.`;
      check(500);
    };
    for (const [name, hex] of COLORS) {
      const label = el('label', { title: name }, swatches);
      const radio = el('input', { type: 'radio', name: 'color', value: hex, checked: hex === FIRST }, label);
      radio.setAttribute('aria-label', name);
      el('span', {}, label).style.setProperty('--swatch', hex);
      // «click» and not «change»: the color of the start is already chosen, and it can be the one they want.
      radio.addEventListener('click', () => pick(hex, name));
    }
    const any = el('label', { className: 'any', title: 'Otro color' }, swatches);
    const picker = el('input', { type: 'color', value: FIRST }, any);
    picker.setAttribute('aria-label', 'Otro color');
    el('span', {}, any);
    picker.addEventListener('input', () => {
      const chosen = $('input:checked', swatches);
      if (chosen) chosen.checked = false;
      pick(picker.value, 'Tu color');
    });
    input.addEventListener('input', () => {
      const name = input.value.trim() || 'Tu Empresa';
      for (const node of $$('[data-name]', toy)) node.textContent = name;
      for (const node of $$('[data-initial]', toy)) node.textContent = [...name][0].toUpperCase();
      pattern(name);
      named = [...input.value.trim()].length > 1;
      check(1200);
    });
    input.addEventListener('change', () => check(0));
    input.addEventListener('keydown', event => { if (event.key === 'Enter') input.blur(); });
    pattern('Tu Empresa');
  }

  // ---- Activity: what the sign-in shares ----

  function deck(toy) {
    const CARDS = [
      { name: 'Tu nombre', answer: 'yes', why: 'Con el nombre crea tu perfil y emite tu certificado.' },
      { name: 'Tu contraseña de Google', answer: 'no', why: 'Esa contraseña se queda en Google. Aula Core nunca la ve.' },
      { name: 'Tu correo', answer: 'yes', why: 'El correo identifica tu cuenta y recibe los avisos de tus cursos.' },
      { name: 'Tus mensajes y archivos', answer: 'no', why: 'No abre tus mensajes, tu Drive ni tu OneDrive. Y solo entran los dominios que autorizas.' },
    ];
    const stack = $('.deck', toy);
    const card = $('.deck__card', toy);
    let index = 0, drag = null, busy = false;
    const show = () => {
      card.textContent = CARDS[index]?.name ?? 'Listo';
      stack.dataset.left = String(Math.min(2, Math.max(0, CARDS.length - index - 1)));
    };
    function answer(choice, dx = choice === 'yes' ? -1 : 1) {
      const current = CARDS[index];
      if (busy || !current) { card.style.transform = ''; return; }
      const right = current.answer === choice;
      reply(toy, current.why);
      if (!right) {
        card.style.transform = '';
        if (moving) card.animate([0, -14, 12, -8, 0].map(x => ({ transform: `translateX(${x / 16}rem)` })), { duration: 380 });
        return;
      }
      el('li', { textContent: current.name }, $(`[data-pile="${choice}"]`, toy));
      index++;
      // A double click must not answer for a card that nobody has read.
      busy = true;
      const enter = () => {
        setTimeout(() => { busy = false; }, 300);
        card.style.transform = '';
        show();
        if (moving) card.animate([{ transform: 'translateY(14px) scale(.94)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.34,1.56,.64,1)' });
        if (index === CARDS.length) {
          const here = toy.contains(document.activeElement);
          for (const button of $$('[data-answer]', toy)) button.disabled = true;
          if (here) card.focus({ preventScroll: true });
          award('datos', card);
        }
      };
      if (!moving) return enter();
      const side = Math.sign(dx);
      card.animate([{ transform: card.style.transform || 'none' }, { transform: `translate(${side * 32.5}rem, -1.875rem) rotate(${side * 22}deg)` }], { duration: 280, easing: 'cubic-bezier(.5,0,.8,.6)' }).onfinish = enter;
    }
    for (const button of $$('[data-answer]', toy)) button.addEventListener('click', () => answer(button.dataset.answer));
    card.addEventListener('pointerdown', event => { drag = event.clientX; card.setPointerCapture(event.pointerId); });
    card.addEventListener('pointermove', event => {
      if (drag === null) return;
      const dx = event.clientX - drag;
      card.style.transform = `translateX(${dx}px) rotate(${dx * 0.05}deg)`;
    });
    const drop = event => {
      if (drag === null) return;
      const dx = event.clientX - drag;
      drag = null;
      if (Math.abs(dx) > 70) answer(dx < 0 ? 'yes' : 'no', dx);
      else card.style.transform = '';
    };
    card.addEventListener('pointerup', drop);
    card.addEventListener('pointercancel', () => { drag = null; card.style.transform = ''; });
    show();
  }

  // ---- Activity: the certificate ----

  /**
   * The band of the certificate, like the printing of a banknote: every line crosses it from top to
   * bottom and changes its ink at the height of the ridge. Two more pictures, one for the odd lines and
   * one for the even ones, have the inks the other way round: they show through two narrow windows that
   * cross the band when it is issued, one a little behind the other.
   */
  function engrave(band) {
    const SKY = ['#1668c7', '#3cc4cf', '#0e2f7a', '#3cc4cf'];
    const EARTH = ['#ffc21a', '#e8402a', '#ffc21a', '#ff6b4a'];
    const pictures = ['lines', 'lines lines--odd', 'lines lines--even'].map(name => draw('svg', { class: name, 'shape-rendering': 'crispEdges' }, band));
    onWidth(band, width => {
      const height = band.clientHeight, ratio = devicePixelRatio || 1;
      // Whole pixels of the screen, so that all the lines are the same.
      const line = Math.max(1, Math.round(1.9 * grown() * ratio)) / ratio;
      const step = line + Math.max(1, Math.round(1.1 * grown() * ratio)) / ratio;
      const count = Math.floor((width + step - line) / step);
      const left = Math.floor(((width - count * step + step - line) / 2) * ratio) / ratio;
      pictures.forEach((picture, which) => {
        picture.setAttribute('viewBox', `0 0 ${width} ${height}`);
        const paths = new Map();
        const add = (color, x, from, to) => paths.set(color, `${paths.get(color) ?? ''}M${x.toFixed(3)} ${from.toFixed(2)}h${line}V${to.toFixed(2)}h-${line}z`);
        const [above, below] = which ? [EARTH, SKY] : [SKY, EARTH];
        for (let n = which === 1 ? 1 : 0; n < count; n += which ? 2 : 1) {
          const x = left + n * step;
          const y = height * (0.94 - 0.8 * ridgeAt(n / (count - 1)) ** 1.5);
          add(above[n % 4], x, 0, y);
          add(below[n % 4], x, y, height);
        }
        picture.replaceChildren();
        for (const [fill, d] of paths) draw('path', { fill, d }, picture);
      });
    });
  }

  function certificate(toy) {
    const paper = $('.certificate', toy);
    const input = $('[data-person]', toy);
    const target = $('.certificate__name', toy);
    const note = $('[data-note]', toy);
    const offer = [$('[data-issue]', toy), note];
    const verified = $('[data-verified]', toy);
    engrave($('.certificate__bars', toy));
    let edge = '';
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2;
      const r = i % 2 ? 52 : 59;
      edge += `${i ? 'L' : 'M'}${(60 + Math.cos(angle) * r).toFixed(1)} ${(60 + Math.sin(angle) * r).toFixed(1)}`;
    }
    $('.seal__edge', toy).setAttribute('d', `${edge}Z`);
    input.addEventListener('input', () => {
      if (!input.hasAttribute('aria-invalid')) return;
      input.removeAttribute('aria-invalid');
      note.textContent = sample();
    });
    toy.addEventListener('submit', event => {
      event.preventDefault();
      if (paper.classList.contains('is-issued')) {
        if (verified.hidden) return;
        paper.classList.remove('is-issued');
        input.hidden = false;
        target.hidden = verified.hidden = true;
        for (const node of offer) node.hidden = false;
        $('[data-date]', toy).textContent = '';
        $('[data-code]', toy).textContent = 'AC-····-····';
        $('.result', toy).textContent = $('[data-announce]').textContent = '';
        input.select();
        return;
      }
      const name = input.value.trim().replace(/\s+/g, ' ');
      if ([...name].length < 2) {
        reply(toy, 'Escribe tu nombre para tu certificado.', [note]);
        input.setAttribute('aria-invalid', 'true');
        input.focus({ preventScroll: true });
        return;
      }
      const typed = document.activeElement === input && !byTouch.matches;
      input.blur();
      const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
      const code = [...crypto.getRandomValues(new Uint8Array(8))].map(value => letters[value % letters.length]).join('');
      const date = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());
      target.textContent = name;
      target.classList.toggle('is-long', [...name].length > 20);
      input.hidden = true;
      target.hidden = false;
      $('[data-date]', toy).textContent = date;
      $('[data-code]', toy).textContent = `AC-${code.slice(0, 4)}-${code.slice(4)}`;
      $('.result', toy).textContent = '';
      paper.classList.add('is-issued');
      setTimeout(() => {
        const byKeyboard = typed || document.activeElement === offer[0];
        for (const node of offer) node.hidden = true;
        verified.hidden = false;
        if (byKeyboard) $('[data-again]', toy).focus({ preventScroll: true });
        burst($('.seal', toy), 44);
        $('.result', toy).textContent = `Certificado de muestra emitido a nombre de ${name}.`;
        award('certificado', $('.seal', toy));
      }, moving ? 2000 : 0);
    });
  }

  // ---- The real screens, one at a time ----

  function screens() {
    const stage = $('[data-screens]');
    const list = $('[data-tabs]');
    const panels = $$('.screen', stage);
    let shown = 0;
    const tabs = panels.map((panel, i) => {
      const tab = el('button', { type: 'button', id: `pestana-${i + 1}`, textContent: panel.dataset.name }, list);
      panel.id = `pantalla-${i + 1}`;
      for (const [node, attributes] of [[tab, { role: 'tab', 'aria-controls': panel.id }], [panel, { role: 'tabpanel', 'aria-labelledby': tab.id }]]) {
        for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
      }
      tab.addEventListener('click', () => choose(i));
      return tab;
    });
    function choose(next) {
      shown = next;
      tabs.forEach((tab, i) => { tab.setAttribute('aria-selected', String(i === shown)); tab.tabIndex = i === shown ? 0 : -1; });
      panels.forEach((panel, i) => { panel.hidden = i !== shown; });
    }
    list.addEventListener('keydown', event => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      choose((shown + step + tabs.length) % tabs.length);
      tabs[shown].focus();
    });
    // The other screens come when this one is near, so that changing never shows an empty frame.
    new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const used = matchMedia('(min-width: 80em)').matches ? 'img' : 'picture img';
      for (const image of $$(used, stage)) image.loading = 'eager';
    }, { rootMargin: '60% 0px' }).observe(stage);
    stage.classList.add('is-tabbed');
    choose(0);
  }

  function contact() {
    for (const button of $$('[data-copy]')) copies(button, $('[data-address]', button.parentElement));
  }
  function copies(button, address) {
    let timer = 0;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(address.textContent);
        button.textContent = 'Copiado';
        $('[data-announce]').textContent = 'Correo copiado.';
        clearTimeout(timer);
        timer = setTimeout(() => { button.textContent = 'Copiar'; }, 2500);
      } catch {
        // Without permission for the clipboard, the address stays selected to copy it by hand.
        getSelection().selectAllChildren(address);
      }
    });
  }

  // ---- Start ----

  root.classList.add('js');
  load();
  greet();
  for (const title of $$('main :is(h1, h2)')) title.tabIndex = -1;

  createSky($('.hero__sky'), {
    text: () => $('.hero__text'),
    // Never a round 1, which is what makes the sun come out: that belongs to the last section.
    openness: () => Math.min(0.9999, lit.size / STEPS.length),
    arc: perch(branches[0]),
  });
  dawned = isDone();
  $('.dawn').classList.toggle('is-out', dawned);
  createSky($('.dawn__sky'), {
    full: true,
    text: () => $('.dawn__card'),
    openness: () => (dawned || !moving ? lit.size : Math.min(lit.size, STEPS.length - 1)) / STEPS.length,
    arc: perch(branches[1]),
  });
  new IntersectionObserver(([entry]) => {
    dawnInView = entry.isIntersecting;
    sunrise();
  }, { threshold: 0.35 }).observe($('.dawn'));
  new IntersectionObserver(([entry]) => {
    heroInView = entry.isIntersecting;
    if (!heroInView) greet();
  }).observe($('.hero'));

  let arrival = 0;
  new IntersectionObserver(([entry]) => {
    clearTimeout(arrival);
    if (entry.isIntersecting && !lit.size) arrival = setTimeout(() => award('inicio'), 700);
  }, { rootMargin: '0px 0px -40% 0px' }).observe($('#t-equipo'));

  $('[data-sound]').addEventListener('click', () => {
    setSound(!soundOn);
    describe();
    if (soundOn) isDone() ? sing(15000) : tune();
  });
  $('[data-song]').addEventListener('click', () => { setSound(true); sing(15000); });
  for (const button of $$('[data-motion]')) button.addEventListener('click', () => setMotion(!moving));
  wantsCalm.addEventListener('change', () => setMotion(!wantsCalm.matches));

  $('[data-start]').addEventListener('click', event => {
    event.preventDefault();
    const start = event.currentTarget;
    const id = start.hash.slice(1);
    if (lit.has('inicio') || !moving) { award('inicio', start); go(id, true); return; }
    award('inicio', start);
    startClock(1.7, id, null, true);
  });
  $('[data-restart]').addEventListener('click', () => {
    lit.clear();
    save();
    // Without this the browser would put the new page where the old one was.
    history.scrollRestoration = 'manual';
    history.replaceState(null, '', location.pathname);
    scrollTo({ top: 0, behavior: 'instant' });
    location.reload();
  });

  const TOYS = { equipo: city, seguir: player, pregunta: question, juego: tones, marca: brand, datos: deck, certificado: certificate };
  for (const { id, toy } of notices) TOYS[id](toy);
  screens();
  contact();
  watchGestures();
  edges();
  setMotion(moving);
  refresh();
})();
