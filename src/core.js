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
  blue: '#3D5AFE', coral: '#EA4A52', mint: '#12A673', amber: '#F2A20A',
  violet: '#7A4BD9', ink: '#1B1F3B', sky: '#2FA8F0', pink: '#F05FA6',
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
  show(node, mode) {
    if (this.cleanup) { const c = this.cleanup; this.cleanup = null; c(); }
    document.body.classList.toggle('home-mode', mode === 'home');
    $('#view').replaceChildren(node);
    window.scrollTo(0, 0);
  },
};

const ICON_SOUND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
const ICON_SOUND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 5"/><path d="M22 9l-5 5"/></svg>';
function paintSoundToggle() {
  const b = $('#soundToggle');
  const on = !Sfx.muted;
  b.setAttribute('aria-pressed', String(on));
  b.innerHTML = (on ? ICON_SOUND_ON : ICON_SOUND_OFF) + `<span>${on ? 'Sound on' : 'Sound off'}</span>`;
}

function durationFor(g) {
  if (App.battery) return g.minutes * 60;
  return App.duration === 'sprint' ? 60 : g.minutes * 60;
}
function bestKey(g) { return g.id + ':' + (App.battery || App.duration === 'full' ? 'full' : 'sprint'); }

/* ---------- Home ---------- */
function renderHome() {
  App.battery = null;
  const best = Store.get('best', {});
  const gameRow = (g) => {
    const grp = groupOf(g);
    const b = best[g.id + ':full'];
    return h('button', { class: 'game-row', type: 'button', style: { '--tint': grp.tint, '--gink': grp.ink }, onclick: () => renderIntro(g) },
      h('span', { class: 'gicon', html: g.icon }),
      h('span', { class: 'gtext' },
        h('strong', {}, g.name),
        h('span', { class: 'gdesc' }, g.blurb),
        h('span', { class: 'gfor' }, 'Practice for ' + g.practiceFor)),
      h('span', { class: 'gmeta' },
        h('span', {}, g.minutes + ' min'),
        b ? h('span', { class: 'gbest' }, 'Best ' + b) : null));
  };
  const node = h('div', { class: 'home' },
    h('section', { class: 'home-head' },
      h('div', {},
        h('h1', { class: 'brand' }, 'Cognidrome', h('span', { class: 'brand-glyphs', 'aria-hidden': 'true' }, h('i', { class: 'g1' }), h('i', { class: 'g2' }), h('i', { class: 'g3' }))),
        h('p', { class: 'lede' }, 'Ten timed brain games for practising game-based job assessments. Levels adapt to how you play, and every run is scored on speed and accuracy against the clock.')),
      h('div', { class: 'head-cta' },
        h('h2', {}, 'Mock assessment'),
        h('p', {}, 'Four random games back to back at full length, the way a real invite runs.'),
        h('button', { class: 'btn', type: 'button', onclick: startBattery }, 'Start mock assessment'))),
    h('div', { class: 'groups' },
      GROUPS.map((grp) => h('section', { class: 'group' },
        h('header', { class: 'group-head' }, h('h2', {}, grp.name), h('p', {}, grp.sub)),
        h('div', { class: 'game-list' }, GAMES.filter((g) => g.group === grp.id).map(gameRow))))),
    h('footer', { class: 'foot' },
      h('p', {}, 'Unofficial practice tool. Not affiliated with or endorsed by HireVue or any assessment provider. The games are modelled on publicly described task types; all visuals and sounds here are original.'),
      h('p', {}, 'Scores are saved in this browser only.')));
  App.show(node, 'home');
}

