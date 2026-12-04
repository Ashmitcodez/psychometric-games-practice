'use strict';

/* =========================================================
   Helpers
   ========================================================= */
const $ = (sel, root = document) => root.querySelector(sel);

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) {
        if (sk.startsWith('--')) e.style.setProperty(sk, sv); else e.style[sk] = sv;
      }
    } else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return e;
}

const R = {
  int: (a, b) => a + Math.floor(Math.random() * (b - a + 1)),
  pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
  chance: (p) => Math.random() < p,
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },
  sample: (arr, n) => R.shuffle(arr).slice(0, n),
};

const Store = {
  get(k, d) {
    try { const v = localStorage.getItem('cognidrome:' + k); return v == null ? d : JSON.parse(v); }
    catch (e) { return d; }
  },
  set(k, v) {
    try { localStorage.setItem('cognidrome:' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ }
  },
};

function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function restartBar(el, ms) {
  const i = el.firstElementChild;
  i.style.transition = 'none';
  i.style.transform = 'scaleX(1)';
  void i.offsetWidth;
  i.style.transition = `transform ${ms}ms linear`;
  i.style.transform = 'scaleX(0)';
}
function freezeBar(el) {
  const i = el.firstElementChild;
  const t = getComputedStyle(i).transform;
  i.style.transition = 'none';
  i.style.transform = t === 'none' ? 'scaleX(1)' : t;
}

const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* =========================================================
   Sound: everything is synthesised with the Web Audio API
   ========================================================= */
const Sfx = (() => {
  let ac = null, master = null;
  let muted = Store.get('muted', false);
  function ctx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.55;
      master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(freq, dur, o = {}) {
    if (muted) return;
    const c = ctx(); if (!c) return;
    const t0 = c.currentTime + (o.at || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide, t0 + dur);
    const vol = o.vol || 0.25;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = osc;
    if (o.filter) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = o.filter;
      osc.connect(f); node = f;
    }
    node.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  }
  function noise(dur, o = {}) {
    if (muted) return;
    const c = ctx(); if (!c) return;
    const t0 = c.currentTime + (o.at || 0);
    const len = Math.ceil(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = o.freq || 1500; f.Q.value = o.q || 0.9;
    const g = c.createGain(); g.gain.value = o.vol || 0.12;
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t0);
  }
  // C major pentatonic across a few octaves, used for the lights game
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0, 2349.32, 2637.02, 3135.96, 3520.0, 4186.01];
  return {
    unlock: () => ctx(),
    get muted() { return muted; },
    setMuted(m) { muted = m; Store.set('muted', m); },
    tap: () => tone(640, 0.05, { type: 'triangle', vol: 0.16 }),
    select: () => tone(880, 0.07, { vol: 0.18 }),
    deselect: () => tone(560, 0.07, { vol: 0.14 }),
    correct: () => { tone(659.25, 0.12, { vol: 0.22 }); tone(987.77, 0.24, { vol: 0.22, at: 0.075 }); },
    wrong: () => tone(210, 0.26, { type: 'sawtooth', vol: 0.11, glide: 140, filter: 850 }),
    levelUp: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.13, { type: 'triangle', vol: 0.16, at: i * 0.06 })),
    levelDown: () => [440, 349.23].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.14, at: i * 0.09 })),
    tick: () => tone(1480, 0.03, { type: 'square', vol: 0.05, filter: 3200 }),
    count: () => tone(523.25, 0.16, { vol: 0.24 }),
    go: () => { tone(1046.5, 0.32, { vol: 0.24 }); tone(1567.98, 0.32, { vol: 0.1 }); },
    end: () => [783.99, 659.25, 523.25, 392.0].forEach((f, i) => tone(f, 0.26, { type: 'triangle', vol: 0.16, at: i * 0.12 })),
    note: (i) => tone(SCALE[i % SCALE.length], 0.34, { vol: 0.2 }),
    blip: () => tone(760, 0.07, { vol: 0.13 }),
    slide: () => noise(0.08, { vol: 0.1, freq: 1300 }),
    place: () => tone(1318.51, 0.09, { type: 'triangle', vol: 0.12 }),
    reveal: () => noise(0.3, { vol: 0.06, freq: 2600, q: 0.5 }),
  };
})();

