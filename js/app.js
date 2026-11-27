/* Pages, transitions, controls and the drawing loop. */
(function () {
  'use strict';
  const SJ = window.SJ;
  const { clamp } = SJ;
  const content = SJ.content;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = window.matchMedia('(max-width: 899px)');
  const PAGES = ['home', 'menu', 'story', 'gallery', 'reserve'];
  const TITLES = { home: 'Saanjh Coffee House', menu: 'Menu, Saanjh Coffee House', story: 'Our story, Saanjh Coffee House', gallery: 'Gallery, Saanjh Coffee House', reserve: 'Reserve, Saanjh Coffee House' };
  const glide = () => (calm.matches ? 'auto' : 'smooth');
  const money = (n) => `${content.currency} ${n.toLocaleString('en-PK')}`;
  const dish = (id) => content.menu.find((m) => m.id === id);

  /* ---------- words that come from content.js ---------- */
  const fill = (selector, rows, html) => { $(selector).innerHTML = rows.map(html).join(''); };

  fill('#favourites', content.favourites.map(dish), (item) => `
    <li><a class="fav" href="#menu" data-item="${item.id}">
      <span class="frame"><img src="img/menu-${item.id}.webp" alt="" width="600" height="600" loading="lazy"></span>
      <span class="fav-row"><span class="fav-name">${item.name}</span><span class="fav-price">${money(item.price)}</span></span>
      <span class="fav-line">${item.note}</span>
    </a></li>`);

  fill('#day', content.day, (d) => `
    <li>
      <span class="frame sky-${d.sky}"><img src="img/${d.photo}.webp" alt="" width="900" height="1100" loading="lazy"></span>
      <span class="day-time">${d.time}</span>
      <h3>${d.title}</h3>
      <p>${d.text}</p>
    </li>`);

  fill('#beans', content.beans, (b) => `
    <li class="bean-item">
      <div class="bean-top">
        <img src="img/${b.photo}.webp" alt="" width="300" height="300" loading="lazy">
        <div><h3>${b.name}</h3><p>${b.from}</p></div>
      </div>
      <p class="bean-notes">${b.notes}</p>
      <div class="roast-bar" style="--level:${b.level}" aria-hidden="true"><i></i></div>
      <p class="bean-meta"><span>${b.roast}</span><strong>250&nbsp;g, ${money(b.price)}</strong></p>
      <p class="bean-best">Best for ${b.best.charAt(0).toLowerCase()}${b.best.slice(1)}.</p>
    </li>`);

  fill('#faq', content.faq, ([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`);

  fill('#counter', content.counter, (g) => `
    <div class="price-list">
      <h3>${g.title}</h3>
      <ul>${g.items.map(([name, price]) => `<li><span>${name}</span><i aria-hidden="true"></i><b>${money(price)}</b></li>`).join('')}</ul>
    </div>`);

  fill('#brew', content.brew, (m) => `
    <li>
      <h3>${m.method}</h3>
      <dl>
        <div><dt>Coffee</dt><dd>${m.coffee}</dd></div>
        <div><dt>Water</dt><dd>${m.water}</dd></div>
        <div><dt>Grind</dt><dd>${m.grind}</dd></div>
        <div><dt>Time</dt><dd>${m.time}</dd></div>
      </dl>
    </li>`);

  fill('#words', content.words, ([word, meaning]) => `<div><dt>${word}</dt><dd>${meaning}</dd></div>`);

  /* open or closed, by the clock in Lahore */
  const clock = (h) => `${((h + 11) % 12) + 1} ${h % 24 < 12 ? 'am' : 'pm'}`;
  function openStatus() {
    let hour = new Date().getHours();
    try {
      hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
    } catch (err) {
      /* very old browsers: fall back to the visitor's own clock */
    }
    const { open, close } = content.hours;
    const isOpen = hour >= open && hour < close;
    $$('[data-status]').forEach((el) => {
      el.textContent = isOpen ? `Open now until ${clock(close)}` : `Closed now, opens ${clock(open)}`;
      el.classList.toggle('is-closed', !isOpen);
    });
  }
  openStatus();
  setInterval(openStatus, 60000);

  /* ---------- 3D set up ---------- */
  const canvas = document.createElement('canvas');
  canvas.className = 'gl';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer = null;
  try {
    renderer = new SJ.Renderer(canvas, { shadowSize: narrow.matches ? 1024 : 2048 });
  } catch (err) {
    console.warn(err);
    document.documentElement.classList.add('no-gl');
  }

  const scenes = {};
  const setups = {};
  let current = null;
  let scene = null;

  function sceneFor(name) {
    if (!renderer) return null;
    if (!scenes[name]) {
      scenes[name] = SJ.scenes[name]();
      if (setups[name]) setups[name](scenes[name]);
    }
    return scenes[name];
  }

  /* ---------- page transition: a wall of painted tiles turns over ---------- */
  const curtain = $('.curtain');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function layTiles() {
    const size = narrow.matches ? 100 : 160;
    const cols = Math.max(3, Math.ceil(window.innerWidth / size));
    const rows = Math.max(3, Math.ceil(window.innerHeight / size));
    curtain.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    curtain.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    const tiles = document.createDocumentFragment();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = document.createElement('i');
        t.style.setProperty('--d', ((c + r) / (cols + rows - 2)).toFixed(3));
        tiles.appendChild(t);
      }
    }
    curtain.replaceChildren(tiles);
  }

  async function cover() {
    layTiles();
    curtain.className = 'curtain is-covering';
    await wait(calm.matches ? 150 : 540);
  }
  async function reveal() {
    curtain.className = 'curtain is-revealing';
    await wait(calm.matches ? 150 : 540);
    curtain.className = 'curtain';
    curtain.replaceChildren();
  }

  /* ---------- router ---------- */
  const header = $('.site-header');
  const fromHash = () => {
    const h = window.location.hash.slice(1);
    return PAGES.includes(h) ? h : null;
  };

  function show(name) {
    current = name;
    $$('.page').forEach((p) => { p.hidden = p.dataset.page !== name; });
    $$('[data-nav]').forEach((a) => {
      if (a.dataset.nav === name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = TITLES[name];
    window.scrollTo({ top: 0, behavior: 'instant' });

    const host = $(`.page[data-page="${name}"] .stage-canvas`);
    scene = sceneFor(name);
    if (scene && host) {
      host.appendChild(canvas);
      scene.enter();
      onScroll(true);
      draw(0.001);
    }
  }

  let busy = false;
  let queued = null;
  let wanted = null; /* a dish picked on the home page */
  async function go(name) {
    if (busy) {
      queued = name;
      return;
    }
    if (name === current) return;
    busy = true;
    if (sheet.open) {
      pushed = false; /* already moving elsewhere: do not step back in history */
      sheet.close();
    }
    try {
      await cover();
      show(name);
      await reveal();
    } finally {
      busy = false;
    }
    const next = queued;
    queued = null;
    if (next && next !== current) {
      go(next);
      return;
    }
    $(`.page[data-page="${current}"] h1`).focus({ preventScroll: true });
    if (current === 'menu' && wanted && narrow.matches) openSheet(wanted);
    wanted = null;
  }

  window.addEventListener('hashchange', () => {
    const p = fromHash();
    if (p) go(p);
  });
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const name = link.getAttribute('href').slice(1);
    if (name === current) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: glide() });
    } else if (name === 'content') {
      e.preventDefault();
      $(`.page[data-page="${current}"] h1`).focus();
    }
  });

  /* ---------- drawing loop ---------- */
  let last = performance.now();
  let time = 0;
  let quality = 1;
  let slowFrames = 0, counted = 0;
  const onScreen = new WeakMap();

  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((en) => onScreen.set(en.target, en.isIntersecting));
  });
  $$('.stage-canvas').forEach((el) => watcher.observe(el));

  function draw(dt) {
    const host = canvas.parentElement;
    if (!renderer || !scene || !host) return;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, narrow.matches ? 1.75 : 2) * quality;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    time += dt;
    scene.aspect = w / h;
    scene.update(dt, time, calm.matches);
    scene.camera.update(dt, calm.matches ? 30 : 4.2);
    scene.camera.build(w / h);
    renderer.render(scene, scene.camera, time);
    if (current === 'gallery') placePins(w, h);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const raw = (now - last) / 1000;
    last = now;
    const host = canvas.parentElement;
    if (document.hidden || !host) return;
    const visible = sheet.contains(host) ? sheet.open : onScreen.get(host) !== false && !sheet.open;
    if (!visible) return;
    /* lower the resolution on devices that cannot keep up */
    if (raw < 0.5) {
      counted++;
      if (raw > 1 / 34) slowFrames++;
      if (counted >= 120) {
        if (slowFrames > 70 && quality > 0.6) quality *= 0.8;
        counted = 0;
        slowFrames = 0;
      }
    }
    draw(Math.min(0.05, raw));
  }

  /* ---------- drag to turn ---------- */
  $$('.stage').forEach((stage) => {
    let from = null;
    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || !scene) return;
      from = [e.clientX, e.clientY];
      scene.dragging = true;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('is-dragging');
    });
    stage.addEventListener('pointermove', (e) => {
      if (!from || !scene) return;
      scene.drag(e.clientX - from[0], e.pointerType === 'mouse' ? e.clientY - from[1] : 0);
      from = [e.clientX, e.clientY];
    });
    const end = () => {
      from = null;
      if (scene) scene.dragging = false;
      stage.classList.remove('is-dragging');
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('keydown', (e) => {
      if (!scene || e.target !== stage) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        scene.drag(e.key === 'ArrowLeft' ? -28 : 28, 0);
      }
    });
  });

  /* ---------- scroll driven pages (wide screens) ---------- */
  const middle = (el) => {
    const r = el.getBoundingClientRect();
    return r.top + window.scrollY + r.height / 2;
  };
  const readingLine = () => window.scrollY + window.innerHeight * 0.52;

  function onScroll(snap) {
    header.classList.toggle('is-scrolled', window.scrollY > 8);
    if (!scene) return;
    if (current === 'home') {
      /* on phones the cup stays put and the steps carry pictures instead */
      if (narrow.matches) {
        scene.setProgress(0);
        return;
      }
      const marks = [$('.hero-copy'), ...$$('.page[data-page="home"] .step')].map(middle);
      const line = readingLine();
      let p = 0;
      for (let i = 0; i < marks.length - 1; i++) {
        if (line > marks[i]) p = i + clamp((line - marks[i]) / (marks[i + 1] - marks[i]), 0, 1);
      }
      if (window.scrollY < 4) p = 0;
      scene.setProgress(p);
    }
    if (current === 'story') {
      if (narrow.matches) {
        setStoryStep(storyStep, snap === true);
        return;
      }
      const line = readingLine();
      let best = 0, gap = Infinity;
      chapters.forEach((el, i) => {
        const d = Math.abs(middle(el) - line);
        if (d < gap) {
          gap = d;
          best = i;
        }
      });
      if (window.scrollY < 4) best = 0;
      setStoryStep(best, snap === true);
    }
  }
  window.addEventListener('scroll', () => onScroll(false), { passive: true });
  window.addEventListener('resize', () => onScroll(false));

  /* ---------- menu page ---------- */
  const cards = $('#cards');
  let chosen = 'flat-white';
  let group = 'hot';

  content.menu.forEach((item) => {
    const li = document.createElement('li');
    li.dataset.group = item.group;
    li.innerHTML = `
      <button type="button" class="card" data-id="${item.id}" aria-pressed="false">
        <span class="card-inner">
          <span class="card-face card-front">
            <img class="card-photo" src="img/menu-${item.id}.webp" alt="" width="600" height="600" loading="lazy">
            <span class="card-name">${item.name}</span>
            <span class="card-line">${item.line}</span>
            <span class="card-price">${money(item.price)}</span>
          </span>
          <span class="card-face card-back" aria-hidden="true">
            <span class="card-name">${item.name}</span>
            <span class="card-note">${item.note}</span>
            <span class="card-price">${money(item.price)}</span>
          </span>
        </span>
      </button>`;
    cards.appendChild(li);
  });

  function choose(id, flip = true) {
    const item = dish(id);
    chosen = id;
    $$('.card', cards).forEach((c) => {
      const on = c.dataset.id === id;
      c.setAttribute('aria-pressed', String(on));
      c.classList.toggle('is-flipped', on && flip);
    });
    $('#dish-name').textContent = item.name;
    $('#dish-note').textContent = item.note;
    $('#dish-price').textContent = money(item.price);
    if (scenes.menu) scenes.menu.select(id);
  }

  function pickGroup(g) {
    group = g;
    $$('[data-tab]').forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.tab === g)));
    $$('li', cards).forEach((li) => { li.hidden = li.dataset.group !== g; });
  }

  cards.addEventListener('click', (e) => {
    const card = e.target.closest('.card');
    if (!card) return;
    const id = card.dataset.id;
    if (narrow.matches) {
      choose(id, false);
      openSheet(id);
    } else if (id === chosen) card.classList.toggle('is-flipped');
    else choose(id);
  });
  $$('[data-tab]').forEach((t) =>
    t.addEventListener('click', () => {
      if (t.dataset.tab === group) return;
      pickGroup(t.dataset.tab);
      choose(content.menu.find((m) => m.group === group).id, false);
    }));
  $('#favourites').addEventListener('click', (e) => {
    const link = e.target.closest('[data-item]');
    if (!link) return;
    const item = dish(link.dataset.item);
    pickGroup(item.group);
    choose(item.id, false);
    wanted = item.id;
  });
  setups.menu = (s) => s.select(chosen, true);
  pickGroup('hot');
  choose(chosen, false);

  /* ---------- the 3D sheet on phones ---------- */
  const sheet = $('#sheet');
  const sheetHost = $('.stage-canvas', sheet);
  let pushed = false;

  function openSheet(id) {
    const item = dish(id);
    $('#sheet-name').textContent = item.name;
    $('#sheet-price').textContent = money(item.price);
    $('#sheet-note').textContent = item.note;
    if (!sheet.open) {
      sheet.showModal();
      document.documentElement.classList.add('sheet-open');
      /* so that the phone's back button closes the sheet */
      window.history.pushState({ sheet: true }, '');
      pushed = true;
    }
    if (scene && current === 'menu') {
      sheetHost.appendChild(canvas);
      scene.enter();
      scene.select(id);
      draw(0.001);
    }
  }
  sheet.addEventListener('close', () => {
    document.documentElement.classList.remove('sheet-open');
    if (current === 'menu') $('.page[data-page="menu"] .stage-canvas').appendChild(canvas);
    if (pushed) {
      pushed = false;
      window.history.back();
    }
  });
  $('#sheet-close').addEventListener('click', () => sheet.close());
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) sheet.close();
  });
  window.addEventListener('popstate', () => {
    if (!sheet.open) return;
    pushed = false;
    sheet.close();
  });

  /* ---------- story page ---------- */
  const chapters = $$('.page[data-page="story"] .chapter');
  const stepTabs = $$('.step-tabs button');
  let storyStep = 0;
  function setStoryStep(i, snap) {
    storyStep = i;
    if (scenes.story) scenes.story.setStep(i, snap === true);
    chapters.forEach((el, n) => el.classList.toggle('is-active', n === i));
    stepTabs.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
    $('#story-label').textContent = chapters[i].dataset.label;
  }
  stepTabs.forEach((b) => b.addEventListener('click', () => setStoryStep(Number(b.dataset.step))));
  $$('.next-step').forEach((b) =>
    b.addEventListener('click', () => {
      setStoryStep(Number(b.dataset.step));
      const top = $('.journey .stage-col').getBoundingClientRect().top + window.scrollY - header.offsetHeight - 4;
      window.scrollTo({ top, behavior: glide() });
      stepTabs[storyStep].focus({ preventScroll: true });
    }));

  const slider = $('#roast');
  function temperature(v) {
    const c = content.roastCurve;
    for (let i = 1; i < c.length; i++) {
      if (v <= c[i][0]) return c[i - 1][1] + ((v - c[i - 1][0]) / (c[i][0] - c[i - 1][0])) * (c[i][1] - c[i - 1][1]);
    }
    return c[c.length - 1][1];
  }
  function roast() {
    const v = slider.value / 100;
    const t = Math.round(temperature(v));
    const r = content.roasts.find((x) => t < x.below);
    $('#roast-temp').textContent = `${t} °C`;
    $('#roast-name').textContent = r.name;
    $('#roast-text').textContent = r.text;
    slider.setAttribute('aria-valuetext', `${t} degrees, ${r.name}`);
    if (scenes.story) scenes.story.setRoast(v);
  }
  slider.addEventListener('input', roast);

  let grind = 'medium';
  function setGrind(size) {
    grind = size;
    $$('[data-grind]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.grind === size)));
    $('#grind-text').textContent = content.grinds[size];
  }
  $$('[data-grind]').forEach((b) =>
    b.addEventListener('click', () => {
      if (b.dataset.grind === grind) return;
      setGrind(b.dataset.grind);
      if (scenes.story) scenes.story.setGrind(grind);
    }));
  setups.story = (s) => {
    s.setRoast(slider.value / 100);
    if (grind !== 'medium') s.setGrind(grind);
  };
  setGrind('medium');
  roast();

  /* ---------- gallery page ---------- */
  let spot = 'all';
  let evening = false;
  const pins = $$('.pin');
  function setSpot(name) {
    spot = name;
    $$('[data-spot]').forEach((b) => {
      if (!b.classList.contains('pin')) b.setAttribute('aria-pressed', String(b.dataset.spot === name));
    });
    $('#spot-text').textContent = content.spots[name];
    $('.page[data-page="gallery"] .stage').classList.toggle('is-close', name !== 'all');
    if (scenes.gallery) scenes.gallery.setSpot(name);
  }
  function setEvening(on) {
    evening = on;
    $$('[data-light]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.light === 'evening') === on)));
    $('.page[data-page="gallery"] .stage').classList.toggle('is-evening', on);
    if (scenes.gallery) scenes.gallery.setEvening(on);
  }
  $$('[data-spot]').forEach((b) => b.addEventListener('click', () => setSpot(b.dataset.spot)));
  $$('[data-light]').forEach((b) => b.addEventListener('click', () => setEvening(b.dataset.light === 'evening')));
  $$('[data-goto]').forEach((b) =>
    b.addEventListener('click', () => {
      setEvening(b.dataset.time === 'evening');
      setSpot(b.dataset.goto);
      window.scrollTo({ top: 0, behavior: glide() });
    }));
  setups.gallery = (s) => {
    s.setSpot(spot, true);
    s.setEvening(evening);
  };

  function placePins(w, h) {
    const m = scene.camera.viewProj;
    pins.forEach((pin) => {
      const p = scene.pins[pin.dataset.spot];
      const cw = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      const x = ((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / cw) * 0.5 + 0.5;
      const y = 0.5 - ((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / cw) * 0.5;
      const px = clamp(x * w, pin.offsetWidth / 2 + 6, w - pin.offsetWidth / 2 - 6);
      const py = clamp(y * h, pin.offsetHeight + 6, h - 6);
      pin.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -100%)`;
    });
  }

  /* ---------- reserve page ---------- */
  const form = $('#booking');
  const done = $('#booked');
  const dateInput = $('#date');
  const timeInput = $('#time');
  const guestsOut = $('#guests');
  let guests = 2;

  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  dateInput.min = iso(new Date());
  dateInput.value = dateInput.min;

  const partOfDay = () => {
    const hour = Number(timeInput.value.split(':')[0]);
    return hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  };
  function setTime() {
    const h = partOfDay();
    $('.page[data-page="reserve"] .stage').dataset.hour = h;
    if (scenes.reserve) scenes.reserve.setHour(h);
  }
  function setGuests(n) {
    guests = clamp(n, 1, 8);
    guestsOut.textContent = guests;
    $('#fewer').disabled = guests === 1;
    $('#more').disabled = guests === 8;
    $('#table-label').textContent = guests === 1 ? 'A table for one' : `A table for ${guests}`;
    if (scenes.reserve) scenes.reserve.setGuests(guests);
  }
  $('#fewer').addEventListener('click', () => setGuests(guests - 1));
  $('#more').addEventListener('click', () => setGuests(guests + 1));
  timeInput.addEventListener('change', setTime);
  setups.reserve = (s) => {
    s.setGuests(guests);
    s.setHour(partOfDay());
  };
  setGuests(2);
  setTime();

  const checks = {
    name: (v) => (v.trim().length < 2 ? 'Enter your name.' : ''),
    phone: (v) => (v.replace(/\D/g, '').length < 10 ? 'Enter a phone number with at least 10 digits.' : ''),
    date: (v) => (!v ? 'Pick a date.' : v < dateInput.min ? 'Pick today or a later date.' : ''),
  };
  function check(id) {
    const input = $('#' + id);
    const message = checks[id](input.value);
    $('#' + id + '-error').textContent = message;
    input.setAttribute('aria-invalid', String(Boolean(message)));
    return !message;
  }
  Object.keys(checks).forEach((id) =>
    $('#' + id).addEventListener('input', () => {
      if ($('#' + id).getAttribute('aria-invalid') === 'true') check(id);
    }));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = Object.keys(checks).filter((id) => !check(id));
    if (bad.length) {
      $('#' + bad[0]).focus();
      return;
    }
    const [y, m, d] = dateInput.value.split('-').map(Number);
    const day = new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    const at = timeInput.options[timeInput.selectedIndex].text;
    const people = guests === 1 ? '1 guest' : `${guests} guests`;
    $('#booked-summary').textContent = `${$('#name').value.trim()}, ${people}, ${day} at ${at}.`;
    form.hidden = true;
    done.hidden = false;
    $('#booked-title').focus();
  });
  $('#again').addEventListener('click', () => {
    done.hidden = true;
    form.hidden = false;
    $('#name').focus();
  });

  /* ---------- start ---------- */
  narrow.addEventListener('change', () => {
    if (sheet.open) sheet.close();
    show(current);
  });
  show(fromHash() || 'home');
  requestAnimationFrame(loop);
  SJ.debug = { scenes, draw, get current() { return current; } };
})();