/* ---------- Intro ---------- */
function renderIntro(g) {
  const grp = groupOf(g);
  const hist = (Store.get('hist', {})[g.id] || []).slice(0, 5);
  const inBattery = !!App.battery;
  let seg = null;
  if (!inBattery) {
    const fullBtn = h('button', { type: 'button', 'aria-pressed': String(App.duration === 'full') }, `Full (${g.minutes} min)`);
    const sprintBtn = h('button', { type: 'button', 'aria-pressed': String(App.duration === 'sprint') }, 'Sprint (1 min)');
    const set = (d) => {
      App.duration = d; Store.set('duration', d);
      fullBtn.setAttribute('aria-pressed', String(d === 'full'));
      sprintBtn.setAttribute('aria-pressed', String(d === 'sprint'));
    };
    fullBtn.onclick = () => set('full');
    sprintBtn.onclick = () => set('sprint');
    seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Run length' }, fullBtn, sprintBtn);
  }
  const node = h('div', { class: 'intro', style: { '--tint': grp.tint, '--gink': grp.ink } },
    inBattery
      ? h('div', { class: 'battery-tag' }, `Mock assessment: game ${App.battery.idx + 1} of ${App.battery.queue.length}`)
      : h('button', { class: 'btn ghost', type: 'button', onclick: renderHome }, 'Back to all games'),
    h('div', { class: 'intro-grid' },
      h('article', { class: 'intro-main' },
        h('div', { class: 'intro-icon', html: g.icon }),
        h('h1', {}, g.name),
        h('p', { class: 'intro-tests' }, g.tests + ' Practice for ' + g.practiceFor + '.'),
        h('h3', {}, 'How it works'),
        h('ul', { class: 'rules' }, g.rules.map((r) => h('li', {}, r))),
        h('h3', {}, 'Controls'),
        h('p', {}, g.controls),
        g.tip ? [h('h3', {}, 'Strategy'), h('p', {}, g.tip)] : null),
      h('aside', { class: 'intro-side' },
        h('div', { class: 'side-card' },
          seg ? [h('h4', {}, 'Run length'), seg] : h('p', { class: 'side-note' }, `Full length: ${g.minutes} min.`),
          h('button', { class: 'btn primary big', type: 'button', onclick: () => startRun(g, 'timed') }, 'Start timed run'),
          h('button', { class: 'btn soft big', type: 'button', onclick: () => startRun(g, 'practice') }, 'Practice round (untimed)'),
          h('p', { class: 'side-note' }, `The practice round is ${g.practiceTrials} ${g.practiceUnit || 'questions'} with explanations after each answer.`)),
        hist.length ? h('div', { class: 'side-card' },
          h('h4', {}, 'Recent runs'),
          h('ul', { class: 'history' }, hist.map((r) => h('li', {},
            h('span', {}, `${r.s} pts, level ${r.l}`),
            h('span', {}, `${r.a}% ${r.m === 'sprint' ? 'sprint' : ''}`))))) : null)));
  App.show(node);
}

