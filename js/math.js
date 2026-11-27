/* Small vector, matrix and easing helpers. Everything hangs off window.SJ. */
(function () {
  'use strict';
  const SJ = (window.SJ = window.SJ || {});

  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    length: (a) => Math.hypot(a[0], a[1], a[2]),
    normalize: (a) => {
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  };

  const M4 = {
    create() {
      const m = new Float32Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },
    multiply(out, a, b) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
      for (let i = 0; i < 4; i++) {
        const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
        out[i * 4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
        out[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
        out[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
        out[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
      }
      return out;
    },
    /* Translation * rotation (Y, then X, then Z) * scale */
    compose(out, p, r, s) {
      const cx = Math.cos(r[0]), sx = Math.sin(r[0]);
      const cy = Math.cos(r[1]), sy = Math.sin(r[1]);
      const cz = Math.cos(r[2]), sz = Math.sin(r[2]);
      out[0] = (cy * cz + sy * sx * sz) * s[0];
      out[1] = cx * sz * s[0];
      out[2] = (-sy * cz + cy * sx * sz) * s[0];
      out[3] = 0;
      out[4] = (-cy * sz + sy * sx * cz) * s[1];
      out[5] = cx * cz * s[1];
      out[6] = (sy * sz + cy * sx * cz) * s[1];
      out[7] = 0;
      out[8] = sy * cx * s[2];
      out[9] = -sx * s[2];
      out[10] = cy * cx * s[2];
      out[11] = 0;
      out[12] = p[0];
      out[13] = p[1];
      out[14] = p[2];
      out[15] = 1;
      return out;
    },
    perspective(out, fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) / (near - far);
      out[11] = -1;
      out[14] = (2 * far * near) / (near - far);
      return out;
    },
    ortho(out, l, r, b, t, n, f) {
      out.fill(0);
      out[0] = 2 / (r - l);
      out[5] = 2 / (t - b);
      out[10] = -2 / (f - n);
      out[12] = -(r + l) / (r - l);
      out[13] = -(t + b) / (t - b);
      out[14] = -(f + n) / (f - n);
      out[15] = 1;
      return out;
    },
    lookAt(out, eye, center, up) {
      const z = V.normalize(V.sub(eye, center));
      const x = V.normalize(V.cross(up, z));
      const y = V.cross(z, x);
      out[0] = x[0]; out[1] = y[0]; out[2] = z[0]; out[3] = 0;
      out[4] = x[1]; out[5] = y[1]; out[6] = z[1]; out[7] = 0;
      out[8] = x[2]; out[9] = y[2]; out[10] = z[2]; out[11] = 0;
      out[12] = -V.dot(x, eye);
      out[13] = -V.dot(y, eye);
      out[14] = -V.dot(z, eye);
      out[15] = 1;
      return out;
    },
    /* Inverse transpose of the upper 3x3, for normals */
    normalMatrix(out, m) {
      const c0 = [m[0], m[1], m[2]];
      const c1 = [m[4], m[5], m[6]];
      const c2 = [m[8], m[9], m[10]];
      const a = V.cross(c1, c2);
      const b = V.cross(c2, c0);
      const c = V.cross(c0, c1);
      const det = V.dot(c0, a) || 1;
      out[0] = a[0] / det; out[1] = a[1] / det; out[2] = a[2] / det;
      out[3] = b[0] / det; out[4] = b[1] / det; out[5] = b[2] / det;
      out[6] = c[0] / det; out[7] = c[1] / det; out[8] = c[2] / det;
      return out;
    },
    point(m, p) {
      return [
        m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
        m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
        m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
      ];
    },
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const damp = (cur, goal, rate, dt) => cur + (goal - cur) * (1 - Math.exp(-rate * dt));
  const ease = {
    outCubic: (t) => 1 - Math.pow(1 - t, 3),
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    outBack: (t) => {
      const c = 1.4;
      return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
    },
  };

  /* Deterministic random numbers so every visit draws the same room */
  function seeded(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const color = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  };

  Object.assign(SJ, { V, M4, clamp, lerp, smooth, damp, ease, seeded, color, TAU: Math.PI * 2 });
})();