/* =========================================================
   Shapes (SVG, 100x100 viewBox)
   ========================================================= */
const C = {
  blue: '#3333B2', coral: '#C21E2B', mint: '#1C7A35', amber: '#E09200',
  violet: '#7B3FA0', ink: '#191959', sky: '#2E86C1', pink: '#D3548F',
};
function polyPts(n, r, rot) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = (rot + 360 * i / n) * Math.PI / 180;
    p.push((50 + r * Math.cos(a)).toFixed(2) + ',' + (50 + r * Math.sin(a)).toFixed(2));
  }
  return `<polygon points="${p.join(' ')}"/>`;
}
function starPts(n, r1, r2, rot) {
  const p = [];
  for (let i = 0; i < 2 * n; i++) {
    const r = i % 2 ? r2 : r1;
    const a = (rot + 180 * i / n) * Math.PI / 180;
    p.push((50 + r * Math.cos(a)).toFixed(2) + ',' + (50 + r * Math.sin(a)).toFixed(2));
  }
  return `<polygon points="${p.join(' ')}"/>`;
}
const SHAPES = {
  circle: '<circle cx="50" cy="50" r="41"/>',
  square: '<rect x="12" y="12" width="76" height="76" rx="9"/>',
  triangle: '<path d="M50 9 L93 87 L7 87 Z"/>',
  diamond: '<path d="M50 5 L95 50 L50 95 L5 50 Z"/>',
  pentagon: polyPts(5, 45, -90),
  hexagon: polyPts(6, 45, 0),
  star: starPts(5, 47, 20, -90),
  cross: '<path d="M36 8 H64 V36 H92 V64 H64 V92 H36 V64 H8 V36 H36 Z"/>',
  ring: '<path fill-rule="evenodd" d="M50 8 A42 42 0 1 1 49.99 8 Z M50 29 A21 21 0 1 0 50.01 29 Z"/>',
  star4: starPts(4, 47, 17, -90),
};
let _uid = 0;
function shapeSVG(type, color, o = {}) {
  const body = SHAPES[type];
  let inner;
  if (o.color2) {
    const id = 'cg' + (++_uid);
    const clip = o.split === 'h'
      ? '<rect x="0" y="0" width="100" height="50"/>'
      : '<rect x="0" y="0" width="50" height="100"/>';
    inner = `<defs><clipPath id="${id}">${clip}</clipPath></defs><g fill="${o.color2}">${body}</g><g fill="${color}" clip-path="url(#${id})">${body}</g>`;
  } else {
    inner = `<g fill="${color}">${body}</g>`;
  }
  return `<svg viewBox="0 0 100 100" class="shape" aria-hidden="true">${inner}</svg>`;
}

/* =========================================================
   Game registry
   ========================================================= */
const GAMES = [];
const GROUPS = [
  { id: 'numbers', name: 'Numbers and memory', sub: 'Mental maths, working memory and recall.', tint: 'var(--blue-soft)', ink: 'var(--blue)' },
  { id: 'spatial', name: 'Spatial and visual', sub: 'Planning, rotation, matching and visual search.', tint: 'var(--violet-soft)', ink: 'var(--violet)' },
  { id: 'people', name: 'Attention and emotion', sub: 'Impulse control and reading faces.', tint: 'var(--mint-soft)', ink: 'var(--mint)' },
];
function registerGame(def) {
  GAMES.push(Object.assign({ maxLevel: 12, practiceTrials: 5, minutes: 3 }, def));
}
const groupOf = (g) => GROUPS.find((x) => x.id === g.group);

/* =========================================================
   App shell
   ========================================================= */
const App = {
  cleanup: null,
  battery: null,
  duration: Store.get('duration', 'full'),
  current: '',
  show(node, name) {
    if (this.cleanup) { const c = this.cleanup; this.cleanup = null; c(); }
    this.current = name || '';
    $('#view').replaceChildren(node);
    window.scrollTo(0, 0);
  },
};


function durationFor(g) {
  if (App.battery) return g.minutes * 60;
  return App.duration === 'sprint' ? 60 : g.minutes * 60;
}
function bestKey(g) { return g.id + ':' + (App.battery || App.duration === 'full' ? 'full' : 'sprint'); }
function leaveBattery(fn) { App.battery = null; fn(); }