/* ---------- Practice complete ---------- */
function renderPracticeDone(g, S) {
  const grp = groupOf(g);
  const total = S.correct + S.wrong;
  const node = h('div', { class: 'intro', style: { '--tint': grp.tint, '--gink': grp.ink } },
    h('div', { class: 'intro-grid' },
      h('article', { class: 'intro-main' },
        h('div', { class: 'intro-icon', html: g.icon }),
        h('h1', {}, 'Practice complete'),
        h('p', { class: 'intro-tests' }, `You got ${S.correct} of ${total} right. The timed run uses the same rules, starts at level 1 and climbs as you answer correctly.`)),
      h('aside', { class: 'intro-side' },
        h('div', { class: 'side-card' },
          h('button', { class: 'btn primary big', type: 'button', onclick: () => startRun(g, 'timed') }, 'Start timed run'),
          h('button', { class: 'btn soft big', type: 'button', onclick: () => startRun(g, 'practice') }, 'Practise again'),
          h('button', { class: 'btn ghost', type: 'button', onclick: () => renderIntro(g) }, 'Back to rules')))));
  App.show(node);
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
  hist[g.id] = [{ d: Date.now(), s: S.score, a: acc, l: S.maxLevel, m: mode }].concat(hist[g.id] || []).slice(0, 10);
  Store.set('hist', hist);
  if (App.battery) App.battery.results.push({ g, score: S.score, acc, lvl: S.maxLevel });

  let advice;
  if (answered === 0) advice = ['No answers recorded', 'Have another go and answer as many as you can before the timer runs out.'];
  else if (acc < 65) advice = ['Accuracy first', 'Below about 65% accuracy the level keeps dropping, which caps your score. Slow down slightly and aim for clean answers.'];
  else if (S.maxLevel < 4) advice = ['Push the pace', 'Accuracy is solid. Answer a little faster so you see more questions and climb higher levels.'];
  else if (acc >= 85 && S.maxLevel >= 7) advice = ['Strong run', 'High accuracy at high levels is exactly what adaptive scoring rewards. Try a full-length run if this was a sprint.'];
  else advice = ['Good balance', 'You climbed levels while staying accurate. Keep the same rhythm and you should keep improving.'];

  const inBattery = !!App.battery;
  const last = inBattery && App.battery.idx >= App.battery.queue.length - 1;
  const actions = inBattery
    ? [h('button', { class: 'btn primary', type: 'button', onclick: nextBattery }, last ? 'See assessment summary' : 'Next game'),
       h('button', { class: 'btn ghost', type: 'button', onclick: renderHome }, 'Leave mock assessment')]
    : [h('button', { class: 'btn primary', type: 'button', onclick: () => startRun(g, 'timed') }, 'Play again'),
       h('button', { class: 'btn white', type: 'button', onclick: () => renderIntro(g) }, 'Rules'),
       h('button', { class: 'btn ghost', type: 'button', onclick: renderHome }, 'All games')];

  const stat = (v, label) => h('div', { class: 'stat' }, h('b', {}, v), h('span', {}, label));
  const node = h('div', {},
    inBattery ? h('div', { class: 'battery-tag' }, `Mock assessment: game ${App.battery.idx + 1} of ${App.battery.queue.length}`) : null,
    h('div', { class: 'results' },
      h('section', { class: 'res-score' },
        h('div', { class: 'res-game' }, `${g.name}, ${mode === 'sprint' ? '1 minute sprint' : fmtTime(seconds) + ' run'}`),
        h('div', {},
          h('div', { class: 'res-num' }, String(S.score)),
          h('div', { class: 'res-cap' }, 'points', isBest ? h('span', { class: 'new-best' }, 'New best') : prev ? `  (best ${prev})` : ''))),
      h('div', { class: 'res-side' },
        h('div', { class: 'stats' },
          stat(String(S.correct), 'Correct'),
          stat(String(S.wrong), 'Mistakes'),
          stat(acc + '%', 'Accuracy'),
          stat(String(S.maxLevel), 'Highest level'),
          stat(avg == null ? 'n/a' : avg.toFixed(2) + 's', 'Avg response'),
          stat(String(answered), 'Answered')),
        h('div', { class: 'advice' }, h('h4', {}, advice[0]), h('p', {}, advice[1])),
        h('div', { class: 'res-actions' }, actions))));
  App.show(node);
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
  const node = h('div', { class: 'summary' },
    h('h1', {}, 'Mock assessment complete'),
    h('p', { class: 'intro-tests' }, `Total ${total} points across ${b.results.length} games.`),
    h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Game'), h('th', {}, 'Score'), h('th', {}, 'Accuracy'), h('th', {}, 'Highest level'))),
      h('tbody', {}, b.results.map((r) => h('tr', {}, h('td', {}, r.g.name), h('td', {}, String(r.score)), h('td', {}, r.acc + '%'), h('td', {}, String(r.lvl)))))),
    h('div', { class: 'res-actions' },
      h('button', { class: 'btn primary', type: 'button', onclick: startBattery }, 'Start another mock assessment'),
      h('button', { class: 'btn ghost', type: 'button', onclick: renderHome }, 'All games')));
  App.battery = null;
  App.show(node);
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

  const cells = Array.from({ length: g.maxLevel }, () => h('i'));
  const levelCells = h('span', { class: 'lvl-cells', 'aria-hidden': 'true' }, cells);
  const levelNum = h('b', {}, '1');
  const scoreNum = h('b', {}, '0');
  const scoreStat = h('div', { class: 'hud-stat score-stat' }, h('span', { class: 'lbl' }, 'Score'), scoreNum);
  const timerFill = h('i');
  const timerText = h('span', { class: 'timer-text' }, practice ? `0/${g.practiceTrials}` : fmtTime(seconds));
  const timerRow = h('div', { class: 'timer-row' }, h('div', { class: 'timer' + (practice ? ' is-practice' : '') }, timerFill), timerText);
  const stage = h('div', { class: 'stage' });
  const msg = h('div', { class: 'msg', 'aria-live': 'polite' });
  const node = h('div', { class: 'play' },
    h('div', { class: 'hud' },
      h('button', { class: 'btn white small', type: 'button', onclick: () => finish('quit') }, 'Quit'),
      h('div', { class: 'hud-title' }, h('strong', {}, g.name), h('span', {}, practice ? 'Practice round' : 'Timed run')),
      h('div', { class: 'hud-stat lvl-stat' }, h('span', { class: 'lbl' }, 'Level'), levelNum, levelCells),
      scoreStat),
    timerRow, stage, msg);

  function paintLevel(up) {
    levelNum.textContent = String(S.level);
    cells.forEach((c, i) => c.classList.toggle('on', i < S.level));
    levelCells.classList.toggle('up', !!up);
  }
  paintLevel(false);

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
      timerText.textContent = `${Math.min(S.trials, g.practiceTrials)}/${g.practiceTrials}`;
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
      if (o.flash !== false) flash('ok');
      if (o.flash !== false) popPoints(pts);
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
      timerText.textContent = fmtTime(whole);
      if (whole <= 10 && whole > 0) { Sfx.tick(); timerRow.classList.add('low'); }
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
    if (reason === 'quit') {
      if (App.battery) { renderHome(); } else { renderIntro(g); }
      return;
    }
    if (reason === 'practice') { renderPracticeDone(g, S); return; }
    Sfx.end();
    timerFill.style.transform = 'scaleX(0)';
    timerText.textContent = '0:00';
    overlay(h('div', { class: 'done-text' }, "Time's up"));
    setTimeout(() => { if ($('#view').contains(node)) renderResults(g, S, seconds); }, 1400);
  }

  App.show(node);
  App.cleanup = () => finish('silent');
  document.addEventListener('keydown', onKey);
  stage.focus && stage.focus();

  if (practice) {
    say('Practice round: take your time and read the feedback after each answer.');
    setTimeout(begin, 200);
  } else {
    // 3-2-1 countdown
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
  paintSoundToggle();
  $('#soundToggle').addEventListener('click', () => { Sfx.setMuted(!Sfx.muted); paintSoundToggle(); if (!Sfx.muted) { Sfx.unlock(); Sfx.select(); } });
  $('#homeLink').addEventListener('click', () => renderHome());
  renderHome();
}
