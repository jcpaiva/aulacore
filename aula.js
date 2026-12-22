/*
 * The page is a short course: eight activities, each one lights a star, and the
 * stars turn the bars of the sky from the night to the dawn.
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

  // ---- The course ----

  const STARS = [
    { id: 'inicio', name: 'Primer paso', text: 'Empezaste la lección.' },
    { id: 'equipo', name: 'Repartir un curso', text: 'El curso llegó a todo un departamento.' },
    { id: 'seguir', name: 'Seguir donde ibas', text: 'Volviste al mismo segundo.' },
    { id: 'pregunta', name: 'La pregunta', text: 'El araguaney floreció.' },
    { id: 'juego', name: 'Los tres tonos', text: 'Ya sabes cuánto puede jugar tu equipo.' },
    { id: 'marca', name: 'Tu marca', text: 'La plataforma ya lleva tu nombre.' },
    { id: 'datos', name: 'Los datos', text: 'Sabes qué recibe Aula Core y qué no.' },
    { id: 'certificado', name: 'Tu certificado', text: 'Tu certificado está emitido.' },
  ];
  const LEVELS = ['Primeros pasos', 'En marcha', 'Buen ritmo', 'Paso firme', 'Ruta propia', 'Cima', 'Horizonte'];
  const LEVEL_BY_STARS = [1, 1, 2, 3, 4, 4, 5, 6, 7];
  const POINTS = 50;
  const STORE = 'aula-core-estrellas';

  const lit = new Set();
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? '[]');
      for (const star of STARS) if (Array.isArray(saved) && saved.includes(star.id)) lit.add(star.id);
    } catch { /* A browser that blocks storage only forgets the stars. */ }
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
    $('[data-motion]').setAttribute('aria-pressed', String(on));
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

  // ---- Sound: a cuatro that plays the beginning of «Alma llanera» ----

  /** Pedro Elías Gutiérrez, 1914. Each star plays its line: [beat, note, beats]. */
  const MELODY = [
    [[20, 69, 1], [21, 74, 1.5], [22.5, 73, 0.5], [23, 76, 0.5], [23.5, 74, 0.5], [24, 78, 1.5], [25.5, 76, 0.5], [26, 74, 0.5], [26.5, 73, 0.5]],
    [[27, 76, 1.5], [28.5, 74, 0.5], [29, 73, 0.5], [29.5, 71, 0.5], [30, 73, 4]],
    [[37, 71, 1], [38, 71, 1], [39, 74, 1.5], [40.5, 74, 0.5], [41, 74, 0.5], [41.5, 74, 0.5], [42, 73, 1], [43, 69, 4]],
    [[49, 71, 1], [50, 71, 1], [51, 74, 1.5], [52.5, 74, 0.5], [53, 74, 0.5], [53.5, 74, 0.5], [54, 73, 1], [55, 69, 4]],
    [[61, 71, 1], [62, 71, 1], [63, 74, 1.5], [64.5, 74, 0.5], [65, 74, 0.5], [65.5, 74, 0.5], [66, 73, 1]],
    [[67, 69, 1], [68, 69, 0.5], [68.5, 69, 0.5], [69, 71, 1], [70, 67, 1], [71, 67, 0.5], [71.5, 67, 0.5], [72, 69, 1], [73, 66, 1]],
    [[76, 67, 1], [77, 64, 1], [78, 69, 8]],
    [[88, 67, 1], [89, 64, 1], [90, 62, 3]],
  ];
  const BEAT = 60 / 204;
  /** The four strings, «cam, bur, pin, tón», and the frets of each chord. */
  const STRINGS = [57, 62, 66, 59];
  const FRETS = { D: [0, 0, 0, 3], A: [0, 2, 1, 2], G: [2, 0, 1, 0], E: [2, 2, 1, 0] };
  /** One chord for each bar of three beats, from beat 18. */
  const HARMONY = 'DADEAAGGAAGGAAGGAGDADDAAD';
  const HARMONY_FROM = 18;
  const STROKES = [[0, 0.2, 1], [0.5, 0.1, -1], [1.5, 0.15, -1], [2, 0.12, 1]];

  let audio = null, master = null;
  let soundOn = false;
  const strings = new Map();
  /** One plucked string (Karplus-Strong), kept for the next time it sounds. */
  function string(note) {
    if (!strings.has(note)) {
      const rate = audio.sampleRate;
      const period = Math.round(rate / (440 * 2 ** ((note - 69) / 12)) - 0.5);
      const buffer = audio.createBuffer(1, Math.floor(rate * 1.9), rate);
      const data = buffer.getChannelData(0);
      const noise = seeded(note);
      let soft = 0;
      for (let i = 0; i < period; i++) { soft += ((noise() * 2 - 1) - soft) * 0.62; data[i] = soft; }
      for (let i = period; i < data.length; i++) data[i] = (data[i - period] + data[Math.max(0, i - period - 1)]) * 0.4982;
      // A period is a whole number of samples: the speed corrects the rest of the tuning.
      strings.set(note, { buffer, speed: (440 * 2 ** ((note - 69) / 12) * (period + 0.5)) / rate });
    }
    return strings.get(note);
  }
  const ringing = new Set();
  function pluck(note, at, volume, length = 1.8) {
    const { buffer, speed } = string(note);
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.setValueAtTime(volume, at + length * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + length);
    source.connect(gain).connect(master);
    source.start(at);
    source.stop(at + length);
    ringing.add(source);
    source.onended = () => ringing.delete(source);
  }
  function strum(chord, at, volume, direction) {
    FRETS[chord].forEach((fret, i) => pluck(STRINGS[i] + fret, at + (direction > 0 ? i : 3 - i) * 0.011, volume, 0.75));
  }
  function silence() {
    for (const source of ringing) source.stop();
    ringing.clear();
  }
  function play(lines) {
    silence();
    const from = lines[0][0][0];
    const [last, , length] = lines.at(-1).at(-1);
    const to = last + length;
    const start = audio.currentTime + 0.06;
    for (const [beat, note, beats] of lines.flat()) pluck(note, start + (beat - from) * BEAT, 0.42, clamp(beats * BEAT * 1.6, 0.5, 1.8));
    for (let bar = 0; bar < HARMONY.length; bar++) {
      for (const [beat, volume, direction] of STROKES) {
        const at = HARMONY_FROM + bar * 3 + beat;
        if (at >= from && at < to - 0.5) strum(HARMONY[bar], start + (at - from) * BEAT, volume, direction);
      }
    }
    strum(HARMONY[Math.floor((last - HARMONY_FROM) / 3)], start + (last - from) * BEAT, 0.17, 1);
  }
  function chime(count) {
    if (soundOn) play(count === STARS.length ? MELODY : [MELODY[count - 1]]);
  }
  function setSound(on) {
    soundOn = on;
    $('[data-sound]').setAttribute('aria-pressed', String(on));
    if (on) hideTip();
    else return silence();
    // An iPhone in silent mode mutes a page's music unless it says that it is what the person asked for.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    if (!audio) {
      audio = new AudioContext();
      const limit = audio.createDynamicsCompressor();
      master = audio.createGain();
      master.gain.value = 0.85;
      master.connect(limit).connect(audio.destination);
    }
    audio.resume();
    const start = audio.currentTime + 0.08;
    STRINGS.forEach((note, i) => pluck(note, start + i * 0.23, 0.42));
    strum('D', start + 4 * 0.23 + 0.2, 0.2, 1);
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

  // ---- The sky: a wall of bars that turn, with the night on one face and the dawn on the other ----

  /** The ridge from west to east: the Humboldt hotel, the two peaks of the Silla and Naiguatá. */
  const RIDGE = [0.34, 0.38, 0.45, 0.5, 0.58, 0.63, 0.57, 0.5, 0.48, 0.53, 0.61, 0.7, 0.82, 0.88, 0.8, 0.73, 0.79, 0.91, 0.98, 0.9, 0.79, 0.73, 0.71, 0.77, 0.87, 0.95, 1, 0.94, 0.85, 0.77, 0.72, 0.68];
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

  const skies = [];
  function createSky(canvas, { text, openness, arc }) {
    const context = canvas.getContext('2d', { alpha: false });
    const night = document.createElement('canvas');
    const dawn = document.createElement('canvas');
    const flock = createFlock();
    const pointer = { x: -1, power: 0, target: 0 };
    let width = 0, height = 0, base = 0, ratio = 1, cells = [], born = 0, sun = null, words = null, narrow = false;
    let next = 1.3, turn = 0, detail = 2, late = 0, last = 0;

    function paint(target, isDawn) {
      target.width = canvas.width;
      target.height = Math.round(base * ratio);
      const c = target.getContext('2d', { alpha: false });
      c.scale(ratio, ratio);
      const { x: sx, y: sy, r, span } = sun;
      const rand = seeded(11);
      const ground = (points, foot, rise, fill, shift = 0) => {
        c.fillStyle = fill;
        c.beginPath();
        c.moveTo(0, base);
        for (let x = 0; x <= width + 3; x += 3) c.lineTo(x, base - span * (foot + rise * ridgeAt((x / width + shift) % 1, points)));
        c.lineTo(width, base);
        c.fill();
      };
      c.fillStyle = isDawn ? '#ff8c6b' : '#0e2f7a';
      c.fillRect(0, 0, width, base);
      const halos = isDawn
        ? [[3.4, '#ffa27c'], [2.6, '#ffb98a'], [1.95, '#ffd19a'], [1.42, '#ffe5b0']]
        : [[2.5, '#12388c'], [1.62, '#17459f']];
      for (const [scale, fill] of halos) {
        c.fillStyle = fill;
        c.beginPath();
        c.arc(sx, sy, r * scale, 0, Math.PI * 2);
        c.fill();
      }
      if (!isDawn) {
        c.fillStyle = '#c7d5fb';
        for (let i = 0; i < 130; i++) {
          const size = rand() < 0.2 ? 2.6 : 1.6;
          const x = rand() * width, y = rand() * (base - span * 0.4);
          // A dot next to a letter reads as an accent.
          if (x > words.left - 14 && x < words.right + 14 && y > words.top - 14 && y < words.bottom + 14) continue;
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
      ground([0.5, 0.62, 0.7, 0.6, 0.72, 0.86, 0.78, 0.66, 0.8, 0.95, 0.82, 0.7, 0.76, 0.66], 0.2, 0.26, isDawn ? '#4fae83' : '#0c2b72');
      ground(RIDGE, 0.13, 0.35, isDawn ? '#0b6b4b' : '#0a2360');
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
      ground([0.6, 0.4, 0.7, 0.5, 0.35, 0.6, 0.8, 0.5, 0.65, 0.45, 0.7, 0.55], 0.06, 0.12, isDawn ? '#07402f' : '#061845');
      // The same city and the same araguaneyes on both faces: dark and lit, then white and in bloom.
      const place = seeded(29);
      const scale = narrow ? 0.72 : 1;
      for (let x = place() * 30; x < width; x += (34 + place() * 70) * scale) {
        const s = (6 + place() * 5) * scale;
        const y = base - span * (0.055 + 0.1 * place());
        c.fillStyle = isDawn ? '#3d2a1c' : '#04102f';
        c.fillRect(x - s * 0.16, y - s * 1.6, s * 0.32, s * 1.8);
        for (const [dx, dy, k] of [[-0.85, -1.7, 0.72], [0.85, -1.7, 0.72], [0, -1.5, 0.8], [0.35, -2.4, 0.78], [-0.4, -2.5, 0.74]]) {
          c.fillStyle = isDawn ? (dy < -2.4 ? '#ffd95e' : '#ffc21a') : '#0c2b72';
          c.beginPath();
          c.arc(x + dx * s, y + dy * s, s * k, 0, Math.PI * 2);
          c.fill();
        }
      }
      const walls = isDawn ? ['#fff6e6', '#ffe3c2', '#ffd2ae', '#f4c7a0'] : ['#04102f', '#061845', '#0a2054'];
      const u = scale;
      for (let x = -8, n = 0; x < width; n++) {
        const columns = 2 + Math.floor(place() * 4);
        const rows = 2 + Math.floor(place() * place() * 8);
        const w = (columns * 8 + 5) * u, h = (rows * 9 + 5) * u;
        c.fillStyle = walls[n % walls.length];
        c.fillRect(x, base - h, w, h);
        for (let row = 0; row < rows; row++) {
          for (let column = 0; column < columns; column++) {
            const on = place() < 0.55;
            c.fillStyle = isDawn ? '#c4835c' : on ? '#ffd76a' : '#12306f';
            c.fillRect(x + (4 + column * 8) * u, base - h + (4 + row * 9) * u, 4 * u, 5 * u);
          }
        }
        x += w + (place() < 0.2 ? 14 : 2) * u;
      }
    }

    function resize() {
      const box = canvas.getBoundingClientRect();
      if (!box.width) return;
      ratio = fit(canvas, detail);
      width = box.width;
      height = box.height;
      const rect = text().getBoundingClientRect();
      words = { left: rect.left - box.left, right: rect.right - box.left, top: rect.top - box.top, bottom: rect.bottom - box.top };
      // A phone on its side has no room above the words: it uses the picture of a computer.
      const low = innerHeight <= 520 && width > 620;
      narrow = width < 940 && !low;
      // On a phone the picture goes above the words and its ground is their background.
      base = narrow ? words.top - 18 : height;
      const span = narrow ? Math.min(base * 0.8, width * 0.7) : height * 0.94;
      // Beside the words, the moon takes no more than the room they leave to it and to its arc of stars.
      const r = narrow ? Math.min(base * 0.2, width * 0.17) : Math.min(span * (low ? 0.19 : 0.25), width * 0.165, (width - words.right) / 3);
      const reach = r * (narrow ? 1.55 : 1.5);
      sun = { x: narrow ? width * 0.5 : Math.max(width * 0.72, words.right + r * 1.5), y: narrow ? Math.max(base - span * 0.52, 92 + reach) : height - span * 0.52, r, span, reach };
      paint(night, false);
      paint(dawn, true);
      const cell = clamp(width / 80, 12, 21);
      const rand = seeded(5);
      // The bars never pass behind the words: under them they stop at different heights, and beside them they climb.
      const steps = [0.66, 0.5, 0.36, 0.24, 0.14, 0.06];
      cells = [];
      for (let x = 0; x < width; x += cell) {
        const past = Math.floor((x - words.right - 18) / cell);
        const top = narrow ? 0 : past < 0 ? words.bottom + 18 + rand() * 46 : height * (steps[past] ?? 0);
        cells.push({ x, width: Math.min(cell, width - x), top, open: 0, west: x + cell / 2 < sun.x });
      }
      arc?.(sun);
      render(performance.now() / 1000, true);
    }

    const EDGES = ['#ffc21a', '#ff6b4a', '#4fd0da'];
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
      const sweep = still ? 9 : -0.25 + seconds * 0.55;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.drawImage(night, 0, 0);
      if (night.height < canvas.height) {
        context.fillStyle = level > 0.99 ? '#07402f' : '#061845';
        context.fillRect(0, night.height, canvas.width, canvas.height - night.height);
      }
      pointer.power += (pointer.target - pointer.power) * 0.08;
      cells.forEach((cell, i) => {
        const at = (cell.x + cell.width / 2) / width;
        const wave = Math.sin(i * 0.21 - (still ? 0.9 : seconds * 0.75)), ripple = Math.sin(i * 0.9 + (still ? 0 : seconds * 1.3));
        const breath = 0.17 + 0.17 * wave * Math.abs(wave) + 0.035 * ripple;
        const near = pointer.power * Math.exp(-(((at - pointer.x) / 0.13) ** 2));
        const opening = Math.exp(-(((at - sweep) / 0.2) ** 2));
        const target = clamp(level + (1 - level) * Math.max(breath, near, opening), 0, 1);
        cell.open = still ? target : cell.open + (target - cell.open) * 0.14;
        // A square bar seen from the front: each face is as wide as its angle leaves it.
        const cos = Math.cos((cell.open * Math.PI) / 2), sin = Math.sin((cell.open * Math.PI) / 2);
        const x = cell.x * ratio, w = cell.width * ratio, y = Math.round(cell.top * ratio), h = night.height - y;
        const dark = (w * cos) / (cos + sin), light = w - dark;
        if (light < 0.4 || h <= 0) return;
        const [xDark, xLight] = cell.west ? [x, x + dark] : [x + light, x];
        context.drawImage(night, x, y, w, h, xDark, y, dark, h);
        context.drawImage(dawn, x, y, w, h, xLight, y, light, h);
        context.globalAlpha = (1 - cos) * 0.55;
        context.fillStyle = '#020a26';
        context.fillRect(xDark, y, dark, h);
        context.globalAlpha = (1 - sin) * 0.5;
        context.fillStyle = '#8a1f3d';
        context.fillRect(xLight, y, light, h);
        context.globalAlpha = sin * cos * 1.8;
        context.fillStyle = EDGES[i % 3];
        context.fillRect((cell.west ? xLight : xDark) - ratio * 0.75, y, ratio * 1.5, h);
        context.globalAlpha = 1;
      });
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
      [pointer.x] = at(event);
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
    new ResizeObserver(resize).observe(canvas);
    skies.push(wake);
    return { wake };
  }

  // ---- Celebrations: a handful of paper from one point, and the flock of the last star ----

  const overlay = $('.overlay');
  const PAPERS = ['#e8402a', '#ffc21a', '#1668c7', '#3cc4cf', '#0b6b4b'];
  let papers = [], parade = null, celebrating = 0;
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
      parade?.paint(context, overlay.width, overlay.height, now / 1000, 1);
      if (!parade?.flying()) parade = null;
      if (!moving) { papers = []; parade = null; }
      context.scale(ratio, ratio);
      papers = papers.filter(paper => (paper.life -= passed) > 0);
      for (const paper of papers) {
        paper.vy += 1150 * passed;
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
      if (papers.length || parade) { celebrating = requestAnimationFrame(step); return; }
      celebrating = 0;
      overlay.width = overlay.height = 0;
    };
    celebrating = requestAnimationFrame(step);
  }
  addEventListener('resize', () => { if (celebrating) fit(overlay, 1.5); });
  function burst(from, amount) {
    if (!moving) return;
    const box = from.getBoundingClientRect();
    for (let i = 0; i < amount; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.3;
      const speed = 320 + Math.random() * 620;
      papers.push({
        x: box.left + box.width / 2, y: box.top + box.height / 2, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        size: 5 + Math.random() * 6, phase: Math.random() * 6, spin: 3 + Math.random() * 7, life: 1.1 + Math.random() * 0.8, color: PAPERS[i % PAPERS.length],
      });
    }
    celebrate();
  }
  function flyAcross() {
    if (!moving) return;
    parade = createFlock();
    const now = performance.now() / 1000;
    [[0, 0], [0.16, 0.7], [-0.12, 1.3], [0.05, 2]].forEach(([drop, wait], i) => {
      const y = 0.62 + drop;
      parade.pair([[-0.35, y + 0.24, 34], [0.12, y + 0.08, 22], [0.5, y - 0.1, 13], [0.95, y - 0.22, 8], [1.6, y - 0.3, 5]], i % 2 ? 'azul' : 'bandera', now + wait, 5.6);
    });
    celebrate();
  }

  // ---- Stars, points and level ----

  const hudStars = $('.hud__stars');
  const arc = $('.arc');
  function star(parent, properties) {
    const svg = draw('svg', { viewBox: '0 0 24 24' }, parent);
    draw('use', { href: '#star' }, svg);
    for (const [key, value] of Object.entries(properties)) svg.style.setProperty(key, value);
    return svg;
  }
  STARS.forEach((_, i) => {
    star(hudStars, { '--dip': (Math.abs(i - 3.5) ** 2 * 0.55).toFixed(1) });
    star(arc, { '--n': i });
  });

  const toast = $('.toast');
  let toastTimer = 0;
  let toastFrom = 0;
  function announce(title, text) {
    hideTip();
    const next = STARS.find(item => !lit.has(item.id));
    $('[data-toast-title]').textContent = title;
    $('[data-toast-text]').textContent = text;
    $('[data-announce]').textContent = `${title} ${text}`;
    const link = $('[data-toast-next]');
    link.href = next ? `#${next.id}` : '#amanecer';
    link.textContent = next ? 'Siguiente' : 'Ver el amanecer';
    toast.hidden = true;
    void toast.offsetWidth;
    toast.hidden = false;
    toastFrom = scrollY;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 8000);
  }
  function hideToast() {
    if (toast.matches(':hover, :focus-within')) toastTimer = setTimeout(hideToast, 2000);
    else toast.hidden = true;
  }
  $('[data-toast-next]').addEventListener('click', () => { toast.hidden = true; });
  // On a phone it lies over the next activity: whoever scrolls on has read it.
  addEventListener('scroll', () => { if (Math.abs(scrollY - toastFrom) > innerHeight * 0.35) toast.hidden = true; }, { passive: true });

  function refresh() {
    const count = lit.size;
    const level = LEVEL_BY_STARS[count];
    $$('svg', hudStars).forEach((node, i) => node.classList.toggle('is-lit', i < count));
    $$('svg', arc).forEach((node, i) => node.classList.toggle('is-lit', i < count));
    hudStars.setAttribute('aria-label', `${count} de ${STARS.length} estrellas`);
    $('[data-points]').textContent = count * POINTS;
    $('[data-level]').textContent = level;
    $('[data-level-name]').textContent = LEVELS[level - 1];
    for (const toy of $$('[data-toy]')) toy.classList.toggle('is-done', lit.has(toy.dataset.toy));
    const missing = $('[data-missing]');
    missing.replaceChildren();
    const left = STARS.filter(item => !lit.has(item.id));
    for (const item of left) el('a', { href: `#${item.id}`, textContent: item.name }, el('li', {}, missing));
    missing.hidden = !left.length || !count;
    $('#t-amanecer').textContent = left.length ? 'Llévalo a tu equipo' : 'Amaneció. Llévalo a tu equipo';
    $('[data-restart]').hidden = !count;
    const start = $('[data-start]');
    start.textContent = !count ? 'Encender la primera' : left.length ? 'Seguir la lección' : 'Ver el amanecer';
    start.href = !count ? '#equipo' : left.length ? `#${left[0].id}` : '#amanecer';
    for (const wake of skies) wake();
  }

  function award(id, from) {
    if (lit.has(id)) return;
    lit.add(id);
    save();
    const item = STARS.find(entry => entry.id === id);
    const count = lit.size;
    const slot = $$('svg', hudStars)[count - 1];
    const finish = () => {
      refresh();
      chime(count);
      const hint = count === 1 && !soundOn ? ' Con el sonido activado, cada una toca un cuatro.' : '';
      announce(`Estrella ${count} de ${STARS.length}, +${POINTS} puntos.`, item.text + hint);
      if (moving) {
        slot.animate([{ transform: 'scale(1)' }, { transform: 'scale(2.1) rotate(38deg)' }, { transform: 'scale(1)' }], { duration: 620, easing: 'cubic-bezier(.34,1.56,.64,1)' });
        navigator.vibrate?.(18);
      }
      if (count === STARS.length) flyAcross();
    };
    const start = from?.getBoundingClientRect();
    if (!moving || !start?.width) return finish();
    const end = slot.getBoundingClientRect();
    const comet = star(document.body, {});
    comet.classList.add('comet');
    const at = (x, y, scale, turn) => ({ transform: `translate(${x - 22}px, ${y - 22}px) scale(${scale}) rotate(${turn}deg)` });
    const x0 = start.left + start.width / 2, y0 = clamp(start.top + start.height / 2, 0, innerHeight);
    const x1 = end.left + end.width / 2, y1 = end.top + end.height / 2;
    comet.animate(
      [at(x0, y0, 0.3, 0), { ...at(x0, y0 - 70, 2, 90), offset: 0.3 }, { ...at((x0 + x1) / 2, Math.min(y0, y1) - 40, 1.5, 220), offset: 0.65 }, at(x1, y1, 0.5, 360)],
      { duration: 1150, easing: 'cubic-bezier(.5,.1,.3,1)' },
    ).onfinish = () => { comet.remove(); finish(); };
  }

  // ---- Edges between fields: bars that draw the ridge ----

  function edges() {
    const fields = $$('.hero, .lesson, .benefits, .dawn');
    fields.forEach((field, i) => {
      const next = fields[i + 1];
      if (!next || field.matches('.hero, #equipo') || next.matches('.dawn')) return;
      const ridge = el('div', { className: 'ridge' }, field);
      ridge.setAttribute('aria-hidden', 'true');
      const color = next.matches('.field-brand') ? 'var(--brand)' : getComputedStyle(next).backgroundColor;
      ridge.style.setProperty('--next', color);
      for (let n = 0; n < 44; n++) {
        const bar = el('i', {}, ridge);
        const at = i % 2 ? 1 - n / 43 : n / 43;
        bar.style.setProperty('--h', (ridgeAt(at) ** 1.7).toFixed(3));
        bar.style.setProperty('--n', n);
      }
    });
  }

  // ---- Activity: the city, where each window is a person ----

  function city(toy) {
    const view = $('.city', toy);
    const departments = [
      { id: 'ventas', name: 'Ventas', color: '#ffc21a' },
      { id: 'operaciones', name: 'Operaciones', color: '#5fe0e8' },
      { id: 'atencion', name: 'Atención', color: '#ff8f73' },
      { id: 'administracion', name: 'Administración', color: '#ffffff' },
    ];
    const lights = new Set();
    let windows = [], builtFor = 0;
    function build() {
      const { width: W, height: H } = view.getBoundingClientRect();
      if (!W || W === builtFor) return;
      builtFor = W;
      const rand = seeded(23);
      const u = clamp(H / 420, 0.7, 1.12);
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
        const w = (28 + rand() * 46) * u, h = (120 + rand() * rand() * 250) * u;
        draw('rect', { x: x.toFixed(1), y: (H - h).toFixed(1), width: w.toFixed(1), height: h.toFixed(1), fill: '#0b2261' }, view);
        x += w + rand() * 7 * u;
      }
      windows = [];
      for (let x = 6 * u, n = 0; x < W; n++) {
        const columns = 2 + Math.floor(rand() * 3);
        const rows = 4 + Math.floor(rand() ** 1.25 * 12);
        const w = (columns * 17 + 11) * u, h = (rows * 19 + 14) * u;
        draw('rect', { x: x.toFixed(1), y: (H - h).toFixed(1), width: w.toFixed(1), height: h.toFixed(1), fill: n % 2 ? '#04102f' : '#071b4d' }, view);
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
    new ResizeObserver(build).observe(view);
    build();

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
      const days = Number(data.get('plazo'));
      const chosen = windows.filter(({ department }) => department === index);
      lights.add(index);
      for (const { node, at } of chosen) {
        node.style.transitionDelay = moving ? `${Math.round((at / builtFor) * 1300)}ms` : '0ms';
        node.style.fill = departments[index].color;
      }
      const due = new Date();
      due.setDate(due.getDate() + days);
      const date = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' }).format(due);
      $('.result', toy).textContent = `${chosen.length} personas de ${departments[index].name} ya tienen el curso. Vence el ${date}, con recordatorios automáticos antes de esa fecha.`;
      setTimeout(() => award('equipo', event.target), moving ? 1300 : 0);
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
    let now = 0, saved = 0, playing = false, last = 0, resumed = false;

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
      if (now < 1) { $('.result', toy).textContent = 'Primero dale play y deja correr el video un momento.'; return; }
      setPlaying(false);
      // Whoever saw it to the end comes back to its last second, not to the start.
      saved = Math.min(now, FILM_SECONDS - 1);
      $('[data-saved]', box).textContent = time(saved);
      $('.player__home', box).hidden = false;
      bar.inert = true;
      $('.result', toy).textContent = `Saliste en ${time(saved)}. Cuando vuelvas, sigue desde ahí.`;
      $('[data-resume]', box).focus({ preventScroll: true });
    });
    $('[data-resume]', box).addEventListener('click', () => {
      now = saved;
      $('.player__home', box).hidden = true;
      bar.inert = false;
      show();
      setPlaying(true);
      $('[data-play]', box).focus({ preventScroll: true });
      $('.result', toy).textContent = `Continúas en ${time(saved)}, sin buscar nada.`;
      if (!resumed) { resumed = true; setTimeout(() => award('seguir', $('.track', box)), 700); }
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
      const S = Math.min(H * 0.46, W * 0.41);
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
    const buttons = OPTIONS.map(option => {
      const button = el('button', { type: 'button', className: 'option' }, options);
      el('i', {}, button).style.setProperty('--petal', option.shades[0]);
      el('span', { textContent: option.name }, button);
      button.addEventListener('click', () => {
        for (const other of buttons) other.classList.remove('is-right', 'is-wrong');
        button.classList.add(option.right ? 'is-right' : 'is-wrong');
        tree.bloom(option);
        $('.result', toy).textContent = option.text;
        if (option.right) setTimeout(() => award('pregunta', button), moving ? 1100 : 0);
      });
      return button;
    });
  }

  // ---- Activity: the three tones ----

  function tones(toy) {
    const COPY = {
      LUDICO: { level: 'Nivel 4: Paso firme', goal: '¡Meta del día cumplida!', note: 'Lúdico: animaciones, nombre del nivel, cofres y confeti al cumplir la meta.' },
      SOBRIO: { level: 'Nivel 4', goal: 'Cumpliste tu meta de hoy.', note: 'Sobrio: los mismos datos, sin animaciones ni confeti.' },
      OFF: { level: '', goal: '', note: 'Apagado: solo el avance del curso. Los puntos se siguen registrando.' },
    };
    const board = $('.board', toy);
    const seen = new Set(['LUDICO']);
    $('.tones', toy).addEventListener('change', event => {
      const tone = event.target.value;
      board.dataset.tone = tone;
      $('[data-board-level]', toy).textContent = COPY[tone].level;
      $('[data-board-goal]', toy).textContent = COPY[tone].goal;
      $('.result', toy).textContent = COPY[tone].note;
      if (tone === 'LUDICO') burst($('.ring', board), 34);
      seen.add(tone);
      if (seen.size === 3) setTimeout(() => award('juego', board), 500);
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

  function brand(toy) {
    const COLORS = [['Guacamaya', '#c5301a'], ['Araguaney', '#ffc21a'], ['Ávila', '#0b6b4b'], ['Caribe', '#0a7f91'], ['Flor de mayo', '#a3307e'], ['Cacao', '#5b3a29']];
    const input = $('[data-company]', toy);
    const covers = $$('.mock__cover', toy);
    let named = false, painted = false;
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
      const on = contrast(color, PAPER) >= contrast(color, INK) ? PAPER : INK;
      let text = color;
      while (contrast(text, PAPER) < 4.5) text = text.map(value => value * 0.94);
      for (const [name, value] of [['--brand', css(color)], ['--on-brand', css(on)], ['--brand-text', css(text)]]) root.style.setProperty(name, value);
      return contrast(color, on);
    }
    function check() {
      if (named && painted) setTimeout(() => award('marca', $('.mock__logo', toy)), 500);
    }
    const swatches = $('[data-swatches]', toy);
    const pick = (hex, name) => {
      const value = paint(hex);
      painted = true;
      $('.result', toy).textContent = `${name}: contraste ${value.toFixed(1).replace('.', ',')} a 1. ${value >= 4.5 ? 'Se lee bien.' : 'Queda justo; en Aula Core verías el aviso.'}`;
      check();
    };
    for (const [name, hex] of COLORS) {
      const label = el('label', { title: name }, swatches);
      const radio = el('input', { type: 'radio', name: 'color', value: hex }, label);
      radio.setAttribute('aria-label', name);
      el('span', {}, label).style.setProperty('--swatch', hex);
      radio.addEventListener('change', () => pick(hex, name));
    }
    const any = el('label', { className: 'any', title: 'Otro color' }, swatches);
    const picker = el('input', { type: 'color', value: '#a3307e' }, any);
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
    });
    input.addEventListener('change', check);
    pattern('Tu Empresa');
  }

  // ---- Activity: what the sign-in shares ----

  function deck(toy) {
    const CARDS = [
      { name: 'Tu nombre', answer: 'yes', why: 'Con el nombre crea tu perfil y emite tu certificado.' },
      { name: 'Tu contraseña de Google', answer: 'no', why: 'Esa contraseña se queda en Google. Aula Core nunca la ve.' },
      { name: 'Tu correo', answer: 'yes', why: 'El correo identifica tu cuenta. Ahí llegan los avisos de tus cursos, si tu organización los activa.' },
      { name: 'Tus archivos', answer: 'no', why: 'No pide acceso a tu Drive ni a tu OneDrive.' },
      { name: 'Tu foto', answer: 'yes', why: 'La foto de tu cuenta aparece en tu perfil.' },
      { name: 'Tus conversaciones', answer: 'no', why: 'No pide acceso a tus mensajes ni a tu calendario.' },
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
      $('.result', toy).textContent = current.why;
      if (!right) {
        card.style.transform = '';
        if (moving) card.animate([0, -14, 12, -8, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 380 });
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
      card.animate([{ transform: card.style.transform || 'none' }, { transform: `translate(${side * 520}px, -30px) rotate(${side * 22}deg)` }], { duration: 280, easing: 'cubic-bezier(.5,0,.8,.6)' }).onfinish = enter;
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

  // ---- Activity: the certificate, a sheet that leans towards the pointer ----

  function certificate(toy) {
    const paper = $('.certificate', toy);
    const bars = $('.certificate__bars', toy);
    const input = $('[data-person]', toy);
    const target = $('.certificate__name', toy);
    const submit = $('[type=submit]', toy);
    for (let n = 0; n < 72; n++) {
      const bar = el('i', {}, bars);
      bar.style.setProperty('--h', ridgeAt(n / 71).toFixed(3));
      bar.style.setProperty('--c', PAPERS[n % PAPERS.length]);
    }
    let edge = '';
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2;
      const r = i % 2 ? 52 : 59;
      edge += `${i ? 'L' : 'M'}${(60 + Math.cos(angle) * r).toFixed(1)} ${(60 + Math.sin(angle) * r).toFixed(1)}`;
    }
    $('.seal__edge', toy).setAttribute('d', `${edge}Z`);
    const lean = (x, y) => { paper.style.setProperty('--lean-x', `${x.toFixed(2)}deg`); paper.style.setProperty('--lean-y', `${y.toFixed(2)}deg`); };
    paper.addEventListener('pointermove', event => {
      if (!moving || event.pointerType === 'touch') return;
      const box = paper.getBoundingClientRect();
      lean((0.5 - (event.clientY - box.top) / box.height) * 7, ((event.clientX - box.left) / box.width - 0.5) * 9);
    });
    paper.addEventListener('pointerleave', () => lean(0, 0));
    toy.addEventListener('submit', event => {
      event.preventDefault();
      const check = $('.verify', toy);
      if (paper.classList.contains('is-issued')) {
        paper.classList.remove('is-issued');
        input.hidden = false;
        target.hidden = true;
        check.hidden = true;
        $('[data-announce]').textContent = '';
        submit.textContent = 'Emitir mi certificado';
        input.select();
        return;
      }
      const name = input.value.trim().replace(/\s+/g, ' ');
      if ([...name].length < 2) {
        $('.result', toy).textContent = 'Escribe tu nombre para emitirlo.';
        input.focus();
        return;
      }
      input.blur();
      const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
      const code = [...crypto.getRandomValues(new Uint8Array(8))].map(value => letters[value % letters.length]).join('');
      const date = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
      target.textContent = name;
      target.classList.toggle('is-long', [...name].length > 22);
      input.hidden = true;
      target.hidden = false;
      $('[data-date]', toy).textContent = date;
      $('[data-code]', toy).textContent = `AC-${code.slice(0, 4)}-${code.slice(4)}`;
      $('[data-verify]', toy).textContent = `Auténtico y vigente. A nombre de ${name}, emitido el ${date}. Así responde la página pública de un certificado.`;
      $('.result', toy).textContent = '';
      submit.textContent = 'Emitir otro';
      paper.classList.add('is-issued');
      setTimeout(() => {
        check.hidden = false;
        burst($('.seal', toy), 70);
        if (lit.has('certificado')) $('[data-announce]').textContent = `Certificado verificado a nombre de ${name}.`;
        award('certificado', $('.seal', toy));
      }, moving ? 2000 : 0);
    });
  }

  // ---- The invitation to turn the sound on ----

  const tip = $('[data-tip]');
  let tipTimer = 0;
  function hideTip() {
    clearTimeout(tipTimer);
    tip.hidden = true;
  }
  function inviteToListen() {
    tipTimer = setTimeout(() => { tip.hidden = false; }, moving ? 1800 : 0);
    tip.addEventListener('click', () => { setSound(true); $('[data-sound]').focus({ preventScroll: true }); });
    addEventListener('scroll', () => { if (scrollY > innerHeight * 0.5) hideTip(); }, { passive: true });
  }

  // ---- Start ----

  root.classList.add('js');
  load();
  $('[data-sound]').addEventListener('click', () => setSound(!soundOn));
  $('[data-motion]').addEventListener('click', () => setMotion(!moving));
  wantsCalm.addEventListener('change', () => setMotion(!wantsCalm.matches));

  createSky($('.hero__sky'), {
    text: () => $('.hero__text'),
    openness: () => (lit.size / STARS.length) * 0.94,
    arc(sun) {
      arc.style.setProperty('--x', `${sun.x}px`);
      arc.style.setProperty('--y', `${sun.y}px`);
      arc.style.setProperty('--size', `${clamp(sun.r * 0.24, 19, 38)}px`);
      $$('svg', arc).forEach((node, i) => {
        const angle = (-63 + i * 18) * RAD;
        node.style.left = `${(Math.sin(angle) * sun.reach).toFixed(1)}px`;
        node.style.top = `${(-Math.cos(angle) * sun.reach).toFixed(1)}px`;
      });
    },
  });
  createSky($('.dawn__sky'), { text: () => $('.dawn__card'), openness: () => lit.size / STARS.length });

  $('[data-start]').addEventListener('click', event => {
    const start = event.currentTarget;
    // Without movement the link jumps at once, and the notice has to come up after the jump.
    if (lit.has('inicio') || !moving) { setTimeout(() => award('inicio', start), 120); return; }
    event.preventDefault();
    award('inicio', start);
    const from = scrollY;
    // The address and not scrollIntoView: it also takes the keyboard there.
    setTimeout(() => { if (Math.abs(scrollY - from) < 40) location.hash = 'equipo'; }, 3800);
  });
  $('[data-restart]').addEventListener('click', () => {
    lit.clear();
    save();
    scrollTo(0, 0);
    location.reload();
  });

  $$('.role__ridge').forEach((ridge, k) => {
    for (let n = 0; n < 30; n++) el('i', {}, ridge).style.setProperty('--h', (ridgeAt((k + n / 29) / 4) ** 2.2).toFixed(3));
  });

  const TOYS = { equipo: city, seguir: player, pregunta: question, juego: tones, marca: brand, datos: deck, certificado: certificate };
  for (const toy of $$('[data-toy]')) TOYS[toy.dataset.toy](toy);
  // Safari forgets that the keyboard is in use when the arrows move between options.
  addEventListener('keydown', () => root.classList.add('keys'));
  addEventListener('pointerdown', () => root.classList.remove('keys'));
  edges();
  setMotion(moving);
  refresh();
  inviteToListen();
  if (lit.size && lit.size < STARS.length) announce(`Sigues con tus ${lit.size} ${lit.size === 1 ? 'estrella' : 'estrellas'}.`, 'Continúa donde te quedaste.');
})();