/* ---------- slide building blocks ---------- */
function soundButton() {
  const b = h('button', { class: 'hl-tool', type: 'button' });
  const paint = () => { b.textContent = Sfx.muted ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', String(!Sfx.muted)); };
  b.addEventListener('click', () => { Sfx.setMuted(!Sfx.muted); paint(); if (!Sfx.muted) { Sfx.unlock(); Sfx.select(); } });
  paint();
  return b;
}
function headline(activeId, locked) {
  const tab = locked ? '-1' : null;
  return h('nav', { class: 'headline' + (locked ? ' locked' : ''), 'aria-label': 'Site' },
    h('div', { class: 'wrap' },
      h('div', { class: 'hl-left' },
        h('button', { class: 'hl-brand hl-tool nav', type: 'button', tabindex: tab, onclick: () => renderHome() }, 'Cognidrome'),
        h('div', { class: 'hl-sections' }, GROUPS.map((grp) => {
          const games = GAMES.filter((g) => g.group === grp.id);
          const active = games.some((g) => g.id === activeId);
          return h('div', { class: 'hl-sec' + (active ? ' active' : '') },
            h('button', { class: 'hl-name', type: 'button', tabindex: tab, onclick: () => leaveBattery(() => renderIntro(games[0])) }, grp.name),
            h('div', { class: 'hl-dots' }, games.map((g) => h('button', {
              class: 'hl-dot' + (g.id === activeId ? ' on' : ''), type: 'button', title: g.name, 'aria-label': g.name, tabindex: tab,
              onclick: () => leaveBattery(() => renderIntro(g)),
            }))));
        }))),
      h('div', { class: 'hl-tools' },
        h('button', { class: 'hl-tool nav', type: 'button', tabindex: tab, onclick: () => renderHome('games') }, 'All games'),
        accountButton(locked),
        soundButton())));
}
function frametitle(title, sub, right) {
  return h('header', { class: 'frametitle' },
    h('div', { class: 'wrap' },
      h('div', {}, h('h1', {}, title), sub ? h('p', { class: 'ft-sub' }, sub) : null),
      right || null));
}
function footline() {
  return h('footer', { class: 'footline' },
    h('div', { class: 'fl-a' }, 'Cognidrome'),
    h('div', { class: 'fl-b' }, 'Unofficial practice tool. Not affiliated with HireVue or any assessment provider.'),
    h('div', { class: 'fl-c' }, 'Scores stay in this browser'));
}
function page(o) {
  return h('div', { class: 'page' + (o.cls ? ' ' + o.cls : '') },
    headline(o.active, o.locked),
    o.hero || null,
    o.title ? frametitle(o.title, o.sub, o.right) : null,
    o.progress || null,
    h('main', { class: 'frame-body' }, h('div', { class: 'wrap' }, o.body)),
    footline());
}
const slide = page;
function block(title, kind, ...body) {
  return h('div', { class: 'block' + (kind ? ' ' + kind : '') },
    h('div', { class: 'block-title' }, title),
    h('div', { class: 'block-body' }, body));
}
function itemize(items) { return h('ul', { class: 'itemize' }, items.map((i) => h('li', {}, i))); }
function booktabs(head, rows, numCols = []) {
  const cls = (i) => (numCols.includes(i) ? 'num' : null);
  return h('table', { class: 'booktabs' },
    h('thead', {}, h('tr', {}, head.map((t, i) => h('th', { class: cls(i) }, t)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => h('td', { class: cls(i) }, String(c)))))));
}

