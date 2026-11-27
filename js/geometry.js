/* Mesh generators. Every shape on the site is built here from code, no model files. */
(function () {
  'use strict';
  const SJ = window.SJ;
  const { V, M4, TAU } = SJ;

  function make(pos, nor, idx, extra) {
    const count = pos.length / 3;
    return {
      positions: new Float32Array(pos),
      normals: new Float32Array(nor),
      extra: extra ? new Float32Array(extra) : new Float32Array(count),
      indices: count > 65535 ? new Uint32Array(idx) : new Uint16Array(idx),
    };
  }

  /* Vertices are laid out as u * (vCount + 1) + v */
  function gridIndices(idx, base, uCount, vCount) {
    for (let u = 0; u < uCount; u++) {
      for (let v = 0; v < vCount; v++) {
        const a = base + u * (vCount + 1) + v;
        const b = a + vCount + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }

  /* Surface of revolution. profile: [[radius, y, tag], ...]. Repeat a point to get a hard edge. */
  function lathe(profile, segments = 56) {
    const pos = [], nor = [], ext = [], idx = [];
    const n = profile.length;
    const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
    const normals = profile.map((p, i) => {
      const prev = i > 0 && !same(profile[i - 1], p) ? profile[i - 1] : p;
      const next = i < n - 1 && !same(profile[i + 1], p) ? profile[i + 1] : p;
      const dr = next[0] - prev[0];
      const dy = next[1] - prev[1];
      const len = Math.hypot(dr, dy) || 1;
      return [dy / len, -dr / len];
    });
    for (let s = 0; s <= segments; s++) {
      const th = (s / segments) * TAU;
      const c = Math.cos(th), sn = Math.sin(th);
      for (let i = 0; i < n; i++) {
        const [r, y, tag = 0] = profile[i];
        const [nr, ny] = normals[i];
        pos.push(r * c, y, r * sn);
        nor.push(nr * c, ny, nr * sn);
        ext.push(tag);
      }
    }
    gridIndices(idx, 0, segments, n - 1);
    return make(pos, nor, idx, ext);
  }

  function cylinder(rTop, rBottom, h, segments = 32) {
    return lathe(
      [[0, 0], [rBottom, 0], [rBottom, 0], [rTop, h], [rTop, h], [0, h]],
      segments
    );
  }

  function disc(r, segments = 64) {
    return lathe([[r, 0], [r * 0.5, 0], [0, 0]], segments);
  }

  function sphere(r, ws = 24, hs = 16, scale = [1, 1, 1]) {
    const pos = [], nor = [], idx = [];
    for (let u = 0; u <= ws; u++) {
      const th = (u / ws) * TAU;
      for (let v = 0; v <= hs; v++) {
        const ph = -Math.PI / 2 + (v / hs) * Math.PI;
        const d = [Math.cos(ph) * Math.cos(th), Math.sin(ph), Math.cos(ph) * Math.sin(th)];
        pos.push(d[0] * r * scale[0], d[1] * r * scale[1], d[2] * r * scale[2]);
        const n = V.normalize([d[0] / scale[0], d[1] / scale[1], d[2] / scale[2]]);
        nor.push(...n);
      }
    }
    gridIndices(idx, 0, ws, hs);
    return make(pos, nor, idx);
  }

  /* Torus (or part of one) lying in the XY plane */
  function torus(R, r, seg = 48, tubeSeg = 12, arc = TAU, start = 0) {
    const pos = [], nor = [], idx = [];
    for (let u = 0; u <= seg; u++) {
      const a = start + (u / seg) * arc;
      for (let v = 0; v <= tubeSeg; v++) {
        const b = (v / tubeSeg) * TAU;
        const nx = Math.cos(a) * Math.cos(b);
        const ny = Math.sin(a) * Math.cos(b);
        const nz = Math.sin(b);
        pos.push(Math.cos(a) * R + nx * r, Math.sin(a) * R + ny * r, nz * r);
        nor.push(nx, ny, nz);
      }
    }
    gridIndices(idx, 0, seg, tubeSeg);
    return make(pos, nor, idx);
  }

  /* Box with rounded edges, centred on the origin */
  function box(w, h, d, radius = 0.02) {
    const half = [w / 2, h / 2, d / 2];
    const r = Math.min(radius, half[0] * 0.98, half[1] * 0.98, half[2] * 0.98);
    const samples = half.map((H) => [-H, -H + r * 0.3, -H + r * 0.65, -H + r, H - r, H - r * 0.65, H - r * 0.3, H]);
    const pos = [], nor = [], idx = [];
    for (let axis = 0; axis < 3; axis++) {
      for (const sign of [-1, 1]) {
        const b = (axis + 1) % 3;
        const c = (axis + 2) % 3;
        const base = pos.length / 3;
        for (const sb of samples[b]) {
          for (const sc of samples[c]) {
            const p = [0, 0, 0];
            p[axis] = sign * half[axis];
            p[b] = sb;
            p[c] = sc;
            const inner = p.map((v, i) => SJ.clamp(v, -(half[i] - r), half[i] - r));
            let n = V.sub(p, inner);
            if (V.length(n) < 1e-6) {
              n = [0, 0, 0];
              n[axis] = sign;
            }
            n = V.normalize(n);
            pos.push(inner[0] + n[0] * r, inner[1] + n[1] * r, inner[2] + n[2] * r);
            nor.push(...n);
          }
        }
        gridIndices(idx, base, samples[b].length - 1, samples[c].length - 1);
      }
    }
    return make(pos, nor, idx);
  }

  /* Smooth normals from triangles, keeping the side that agrees with the old normal */
  function recompute(geo, ringSize) {
    const { positions: p, normals: n, indices: ix } = geo;
    const acc = new Float32Array(p.length);
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
      const e1 = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
      const e2 = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
      let f = V.cross(e1, e2);
      const ref = [n[a] + n[b] + n[c], n[a + 1] + n[b + 1] + n[c + 1], n[a + 2] + n[b + 2] + n[c + 2]];
      if (V.dot(f, ref) < 0) f = V.scale(f, -1);
      for (const k of [a, b, c]) {
        acc[k] += f[0];
        acc[k + 1] += f[1];
        acc[k + 2] += f[2];
      }
    }
    if (ringSize) {
      /* the first and last vertex of each ring sit on the same spot */
      for (let start = 0; start + ringSize <= p.length / 3; start += ringSize) {
        const a = start * 3, b = (start + ringSize - 1) * 3;
        for (let k = 0; k < 3; k++) {
          const s = acc[a + k] + acc[b + k];
          acc[a + k] = s;
          acc[b + k] = s;
        }
      }
    }
    for (let i = 0; i < p.length; i += 3) {
      const l = Math.hypot(acc[i], acc[i + 1], acc[i + 2]);
      if (l > 1e-9) {
        n[i] = acc[i] / l;
        n[i + 1] = acc[i + 1] / l;
        n[i + 2] = acc[i + 2] / l;
      }
    }
    return geo;
  }

  /* Tube along a curve. radius(t, angle) may vary; opts.flat squashes the cross section. */
  function tube(path, radius, tSeg = 48, rSeg = 12, opts = {}) {
    const pts = [];
    for (let i = 0; i <= tSeg; i++) pts.push(path(i / tSeg));
    const tans = pts.map((_, i) => V.normalize(V.sub(pts[Math.min(tSeg, i + 1)], pts[Math.max(0, i - 1)])));
    const ref = Math.abs(tans[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let nrm = V.normalize(V.cross(V.cross(tans[0], ref), tans[0]));
    const flat = opts.flat || [1, 1];
    const pos = [], nor = [], ext = [], idx = [];
    const rad = typeof radius === 'function' ? radius : () => radius;
    for (let i = 0; i <= tSeg; i++) {
      const t = tans[i];
      nrm = V.normalize(V.sub(nrm, V.scale(t, V.dot(nrm, t))));
      const bin = V.cross(t, nrm);
      for (let j = 0; j <= rSeg; j++) {
        const th = (j / rSeg) * TAU;
        const rr = rad(i / tSeg, th);
        const c = Math.cos(th), s = Math.sin(th);
        pos.push(
          pts[i][0] + (nrm[0] * c * flat[0] + bin[0] * s * flat[1]) * rr,
          pts[i][1] + (nrm[1] * c * flat[0] + bin[1] * s * flat[1]) * rr,
          pts[i][2] + (nrm[2] * c * flat[0] + bin[2] * s * flat[1]) * rr
        );
        nor.push(
          ...V.normalize([
            (nrm[0] * c) / flat[0] + (bin[0] * s) / flat[1],
            (nrm[1] * c) / flat[0] + (bin[1] * s) / flat[1],
            (nrm[2] * c) / flat[0] + (bin[2] * s) / flat[1],
          ])
        );
        ext.push(opts.extra ? opts.extra(i / tSeg, th) : i / tSeg);
      }
    }
    gridIndices(idx, 0, tSeg, rSeg);
    if (opts.caps !== false) {
      for (const end of [0, tSeg]) {
        const dir = end === 0 ? V.scale(tans[0], -1) : tans[tSeg];
        const center = pos.length / 3;
        pos.push(...pts[end]);
        nor.push(...dir);
        ext.push(end === 0 ? 0 : 1);
        const ring = pos.length / 3;
        for (let j = 0; j <= rSeg; j++) {
          const k = (end * (rSeg + 1) + j) * 3;
          pos.push(pos[k], pos[k + 1], pos[k + 2]);
          nor.push(...dir);
          ext.push(end === 0 ? 0 : 1);
        }
        for (let j = 0; j < rSeg; j++) idx.push(center, ring + j, ring + j + 1);
      }
    }
    const geo = make(pos, nor, idx, ext);
    if (opts.recompute) recompute(geo, 0);
    return geo;
  }

  const bezier = (p0, p1, p2, p3) => (t) => {
    const u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [0, 1, 2].map((i) => p0[i] * a + p1[i] * b + p2[i] * c + p3[i] * d);
  };

  /* Flat polygon in the XY plane facing +Z (convex shapes) */
  function polygon(points) {
    const pos = [], nor = [], idx = [];
    let cx = 0, cy = 0;
    for (const [x, y] of points) {
      cx += x / points.length;
      cy += y / points.length;
    }
    pos.push(cx, cy, 0);
    nor.push(0, 0, 1);
    for (const [x, y] of points) {
      pos.push(x, y, 0);
      nor.push(0, 0, 1);
    }
    for (let i = 0; i < points.length; i++) idx.push(0, 1 + i, 1 + ((i + 1) % points.length));
    return make(pos, nor, idx);
  }

  /* Wall of a prism: quads between consecutive XZ points, from y0 to y1 */
  function ribbon(points, y0, y1, smoothNormals = false) {
    const pos = [], nor = [], ext = [], idx = [];
    let cx = 0, cz = 0;
    for (const [x, z] of points) {
      cx += x / points.length;
      cz += z / points.length;
    }
    const sideNormal = (a, b) => {
      let n = V.normalize([b[1] - a[1], 0, -(b[0] - a[0])]);
      const mid = [(a[0] + b[0]) / 2 - cx, 0, (a[1] + b[1]) / 2 - cz];
      if (V.dot(n, mid) < 0) n = V.scale(n, -1);
      return n;
    };
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      let na = sideNormal(a, b), nb = na;
      if (smoothNormals) {
        if (i > 0) na = V.normalize(V.add(na, sideNormal(points[i - 1], a)));
        if (i < points.length - 2) nb = V.normalize(V.add(nb, sideNormal(b, points[i + 2])));
      }
      const base = pos.length / 3;
      pos.push(a[0], y0, a[1], a[0], y1, a[1], b[0], y0, b[1], b[0], y1, b[1]);
      nor.push(...na, ...na, ...nb, ...nb);
      ext.push(0, 1, 0, 1);
      idx.push(base, base + 2, base + 1, base + 2, base + 3, base + 1);
    }
    return make(pos, nor, idx, ext);
  }

  /* Horizontal polygon at height y */
  function cap(points, y, up = true) {
    const geo = polygon(points);
    for (let i = 0; i < geo.positions.length; i += 3) {
      const z = geo.positions[i + 1];
      geo.positions[i + 1] = y;
      geo.positions[i + 2] = z;
      geo.normals[i + 1] = up ? 1 : -1;
      geo.normals[i + 2] = 0;
    }
    return geo;
  }

  /* A coffee bean: domed back, flat face with the S shaped cut */
  function bean(ws = 56, hs = 36) {
    const A = 0.72, B = 0.52, C = 1;
    const pos = [], nor = [], ext = [], idx = [];
    for (let v = 0; v <= hs; v++) {
      const ph = -Math.PI / 2 + (v / hs) * Math.PI;
      for (let u = 0; u <= ws; u++) {
        const th = (u / ws) * TAU;
        const x = Math.cos(ph) * Math.cos(th) * A;
        let y = Math.cos(ph) * Math.sin(th) * B;
        const z = Math.sin(ph) * C;
        let crease = 0;
        nor.push(...V.normalize([x / (A * A), y / (B * B), z / (C * C)]));
        if (y > 0) {
          y *= 0.58;
          const s = x - 0.075 * Math.sin(z * 3.1);
          crease = Math.exp(-(s * s) / 0.006) * SJ.smooth(0.97, 0.72, Math.abs(z) / C);
          y -= 0.2 * crease * SJ.smooth(0, 0.12, y);
        }
        pos.push(x, y, z);
        ext.push(crease);
      }
    }
    gridIndices(idx, 0, hs, ws);
    return recompute(make(pos, nor, idx, ext), ws + 1);
  }

  /* A single leaf growing along +Z from the origin */
  function leaf(length, width) {
    const us = 14, vs = 8;
    const pos = [], nor = [], ext = [], idx = [];
    for (let u = 0; u <= us; u++) {
      const t = u / us;
      const w = width * Math.pow(Math.sin(Math.PI * Math.min(0.995, t * 0.94 + 0.03)), 0.9) * (1 - 0.18 * t);
      for (let v = 0; v <= vs; v++) {
        const s = (v / vs) * 2 - 1;
        pos.push((s * w) / 2, Math.abs(s) * w * 0.2 - t * t * length * 0.16, t * length);
        nor.push(0, 1, 0);
        ext.push(Math.abs(s));
      }
    }
    gridIndices(idx, 0, us, vs);
    return recompute(make(pos, nor, idx, ext), 0);
  }

  /* Combine many placed shapes into one buffer */
  function merge(items) {
    let verts = 0, tris = 0;
    for (const it of items) {
      verts += it.geo.positions.length / 3;
      tris += it.geo.indices.length;
    }
    const positions = new Float32Array(verts * 3);
    const normals = new Float32Array(verts * 3);
    const extra = new Float32Array(verts);
    const indices = verts > 65535 ? new Uint32Array(tris) : new Uint16Array(tris);
    const nm = new Float32Array(9);
    let v = 0, t = 0;
    for (const { geo, m } of items) {
      M4.normalMatrix(nm, m);
      const count = geo.positions.length / 3;
      for (let i = 0; i < count; i++) {
        const px = geo.positions[i * 3], py = geo.positions[i * 3 + 1], pz = geo.positions[i * 3 + 2];
        const nx = geo.normals[i * 3], ny = geo.normals[i * 3 + 1], nz = geo.normals[i * 3 + 2];
        const o = (v + i) * 3;
        positions[o] = m[0] * px + m[4] * py + m[8] * pz + m[12];
        positions[o + 1] = m[1] * px + m[5] * py + m[9] * pz + m[13];
        positions[o + 2] = m[2] * px + m[6] * py + m[10] * pz + m[14];
        const a = nm[0] * nx + nm[3] * ny + nm[6] * nz;
        const b = nm[1] * nx + nm[4] * ny + nm[7] * nz;
        const c = nm[2] * nx + nm[5] * ny + nm[8] * nz;
        const l = Math.hypot(a, b, c) || 1;
        normals[o] = a / l;
        normals[o + 1] = b / l;
        normals[o + 2] = c / l;
        extra[v + i] = geo.extra[i];
      }
      for (let i = 0; i < geo.indices.length; i++) indices[t + i] = geo.indices[i] + v;
      v += count;
      t += geo.indices.length;
    }
    return { positions, normals, extra, indices };
  }

  SJ.geo = { make, lathe, cylinder, disc, sphere, torus, box, tube, bezier, polygon, ribbon, cap, bean, leaf, merge };
})();
