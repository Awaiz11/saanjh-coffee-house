/* One scene per page: what is on the table, where the camera sits, how it moves. */
(function () {
  'use strict';
  const SJ = window.SJ;
  const { node, part, geo: G, mat, V, damp, clamp, lerp, ease, smooth, TAU, models: Mo, materials: M } = SJ;
  const PI = Math.PI;

  const studioLight = () => ({
    sunDir: [-0.5, 0.82, 0.55],
    sun: [0.86, 0.8, 0.71],
    sky: [0.5, 0.52, 0.58],
    ground: [0.29, 0.23, 0.19],
    fillDir: [0.85, 0.25, 0.3],
    fill: [0.17, 0.2, 0.28],
    shadow: 0.88,
    points: [],
  });

  class Scene {
    constructor() {
      this.root = node();
      this.light = studioLight();
      this.camera = new SJ.Camera();
      this.shadow = { center: [0, 0.6, 0], radius: 3.2 };
      this.catcher = null;
      this.puffs = [];
      this.turn = 0;
      this.turnSpeed = 0;
      this.dragging = false;
    }
    drag(dx) {
      this.turn += dx * 0.009;
      this.turnSpeed = dx * 0.4;
    }
    coast(dt) {
      if (this.dragging) return;
      this.turn += this.turnSpeed * dt;
      this.turnSpeed *= Math.exp(-4 * dt);
    }
    enter() {}
    update() {}
  }

  const ground = (radius = 3.6, strength = 0.42, blob = 2) => ({ y: -0.004, radius, strength, blob, tint: [0.03, 0.03, 0.07] });

  /* slow wisps rising from a hot drink */
  function steam(count = 4) {
    const puffs = [];
    for (let i = 0; i < count; i++) puffs.push({ pos: [0, 0, 0], size: [0.3, 0.6], opacity: 0, seed: i * 7.31 + 1 });
    puffs.move = (at, time, strength) => {
      puffs.forEach((p, i) => {
        const k = (time * 0.13 + i / count) % 1;
        p.pos[0] = at[0] + Math.sin(time * 0.7 + i * 2.1) * 0.09 + (i - count / 2) * 0.07;
        p.pos[1] = at[1] + 0.22 + k * 1.05;
        p.pos[2] = at[2] + Math.cos(time * 0.5 + i) * 0.08;
        p.size[0] = 0.24 + k * 0.28;
        p.size[1] = 0.45 + k * 0.32;
        p.opacity = smooth(0, 0.22, k) * (1 - smooth(0.55, 1, k)) * 0.62 * strength;
      });
    };
    return puffs;
  }

  /* ---------- Home: the painted cup ---------- */
  function home() {
    const sc = new Scene();
    const set = Mo.service({ art: 1 });
    const cupNode = set.cupNode;
    const cupY = cupNode.pos[1];
    const plateNode = set.children[0];
    const spoonNode = set.children[2];
    sc.root.add(set);

    const rand = SJ.seeded(8);
    const resting = [[-1.9, 0.55], [-1.55, 1.25], [-1.95, -0.3], [1.95, 0.1], [1.7, 0.98], [1.12, 1.68], [-1.15, -1.7]];
    const beans = [];
    for (let i = 0; i < 20; i++) {
      const b = Mo.bean(M.bean, { scale: 0.17 });
      const info = {
        node: b,
        rest: i < resting.length ? [resting[i][0], 0.085, resting[i][1]] : null,
        spin: [rand() * 6, rand() * 6, rand() * 6],
        angle: (i / 20) * TAU,
        radius: 1.75 + rand() * 0.55,
        height: 0.55 + rand() * 1.55,
        size: 0.12 + rand() * 0.07,
      };
      beans.push(info);
      sc.root.add(b);
    }

    sc.catcher = ground(3.4, 0.46, 1.9);
    sc.shadow = { center: [0, 0.7, 0], radius: 3.1 };
    sc.puffs = steam(5);

    const keys = [
      { target: [0, 1.02, 0], yaw: 0.46, pitch: 0.44, radius: 2.05, width: 2.1, near: 0.72 },
      { target: [0.06, 0.76, 0], yaw: -0.5, pitch: 0.15, radius: 1.22, width: 1.66, near: 0.78 },
      { target: [0, 1.05, 0], yaw: 0.0, pitch: 1.47, radius: 1.52, width: 1.52, near: 0.86 },
      { target: [0, 1.12, 0], yaw: 0.62, pitch: 0.42, radius: 2.5, width: 2.28, near: 0.8 },
    ];
    let intro = 0;
    let progress = 0;
    let shown = 0;
    sc.setProgress = (p, snap) => {
      progress = p;
      if (snap) shown = p;
    };
    sc.enter = () => {
      intro = 0;
      sc.turn = 0;
      sc.turnSpeed = 0;
    };

    sc.update = (dt, time, calm) => {
      intro = calm ? 1 : Math.min(1, intro + dt / 1.7);
      const before = shown;
      shown = damp(shown, progress, 6, dt);
      const i = clamp(Math.floor(shown), 0, keys.length - 2);
      const f = ease.inOut(smooth(0.12, 0.88, shown - i));
      const a = keys[i], b = keys[i + 1];
      const aspect = sc.aspect || 1;
      /* wide, short windows need headroom so no bean is cut off */
      const room = 1 + clamp((aspect - 1.02) * 0.9, 0, 0.14);
      /* very wide ones (phones) come closer, so the cup stays big */
      const close = lerp(1, lerp(a.near, b.near, f), clamp((aspect - 1.2) / 0.25, 0, 1));
      sc.camera.set({
        target: V.lerp(a.target, b.target, f),
        yaw: lerp(a.yaw, b.yaw, f),
        pitch: lerp(a.pitch, b.pitch, f),
        radius: lerp(a.radius, b.radius, f) * room * close,
        width: lerp(a.width, b.width, f),
      });

      sc.coast(dt);
      /* once the visitor scrolls on, let the cup settle back to its best side */
      if (!sc.dragging && Math.abs(shown - before) > 0.002) sc.turn = damp(sc.turn, Math.round(sc.turn / TAU) * TAU, 3, dt);
      const sway = calm ? 0 : Math.sin(time * 0.32) * 0.16 * (1 - smooth(1.4, 2, shown) * (1 - smooth(2.2, 2.8, shown)));
      set.rot[1] = sc.turn + sway + (1 - ease.outCubic(intro)) * -2.4;

      const drop = ease.outBack(clamp(intro * 1.5 - 0.45, 0, 1));
      cupNode.pos[1] = cupY + (1 - drop) * 2.4;
      plateNode.setScale(Math.max(0.001, ease.outBack(clamp(intro * 1.7, 0, 1))));
      spoonNode.setScale(Math.max(0.001, ease.outBack(clamp(intro * 2 - 0.9, 0, 1))));

      const lift = ease.inOut(clamp(shown - 2.05, 0, 0.9) / 0.9);
      beans.forEach((bn, n) => {
        const ang = bn.angle + (calm ? 0 : time * 0.16);
        const orbit = [Math.cos(ang) * bn.radius, bn.height + (calm ? 0 : Math.sin(time * 0.8 + n) * 0.08), Math.sin(ang) * bn.radius];
        const arrive = ease.outBack(clamp(intro * 2.2 - 0.9 - n * 0.06, 0, 1));
        if (bn.rest) {
          bn.node.pos = V.lerp(bn.rest, orbit, lift);
          bn.node.setScale(Math.max(0.0005, lerp(0.17 * arrive, bn.size, lift)));
          bn.node.rot = [lift * (bn.spin[0] + time * 0.5), bn.spin[1], lift * (bn.spin[2] + time * 0.3)];
        } else {
          bn.node.pos = orbit;
          bn.node.setScale(Math.max(0.00001, bn.size * lift));
          bn.node.rot = [bn.spin[0] + time * 0.5, bn.spin[1], bn.spin[2] + time * 0.3];
        }
      });

      sc.puffs.move([0, cupNode.pos[1] + 1.04, 0], time, smooth(0.7, 1, intro) * (1 - smooth(1.3, 1.9, shown) * (1 - smooth(2.4, 3, shown))));
    };
    sc.camera.set(keys[0], true);
    return sc;
  }

  /* ---------- Menu: one dish at a time on the turntable ---------- */
  function menu() {
    const sc = new Scene();
    const cache = new Map();
    let current = null, currentId = null, leaving = null;
    let enterT = 0, leaveT = 0, spin = -0.3;
    const wisps = steam(4);
    sc.puffs = wisps;
    sc.catcher = ground(3.1, 0.44, 1.8);
    sc.shadow = { center: [0, 0.8, 0], radius: 3 };

    sc.select = (id, snap) => {
      if (id === currentId) return;
      if (!cache.has(id)) cache.set(id, Mo.menuModel(id));
      const next = cache.get(id);
      leaving = current && current !== next ? current : null;
      leaveT = 0;
      enterT = snap ? 1 : 0;
      current = next;
      currentId = id;
      sc.root.children = leaving ? [leaving.node, next.node] : [next.node];
      const f = next.frame;
      sc.camera.set({ target: [0, f.y, 0], yaw: 0.28, pitch: f.pitch, radius: f.radius, width: f.width }, snap);
    };
    sc.enter = () => {
      enterT = 0;
      sc.turnSpeed = 0;
    };

    sc.update = (dt, time, calm) => {
      if (!current) return;
      sc.coast(dt);
      /* short, wide windows (tablets) need a little more headroom */
      sc.camera.goal.radius = current.frame.radius * (1 + clamp((sc.aspect || 1) - 1.15, 0, 1) * 0.17);
      if (!calm && !sc.dragging) spin += dt * 0.26;
      enterT = calm ? 1 : Math.min(1, enterT + dt / 0.75);
      const k = ease.outBack(clamp((enterT - 0.18) / 0.82, 0, 1));
      current.node.pos[1] = (1 - k) * 1.3;
      current.node.setScale(Math.max(0.001, 0.55 + 0.45 * k) * (enterT < 0.18 && leaving ? 0.001 : 1));
      current.node.rot[1] = spin + sc.turn - (1 - ease.outCubic(enterT)) * 2.4;

      if (leaving) {
        leaveT += dt / 0.3;
        const t = Math.min(1, leaveT);
        leaving.node.pos[1] = -t * t * 0.9;
        leaving.node.setScale(Math.max(0.001, 1 - t * t));
        leaving.node.rot[1] += dt * 5;
        if (t >= 1) {
          sc.root.children = [current.node];
          leaving = null;
        }
      }
      const at = current.steam;
      wisps.move(at || [0, 0, 0], time, at ? smooth(0.7, 1, enterT) : 0);
    };
    return sc;
  }

  /* ---------- Story: pick, roast, grind, brew ---------- */
  const ROAST = [
    [0.0, '#93A062', '#D3D7AC', 0.62],
    [0.2, '#C4AD5C', '#E8D99C', 0.62],
    [0.4, '#B57C3D', '#E2C083', 0.55],
    [0.56, '#925629', '#C99B64', 0.48],
    [0.73, '#6B3718', '#8E582C', 0.4],
    [0.86, '#472110', '#301408', 0.27],
    [1.0, '#2C1309', '#150804', 0.13],
  ];

  function story() {
    const sc = new Scene();
    sc.catcher = ground(3.4, 0.34, 2);
    sc.catcher.tint = [0.22, 0.11, 0.04];
    sc.shadow = { center: [0.2, 1, 0], radius: 3 };

    /* pick */
    const pick = node({ children: [Mo.cherryBranch()] });

    /* roast */
    const roastMat = mat({ color: '#6B3718', color2: '#8E582C', rough: 0.4, pattern: 6 });
    const roast = node();
    const hero = Mo.bean(roastMat, { pos: [0, 1.08, 0], scale: 0.92 });
    roast.add(hero);
    const rand = SJ.seeded(3);
    const around = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU + rand() * 0.3;
      const r = 1.25 + rand() * 0.4;
      const b = Mo.bean(roastMat, { pos: [Math.cos(a) * r, 0.09, Math.sin(a) * r * 0.85], rot: [0, rand() * 6, 0], scale: 0.17 });
      around.push(b);
      roast.add(b);
    }
    const chaffGeo = G.sphere(1, 10, 6, [1, 0.12, 0.6]);
    const chaffMat = mat({ color: '#E3C98F', rough: 0.8 });
    const chaff = [];
    for (let i = 0; i < 16; i++) {
      const d = V.normalize([rand() - 0.5, rand() - 0.25, rand() - 0.5]);
      const n = part(chaffGeo, chaffMat, { scale: 0.001, cast: false });
      chaff.push({ n, d });
      roast.add(n);
    }

    /* grind */
    const grind = node();
    const mill = Mo.grinder();
    mill.pos = [-0.56, 0, -0.2];
    mill.rot = [0, 0.18, 0];
    const board = part(G.box(1.18, 0.08, 1.14, 0.03), M.wood, { pos: [0.74, 0.04, 0.42], rot: [0, -0.12, 0] });
    const pile = part(Mo.groundsPile('medium'), M.grounds, { pos: [0.74, 0.08, 0.42] });
    const falling = [];
    for (let i = 0; i < 7; i++) {
      const b = Mo.bean(M.bean, { scale: 0.085 });
      falling.push(b);
      grind.add(b);
    }
    grind.add(mill, board, pile);

    /* brew */
    const brew = node();
    const set = Mo.pourOver();
    brew.add(set.node);
    const wisps = steam(3);
    sc.puffs = wisps;

    const groups = [pick, roast, grind, brew];
    sc.root.add(...groups);
    const weight = [1, 0, 0, 0];
    const views = [
      { target: [0, 0.92, 0.1], yaw: 0.1, pitch: 0.2, radius: 1.35, width: 2.2 },
      { target: [0, 0.82, 0], yaw: 0, pitch: 0.4, radius: 1.35, width: 1.75 },
      { target: [0.06, 0.98, 0], yaw: 0.1, pitch: 0.32, radius: 1.35, width: 1.55 },
      { target: [0.7, 1.52, 0], yaw: 0.1, pitch: 0.2, radius: 1.86, width: 1.96 },
    ];

    let step = 0;
    let roastGoal = 0.73, roastNow = 0.73;
    let crackT = 1;
    let shake = 1;
    let grow = 1;
    let brewT = 0;

    sc.setStep = (i, snap) => {
      if (i === step && !snap) return;
      step = i;
      sc.camera.set(views[i], snap);
      sc.turn = 0;
      sc.turnSpeed = 0;
      if (i === 3) brewT = 0;
      if (i === 2) grow = 0.25;
      if (snap) weight.forEach((_, n) => { weight[n] = n === i ? 1 : 0; });
    };
    sc.setRoast = (v) => {
      /* first crack and second crack make the bean jump */
      if ((roastGoal < 0.56 && v >= 0.56) || (roastGoal < 0.85 && v >= 0.85)) crackT = 0;
      roastGoal = v;
    };
    sc.setGrind = (size) => {
      pile.geo = Mo.groundsPile(size);
      grow = 0.15;
      shake = 0;
    };
    sc.enter = () => {
      grow = 0.25;
      brewT = 0;
    };

    function paintBean(v) {
      let i = 0;
      while (i < ROAST.length - 2 && v > ROAST[i + 1][0]) i++;
      const a = ROAST[i], b = ROAST[i + 1];
      const f = clamp((v - a[0]) / (b[0] - a[0]), 0, 1);
      roastMat.color = V.lerp(SJ.color(a[1]), SJ.color(b[1]), f);
      roastMat.color2 = V.lerp(SJ.color(a[2]), SJ.color(b[2]), f);
      roastMat.rough = lerp(a[3], b[3], f);
    }

    sc.update = (dt, time, calm) => {
      sc.coast(dt);
      const sway = calm ? 0 : Math.sin(time * 0.4) * 0.12;
      groups.forEach((g, i) => {
        weight[i] = damp(weight[i], i === step ? 1 : 0, 7, dt);
        const w = weight[i];
        g.visible = w > 0.02;
        g.setScale(0.55 + 0.45 * w);
        if (w < 0.5 && i !== step) g.setScale(Math.max(0.001, w * 1.55));
        g.pos[0] = (1 - w) * (i < step ? -2.6 : 2.6);
        g.rot[1] = (1 - w) * 1.4 + (i === step ? sc.turn + sway : 0);
      });

      /* roast */
      roastNow = damp(roastNow, roastGoal, 7, dt);
      paintBean(roastNow);
      crackT = Math.min(1, crackT + dt / 0.9);
      const pop = crackT < 1 ? Math.sin(crackT * 34) * (1 - crackT) : 0;
      const size = 0.9 + roastNow * 0.16;
      hero.setScale(size * (1 + Math.abs(pop) * 0.07));
      /* keep the cut face towards the visitor, rocking gently */
      hero.rot = [0.5 + (calm ? 0 : Math.sin(time * 0.6) * 0.16) + pop * 0.2, -PI / 2 + (calm ? 0.25 : Math.sin(time * 0.45) * 0.62), -PI / 2];
      hero.pos[1] = 1.08 + (calm ? 0 : Math.sin(time * 1.1) * 0.05);
      around.forEach((b, i) => b.setScale(0.16 + roastNow * 0.03 + (i % 3) * 0.008));
      chaff.forEach((c, i) => {
        const k = crackT < 1 ? ease.outCubic(crackT) : 1;
        c.n.pos = [c.d[0] * (0.6 + k * 1.1), 1.08 + c.d[1] * (0.6 + k) - k * k * 0.5, c.d[2] * (0.6 + k * 1.1)];
        c.n.rot = [k * 6 + i, i, k * 4];
        c.n.setScale(Math.max(0.00001, 0.07 * (crackT < 1 ? 1 - crackT : 0)));
      });

      /* grind */
      shake = Math.min(1, shake + dt / 0.8);
      grow = calm ? 1 : Math.min(1, grow + dt / 2.2);
      mill.pos[0] = -0.56 + (shake < 1 ? Math.sin(shake * 70) * 0.018 * (1 - shake) : 0);
      pile.setScale(0.25 + 0.75 * ease.outCubic(grow));
      falling.forEach((b, i) => {
        const k = ((calm ? 0.3 : time * 0.45) + i / falling.length) % 1;
        const a = i * 2.4;
        b.pos = [-0.53 + Math.cos(a) * 0.14 * (1 - k * 0.5), 2.75 - k * k * 1.3, -0.35 + Math.sin(a) * 0.14];
        b.rot = [k * 5 + a, a, k * 3];
        b.setScale(0.085 * smooth(0, 0.12, k) * (1 - smooth(0.9, 1, k)) + 0.00001);
      });

      /* brew */
      if (step === 3) brewT += dt;
      const cycle = brewT % 7;
      const pouring = calm ? 1 : smooth(0.5, 1.1, cycle) * (1 - smooth(5.2, 5.8, cycle));
      const tilt = lerp(-0.04, 0.24, pouring);
      set.kettle.rot[2] = tilt;
      set.kettle.pos[0] = 1.27 + (calm ? 0 : Math.cos(brewT * 2.4) * 0.07 * pouring);
      set.kettle.pos[2] = calm ? 0 : Math.sin(brewT * 2.4) * 0.07 * pouring;
      const tipX = set.kettle.pos[0] + (-1.06 * Math.cos(tilt) - 0.68 * Math.sin(tilt));
      const tipY = set.kettle.pos[1] + (-1.06 * Math.sin(tilt) + 0.68 * Math.cos(tilt));
      const endX = tipX - 0.13, endY = 1.56;
      const len = Math.hypot(tipX - endX, tipY - endY);
      set.stream.visible = pouring > 0.55;
      set.stream.pos = [endX, endY, set.kettle.pos[2]];
      set.stream.rot = [0, 0, Math.atan2(-(tipX - endX), tipY - endY)];
      set.stream.scale = [1 + Math.sin(time * 31) * 0.14, len, 1];
      const level = calm ? 0.8 : clamp(0.1 + brewT / 16, 0.1, 1);
      set.level.scale[1] = level;
      const fall = (time * 1.9) % 1;
      set.drip.pos = [0, 1.06 - fall * fall * (1.0 - level * 0.4), 0];
      set.drip.visible = !calm && level < 0.99;
      wisps.move([0, 1.55, 0], time, weight[3] > 0.9 ? 0.85 : 0);
    };
    sc.setStep(0, true);
    paintBean(roastNow);
    return sc;
  }

  /* ---------- Gallery: the room ---------- */
  const SPOTS = {
    all: { target: [-0.25, 0.8, -0.4], yaw: 0.6, pitch: 0.52, radius: 4.1, width: 6.3 },
    counter: { target: [-1.65, 1.5, -2.8], yaw: 0.2, pitch: 0.27, radius: 1.7, width: 2.35 },
    window: { target: [-4.5, 1.7, 0.7], yaw: 1.22, pitch: 0.22, radius: 2.0, width: 2.1 },
    reading: { target: [3.35, 1.3, -2.9], yaw: -0.08, pitch: 0.3, radius: 1.7, width: 1.85 },
  };

  function gallery() {
    const sc = new Scene();
    const room = Mo.room();
    sc.root.add(room.node);
    sc.pins = room.pins;
    sc.shadow = { center: [0, 1, 0], radius: 7.8 };

    let spot = 'all';
    let evening = 0, eveningGoal = 0;
    let lift = 0;
    let raised = 0;
    const skyDay = [SJ.color('#FDE6BD'), SJ.color('#8CC2E4'), SJ.color('#8E84A8')];
    const skyNight = [SJ.color('#F08E5C'), SJ.color('#27325F'), SJ.color('#1A1530')];

    sc.setSpot = (name, snap) => {
      spot = name;
      sc.turn = 0;
      sc.turnSpeed = 0;
      lift = 0;
      sc.camera.set(SPOTS[name], snap);
    };
    sc.setEvening = (on) => { eveningGoal = on ? 1 : 0; };
    sc.drag = (dx, dy) => {
      sc.turn -= dx * 0.006;
      sc.turnSpeed = -dx * 0.22;
      lift = clamp(lift + (dy || 0) * 0.004, -0.4, 0.55);
    };

    sc.update = (dt) => {
      sc.coast(dt);
      const base = SPOTS[spot];
      /* keep the open sides of the room towards the visitor */
      sc.turn = clamp(sc.turn, -0.12 - base.yaw, 1.36 - base.yaw);
      sc.camera.goal.yaw = base.yaw + sc.turn;
      /* on tall screens look from higher up and let the wall ends crop */
      const tall = spot === 'all' ? clamp((1.3 - (sc.aspect || 2)) / 0.5, 0, 1) : 0;
      sc.camera.goal.width = base.width - tall * 0.85;
      sc.camera.goal.pitch = clamp(base.pitch + lift + tall * 0.2, 0.1, 1.15);

      /* the lamps over the tables lift out of the way for close views */
      raised = damp(raised, spot === 'all' ? 0 : 1, 4, dt);
      room.hanging.pos[1] = ease.inOut(raised) * 3.4;
      room.hanging.visible = raised < 0.97;

      evening = damp(evening, eveningGoal, 3, dt);
      const e = evening, L = sc.light;
      L.sunDir = V.lerp([0.46, 0.86, 0.52], [0.2, 0.92, 0.36], e);
      L.sun = V.lerp([0.74, 0.68, 0.58], [0.12, 0.13, 0.24], e);
      L.sky = V.lerp([0.58, 0.6, 0.64], [0.15, 0.16, 0.27], e);
      L.ground = V.lerp([0.4, 0.32, 0.25], [0.15, 0.1, 0.08], e);
      L.fillDir = [-0.6, 0.35, 0.75];
      L.fill = V.lerp([0.1, 0.12, 0.18], [0.05, 0.05, 0.11], e);
      L.shadow = lerp(0.82, 0.55, e);
      const warm = V.lerp([0.14, 0.09, 0.045], [1.85, 1.1, 0.52], e);
      L.points = room.lamps.map((pos) => ({ pos, color: warm }));
      room.bulb.emissive = lerp(0.25, 1.4, e);
      room.sky.color = V.lerp(skyDay[0], skyNight[0], e);
      room.sky.color2 = V.lerp(skyDay[1], skyNight[1], e);
      room.sky.color3 = V.lerp(skyDay[2], skyNight[2], e);
    };
    sc.setSpot('all', true);
    return sc;
  }

  /* ---------- Reserve: a table laid for your party ---------- */
  const HOURS = {
    morning: { sunDir: [-0.75, 0.55, 0.45], sun: [0.95, 0.84, 0.66], sky: [0.54, 0.62, 0.76], ground: [0.3, 0.24, 0.2], fill: [0.14, 0.18, 0.28], lamp: [0, 0, 0], glow: 0.15 },
    afternoon: { sunDir: [0.3, 0.92, 0.42], sun: [0.92, 0.86, 0.76], sky: [0.52, 0.54, 0.6], ground: [0.31, 0.25, 0.2], fill: [0.15, 0.17, 0.24], lamp: [0.1, 0.07, 0.03], glow: 0.35 },
    evening: { sunDir: [0.6, 0.5, 0.55], sun: [0.26, 0.2, 0.28], sky: [0.2, 0.2, 0.34], ground: [0.17, 0.11, 0.08], fill: [0.07, 0.08, 0.18], lamp: [2.6, 1.55, 0.72], glow: 1.5 },
  };

  function reserve() {
    const sc = new Scene();
    sc.catcher = ground(3.8, 0.4, 2.2);
    sc.shadow = { center: [0, 0.8, 0], radius: 3.4 };

    const tableNode = Mo.table(1.02, 0.96);
    const tableTop = node();
    const pot = Mo.teapot();
    pot.setScale(0.27);
    pot.pos = [0.02, 0.962, 0.02];
    pot.rot = [0, 0.7, 0];
    const flowers = Mo.vase();
    flowers.pos = [-0.3, 0.962, -0.18];
    tableTop.add(pot, flowers);
    sc.root.add(tableNode, tableTop);

    const rug = mat({ color: '#8E3B2F', color2: '#E5C88F', color3: '#1F8E92', rough: 0.95, pattern: 13, params: [2.5, 0, 0, 0] });
    const mats = part(G.disc(2.5, 96), rug, { pos: [0, 0.004, 0], cast: false });
    sc.root.add(mats);

    const shade = mat({ color: '#C99B52', rough: 0.5, metal: 0.4, twoSided: true });
    const bulb = mat({ color: '#FFE3AE', rough: 0.4, emissive: 0.2 });
    const lamp = Mo.pendant(1.8, shade, bulb);
    lamp.pos = [0, 2.42, 0];
    lamp.setScale(1.15);
    lamp.children.forEach((c) => { c.cast = false; });
    sc.root.add(lamp);

    const seats = [];
    for (let i = 0; i < 8; i++) {
      const chair = Mo.chair();
      const cup = Mo.smallCup(0.15);
      sc.root.add(chair, cup);
      seats.push({ chair, cup, f: i < 2 ? 1 : 0, angle: i === 1 ? -Math.PI / 2 : Math.PI / 2 });
    }

    let guests = 2;
    let hour = 'evening';
    let enter = 1;
    const now = Object.assign({}, HOURS.evening);

    sc.setGuests = (n) => { guests = n; };
    sc.setHour = (h) => { hour = h; };
    sc.enter = () => { enter = 0; };

    sc.update = (dt, time, calm) => {
      sc.coast(dt);
      enter = calm ? 1 : Math.min(1, enter + dt / 1.3);
      const grow = 1 + Math.max(0, guests - 4) * 0.075;
      tableNode.scale[0] = damp(tableNode.scale[0], grow, 6, dt);
      tableNode.scale[2] = tableNode.scale[0];
      mats.setScale(0.96 + (tableNode.scale[0] - 1) * 0.9);
      const wide = tableNode.scale[0];
      const swing = sc.turn + (calm ? 0 : Math.sin(time * 0.22) * 0.12) - (1 - ease.outCubic(enter)) * 1.2;

      seats.forEach((s, i) => {
        const here = i < guests;
        s.f = damp(s.f, here ? 1 : 0, 7, dt);
        if (here) {
          const goal = Math.PI / 2 + (i / guests) * TAU;
          let diff = ((goal - s.angle + Math.PI) % TAU + TAU) % TAU - Math.PI;
          if (s.f < 0.12) s.angle = goal;
          else s.angle += diff * (1 - Math.exp(-6 * dt));
        }
        const a = s.angle + swing;
        const k = s.f * ease.outCubic(clamp(enter * 1.6 - i * 0.08, 0, 1));
        const r = 1.45 * wide + (1 - k) * 1.1;
        s.chair.visible = s.cup.visible = k > 0.03;
        s.chair.pos = [Math.sin(a) * r, 0, Math.cos(a) * r];
        s.chair.rot = [0, a + Math.PI, 0];
        s.chair.setScale(Math.max(0.001, 0.4 + 0.6 * k));
        const cr = 0.7 * wide;
        s.cup.pos = [Math.sin(a) * cr, 0.962 + (1 - k) * 0.6, Math.cos(a) * cr];
        s.cup.rot = [0, a + 1.2, 0];
        s.cup.setScale(Math.max(0.001, 0.15 * k));
      });
      tableTop.rot[1] = swing;
      tableNode.rot[1] = swing;

      sc.camera.set({ target: [0, 0.86, 0], yaw: 0.42, pitch: 0.56, radius: 1.75 + (wide - 1) * 1.6, width: 2.12 + (wide - 1) * 2.2 });

      const goal = HOURS[hour];
      const rate = 1 - Math.exp(-3.5 * dt);
      for (const key of ['sunDir', 'sun', 'sky', 'ground', 'fill', 'lamp']) now[key] = V.lerp(now[key], goal[key], rate);
      now.glow = lerp(now.glow, goal.glow, rate);
      Object.assign(sc.light, { sunDir: now.sunDir, sun: now.sun, sky: now.sky, ground: now.ground, fill: now.fill });
      sc.light.points = [{ pos: [0, 2.2, 0], color: now.lamp }];
      bulb.emissive = now.glow;
    };
    sc.camera.set({ target: [0, 0.86, 0], yaw: 0.42, pitch: 0.56, radius: 1.75, width: 2.12 }, true);
    return sc;
  }

  SJ.scenes = { home, menu, story, gallery, reserve };
})();