/* ---------- Home ---------- */
function renderHome(scrollTo) {
  App.battery = null;
  const local = Store.get('best', {});
  const best = {};
  GAMES.forEach((g) => { const k = g.id + ':full'; const v = Math.max(local[k] || 0, Cloud.best(k)); if (v) best[k] = v; });
  const totalMin = GAMES.reduce((a, g) => a + g.minutes, 0);
  const hero = h('section', { class: 'hero' },
    h('div', { class: 'wrap' },
      h('div', {},
        h('h1', {}, 'Cognidrome'),
        h('p', { class: 'hero-sub' }, 'Timed practice for game-based job assessments, with levels that adapt to how you play.'),
        Cloud.user ? h('p', { class: 'hero-hello' }, `Signed in as ${Cloud.displayName()}. Your timed runs save to your profile.`) : null,
        h('div', { class: 'hero-actions' },
          h('button', { class: 'btn on-dark', type: 'button', onclick: startBattery }, 'Start mock assessment'),
          h('button', { class: 'btn line', type: 'button', onclick: () => $('#games').scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' }) }, 'Browse the games'))),
      h('div', { class: 'hero-facts' },
        h('div', {}, h('span', {}, 'Games'), h('b', {}, String(GAMES.length))),
        h('div', {}, h('span', {}, 'Levels per game'), h('b', {}, '12')),
        h('div', {}, h('span', {}, 'Full set, back to back'), h('b', {}, `${totalMin} min`)),
        h('div', {}, h('span', {}, 'Mock assessment'), h('b', {}, '4 games')))));
  const toc = h('ol', { class: 'toc' }, GROUPS.map((grp, gi) => h('li', {},
    h('div', { class: 'toc-head' }, h('span', { class: 'toc-num' }, String(gi + 1)), h('h2', {}, grp.name), h('span', { class: 'toc-desc' }, grp.sub)),
    h('div', { class: 'toc-table' },
      h('div', { class: 'toc-row toc-th', 'aria-hidden': 'true' }, h('span'), h('span', {}, 'Game'), h('span', { class: 'toc-blurb' }, 'What you do'), h('span', { class: 'toc-for' }, 'Practice for'), h('span', { class: 'num' }, 'Length'), h('span', { class: 'num' }, 'Best')),
      GAMES.filter((g) => g.group === grp.id).map((g) => h('button', { class: 'toc-row', type: 'button', onclick: () => renderIntro(g) },
        h('span', { class: 'tri', 'aria-hidden': 'true' }),
        h('span', { class: 'toc-name', 'data-for': 'Practice for ' + g.practiceFor }, g.name),
        h('span', { class: 'toc-blurb' }, g.blurb),
        h('span', { class: 'toc-for' }, g.practiceFor),
        h('span', { class: 'num' }, g.minutes + ' min'),
        h('span', { class: 'num' }, best[g.id + ':full'] ? String(best[g.id + ':full']) : '')))))));
  const how = h('div', { class: 'trio' },
    block('Practice round', '', h('p', {}, 'Untimed questions with an explanation after every answer. Use it to learn the rules and controls of a game before the clock matters.')),
    block('Timed run', '', h('p', {}, 'The full game length, or a one minute sprint. Right answers move you up a level and score more; mistakes move you down.')),
    block('Mock assessment', 'example', h('p', {}, 'Four random games back to back at full length, then a summary table, the way a real invite runs.')));
  const body = [
    h('section', { class: 'section', id: 'games' },
      h('div', { class: 'section-head' }, h('h2', {}, 'The games'), h('p', {}, 'Choose a game to read its rules, practise, or start a timed run.')),
      toc),
    h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, 'How practice works'), h('p', {}, 'Three ways to play every game.')),
      how),
  ];
  App.show(page({ hero, body }), 'home');
  if (scrollTo === 'games') $('#games').scrollIntoView();
}

/* ---------- Game page ---------- */
function renderIntro(g) {
  const hist = (Store.get('hist', {})[g.id] || []).slice(0, 5);
  const b = App.battery;
  let runBlock;
  const startBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => startRun(g, 'timed') }, 'Start timed run');
  const practiceBtn = h('button', { class: 'btn outline', type: 'button', onclick: () => startRun(g, 'practice') }, 'Practice round (untimed)');
  const practiceNote = h('p', { class: 'small' }, `The practice round is ${g.practiceTrials} ${g.practiceUnit || 'questions'} with an explanation after each answer.`);
  if (b) {
    runBlock = block('Mock assessment', 'alert',
      h('p', {}, `Game ${b.idx + 1} of ${b.queue.length}, played at full length (${g.minutes} min).`),
      h('div', { class: 'stack' }, startBtn, practiceBtn), practiceNote);
  } else {
    const fullBtn = h('button', { type: 'button', 'aria-pressed': String(App.duration === 'full') }, `Full, ${g.minutes} min`);
    const sprintBtn = h('button', { type: 'button', 'aria-pressed': String(App.duration === 'sprint') }, 'Sprint, 1 min');
    const set = (d) => {
      App.duration = d; Store.set('duration', d);
      fullBtn.setAttribute('aria-pressed', String(d === 'full'));
      sprintBtn.setAttribute('aria-pressed', String(d === 'sprint'));
    };
    fullBtn.onclick = () => set('full');
    sprintBtn.onclick = () => set('sprint');
    runBlock = block('Run length', '',
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Run length' }, fullBtn, sprintBtn),
      h('div', { class: 'stack' }, startBtn, practiceBtn), practiceNote);
  }
  const left = h('div', {},
    block('How it works', '', itemize(g.rules)),
    block('Controls', '', h('p', {}, g.controls)),
    g.tip ? block('Strategy', 'example', h('p', {}, g.tip)) : null);
  const right = h('div', {},
    runBlock,
    hist.length ? block('Recent runs', '', booktabs(['Score', 'Accuracy', 'Level', 'Length'], hist.map((r) => [r.s, r.a + '%', r.l, r.m === 'sprint' ? 'Sprint' : 'Full']), [0, 1, 2])) : null,
    b ? null : h('button', { class: 'btn link', type: 'button', onclick: renderHome }, 'Back to the outline'));
  App.show(slide({
    active: g.id, title: g.name, sub: g.tests + ' Practice for ' + g.practiceFor + '.', center: g.name,
    body: h('div', { class: 'columns' }, left, right),
  }), 'intro');
}

