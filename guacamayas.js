/*
 * Macaws in three dimensions, without a library: the mesh is built by code, one
 * shader paints it in the flat tones of the rest of the picture, and every wingbeat
 * is a function of time, so a paused lesson goes on from the same wingbeat.
 * A bird looks towards +z, with its right wing towards +x.
 */
const Guacamayas = (() => {
  'use strict';

  const WRIST = 0.66;
  const DEGREE = Math.PI / 180;

  // ---- Paint: what is seen from above and from below ----

  const PAINT = {
    // The scarlet one, with the three colours of the flag.
    bandera: {
      back: '#e8402a', belly: '#dd3822', rump: '#3f9be0', face: '#fff3e0', brow: '#e8402a', throat: '#e8402a',
      beak: '#fff0d2', jaw: '#17264f', eye: '#17264f',
      lesser: ['#e8402a', '#e8402a'], greater: ['#ffc21a', '#ef6a3a'], flight: ['#1668c7', '#c5301a'], tail: ['#e8402a', '#d13620'], tip: ['#1668c7', '#9b2716'],
    },
    // The blue and yellow one, the most common over Caracas.
    azul: {
      back: '#1f7fde', belly: '#ffb81c', rump: '#1f7fde', face: '#fff6e6', brow: '#56b98a', throat: '#17264f',
      beak: '#1c2b57', jaw: '#1c2b57', eye: '#17264f',
      lesser: ['#3a97ee', '#ffcf57'], greater: ['#1f7fde', '#ffc21a'], flight: ['#0f58b5', '#f2ac10'], tail: ['#1f7fde', '#f2ac10'], tip: ['#0f58b5', '#dd9200'],
    },
  };
  const KINDS = Object.keys(PAINT);
  const rgb = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255);

  // ---- Mesh ----

  const shape = [];
  const colors = { bandera: [], azul: [] };
  function vertex(part, position, normal, key) {
    shape.push(...position, ...normal, part);
    for (const kind of KINDS) {
      const paint = PAINT[kind][key];
      colors[kind].push(...(Array.isArray(paint) ? [...rgb(paint[0]), ...rgb(paint[1])] : [...rgb(paint), ...rgb(paint)]));
    }
  }
  const unit = v => { const size = Math.hypot(...v) || 1; return v.map(n => n / size); };
  const add = (a, b, k = 1) => a.map((n, i) => n + b[i] * k);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const mix = (a, b, k) => a + (b - a) * k;

  /** Rounds a list of [x, y, z, half width, half height] with a Catmull-Rom curve. */
  function curve(points, steps) {
    const out = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        out.push(b.map((_, n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t)));
      }
    }
    out.push(points[points.length - 1]);
    return out;
  }
  function tube(part, points, around, paint) {
    const rings = points.map((point, i) => {
      const before = points[Math.max(0, i - 1)], after = points[Math.min(points.length - 1, i + 1)];
      const along = unit([after[0] - before[0], after[1] - before[1], after[2] - before[2]]);
      const side = [1, 0, 0];
      const up = unit(cross(along, side));
      return Array.from({ length: around }, (_, n) => {
        const angle = (n / around) * Math.PI * 2;
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        return {
          position: add(add(point.slice(0, 3), side, c * point[3]), up, s * point[4]),
          normal: unit(add(add([0, 0, 0], side, c / Math.max(point[3], 0.01)), up, s / Math.max(point[4], 0.01))),
          angle,
        };
      });
    });
    for (let i = 0; i < rings.length - 1; i++) {
      for (let n = 0; n < around; n++) {
        const [a, b, c, d] = [rings[i][n], rings[i][(n + 1) % around], rings[i + 1][(n + 1) % around], rings[i + 1][n]];
        const middle = ((n + 0.5) / around) * Math.PI * 2;
        const key = paint((points[i][2] + points[i + 1][2]) / 2, Math.cos(middle), Math.sin(middle));
        for (const corner of [a, b, c, a, c, d]) vertex(part, corner.position, corner.normal, key);
      }
    }
  }
  /** A feather with a crease along the middle: under the light its two halves take different tones. */
  function feather(part, base, angle, length, width, key, { droop = 0.06, crease = 0.34, tip = null } = {}) {
    const along = [Math.cos(angle), 0, -Math.sin(angle)];
    const across = [Math.sin(angle), 0, Math.cos(angle)];
    const stations = [[0, 0.32], [0.3, 0.5], [0.68, 0.5], [0.88, 0.36], [1, 0.02]];
    const at = (t, side, half) => add(add(add(base, along, length * t), across, side * half * width), [0, 1, 0], -droop * t * t * length - Math.abs(side) * half * width * crease * 0.5);
    for (const side of [-1, 1]) {
      const normal = unit([across[0] * side * crease, 1, across[2] * side * crease]);
      for (let i = 0; i < stations.length - 1; i++) {
        const [t0, h0] = stations[i], [t1, h1] = stations[i + 1];
        const paint = tip && t0 >= 0.6 ? tip : key;
        const [a, b, c, d] = [at(t0, 0, 0), at(t0, side, h0), at(t1, side, h1), at(t1, 0, 0)];
        for (const point of [a, b, c, a, c, d]) vertex(part, point, normal, paint);
      }
    }
  }

  function build() {
    const body = curve([
      [0, 0.02, -0.70, 0.02, 0.015], [0, 0.012, -0.54, 0.075, 0.058], [0, 0, -0.34, 0.128, 0.112], [0, -0.014, -0.10, 0.172, 0.166],
      [0, -0.008, 0.12, 0.178, 0.178], [0, 0.03, 0.30, 0.146, 0.154], [0, 0.07, 0.43, 0.126, 0.138], [0, 0.098, 0.56, 0.134, 0.146],
      [0, 0.1, 0.67, 0.112, 0.124], [0, 0.092, 0.74, 0.07, 0.086], [0, 0.088, 0.775, 0.02, 0.03],
    ], 4);
    tube(0, body, 20, (z, side, up) => {
      if (z > 0.52 && z < 0.735 && Math.abs(side) > 0.62 && up > -0.72 && up < 0.5) return 'face';
      if (z > 0.6 && up > 0.3) return 'brow';
      if (z > 0.44 && z < 0.72 && up < -0.45) return 'throat';
      if (z < -0.3 && up > 0) return 'rump';
      return up > (z > 0.25 ? 0.42 : 0.08) ? 'back' : 'belly';
    });
    tube(0, curve([[0, 0.115, 0.69, 0.066, 0.076], [0, 0.112, 0.79, 0.058, 0.07], [0, 0.066, 0.872, 0.042, 0.052], [0, -0.012, 0.9, 0.024, 0.03], [0, -0.082, 0.884, 0.003, 0.004]], 3), 12, () => 'beak');
    tube(0, curve([[0, 0.02, 0.68, 0.052, 0.046], [0, -0.014, 0.76, 0.036, 0.036], [0, -0.026, 0.812, 0.006, 0.008]], 3), 10, () => 'jaw');
    for (const side of [-1, 1]) {
      tube(0, [[side * 0.108, 0.128, 0.612, 0.002, 0.002], [side * 0.118, 0.128, 0.622, 0.022, 0.022], [side * 0.12, 0.128, 0.642, 0.022, 0.022], [side * 0.112, 0.128, 0.652, 0.002, 0.002]], 8, () => 'eye');
    }

    // Tail: long in the middle, shorter to the sides.
    for (let j = -4; j <= 4; j++) {
      const reach = Math.abs(j);
      feather(2, [j * 0.017, 0.012 - reach * 0.006, -0.52], (90 + j * 2.9) * DEGREE, 1.42 - reach * 0.21, 0.1, 'tail', { droop: 0.05, tip: reach > 1 ? 'tip' : null });
    }
    for (let j = -1; j <= 1; j++) feather(2, [j * 0.035, 0.034, -0.4], (90 + j * 7) * DEGREE, 0.42, 0.1, 'rump', { droop: 0.08 });

    // Wing: shoulder, elbow, wrist and hand; the arm goes forward to the wrist and back to the tip.
    const arm = s => {
      const joints = [[0, -0.02], [0.3, -0.07], [WRIST, 0.04], [1.02, -0.1]];
      const at = Math.min(2.999, s * 3), i = Math.floor(at), k = at - i;
      return [mix(joints[i][0], joints[i + 1][0], k), mix(joints[i][1], joints[i + 1][1], k)];
    };
    for (const side of [-1, 1]) {
      for (let i = 0; i < 11; i++) {
        const [x, z] = arm((i / 10) * 0.64);
        feather(side, [x - 0.03, -0.012 - i * 0.0012, z], mix(97, 84, i / 10) * DEGREE, mix(0.5, 0.6, i / 10), 0.15, 'flight');
      }
      for (let i = 0; i < 10; i++) {
        const k = i / 9;
        const [x, z] = arm(mix(0.665, 0.985, k));
        feather(side, [x, -0.026 - i * 0.002, z], mix(80, 13, k ** 0.86) * DEGREE, 0.58 + 0.17 * Math.sin(k * Math.PI * 0.82), 0.135, 'flight', { droop: 0.03 });
      }
      for (let i = 0; i < 14; i++) {
        const k = i / 13;
        const [x, z] = arm(k * 0.97);
        feather(side, [x - 0.02, 0.012, z + 0.01], mix(97, 34, k ** 1.7) * DEGREE, mix(0.33, 0.27, k), 0.14, 'greater');
      }
      for (let i = 0; i < 14; i++) {
        const k = i / 13;
        const [x, z] = arm(k * 0.97);
        feather(side, [x - 0.03, 0.03, z + 0.045], mix(96, 38, k ** 1.7) * DEGREE, mix(0.24, 0.17, k), 0.15, 'lesser', { droop: 0.14 });
      }
    }
  }

  // ---- Shader ----

  const VERTEX = `
    attribute vec3 position, normal, above, below;
    attribute float part;
    uniform mat4 lens;
    uniform mat3 turn;
    uniform vec3 place;
    uniform float size, beat, power, sway;
    varying vec3 facing, from, over, under;
    vec2 spin(vec2 v, float a) { return vec2(cos(a) * v.x - sin(a) * v.y, sin(a) * v.x + cos(a) * v.y); }
    void main() {
      vec3 p = position, n = normal;
      if (abs(part) == 1.0) {
        float down = sin(beat);
        float lift = 0.17 + power * 0.64 * cos(beat);
        float bend = power * (down > 0.0 ? 0.42 : 0.95) * down - (1.0 - power) * 0.1;
        float fold = power * 0.3 * max(0.0, -down);
        float hand = max(0.0, p.x - ${WRIST});
        float angle = lift + bend * smoothstep(${WRIST - 0.12}, ${WRIST + 0.2}, p.x);
        vec2 reach = spin(vec2(min(p.x, ${WRIST}), 0.0), lift) + spin(vec2(hand * (1.0 - fold), 0.0), lift + bend);
        vec2 out2 = spin(vec2(0.0, 1.0), angle) * (p.y - p.z * power * 0.2 * down);
        p = vec3(part * (0.1 + reach.x + out2.x), 0.085 + reach.y + out2.y, 0.2 + p.z - hand * fold * 0.7);
        vec2 up = spin(n.xy, angle);
        n = vec3(part * up.x, up.y, n.z);
      } else if (part == 2.0) {
        p.y += sin(sway + p.z * 2.2) * 0.05 * max(0.0, -p.z - 0.5);
        p.x += sin(sway * 0.7 + p.z * 1.6) * 0.035 * max(0.0, -p.z - 0.5);
      }
      from = place + turn * (p * size);
      facing = turn * n;
      over = above; under = below;
      gl_Position = lens * vec4(from, 1.0);
    }`;
  const FRAGMENT = `
    precision mediump float;
    uniform vec3 light, eye, shade, air;
    varying vec3 facing, from, over, under;
    void main() {
      vec3 n = normalize(facing), v = normalize(eye - from);
      float side = dot(n, v);
      vec3 tone = side >= 0.0 ? over : under;
      n = side >= 0.0 ? n : -n;
      float lit = dot(n, light);
      // A shaded feather keeps its hue: yellow turns orange and red turns wine, never grey.
      vec3 dark = tone * mix(vec3(1.0), tone, 0.78) * shade;
      vec3 color = mix(dark, tone, smoothstep(-0.02, 0.03, lit));
      color = mix(color, mix(tone, vec3(1.0), 0.26), smoothstep(0.78, 0.82, lit));
      gl_FragColor = vec4(color * air, 1.0);
    }`;

  // ---- Drawing ----

  let gl = null, program = null, at = null, count = 0, failed = false;
  const buffers = {};
  function start() {
    const canvas = document.createElement('canvas');
    const options = { alpha: true, antialias: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true };
    gl = canvas.getContext('webgl', options);
    if (!gl) return false;
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); failed = true; });
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    build();
    count = shape.length / 7;
    const upload = list => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW);
      return buffer;
    };
    buffers.shape = upload(shape);
    for (const kind of KINDS) buffers[kind] = upload(colors[kind]);
    at = {};
    for (const name of ['position', 'normal', 'part', 'above', 'below']) { at[name] = gl.getAttribLocation(program, name); gl.enableVertexAttribArray(at[name]); }
    for (const name of ['lens', 'turn', 'place', 'size', 'beat', 'power', 'sway', 'light', 'eye', 'shade', 'air']) at[name] = gl.getUniformLocation(program, name);
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    return true;
  }
  function ready() {
    if (gl === null && !failed) failed = !start();
    return !failed;
  }

  /** The frame of a bird that goes `forward`, leaning `roll` radians to its right. */
  function frame(forward, roll = 0) {
    const f = unit(forward);
    const r = unit(cross([0, 1, 0], f));
    const u = cross(f, r);
    const [c, s] = [Math.cos(roll), Math.sin(roll)];
    const right = r.map((n, i) => n * c - u[i] * s);
    const up = u.map((n, i) => n * c + r[i] * s);
    return [...right, ...up, ...f];
  }
  /** Perspective from `eye` towards `target`; `shift` moves the vanishing point, in half screens. */
  function lens({ eye, target, field, shift = [0, 0] }, aspect) {
    const back = unit([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
    const right = unit(cross([0, 1, 0], back));
    const up = cross(back, right);
    const f = 1 / Math.tan((field * DEGREE) / 2);
    const near = 0.1, far = 200;
    const p = [f / aspect, 0, 0, 0, 0, f, 0, 0, -shift[0], -shift[1], (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
    const dot = v => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]);
    const m = [right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, dot(right), dot(up), dot(back), 1];
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += p[k * 4 + r] * m[c * 4 + k];
    return out;
  }

  const NIGHT = { shade: [0.7, 0.74, 1], air: [0.93, 0.96, 1.05] };
  const DAY = { shade: [0.96, 0.86, 0.94], air: [1, 1, 1] };

  /** Paints the birds and returns the canvas that holds them, for the caller to copy at once. */
  function paint(width, height, camera, birds, daylight = 1) {
    const canvas = gl.canvas;
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(at.lens, false, lens(camera, width / height));
    gl.uniform3fv(at.eye, camera.eye);
    gl.uniform3fv(at.light, unit(camera.light ?? [-0.4, 0.85, 0.45]));
    for (const name of ['shade', 'air']) gl.uniform3fv(at[name], NIGHT[name].map((n, i) => mix(n, DAY[name][i], daylight)));
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.shape);
    gl.vertexAttribPointer(at.position, 3, gl.FLOAT, false, 28, 0);
    gl.vertexAttribPointer(at.normal, 3, gl.FLOAT, false, 28, 12);
    gl.vertexAttribPointer(at.part, 1, gl.FLOAT, false, 28, 24);
    for (const bird of birds) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[bird.kind]);
      gl.vertexAttribPointer(at.above, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(at.below, 3, gl.FLOAT, false, 24, 12);
      gl.uniformMatrix3fv(at.turn, false, bird.frame);
      gl.uniform3fv(at.place, bird.place);
      gl.uniform1f(at.size, bird.size ?? 1);
      gl.uniform1f(at.beat, bird.beat);
      gl.uniform1f(at.power, bird.power ?? 1);
      gl.uniform1f(at.sway, bird.sway ?? 0);
      gl.drawArrays(gl.TRIANGLES, 0, count);
    }
    return canvas;
  }

  return { ready, paint, frame, triangles: () => count / 3 };
})();
