/* Everything you can see: cups, glasses, bakes, beans, brewing gear and the café itself. */
(function () {
  'use strict';
  const SJ = window.SJ;
  const { geo: G, mat, node, part, V, TAU } = SJ;

  const PI = Math.PI;
  const KASHI = '#1D4A8F';
  const FIROZI = '#1F8E92';
  const GLAZE = '#F6F1E6';

  /* ---------- shared materials ---------- */
  const M = {
    cupPaint: mat({ color: GLAZE, color2: KASHI, color3: FIROZI, rough: 0.16, pattern: 1, params: [0.46, 0.9, 7, 1.168] }),
    glaze: mat({ color: GLAZE, rough: 0.16 }),
    plate: mat({ color: GLAZE, color2: KASHI, color3: FIROZI, rough: 0.18, pattern: 2, params: [1.2, 1.52, 18, 0] }),
    cobalt: mat({ color: KASHI, rough: 0.18 }),
    firozi: mat({ color: FIROZI, rough: 0.22 }),
    silver: mat({ color: '#D9D9D6', rough: 0.22, metal: 0.9 }),
    steel: mat({ color: '#B9BDC0', rough: 0.3, metal: 0.85 }),
    brass: mat({ color: '#D3AA5E', rough: 0.26, metal: 0.9 }),
    black: mat({ color: '#2B2522', rough: 0.35 }),
    wood: mat({ color: '#9A6A3F', color2: '#6C4426', rough: 0.5, pattern: 4 }),
    woodDark: mat({ color: '#6A4228', color2: '#472A18', rough: 0.45, pattern: 4 }),
    bean: mat({ color: '#5F3318', color2: '#2A1208', rough: 0.38, pattern: 6 }),
    glass: mat({ color: '#DDECEF', rough: 0.04, alpha: 0.07, glass: true, order: 3 }),
    ice: mat({ color: '#E7F2F6', rough: 0.05, alpha: 0.34, glass: true, order: 1 }),
    water: mat({ color: '#CDE7F1', rough: 0.05, alpha: 0.6, glass: true, order: 2 }),
    cardamom: mat({ color: '#97A456', rough: 0.7 }),
    jaggery: mat({ color: '#A8621F', color2: '#7A3F12', rough: 0.55, pattern: 17, params: [30, 0, 0, 0] }),
    pistachio: mat({ color: '#8DA83F', color2: '#6C7C2C', rough: 0.55, pattern: 17, params: [40, 0, 0, 0] }),
    croissant: mat({ color: '#EBAE55', color2: '#8C4916', rough: 0.4, pattern: 7 }),
    bun: mat({ color: '#DE9C4C', color2: '#8A4A1C', rough: 0.5, pattern: 7 }),
    icing: mat({ color: '#FAF2E2', rough: 0.25 }),
    burnt: mat({ color: '#8A3D12', color2: '#2A0E04', rough: 0.34, pattern: 8 }),
    cheese: mat({ color: '#F4DA9C', color2: '#EBC477', rough: 0.65, pattern: 17, params: [26, 0, 0, 0] }),
    crust: mat({ color: '#B06A25', color2: '#7A3E12', rough: 0.6, pattern: 17, params: [15, 0, 0, 0] }),
    milkFoam: mat({ color: '#F3E7D1', rough: 0.8 }),
    straw: mat({ color: KASHI, rough: 0.35 }),
    peel: mat({ color: '#EE7A0E', rough: 0.45 }),
    leaf: mat({ color: '#4F8F45', color2: '#24582C', rough: 0.42, pattern: 7, twoSided: true }),
    stem: mat({ color: '#6E4D2C', rough: 0.7 }),
    cherry: mat({ color: '#B31F27', rough: 0.16 }),
    cherryRipening: mat({ color: '#DB6B24', rough: 0.2 }),
    cherryGreen: mat({ color: '#869C35', rough: 0.26 }),
    pulp: mat({ color: '#E9C9A0', rough: 0.55 }),
    beanGreen: mat({ color: '#A2A86C', color2: '#D8D2A8', rough: 0.55, pattern: 6 }),
    grounds: mat({ color: '#4B2813', color2: '#774322', rough: 0.9, pattern: 17, params: [26, 0, 0, 0] }),
    coffeeLiquid: mat({ color: '#3A1A08', color2: '#6A3110', rough: 0.07, pattern: 11, params: [0, 0.4, 0, 0] }),
    paper: mat({ color: '#EFE3CB', rough: 0.9, twoSided: true }),
  };
  SJ.materials = M;

  const cache = new Map();
  const shared = (key, make) => {
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key);
  };

  /* thin rod between two points */
  function rod(a, b, r, m, segments = 8) {
    return part(G.tube((t) => V.lerp(a, b, t), r, 1, segments), m);
  }

  const lathePart = (profile, m, o, segments) => part(G.lathe(profile, segments || 56), m, o);

  /* round off a lathe profile; a repeated point stays a hard edge */
  function rounded(profile, steps = 5) {
    const out = [];
    let run = [];
    const flush = () => {
      for (let i = 0; i < run.length - 1; i++) {
        const p0 = run[Math.max(0, i - 1)], p1 = run[i], p2 = run[i + 1], p3 = run[Math.min(run.length - 1, i + 2)];
        for (let s = 0; s < steps; s++) {
          const t = s / steps;
          const [r, y] = [0, 1].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t +
            (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t));
          out.push([Math.max(0, r), y]);
        }
      }
      if (run.length) out.push(run[run.length - 1]);
      run = [];
    };
    profile.forEach((p, i) => {
      const before = profile[i - 1];
      if (before && before[0] === p[0] && before[1] === p[1]) flush();
      run.push(p);
    });
    flush();
    return out;
  }

  /* ---------- cups, saucers, spoons ---------- */

  const CUP = [
    [0, 0.06], [0.55, 0.06], [0.55, 0.06], [0.57, 0], [0.57, 0], [0.67, 0], [0.67, 0], [0.69, 0.08], [0.69, 0.08, 1],
    [0.80, 0.17, 1], [0.92, 0.38, 1], [0.995, 0.66, 1], [1.03, 0.94, 1], [1.05, 1.13, 1],
    [1.05, 1.13, 3], [1.043, 1.17, 3], [1.012, 1.19, 3], [0.98, 1.172, 3], [0.966, 1.12, 3],
    [0.966, 1.12, 2], [0.94, 0.82, 2], [0.87, 0.48, 2], [0.72, 0.26, 2], [0.46, 0.175, 2], [0, 0.165, 2],
  ];
  const LIQUID_Y = 1.045;
  const LIQUID_R = 0.962;

  const SAUCER = [
    [0, 0.05], [0.74, 0.05], [0.74, 0.05], [0.77, 0], [0.77, 0], [0.93, 0], [0.93, 0], [1.0, 0.055], [1.5, 0.17], [1.66, 0.235],
    [1.66, 0.235, 3], [1.69, 0.262, 3], [1.66, 0.285, 3], [1.615, 0.274, 3],
    [1.615, 0.274, 1], [1.3, 0.19, 1], [1.12, 0.15, 1],
    [1.12, 0.15], [0.86, 0.115], [0.8, 0.134], [0.74, 0.102], [0, 0.102],
  ];
  const SAUCER_TOP = 0.102;

  const drinkMat = (art) => shared('drink' + art, () => mat({ color: '#6B3A1C', rough: 0.4, pattern: 3, params: [LIQUID_R, art, 0, 0] }));

  function cup({ art = 1, foam = false } = {}) {
    const handle = G.tube(
      G.bezier([1.0, 0.95, 0], [1.56, 1.08, 0], [1.52, 0.36, 0], [0.88, 0.36, 0]),
      0.085, 40, 14, { flat: [0.85, 1.4] }
    );
    const g = node();
    g.add(
      part(shared('cupBody', () => G.lathe(CUP, 80)), M.cupPaint),
      part(shared('cupHandle', () => handle), M.glaze)
    );
    if (foam) {
      /* a soft dome of milk foam, dusted */
      const dome = shared('foamDome', () =>
        G.lathe([[LIQUID_R, 0], [0.86, 0.075], [0.62, 0.14], [0.32, 0.18], [0, 0.19]], 72));
      g.add(part(dome, drinkMat(3), { pos: [0, LIQUID_Y, 0] }));
    } else {
      g.add(part(shared('liquid', () => G.disc(LIQUID_R, 72)), drinkMat(art), { pos: [0, LIQUID_Y, 0] }));
    }
    return g;
  }

  const saucer = () => part(shared('saucer', () => G.lathe(SAUCER, 80)), M.plate);

  function spoon() {
    const g = node();
    g.add(
      part(shared('spoonBowl', () => G.sphere(1, 24, 14, [0.17, 0.045, 0.26])), M.silver),
      part(
        shared('spoonHandle', () =>
          G.tube(G.bezier([0, 0.01, 0.22], [0, 0.1, 0.55], [0, -0.02, 1.0], [0, 0.03, 1.38]), (t) => 0.032 + 0.034 * SJ.smooth(0.55, 1, t), 28, 10, { flat: [0.55, 1.3] })),
        M.silver
      )
    );
    return g;
  }

  function bean(m = M.bean, o = {}) {
    /* small beans do not need the full mesh */
    const small = typeof o.scale === 'number' && o.scale < 0.25;
    return part(small ? shared('beanSmall', () => G.bean(30, 20)) : shared('bean', () => G.bean()), m, o);
  }

  /* cup on its saucer, optionally with a spoon */
  function service(opts = {}) {
    const g = node();
    const c = cup(opts);
    c.pos = [0, SAUCER_TOP, 0];
    g.add(saucer(), c);
    if (opts.spoon !== false) {
      const s = spoon();
      s.pos = [-0.55, 0.215, 1.17];
      s.rot = [0, 1.72, 0];
      g.add(s);
    }
    g.cupNode = c;
    return g;
  }

  /* ---------- cold drinks ---------- */

  const TALL_GLASS = [[0, 0], [0.5, 0], [0.5, 0], [0.54, 0.04], [0.7, 2.1], [0.7, 2.1], [0.665, 2.125], [0.64, 2.1], [0.64, 2.1], [0.5, 0.16], [0, 0.16]];
  const ROCKS_GLASS = [[0, 0], [0.64, 0], [0.64, 0], [0.69, 0.05], [0.76, 1.46], [0.76, 1.46], [0.725, 1.485], [0.7, 1.46], [0.7, 1.46], [0.62, 0.2], [0, 0.2]];

  function iceCube(pos, rot, size = 0.34) {
    return part(shared('ice' + size, () => G.box(size, size, size, size * 0.22)), M.ice, { pos, rot, cast: false });
  }

  function icedLatte() {
    const g = node();
    const latte = mat({ color: '#F0DFC0', color2: '#6C3716', rough: 0.2, pattern: 11, params: [0.17, 1.79, 0, 0] });
    g.add(
      lathePart([[0, 0.17], [0.493, 0.17], [0.493, 0.17], [0.617, 1.79], [0.617, 1.79], [0, 1.79]], latte),
      iceCube([-0.22, 1.78, 0.14], [0.4, 0.3, 0.2]),
      iceCube([0.2, 1.82, -0.16], [0.1, 0.9, 0.5]),
      iceCube([0.18, 1.74, 0.24], [0.7, 0.2, 0.1], 0.3),
      rod([-0.18, 0.28, 0], [0.5, 2.72, -0.05], 0.052, M.straw, 14),
      lathePart(TALL_GLASS, M.glass, { cast: false })
    );
    return g;
  }

  function orangeSlice(r = 0.4) {
    const face = mat({ color: '#EE8A12', rough: 0.3, pattern: 16, params: [r, 0, 0, 0], twoSided: true });
    const circle = [];
    for (let i = 0; i < 48; i++) circle.push([Math.cos((i / 48) * TAU) * r, Math.sin((i / 48) * TAU) * r]);
    return node({
      children: [
        part(G.polygon(circle), face, { pos: [0, 0, 0.035] }),
        part(G.polygon(circle), face, { pos: [0, 0, -0.035] }),
        part(G.torus(r, 0.045, 48, 10), M.peel),
      ],
    });
  }

  function coldBrew() {
    const g = node();
    const brew = mat({ color: '#2A1105', color2: '#6E300C', rough: 0.07, pattern: 11, params: [0.21, 1.18, 0, 0] });
    const slice = orangeSlice(0.4);
    slice.pos = [0.74, 1.5, 0.05];
    slice.rot = [0, 0.45, 0.12];
    g.add(
      lathePart([[0, 0.21], [0.617, 0.21], [0.617, 0.21], [0.668, 1.18], [0.668, 1.18], [0, 1.18]], brew),
      iceCube([-0.2, 1.17, 0.12], [0.3, 0.5, 0.2], 0.42),
      iceCube([0.22, 1.2, -0.18], [0.6, 0.1, 0.4], 0.4),
      iceCube([0.1, 1.14, 0.3], [0.2, 1.1, 0.3], 0.34),
      slice,
      lathePart(ROCKS_GLASS, M.glass, { cast: false })
    );
    return g;
  }

  /* ---------- from the oven ---------- */

  function croissant() {
    const path = (t) => {
      const a = SJ.lerp(-1.36, 1.36, t);
      const k = Math.pow(2 * t - 1, 4);
      return [0.98 * Math.sin(a), -0.08 * k, 0.98 * Math.cos(a) - 0.64];
    };
    const ridge = (t, th) => Math.pow(Math.abs(Math.sin(PI * 7 * t + 0.55 * Math.cos(th))), 0.4);
    const radius = (t, th) => (0.045 + 0.33 * Math.pow(Math.sin(PI * SJ.clamp(t, 0.015, 0.985)), 0.8)) * (0.83 + 0.21 * ridge(t, th));
    const toast = (t, th) => 0.08 + 0.72 * Math.max(0, Math.cos(th)) * ridge(t, th);
    return part(shared('croissant', () => G.tube(path, radius, 120, 36, { flat: [0.84, 1], extra: toast, recompute: true })), M.croissant);
  }

  function cinnamonBun() {
    const g = node();
    const spiral = (t) => {
      const a = t * 2.65 * TAU;
      const r = 0.05 + 0.67 * t;
      return [r * Math.cos(a), 0.02 * Math.sin(t * 19), r * Math.sin(a)];
    };
    g.add(
      part(shared('bun', () => G.tube(spiral, (t) => 0.128 + 0.012 * Math.sin(t * 60), 220, 14, { flat: [1.55, 1], extra: (t, th) => 0.1 + 0.55 * Math.max(0, Math.cos(th)) })), M.bun),
      part(shared('drizzle', () => G.tube((t) => [SJ.lerp(-0.6, 0.6, t), 0.215 - 0.04 * Math.pow(2 * t - 1, 4), 0.46 * Math.sin(t * TAU * 3.5) * Math.sin(PI * (0.08 + 0.84 * t))], 0.032, 160, 8)), M.icing),
      part(shared('dollop', () => G.sphere(0.16, 24, 12, [1, 0.4, 1])), M.icing, { pos: [0, 0.2, 0] })
    );
    return g;
  }

  function cheesecake() {
    const tip = [0, 0.86];
    const arc = [];
    for (let i = 0; i <= 14; i++) {
      const a = SJ.lerp(-0.46, 0.46, i / 14);
      arc.push([1.56 * Math.sin(a), 0.86 - 1.56 * Math.cos(a)]);
    }
    const outline = [tip, ...arc];
    const g = node();
    g.add(
      part(G.cap(outline, 0.66), M.burnt),
      part(G.cap(outline, 0.002, false), M.crust),
      part(G.ribbon([tip, arc[0]], 0, 0.58), M.cheese),
      part(G.ribbon([tip, arc[0]], 0.58, 0.66), M.burnt),
      part(G.ribbon([arc[arc.length - 1], tip], 0, 0.58), M.cheese),
      part(G.ribbon([arc[arc.length - 1], tip], 0.58, 0.66), M.burnt),
      part(G.ribbon(arc, 0, 0.66, true), M.crust)
    );
    return g;
  }

  function fork() {
    const g = node();
    g.add(part(G.box(0.1, 0.035, 0.85, 0.015), M.silver, { pos: [0, 0, 0.45] }));
    g.add(part(G.box(0.2, 0.03, 0.16, 0.012), M.silver, { pos: [0, 0, -0.02] }));
    for (let i = 0; i < 4; i++) g.add(part(G.box(0.028, 0.025, 0.3, 0.01), M.silver, { pos: [-0.078 + i * 0.052, 0, -0.22] }));
    return g;
  }

  /* a bake served on a painted plate */
  function plated(food, y = 0) {
    const g = node();
    food.pos = [food.pos[0], SAUCER_TOP * 1.12 + y, food.pos[2]];
    g.add(part(shared('saucer', () => G.lathe(SAUCER, 80)), M.plate, { scale: 1.12 }), food);
    return g;
  }

  /* ---------- menu items ---------- */

  function menuModel(id) {
    const g = node();
    let steam = null;
    let frame = { y: 0.62, radius: 1.5, width: 1.85, pitch: 0.5 };
    if (id === 'espresso') {
      /* a small cup: the saucer stays wide, the cup does not */
      const small = cup({ art: 0 });
      small.setScale(0.66);
      small.pos = [0, SAUCER_TOP * 0.84, 0];
      const plate = saucer();
      plate.setScale(0.84);
      const s = spoon();
      s.setScale(0.74);
      s.pos = [-0.4, 0.18, 0.98];
      s.rot = [0, 1.72, 0];
      g.add(plate, small, s);
      for (let i = 0; i < 3; i++) g.add(bean(M.bean, { pos: [0.82 + i * 0.12, 0.18, 0.5 - i * 0.28], rot: [0, i * 1.9, 0.2], scale: 0.13 }));
      frame = { y: 0.42, radius: 1.18, width: 1.5, pitch: 0.55 };
      steam = [0, 0.72, 0];
    } else if (id === 'cappuccino') {
      g.add(service({ foam: true }));
      steam = [0, 1.45, 0];
    } else if (id === 'flat-white') {
      g.add(service({ art: 1 }));
      frame.pitch = 0.72;
      steam = [0, 1.25, 0];
    } else if (id === 'gur-latte') {
      g.add(service({ art: 2, spoon: false }));
      const pod = shared('pod', () => G.sphere(1, 16, 10, [0.075, 0.07, 0.17]));
      g.add(
        part(pod, M.cardamom, { pos: [-1.02, 0.23, 0.76], rot: [0, 0.8, 0] }),
        part(pod, M.cardamom, { pos: [-0.74, 0.21, 1.05], rot: [0, 2.1, 0.1] }),
        part(pod, M.cardamom, { pos: [-1.16, 0.25, 0.44], rot: [0, -0.4, 0] }),
        part(G.box(0.42, 0.28, 0.36, 0.06), M.jaggery, { pos: [0.85, 0.31, 0.98], rot: [0, 0.5, 0] }),
        part(G.box(0.24, 0.2, 0.24, 0.05), M.jaggery, { pos: [1.15, 0.28, 0.66], rot: [0, 1.1, 0] })
      );
      frame.pitch = 0.72;
      steam = [0, 1.25, 0];
    } else if (id === 'kashmiri-chai') {
      g.add(service({ art: 4 }));
      const nut = shared('nut', () => G.sphere(1, 14, 10, [0.09, 0.075, 0.15]));
      [[-1.1, 0.72], [-0.88, 0.95], [-1.24, 0.42], [0.98, 0.9], [-0.98, -0.82]].forEach(([x, z], i) =>
        g.add(part(nut, M.pistachio, { pos: [x, 0.235, z], rot: [0.2, i * 1.3, 0.3] })));
      frame.pitch = 0.72;
      steam = [0, 1.25, 0];
    } else if (id === 'iced-latte') {
      g.add(icedLatte());
      frame = { y: 1.33, radius: 1.74, width: 1.15, pitch: 0.22 };
    } else if (id === 'cold-brew') {
      g.add(coldBrew());
      frame = { y: 0.95, radius: 1.34, width: 1.3, pitch: 0.3 };
    } else if (id === 'croissant') {
      const c = croissant();
      c.setScale(1.08);
      g.add(plated(c, 0.31));
      frame = { y: 0.42, radius: 1.28, width: 1.9, pitch: 0.62 };
    } else if (id === 'cinnamon-bun') {
      const b = cinnamonBun();
      b.setScale(1.15);
      g.add(plated(b, 0.23));
      frame = { y: 0.34, radius: 1.34, width: 1.9, pitch: 0.7 };
    } else {
      const c = cheesecake();
      c.rot = [0, 0.7, 0];
      const f = fork();
      f.pos = [1.14, 0.215, 0.1];
      f.rot = [0, -0.2, 0];
      const p = plated(c);
      p.add(f);
      g.add(p);
      frame = { y: 0.45, radius: 1.25, width: 1.9, pitch: 0.52 };
    }
    return { node: g, steam, frame };
  }

  /* ---------- from cherry to cup ---------- */

  function cherryBranch() {
    const g = node();
    const rand = SJ.seeded(14);
    const path = G.bezier([-1.5, 0.78, 0], [-0.6, 1.36, 0.1], [0.5, 1.04, -0.1], [1.45, 1.5, 0]);
    g.add(part(G.tube(path, (t) => 0.075 - 0.04 * t, 48, 10), M.stem));
    const leafGeo = G.leaf(0.98, 0.48);
    /* coffee leaves grow in pairs: [place on branch, heading, tilt] */
    [
      [0.07, -2.1, -0.75], [0.07, -0.9, 0.25], [0.35, 2.75, -0.85], [0.35, -0.25, 0.4],
      [0.61, -2.8, -0.8], [0.61, 0.35, 0.35], [0.88, 2.5, -0.75], [0.88, 0.8, 0.1], [1, 1.75, -0.3],
    ].forEach(([t, yaw, pitch]) => {
      g.add(part(leafGeo, M.leaf, { pos: path(t), rot: [pitch, yaw, (rand() - 0.5) * 0.7], scale: 0.82 + rand() * 0.28 }));
    });
    const cherryGeo = G.sphere(0.112, 22, 16, [1, 1.12, 1]);
    const tipGeo = G.sphere(0.017, 8, 6);
    /* cherries sit in tight rings around the stem */
    [[0.2, 9], [0.48, 11], [0.74, 9]].forEach(([t, count]) => {
      for (let i = 0; i < count; i++) {
        const tt = t + ((i % 3) - 1) * 0.034 + (rand() - 0.5) * 0.02;
        const c = path(tt);
        const along = V.normalize(V.sub(path(tt + 0.01), path(tt - 0.01)));
        const side = V.normalize(V.cross([0, 0, 1], along));
        const front = V.cross(along, side);
        const a = (i / count) * TAU + rand() * 0.5;
        const out = V.add(V.scale(side, Math.cos(a)), V.scale(front, Math.sin(a)));
        const pos = V.add(c, V.scale(out, 0.15 + rand() * 0.06));
        const r = rand();
        const m = r > 0.84 ? M.cherryGreen : r > 0.68 ? M.cherryRipening : M.cherry;
        g.add(part(cherryGeo, m, { pos }), part(tipGeo, M.black, { pos: V.add(pos, V.scale(out, 0.118)) }), rod(c, pos, 0.016, M.stem, 5));
      }
    });
    /* one cherry opened to show its two seeds */
    const half = G.lathe([[0, -0.3], [0.17, -0.25], [0.27, -0.14], [0.31, 0], [0.31, 0], [0.26, 0], [0.26, 0], [0.22, -0.12], [0.12, -0.2], [0, -0.23]], 40);
    [-0.42, 0.42].forEach((x, i) => {
      g.add(
        part(half, M.cherry, { pos: [x, 0.3, 0.75], rot: [0.18, 0, i ? -0.28 : 0.28] }),
        part(G.disc(0.262, 32), M.pulp, { pos: [x, 0.275, 0.75], rot: [0.18, 0, i ? -0.28 : 0.28] }),
        bean(M.beanGreen, { pos: [x, 0.31, 0.77], rot: [0.15, i ? -0.2 : 0.25, 0], scale: 0.22 })
      );
    });
    return g;
  }

  function grinder() {
    const g = node();
    const hopper = [[0.2, 0], [0.47, 0.55], [0.48, 0.62], [0.48, 0.62], [0.445, 0.62], [0.445, 0.62], [0.17, 0.03]];
    g.add(
      part(G.box(1.04, 0.16, 1.18, 0.06), M.black, { pos: [0, 0.08, 0] }),
      part(G.box(0.86, 0.94, 0.7, 0.17), M.cobalt, { pos: [0, 0.62, -0.16] }),
      lathePart([[0, 0], [0.34, 0], [0.34, 0], [0.3, 0.12], [0.3, 0.12], [0, 0.12]], M.brass, { pos: [0, 1.08, -0.16] }),
      lathePart(hopper, M.glass, { pos: [0, 1.19, -0.16], cast: false }),
      part(G.cylinder(0.49, 0.49, 0.06, 48), M.woodDark, { pos: [0, 1.81, -0.16] }),
      part(G.sphere(0.07, 16, 10), M.brass, { pos: [0, 1.93, -0.16] }),
      part(G.cylinder(0.13, 0.13, 0.1, 32), M.brass, { pos: [0, 0.78, 0.18], rot: [PI / 2, 0, 0] }),
      part(G.box(0.035, 0.18, 0.03, 0.01), M.black, { pos: [0, 0.78, 0.29] }),
      part(G.box(0.2, 0.17, 0.24, 0.05), M.steel, { pos: [0, 0.48, 0.26] }),
      lathePart([[0, 0], [0.21, 0], [0.21, 0], [0.25, 0.2], [0.25, 0.2], [0.22, 0.2], [0.22, 0.2], [0.19, 0.025], [0, 0.025]], M.steel, { pos: [0, 0.16, 0.36] })
    );
    const rand = SJ.seeded(5);
    for (let i = 0; i < 16; i++) {
      const a = rand() * TAU, r = rand() * 0.2;
      g.add(bean(M.bean, { pos: [Math.cos(a) * r, 1.28 + rand() * 0.16, -0.16 + Math.sin(a) * r], rot: [rand() * 3, rand() * 6, rand() * 3], scale: 0.085 }));
    }
    return g;
  }

  /* heap of ground coffee, chunk size follows the grind setting */
  function groundsPile(size) {
    const settings = { fine: [0.018, 2400], medium: [0.033, 1150], coarse: [0.066, 380] };
    return shared('grounds-' + size, () => {
      const [s, count] = settings[size];
      const rand = SJ.seeded(31);
      const corners = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      const faces = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
      const pos = [], nor = [], idx = [];
      const R = 0.52, H = 0.3;
      for (let i = 0; i < count; i++) {
        const r = R * Math.pow(rand(), 0.62);
        const a = rand() * TAU;
        const y = H * Math.pow(Math.max(0, 1 - r / R), 0.9) + (rand() - 0.35) * s * 0.9;
        const c = [Math.cos(a) * r, Math.max(s * 0.4, y), Math.sin(a) * r];
        const rx = rand() * 6, ry = rand() * 6;
        const k = s * (0.55 + rand() * 0.55);
        const squash = [0.8 + rand() * 0.5, 0.65 + rand() * 0.5, 0.8 + rand() * 0.5];
        const spun = corners.map((p) => {
          const q = [p[0] * squash[0], p[1] * squash[1], p[2] * squash[2]];
          const y1 = q[1] * Math.cos(rx) - q[2] * Math.sin(rx);
          const z1 = q[1] * Math.sin(rx) + q[2] * Math.cos(rx);
          const x2 = q[0] * Math.cos(ry) + z1 * Math.sin(ry);
          const z2 = -q[0] * Math.sin(ry) + z1 * Math.cos(ry);
          return [c[0] + x2 * k, c[1] + y1 * k, c[2] + z2 * k];
        });
        const base = pos.length / 3;
        for (const p of spun) {
          pos.push(...p);
          nor.push(...V.normalize(V.add(V.normalize(V.sub(p, c)), [0, 0.25, 0])));
        }
        /* wind every face outwards */
        for (const f of faces) {
          const [p, q, w] = f.map((j) => spun[j]);
          const out = V.dot(V.cross(V.sub(q, p), V.sub(w, p)), V.sub(p, c)) >= 0;
          idx.push(base + f[0], base + f[out ? 1 : 2], base + f[out ? 2 : 1]);
        }
      }
      return G.merge([
        { geo: G.make(pos, nor, idx), m: SJ.M4.create() },
        { geo: G.lathe(rounded([[R * 0.9, 0], [R * 0.5, H * 0.46], [R * 0.2, H * 0.76], [0, H * 0.85]]), 40), m: SJ.M4.create() },
      ]);
    });
  }

  function kettle() {
    const g = node();
    g.add(
      lathePart(rounded([[0, 0], [0.43, 0], [0.43, 0], [0.47, 0.06], [0.465, 0.24], [0.43, 0.44], [0.34, 0.61], [0.2, 0.68], [0.2, 0.68], [0, 0.71]]), M.black),
      part(G.torus(0.45, 0.018, 64, 8), M.brass, { pos: [0, 0.08, 0], rot: [PI / 2, 0, 0] }),
      part(G.sphere(0.085, 20, 14), M.brass, { pos: [0, 0.77, 0] }),
      part(G.tube(G.bezier([-0.4, 0.12, 0], [-0.86, 0.14, 0], [-0.66, 0.8, 0], [-1.06, 0.68, 0]), (t) => 0.052 - 0.026 * t, 36, 12), M.black),
      part(G.tube(G.bezier([0.38, 0.55, 0], [0.9, 0.78, 0], [0.9, 0.02, 0], [0.44, 0.1, 0]), 0.052, 36, 12, { flat: [1, 1.3] }), M.woodDark)
    );
    return g;
  }

  function pourOver() {
    const g = node();
    const carafe = rounded([[0, 0], [0.52, 0], [0.52, 0], [0.66, 0.13], [0.7, 0.43], [0.58, 0.77], [0.34, 0.98], [0.37, 1.09], [0.37, 1.09], [0.33, 1.09], [0.33, 1.09], [0.3, 0.99], [0.54, 0.76], [0.66, 0.43], [0.62, 0.15], [0.5, 0.045], [0.5, 0.045], [0, 0.045]]);
    const level = lathePart(rounded([[0, 0], [0.49, 0], [0.49, 0], [0.6, 0.1], [0.645, 0.28], [0.645, 0.4], [0.645, 0.4], [0, 0.4]]), M.coffeeLiquid, { pos: [0, 0.06, 0] });
    const dripper = [[0.2, 0], [0.5, 0], [0.5, 0], [0.5, 0.07], [0.5, 0.07], [0.25, 0.09], [0.64, 0.66], [0.66, 0.71], [0.66, 0.71], [0.615, 0.71], [0.615, 0.71], [0.2, 0.12], [0.2, 0]];
    const kettleNode = kettle();
    kettleNode.pos = [1.27, 1.95, 0];
    const stream = part(G.cylinder(0.019, 0.019, 1, 10), M.water, { cast: false });
    const drip = part(G.sphere(0.032, 10, 8, [1, 1.5, 1]), M.coffeeLiquid);
    g.add(
      level,
      lathePart(carafe, M.glass, { cast: false }),
      lathePart([[0.43, 0], [0.385, 0.16]], M.wood, { pos: [0, 0.89, 0] }),
      part(G.torus(0.415, 0.018, 48, 8), M.black, { pos: [0, 0.955, 0], rot: [PI / 2, 0, 0] }),
      lathePart(dripper, M.glaze, { pos: [0, 1.085, 0] }),
      part(G.torus(0.642, 0.034, 72, 10), M.cobalt, { pos: [0, 1.79, 0], rot: [PI / 2, 0, 0] }),
      part(G.torus(0.5, 0.026, 72, 8), M.cobalt, { pos: [0, 1.12, 0], rot: [PI / 2, 0, 0] }),
      part(G.torus(0.2, 0.05, 32, 10, PI * 1.35, PI * 0.33), M.glaze, { pos: [-0.54, 1.47, 0], rot: [0, 0, PI * 0.0] }),
      lathePart([[0.22, 0.13], [0.665, 0.8]], M.paper, { pos: [0, 1.085, 0] }),
      part(G.disc(0.45, 48), M.grounds, { pos: [0, 1.55, 0] }),
      kettleNode,
      stream,
      drip
    );
    return { node: g, level, kettle: kettleNode, stream, drip };
  }

  /* ---------- furniture ---------- */

  const fabric = {
    cobalt: mat({ color: '#244F91', color2: '#2C5A9E', rough: 0.92, pattern: 15, params: [38, 38, 0, 0] }),
    mustard: mat({ color: '#C58A2C', color2: '#D39A3A', rough: 0.92, pattern: 15, params: [30, 30, 0, 0] }),
    stripe: mat({ color: '#EFE4CC', color2: '#1F8E92', rough: 0.92, pattern: 15, params: [7, 0, 0, 0] }),
    leather: mat({ color: '#8A4B26', color2: '#7A3F1E', rough: 0.55, pattern: 17, params: [30, 0, 0, 0] }),
  };

  function chair() {
    const g = node();
    for (const x of [-0.26, 0.26]) {
      g.add(rod([x * 1.08, 0, 0.27], [x, 0.6, 0.24], 0.034, M.woodDark));
      g.add(rod([x * 1.08, 0, -0.3], [x, 0.62, -0.26], 0.034, M.woodDark));
      g.add(rod([x, 0.62, -0.26], [x * 1.08, 1.34, -0.34], 0.032, M.woodDark));
    }
    g.add(
      part(G.box(0.64, 0.075, 0.62, 0.03), M.wood, { pos: [0, 0.62, 0] }),
      part(G.box(0.57, 0.07, 0.54, 0.033), fabric.cobalt, { pos: [0, 0.685, 0.01] }),
      part(G.tube(G.bezier([-0.31, 1.31, -0.335], [-0.16, 1.4, -0.46], [0.16, 1.4, -0.46], [0.31, 1.31, -0.335]), 0.047, 24, 10, { flat: [1.5, 0.8] }), M.wood),
      part(G.box(0.13, 0.62, 0.035, 0.015), M.wood, { pos: [0, 1.04, -0.345], rot: [-0.1, 0, 0] })
    );
    return g;
  }

  const tileTop = shared('tileTop', () => mat({ color: '#F2EADB', color2: KASHI, color3: FIROZI, rough: 0.16, pattern: 13, params: [0.585, 0, 0, 0] }));

  function table(r = 0.62, h = 0.9) {
    const g = node();
    const top = tileTopFor(r - 0.035);
    g.add(
      part(G.cylinder(r, r - 0.02, 0.075, 72), M.wood, { pos: [0, h - 0.075, 0] }),
      part(G.disc(r - 0.035, 72), top, { pos: [0, h + 0.002, 0] }),
      part(G.torus(r, 0.016, 96, 8), M.brass, { pos: [0, h - 0.004, 0], rot: [PI / 2, 0, 0] }),
      part(G.cylinder(0.065, 0.085, h - 0.1, 24), M.black, { pos: [0, 0.05, 0] }),
      lathePart([[0, 0], [r * 0.6, 0], [r * 0.6, 0], [r * 0.56, 0.045], [0.12, 0.09], [0, 0.09]], M.black)
    );
    return g;
  }
  function tileTopFor(r) {
    return shared('tileTop' + r.toFixed(3), () => Object.assign({}, tileTop, { params: [r, 0, 0, 0] }));
  }

  function smallCup(scale = 0.15) {
    const g = node({ scale });
    g.add(saucer());
    const c = cup({ art: 1 });
    c.pos = [0, SAUCER_TOP, 0];
    g.add(c);
    return g;
  }

  function teapot() {
    const g = node();
    const body = mat({ color: GLAZE, color2: KASHI, color3: FIROZI, rough: 0.16, pattern: 1, params: [0.3, 0.62, 6, 0.9] });
    g.add(
      lathePart([[0, 0], [0.44, 0], [0.44, 0], [0.52, 0.05, 1], [0.72, 0.3, 1], [0.72, 0.6, 1], [0.52, 0.84, 1], [0.34, 0.9, 1], [0.34, 0.9], [0, 0.9]], body),
      lathePart([[0.36, 0], [0.3, 0.1], [0.14, 0.16], [0, 0.17]], M.cobalt, { pos: [0, 0.89, 0] }),
      part(G.sphere(0.085, 18, 12), M.cobalt, { pos: [0, 1.11, 0] }),
      part(G.tube(G.bezier([-0.62, 0.34, 0], [-1.0, 0.36, 0], [-0.88, 0.8, 0], [-1.18, 0.9, 0]), (t) => 0.13 - 0.07 * t, 32, 14), M.glaze),
      part(G.tube(G.bezier([0.64, 0.74, 0], [1.24, 0.86, 0], [1.2, 0.18, 0], [0.64, 0.22, 0]), 0.07, 36, 12), M.cobalt)
    );
    return g;
  }

  function vase() {
    const g = node();
    const petal = mat({ color: '#F0A01A', color2: '#D9730C', rough: 0.7, pattern: 17, params: [55, 0, 0, 0] });
    g.add(lathePart([[0, 0], [0.09, 0], [0.09, 0], [0.13, 0.08], [0.11, 0.18], [0.055, 0.25], [0.07, 0.3], [0.07, 0.3], [0.05, 0.3]], M.firozi));
    [[-0.08, 0.5, 0.02], [0.09, 0.46, -0.03], [0.01, 0.56, -0.06]].forEach((p) => {
      g.add(rod([0, 0.2, 0], p, 0.011, M.leaf, 5), part(G.sphere(0.068, 16, 12, [1, 0.7, 1]), petal, { pos: p }));
    });
    return g;
  }

  function pendant(drop, shadeMat, bulbMat) {
    const g = node();
    g.add(
      rod([0, 0.2, 0], [0, drop, 0], 0.012, M.black, 6),
      lathePart(rounded([[0.3, 0], [0.275, 0.1], [0.18, 0.2], [0.07, 0.243], [0, 0.25]]), shadeMat),
      part(G.sphere(0.085, 16, 12), bulbMat, { pos: [0, 0.04, 0], cast: false })
    );
    return g;
  }

  function plant(scale = 1, seed = 2) {
    const g = node({ scale });
    const rand = SJ.seeded(seed);
    const leafGeo = shared('potLeaf', () => G.leaf(0.85, 0.34));
    g.add(
      lathePart([[0, 0], [0.24, 0], [0.24, 0], [0.34, 0.5], [0.37, 0.53], [0.37, 0.53], [0.31, 0.53], [0.31, 0.53], [0.29, 0.46], [0, 0.46]], M.cobalt, null, 40),
      part(G.torus(0.3, 0.014, 48, 6), M.brass, { pos: [0, 0.3, 0], rot: [PI / 2, 0, 0] })
    );
    for (let i = 0; i < 20; i++) {
      const yaw = i * 2.4 + rand();
      const up = -0.55 - rand() * 0.85;
      const y = 0.48 + rand() * 0.38;
      g.add(rod([0, 0.46, 0], [0, y, 0], 0.016, M.leaf, 5), part(leafGeo, M.leaf, { pos: [0, y, 0], rot: [up, yaw, 0], scale: 0.7 + rand() * 0.55 }));
    }
    return g;
  }

  /* ---------- the café ---------- */

  function room() {
    const wall = mat({ color: '#F0E3CC', rough: 0.9 });
    const floor = mat({ color: '#E0D0B3', color2: '#A3B1C9', color3: '#C7AB89', rough: 0.55, pattern: 5, params: [0.78, 0, 0, 0] });
    const dado = mat({ color: '#F3ECDD', color2: KASHI, color3: FIROZI, rough: 0.2, pattern: 14, params: [0.4, 0, 0, 0] });
    const slats = mat({ color: '#9B6A3E', color2: '#7B5030', rough: 0.5, pattern: 18, params: [6.5, 0, 0, 0] });
    const stone = mat({ color: '#EFE9DF', color2: '#A5988A', rough: 0.2, pattern: 17, params: [23, 0, 0, 0] });
    const bulb = mat({ color: '#FFE3AE', rough: 0.4, emissive: 0.2 });
    const shade = mat({ color: '#C99B52', rough: 0.3, metal: 0.75, twoSided: true });
    const cream = mat({ color: '#F1E6CF', rough: 0.8, twoSided: true });
    const sky = mat({ color: '#FDE6BD', color2: '#8CC2E4', color3: '#8E84A8', rough: 1, pattern: 9, params: [2.2, 2.7, 0, 0] });
    const board = mat({ color: '#25312D', color2: '#E8E4D4', rough: 0.85, pattern: 12, params: [0.52, 0.4, 0, 0] });
    const jarA = mat({ color: '#E9E0CD', rough: 0.2 });
    const books = ['#1D4A8F', '#8C2F2A', '#2F6B50', '#C7902F', '#E3D6BA', '#5A371F', '#1F8E92'].map((c) => mat({ color: c, rough: 0.7 }));
    const rug = mat({ color: '#9C3F33', color2: '#E5C88F', color3: '#E9DABB', rough: 0.95, pattern: 10, params: [4.2, 1.4, 1.15, 0] });

    const s = node();
    const box = (w, h, d, m, pos, rot, r) => {
      const b = part(G.box(w, h, d, r === undefined ? 0.02 : r), m, { pos, rot });
      s.add(b);
      return b;
    };
    const place = (obj, pos, rotY = 0, scale) => {
      obj.pos = pos;
      obj.rot = [0, rotY, 0];
      if (scale !== undefined) obj.setScale(scale);
      s.add(obj);
      return obj;
    };

    /* shell */
    box(10.4, 0.04, 8.4, floor, [0, -0.02, 0], undefined, 0.005);
    box(10.46, 0.3, 8.46, M.woodDark, [0, -0.19, 0]);
    box(10.6, 4.4, 0.2, wall, [-0.1, 1.9, -4.3]);
    box(0.2, 4.4, 8.4, wall, [-5.3, 1.9, 0]);
    box(10.4, 1.1, 0.05, dado, [0, 0.55, -4.18]);
    box(0.05, 1.1, 8.4, dado, [-5.18, 0.55, 0]);
    box(10.4, 0.07, 0.08, M.wood, [0, 1.13, -4.16]);
    box(0.08, 0.07, 8.4, M.wood, [-5.16, 1.13, 0]);

    /* counter */
    box(3.9, 1.05, 0.72, slats, [-1.5, 0.525, -2.6]);
    box(4.1, 0.09, 0.94, stone, [-1.5, 1.095, -2.58]);
    box(3.96, 0.1, 0.78, M.black, [-1.5, 0.05, -2.6]);

    /* espresso machine */
    const em = node();
    const emPart = (g, m, pos, rot) => em.add(part(g, m, { pos, rot }));
    emPart(G.box(1.2, 0.52, 0.5, 0.09), M.cobalt, [0, 0.36, 0]);
    emPart(G.box(1.14, 0.04, 0.46, 0.015), M.steel, [0, 0.645, 0]);
    emPart(G.box(0.8, 0.07, 0.02, 0.008), M.brass, [0, 0.52, 0.255]);
    for (const x of [-0.5, 0.5]) for (const z of [-0.18, 0.18]) emPart(G.cylinder(0.045, 0.035, 0.11, 16), M.brass, [x, 0, z]);
    for (const x of [-0.28, 0.28]) {
      emPart(G.cylinder(0.095, 0.095, 0.13, 24), M.steel, [x, 0.22, 0.28]);
      emPart(G.cylinder(0.075, 0.075, 0.05, 24), M.brass, [x, 0.17, 0.28]);
      em.add(rod([x, 0.19, 0.34], [x, 0.17, 0.62], 0.032, M.woodDark));
    }
    emPart(G.box(1.08, 0.06, 0.22, 0.015), M.steel, [0, 0.11, 0.3]);
    for (const x of [-0.58, 0.58]) em.add(rod([x, 0.5, 0.2], [x * 1.1, 0.2, 0.34], 0.018, M.steel));
    emPart(G.cylinder(0.09, 0.09, 0.03, 32), M.glaze, [0, 0.36, 0.255], [PI / 2, 0, 0]);
    emPart(G.torus(0.09, 0.012, 40, 8), M.brass, [0, 0.36, 0.285]);
    const tiny = [[0, 0], [0.055, 0], [0.055, 0], [0.085, 0.11], [0.085, 0.11], [0, 0.11]];
    for (let i = 0; i < 5; i++) em.add(lathePart(tiny.map(([r, y]) => [r, 0.11 - y]).reverse(), M.glaze, { pos: [-0.4 + i * 0.2, 0.66, -0.02] }, 20));
    place(em, [-2.45, 1.14, -2.66]);

    place(grinder(), [-1.4, 1.14, -2.62], 0, 0.44);

    /* pastry case */
    box(1.34, 0.07, 0.62, M.wood, [-0.28, 1.175, -2.52]);
    box(1.3, 0.04, 0.6, M.wood, [-0.28, 1.68, -2.52]);
    for (let i = 0; i < 3; i++) place(croissant(), [-0.72 + i * 0.44, 1.29, -2.45], 0.2 * i - 0.2, 0.2);
    place(cinnamonBun(), [-0.62, 1.27, -2.69], 0, 0.2);
    place(cinnamonBun(), [-0.2, 1.27, -2.7], 1, 0.2);
    const cake = cheesecake();
    place(cake, [0.17, 1.22, -2.65], 0.4, 0.23);
    s.add(part(G.box(1.28, 0.46, 0.58, 0.03), M.glass, { pos: [-0.28, 1.44, -2.52], cast: false }));

    /* stools */
    for (const x of [-2.75, -1.65, -0.55]) {
      const st = node();
      st.add(part(G.cylinder(0.25, 0.23, 0.11, 32), fabric.leather, { pos: [0, 0.7, 0] }));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + PI / 4;
        st.add(rod([Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25], [Math.cos(a) * 0.15, 0.71, Math.sin(a) * 0.15], 0.028, M.woodDark));
      }
      st.add(part(G.torus(0.215, 0.018, 48, 8), M.brass, { pos: [0, 0.24, 0], rot: [PI / 2, 0, 0] }));
      place(st, [x, 0, -1.72]);
    }

    /* shelves with jars and cups, and the menu board */
    const rand = SJ.seeded(9);
    for (const y of [2.12, 2.78]) {
      box(2.9, 0.07, 0.32, M.wood, [-2.15, y, -4.04]);
      for (let i = 0; i < 8; i++) {
        const x = -3.4 + i * 0.36;
        if (rand() > 0.42) {
          const h = 0.24 + rand() * 0.14;
          s.add(lathePart([[0, 0], [0.11, 0], [0.11, 0], [0.12, h * 0.85], [0.08, h], [0.08, h], [0, h]], rand() > 0.5 ? M.cobalt : jarA, { pos: [x, y + 0.035, -4.02] }, 24));
          s.add(part(G.cylinder(0.088, 0.088, 0.05, 20), M.wood, { pos: [x, y + 0.035 + h, -4.02] }));
        } else {
          const c = smallCup(0.085);
          c.pos = [x, y + 0.036, -4.02];
          s.add(c);
        }
      }
    }
    box(1.42, 1.12, 0.07, M.woodDark, [0.55, 2.4, -4.17]);
    s.add(part(G.polygon([[-0.62, -0.47], [0.62, -0.47], [0.62, 0.47], [-0.62, 0.47]]), board, { pos: [0.55, 2.4, -4.125] }));

    /* arched window on the left wall */
    const W = 2.2, spring = 1.65, apex = 2.7;
    const arch = [[-W / 2, 0], [W / 2, 0]];
    const side = G.bezier([W / 2, spring, 0], [W / 2, apex - 0.32, 0], [W / 4, apex - 0.14, 0], [0, apex, 0]);
    for (let i = 0; i <= 12; i++) {
      const p = side(i / 12);
      arch.push([p[0], p[1]]);
    }
    for (let i = 11; i >= 0; i--) {
      const p = side(i / 12);
      arch.push([-p[0], p[1]]);
    }
    const win = node();
    win.add(part(G.polygon(arch), sky));
    for (let i = 0; i < arch.length; i++) {
      const a = arch[i], b = arch[(i + 1) % arch.length];
      win.add(rod([a[0], a[1], 0.03], [b[0], b[1], 0.03], 0.075, M.wood, 10));
      win.add(part(G.sphere(0.075, 10, 8), M.wood, { pos: [a[0], a[1], 0.03] }));
    }
    win.add(
      rod([0, 0, 0.03], [0, apex, 0.03], 0.028, M.wood),
      rod([-W / 2, spring, 0.03], [W / 2, spring, 0.03], 0.028, M.wood),
      rod([-W / 2, 0.82, 0.03], [W / 2, 0.82, 0.03], 0.028, M.wood)
    );
    place(win, [-5.14, 1.2, 0.7], PI / 2);

    /* window seat */
    box(0.78, 0.4, 2.7, slats, [-4.76, 0.2, 0.7]);
    box(0.76, 0.16, 2.62, fabric.cobalt, [-4.75, 0.48, 0.7], undefined, 0.07);
    [[-0.1, fabric.mustard], [0.7, fabric.stripe], [1.5, fabric.mustard]].forEach(([z, m]) =>
      box(0.18, 0.46, 0.66, m, [-5.0, 0.8, z], [0, 0, 0.17], 0.08));
    place(table(0.46, 0.74), [-3.85, 0, 0.7]);
    const c1 = smallCup(0.13);
    place(c1, [-3.82, 0.742, 0.52], 0.6);
    place(teapot(), [-3.9, 0.742, 0.86], -0.8, 0.19);

    /* tables and chairs */
    for (const [x, z, turn] of [[-1.0, 0.9, 0.25], [1.9, 1.55, -0.55]]) {
      place(table(0.62, 0.9), [x, 0, z]);
      for (const sgn of [-1, 1]) {
        const dx = Math.cos(turn) * 0.92 * sgn, dz = -Math.sin(turn) * 0.92 * sgn;
        place(chair(), [x + dx, 0, z + dz], Math.atan2(-dx, -dz));
      }
      place(smallCup(0.14), [x - 0.22, 0.902, z + 0.08], turn);
      place(smallCup(0.14), [x + 0.25, 0.902, z - 0.1], turn + 3);
      place(vase(), [x + 0.02, 0.9, z - 0.28], 0, 0.8);
    }

    /* reading corner */
    box(2.3, 0.02, 2.0, rug, [3.35, 0.012, -2.35], undefined, 0.005);
    const shelfX = 3.35;
    for (const x of [-1.05, 1.05]) box(0.09, 2.7, 0.42, M.woodDark, [shelfX + x, 1.35, -3.96]);
    box(2.14, 2.7, 0.04, M.wood, [shelfX, 1.35, -4.16]);
    for (const y of [0.1, 0.74, 1.38, 2.02, 2.66]) box(2.14, 0.07, 0.42, M.woodDark, [shelfX, y, -3.96]);
    for (const y of [0.135, 0.775, 1.415, 2.055]) {
      let x = -0.96;
      while (x < 0.9) {
        const w = 0.06 + rand() * 0.075;
        const h = 0.34 + rand() * 0.18;
        if (rand() > 0.1) box(w, h, 0.28, books[Math.floor(rand() * books.length)], [shelfX + x + w / 2, y + h / 2, -3.94], undefined, 0.012);
        else x += 0.12;
        x += w + 0.008;
      }
    }
    const arm = node();
    const armPart = (g, m, pos, rot) => arm.add(part(g, m, { pos, rot }));
    armPart(G.box(1.0, 0.3, 0.9, 0.12), fabric.mustard, [0, 0.38, 0]);
    armPart(G.box(0.86, 0.14, 0.7, 0.065), fabric.mustard, [0, 0.58, 0.07]);
    armPart(G.box(1.0, 0.9, 0.24, 0.11), fabric.mustard, [0, 0.9, -0.39], [-0.13, 0, 0]);
    for (const x of [-0.56, 0.56]) armPart(G.box(0.2, 0.48, 0.9, 0.095), fabric.mustard, [x, 0.55, 0]);
    for (const x of [-0.45, 0.45]) for (const z of [-0.36, 0.36]) arm.add(rod([x * 1.1, 0, z * 1.1], [x, 0.26, z], 0.036, M.woodDark));
    armPart(G.box(0.4, 0.38, 0.16, 0.075), fabric.cobalt, [0, 0.82, -0.2], [-0.2, 0, 0.1]);
    place(arm, [3.7, 0, -2.45], -0.5);
    place(table(0.34, 0.7), [2.55, 0, -2.35]);
    [0, 1, 2].forEach((i) => box(0.34, 0.07, 0.25, books[i * 2], [2.51, 0.74 + i * 0.07, -2.37], [0, i * 0.4, 0]));
    place(smallCup(0.11), [2.68, 0.702, -2.18], 2);

    /* floor lamp */
    s.add(
      part(G.cylinder(0.2, 0.24, 0.05, 32), M.brass, { pos: [4.72, 0, -3.2] }),
      rod([4.72, 0, -3.2], [4.72, 2.1, -3.2], 0.025, M.brass),
      lathePart([[0.36, 0], [0.21, 0.38]], cream, { pos: [4.72, 1.98, -3.2] }, 40),
      part(G.sphere(0.09, 14, 10), bulb, { pos: [4.72, 2.1, -3.2], cast: false })
    );

    /* plants */
    place(plant(1.45, 4), [-4.5, 0, -3.45]);
    place(plant(1.2, 12), [4.55, 0, 2.95], 1);
    place(plant(0.46, 21), [-0.9, 2.815, -4.02]);

    /* hanging lamps */
    for (const x of [-2.9, -1.5, -0.1]) place(pendant(1.7, shade, bulb), [x, 2.85, -2.5]);
    const hung = node();
    for (const [x, z] of [[-1.0, 0.9], [1.9, 1.55]]) {
      const p = pendant(2.0, shade, bulb);
      p.pos = [x, 2.55, z];
      hung.add(p);
    }

    const hanging = SJ.bake(hung);
    return {
      node: node({ children: [SJ.bake(s), hanging] }),
      hanging,
      bulb,
      sky,
      lamps: [[-1.5, 2.55, -2.3], [-1.0, 2.3, 0.9], [1.9, 2.3, 1.55], [4.6, 2.05, -3.0]],
      pins: { counter: [-0.3, 1.92, -2.45], window: [-5.0, 3.95, 0.7], reading: [3.35, 3.05, -3.9] },
    };
  }

  SJ.models = {
    cup, saucer, service, spoon, bean, menuModel, cherryBranch, grinder, groundsPile, pourOver,
    chair, table, smallCup, teapot, vase, pendant, room,
  };
})();