/* ---------- Practice complete ---------- */
function renderPracticeDone(g, S) {
  const total = S.correct + S.wrong;
  App.show(slide({
    active: g.id, title: 'Practice complete', sub: g.name, center: g.name,
    body: h('div', { class: 'columns' },
      block('Summary', 'example',
        h('p', {}, `You got ${S.correct} of ${total} right.`),
        h('p', {}, 'The timed run uses the same rules. It starts at level 1 and climbs as you answer correctly, so accuracy early on pays off later.')),
      h('div', { class: 'stack' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => startRun(g, 'timed') }, 'Start timed run'),
        h('button', { class: 'btn outline', type: 'button', onclick: () => startRun(g, 'practice') }, 'Practise again'),
        h('button', { class: 'btn link', type: 'button', onclick: () => renderIntro(g) }, 'Back to the rules'))),
  }));
}

/* ---------- Results ---------- */
function renderResults(g, S, seconds) {
  const answered = S.correct + S.wrong;
  const acc = answered ? Math.round(100 * S.correct / answered) : 0;
  const avg = S.rts.length ? (S.rts.reduce((a, b) => a + b, 0) / S.rts.length / 1000) : null;
  const mode = (App.battery || App.duration === 'full') ? 'full' : 'sprint';
  const best = Store.get('best', {});
  const key = bestKey(g);
  const prev = best[key] || 0;
  const isBest = S.score > 0 && S.score > prev;
  if (isBest) { best[key] = S.score; Store.set('best', best); }
  const hist = Store.get('hist', {});
  hist[g.id] = [{ d: Date.now(), s: S.score, a: acc, l: S.maxLevel, m: mode, c: Cloud.user ? 1 : 0 }].concat(hist[g.id] || []).slice(0, 10);
  Store.set('hist', hist);
  let cloudLine;
  if (Cloud.user) {
    cloudLine = h('p', { class: 'cloud-line' }, 'Saving to your profile...');
    Cloud.saveRun({ game: g.id, mode, score: S.score, acc, lvl: S.maxLevel, correct: S.correct, wrong: S.wrong, avgRt: avg == null ? null : Math.round(avg * 1000) / 1000, secs: seconds })
      .then((r) => { cloudLine.textContent = r.newBest ? 'Saved to your profile. New best for your account.' : 'Saved to your profile.'; cloudLine.classList.add('ok'); })
      .catch((err) => { cloudLine.textContent = "Couldn't save to your profile: " + friendlyError(err); cloudLine.classList.add('bad'); });
  } else {
    cloudLine = h('p', { class: 'cloud-line' }, h('button', { class: 'btn link', type: 'button', onclick: () => renderAuth('signin') }, 'Sign in or create an account'), ' to save runs and track your progress over time.');
  }
  if (App.battery) App.battery.results.push({ g, score: S.score, acc, lvl: S.maxLevel });

  let advice;
  if (answered === 0) advice = ['No answers recorded', 'Have another go and answer as many as you can before the timer runs out.', 'alert'];
  else if (acc < 65) advice = ['Accuracy first', 'Below about 65% accuracy the level keeps dropping, which caps your score. Slow down slightly and aim for clean answers.', 'alert'];
  else if (S.maxLevel < 4) advice = ['Push the pace', 'Accuracy is solid. Answer a little faster so you see more questions and climb higher levels.', ''];
  else if (acc >= 85 && S.maxLevel >= 7) advice = ['Strong run', 'High accuracy at high levels is exactly what adaptive scoring rewards. Try a full-length run if this was a sprint.', 'example'];
  else advice = ['Good balance', 'You climbed levels while staying accurate. Keep the same rhythm and you should keep improving.', 'example'];

  const b = App.battery;
  const last = b && b.idx >= b.queue.length - 1;
  const actions = b
    ? [h('button', { class: 'btn primary', type: 'button', onclick: nextBattery }, last ? 'See assessment summary' : 'Next game'),
       h('button', { class: 'btn link', type: 'button', onclick: renderHome }, 'Leave mock assessment')]
    : [h('button', { class: 'btn primary', type: 'button', onclick: () => startRun(g, 'timed') }, 'Play again'),
       h('button', { class: 'btn outline', type: 'button', onclick: () => renderIntro(g) }, 'Rules and practice'),
       h('button', { class: 'btn link', type: 'button', onclick: renderHome }, 'Back to the outline')];
  const runName = mode === 'sprint' ? '1 minute sprint' : `${fmtTime(seconds)} run`;
  App.show(slide({
    active: g.id, title: 'Results', center: g.name,
    sub: b ? `${g.name}, mock assessment game ${b.idx + 1} of ${b.queue.length}` : `${g.name}, ${runName}`,
    body: [
      h('div', { class: 'columns' },
        block('Score', '',
          h('div', { class: 'res-num' }, String(S.score)),
          h('p', { class: 'res-cap' }, 'points', isBest ? h('span', { class: 'tag' }, 'New best') : (prev ? `, best so far ${prev}` : '')),
          cloudLine),
        booktabs(['Measure', 'Value'], [
          ['Correct', S.correct], ['Mistakes', S.wrong], ['Accuracy', acc + '%'],
          ['Highest level', `${S.maxLevel} of ${g.maxLevel}`], ['Average response', avg == null ? 'n/a' : avg.toFixed(2) + ' s'], ['Answered', answered],
        ], [1])),
      block(advice[0], advice[2], h('p', {}, advice[1])),
      h('div', { class: 'actions' }, actions),
    ],
  }));
}

/* ---------- Mock assessment (battery) ---------- */
function startBattery() {
  Sfx.unlock();
  App.battery = { queue: R.sample(GAMES, 4), idx: 0, results: [] };
  renderIntro(App.battery.queue[0]);
}
function nextBattery() {
  const b = App.battery;
  if (!b) return renderHome();
  b.idx++;
  if (b.idx < b.queue.length) return renderIntro(b.queue[b.idx]);
  const total = b.results.reduce((a, r) => a + r.score, 0);
  App.battery = null;
  App.show(slide({
    title: 'Mock assessment summary', sub: `${total} points across ${b.results.length} games`, center: 'Mock assessment',
    body: [
      booktabs(['Game', 'Score', 'Accuracy', 'Highest level'], b.results.map((r) => [r.g.name, r.score, r.acc + '%', r.lvl]).concat([['Total', total, '', '']]), [1, 2, 3]),
      h('div', { class: 'actions', style: { marginTop: '22px' } },
        h('button', { class: 'btn primary', type: 'button', onclick: startBattery }, 'Start another mock assessment'),
        h('button', { class: 'btn link', type: 'button', onclick: renderHome }, 'Back to the outline')),
    ],
  }));
}

/* =========================================================
   Game runner
   ========================================================= */
function startRun(g, mode) {
  Sfx.unlock();
  const practice = mode === 'practice';
  const seconds = durationFor(g);
  const S = { level: 1, maxLevel: 1, score: 0, correct: 0, wrong: 0, rts: [], trials: 0, ended: false, finishing: false, started: false };
  const timers = new Set();
  let inst = null, raf = 0, t0 = 0, lastWhole = -1;

  const levelNum = h('b', {}, '1');
  const scoreNum = h('b', {}, '0');
  const timeNum = h('b', {}, practice ? `0/${g.practiceTrials}` : fmtTime(seconds));
  const levelStat = h('div', { class: 'fts' }, h('span', {}, 'Level'), h('div', {}, levelNum, h('small', {}, ` / ${g.maxLevel}`)));
  const scoreStat = h('div', { class: 'fts' }, h('span', {}, 'Score'), scoreNum);
  const timeStat = h('div', { class: 'fts' }, h('span', {}, practice ? 'Practice' : 'Time left'), timeNum);
  const right = h('div', { class: 'ft-stats' }, levelStat, scoreStat, timeStat,
    h('button', { class: 'btn line', type: 'button', onclick: () => finish('quit') }, 'Quit'));
  const timerFill = h('i');
  const progress = h('div', { class: 'progress' + (practice ? ' practice' : '') }, timerFill);
  const stage = h('div', { class: 'stage' });
  const msg = h('div', { class: 'msg', 'aria-live': 'polite' });
  const b = App.battery;
  const node = slide({
    cls: 'play-page', active: g.id, locked: true, title: g.name, center: g.name,
    sub: practice ? 'Practice round' : (b ? `Mock assessment, game ${b.idx + 1} of ${b.queue.length}` : 'Timed run'),
    right, progress, body: [stage, msg],
  });

  let bumpTimer = 0;
  function paintLevel(up) {
    levelNum.textContent = String(S.level);
    if (up) {
      levelStat.classList.remove('up'); void levelStat.offsetWidth; levelStat.classList.add('up');
      clearTimeout(bumpTimer); bumpTimer = setTimeout(() => levelStat.classList.remove('up'), 400);
    }
  }
  let flashTimer = 0;
  function flash(kind) {
    stage.classList.remove('ok', 'bad');
    void stage.offsetWidth;
    stage.classList.add(kind);
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => stage.classList.remove('ok', 'bad'), 380);
  }
  function popPoints(p) {
    if (!p) return;
    const e = h('span', { class: 'points-pop' }, '+' + p);
    scoreStat.append(e);
    setTimeout(() => e.remove(), 800);
  }
  function say(text, tone) {
    msg.textContent = text || '';
    msg.className = 'msg' + (tone ? ' ' + tone : '');
  }
  function countTrial() {
    S.trials++;
    if (practice) {
      timeNum.textContent = `${Math.min(S.trials, g.practiceTrials)}/${g.practiceTrials}`;
      timerFill.style.transform = `scaleX(${Math.max(0, 1 - S.trials / g.practiceTrials)})`;
      if (S.trials >= g.practiceTrials && !S.finishing) {
        S.finishing = true;
        setTimeout(() => finish('practice'), 1700);
      }
    }
  }

  const ctx = {
    stage, practice, game: g,
    get level() { return S.level; },
    get ended() { return S.ended || S.finishing; },
    get timeLeft() { return practice ? Infinity : Math.max(0, seconds - (performance.now() - t0) / 1000); },
    setLevel(l, o = {}) {
      const nl = Math.max(1, Math.min(g.maxLevel, l));
      if (nl === S.level) return;
      const up = nl > S.level;
      S.level = nl;
      S.maxLevel = Math.max(S.maxLevel, nl);
      paintLevel(up);
      if (o.sound) (up ? Sfx.levelUp : Sfx.levelDown)();
    },
    after(ms, fn) {
      const id = setTimeout(() => { timers.delete(id); if (!S.ended && !S.finishing) fn(); }, ms);
      timers.add(id);
      return id;
    },
    clear(id) { clearTimeout(id); timers.delete(id); },
    correct(o = {}) {
      if (S.ended || S.finishing) return;
      S.correct++;
      const pts = o.points != null ? o.points : 10 * S.level;
      S.score += pts;
      scoreNum.textContent = String(S.score);
      if (o.rt != null) S.rts.push(o.rt);
      if (o.sound !== false) Sfx.correct();
      if (o.flash !== false) { flash('ok'); popPoints(pts); }
      if (practice) say(o.note || 'Correct.', 'ok'); else say('');
      ctx.setLevel(S.level + (o.levelDelta != null ? o.levelDelta : 1));
      countTrial();
    },
    wrong(o = {}) {
      if (S.ended || S.finishing) return;
      S.wrong++;
      if (o.rt != null) S.rts.push(o.rt);
      if (o.sound !== false) Sfx.wrong();
      flash('bad');
      if (practice) say(o.note || 'Not quite.', 'bad'); else say('');
      ctx.setLevel(S.level + (o.levelDelta != null ? o.levelDelta : -1));
      countTrial();
    },
    say,
  };

  function overlay(content) {
    const o = h('div', { class: 'overlay' }, content);
    stage.append(o);
    return o;
  }
  function onKey(e) {
    if (!S.started || S.ended || S.finishing || !inst || !inst.onKey) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    inst.onKey(e);
  }
  function loop() {
    if (S.ended) return;
    const left = Math.max(0, seconds - (performance.now() - t0) / 1000);
    timerFill.style.transform = `scaleX(${left / seconds})`;
    const whole = Math.ceil(left);
    if (whole !== lastWhole) {
      lastWhole = whole;
      timeNum.textContent = fmtTime(whole);
      if (whole <= 10 && whole > 0) { Sfx.tick(); progress.classList.add('low'); timeStat.classList.add('low'); }
    }
    if (left <= 0) { finish('time'); return; }
    raf = requestAnimationFrame(loop);
  }
  function begin() {
    if (S.ended) return;
    S.started = true;
    try { inst = g.create(ctx); } catch (err) { console.error(err); }
    if (!practice) { t0 = performance.now(); raf = requestAnimationFrame(loop); }
    try { inst && inst.start && inst.start(); } catch (err) { console.error(err); }
  }
  function finish(reason) {
    if (S.ended) return;
    S.ended = true;
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout); timers.clear();
    document.removeEventListener('keydown', onKey);
    try { inst && inst.destroy && inst.destroy(); } catch (err) { console.error(err); }
    if (reason === 'silent') return;
    if (reason === 'quit') { if (App.battery) renderHome(); else renderIntro(g); return; }
    if (reason === 'practice') { renderPracticeDone(g, S); return; }
    Sfx.end();
    timerFill.style.transform = 'scaleX(0)';
    timeNum.textContent = '0:00';
    overlay(h('div', { class: 'done-text' }, "Time's up"));
    setTimeout(() => { if ($('#view').contains(node)) renderResults(g, S, seconds); }, 1400);
  }

  App.show(node, 'play');
  App.cleanup = () => finish('silent');
  document.addEventListener('keydown', onKey);

  if (practice) {
    say('Practice round: take your time and read the feedback after each answer.');
    setTimeout(begin, 200);
  } else {
    let n = 3;
    const ov = overlay(h('div', { class: 'big-count' }, '3'));
    Sfx.count();
    const step = () => {
      if (S.ended) return;
      n--;
      if (n > 0) {
        ov.replaceChildren(h('div', { class: 'big-count' }, String(n)));
        Sfx.count();
        setTimeout(step, 750);
      } else {
        ov.replaceChildren(h('div', { class: 'big-count' }, 'Go'));
        Sfx.go();
        setTimeout(() => { ov.remove(); begin(); }, 450);
      }
    };
    setTimeout(step, 750);
  }
}

/* =========================================================
   Boot
   ========================================================= */
function boot() {
  renderHome();
  Cloud.subscribe(() => {
    paintAccountButtons();
    if (App.current === 'home') renderHome();
    else if (App.current === 'auth' && Cloud.user) renderProfile();
    else if (App.current === 'profile') {
      if (!Cloud.user) renderHome();
      else { const t = document.querySelector('.frametitle h1'); if (t) t.textContent = Cloud.displayName(); }
    }
  });
  Cloud.start();
}
