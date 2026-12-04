/* =========================================================
   Number Forge: pick numbers that hit a target
   ========================================================= */
registerGame({
  id: 'forge', group: 'numbers', name: 'Number Forge', practiceFor: 'Numerosity', minutes: 3, practiceTrials: 5,
  blurb: 'Pick the numbers that make the target.',
  tests: 'Mental arithmetic and quick estimation under time pressure.',
  rules: [
    'A target number and an operation appear at the top, for example 24 using ×.',
    'Tap the numbers that produce the target with that operation. Most puzzles need two numbers; higher levels can need three.',
    'For − and ÷ the bigger number always goes first, so the order you tap in does not matter.',
    'Each puzzle has 15 seconds. Right answers move you up a level with harder numbers and new operations; misses and timeouts move you down.',
  ],
  controls: 'Click or tap a number to select it, and tap it again to unselect. The answer is checked as soon as you have picked enough numbers.',
  tip: 'Estimate before you calculate. For × and ÷ the last digit of the target rules most bubbles out instantly, and for + start from the biggest number that still fits.',
  icon: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="11" cy="12" r="7" fill="currentColor" opacity=".3"/><circle cx="29" cy="12" r="7" fill="currentColor"/><circle cx="11" cy="29" r="7" fill="currentColor"/><circle cx="29" cy="29" r="7" fill="currentColor" opacity=".3"/></svg>',
  create(ctx) {
    const SYM = { add: '+', sub: '−', mul: '×', div: '÷' };
    const LEVELS = [null,
      { ops: ['add'], k: 2, n: 6, max: 20 },
      { ops: ['sub'], k: 2, n: 6, max: 30 },
      { ops: ['mul'], k: 2, n: 6, max: 9 },
      { ops: ['div'], k: 2, n: 6, max: 9 },
      { ops: ['add', 'sub'], k: 2, n: 9, max: 60 },
      { ops: ['mul', 'div'], k: 2, n: 9, max: 12 },
      { ops: ['add'], k: 3, n: 9, max: 40 },
      { ops: ['add', 'sub', 'mul', 'div'], k: 2, n: 9, max: 15 },
      { ops: ['mul'], k: 3, n: 9, max: 7 },
      { ops: ['add', 'sub'], k: 2, n: 12, max: 250 },
      { ops: ['mul', 'div'], k: 2, n: 12, max: 25 },
      { ops: ['add', 'mul'], k: 3, n: 12, max: 60 },
    ];
    function evaluate(op, v) {
      const s = v.slice().sort((a, b) => b - a);
      if (op === 'add') return v.reduce((a, b) => a + b, 0);
      if (op === 'mul') return v.reduce((a, b) => a * b, 1);
      if (op === 'sub') return s[0] - s[1];
      return s[1] && s[0] % s[1] === 0 ? s[0] / s[1] : NaN;
    }
    function make(level) {
      const sp = LEVELS[Math.min(level, LEVELS.length - 1)];
      const op = R.pick(sp.ops);
      const k = sp.k;
      let sol, target, hi = sp.max;
      if (op === 'add') {
        sol = Array.from({ length: k }, () => R.int(1, hi));
        target = sol.reduce((a, b) => a + b, 0);
      } else if (op === 'sub') {
        const a = R.int(Math.max(3, Math.ceil(hi / 3)), hi), b = R.int(1, a - 1);
        sol = [a, b]; target = a - b;
      } else if (op === 'mul') {
        hi = k === 3 ? Math.min(hi, 9) : hi;
        sol = Array.from({ length: k }, () => R.int(2, hi));
        target = sol.reduce((a, b) => a * b, 1);
      } else {
        const b = R.int(2, hi), q = R.int(2, hi);
        sol = [b * q, b]; target = q;
      }
      const nums = sol.slice();
      const seen = new Set(nums);
      let guard = 0;
      while (nums.length < sp.n && guard++ < 400) {
        let v;
        if (op === 'div') v = R.chance(0.5) ? R.int(2, hi) * R.int(2, hi) : R.int(2, hi);
        else if (op === 'mul') v = R.int(2, hi);
        else v = R.int(1, sp.max);
        if (seen.has(v) && guard < 200) continue;
        seen.add(v); nums.push(v);
      }
      const solution = (op === 'sub' || op === 'div') ? `${sol[0]} ${SYM[op]} ${sol[1]}` : sol.join(` ${SYM[op]} `);
      return { op, k, target, nums: R.shuffle(nums), solution: `${solution} = ${target}` };
    }

    const wrap = h('div', { class: 'forge' });
    const tgt = h('div', { class: 'forge-target' });
    const mini = h('div', { class: 'mini-timer' }, h('i'));
    const grid = h('div', { class: 'forge-grid' });
    wrap.append(tgt, mini, grid);
    ctx.stage.append(wrap);

    let cur = null, sel = [], btns = [], locked = true, t0 = 0, toId = null;
    function next() {
      cur = make(ctx.level);
      sel = []; locked = false;
      tgt.replaceChildren(
        h('span', { class: 'ft-label' }, 'Make'),
        h('span', { class: 'ft-num' }, String(cur.target)),
        h('span', { class: 'ft-op' }, 'using ' + SYM[cur.op]),
        h('span', { class: 'ft-k' }, `pick ${cur.k}`));
      grid.style.setProperty('--cols', cur.nums.length > 9 ? 4 : 3);
      btns = cur.nums.map((v, i) => h('button', { class: 'bubble', type: 'button', onclick: () => toggle(i) }, String(v)));
      grid.replaceChildren(...btns);
      restartBar(mini, 15000);
      t0 = performance.now();
      toId = ctx.after(15000, () => {
        if (locked) return;
        locked = true;
        ctx.wrong({ note: `Time ran out. One answer: ${cur.solution}` });
        ctx.after(1200, next);
      });
    }
    function toggle(i) {
      if (locked) return;
      const p = sel.indexOf(i);
      if (p >= 0) { sel.splice(p, 1); btns[i].classList.remove('on'); Sfx.deselect(); return; }
      sel.push(i); btns[i].classList.add('on'); Sfx.select();
      if (sel.length === cur.k) {
        locked = true;
        ctx.clear(toId);
        freezeBar(mini);
        ctx.after(140, check);
      }
    }
    function check() {
      const vals = sel.map((i) => cur.nums[i]);
      const ok = evaluate(cur.op, vals) === cur.target;
      const rt = performance.now() - t0;
      sel.forEach((i) => btns[i].classList.add(ok ? 'good' : 'bad'));
      if (ok) ctx.correct({ rt, note: `Correct: ${cur.op === 'sub' || cur.op === 'div' ? vals.sort((a, b) => b - a).join(` ${SYM[cur.op]} `) : vals.join(` ${SYM[cur.op]} `)} = ${cur.target}` });
      else { grid.classList.remove('shake'); void grid.offsetWidth; grid.classList.add('shake'); ctx.wrong({ rt, note: `Not quite. One answer: ${cur.solution}` }); }
      ctx.after(ok ? 420 : (ctx.practice ? 1600 : 800), next);
    }
    return { start: next };
  },
});

/* =========================================================
   Echo Shapes: n-back shape memory
   ========================================================= */
registerGame({
  id: 'echo', group: 'numbers', name: 'Echo Shapes', practiceFor: 'Flashback', minutes: 3, practiceTrials: 8,
  blurb: 'Is this shape the same as the one before?',
  tests: 'Working memory and fast visual comparison.',
  rules: [
    'Shapes appear one at a time. Decide whether the shape on screen is the same as the one shown N steps earlier.',
    'At the start N is 1, so you compare with the previous shape. Higher levels switch to 2-back and 3-back, and add two-colour shapes.',
    'Same means the same shape and the same colours in the same places. A different colour or a flipped split counts as different.',
    'The first shapes of each block are just for memorising. Then answer each shape within a few seconds.',
    'Levels run in blocks of 10 answers: 80% or better moves you up, under 60% moves you down.',
  ],
  controls: 'Use the Same and Different buttons, or the arrow keys: right arrow for Same, left arrow for Different.',
  tip: 'Give each shape a short label in your head ("blue star", "red-green square") and keep a rolling list of the last N labels. Saying them silently is faster than picturing them.',
  icon: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="4" y="11" width="15" height="15" rx="3" fill="currentColor" opacity=".3"/><rect x="21" y="11" width="15" height="15" rx="3" fill="currentColor"/><path d="M12 31 h16" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  create(ctx) {
    const BLOCK = 10;
    const ALL = ['circle', 'square', 'triangle', 'diamond', 'hexagon', 'star', 'cross', 'pentagon'];
    const COLS = [C.blue, C.coral, C.mint, C.amber, C.violet];
    const CFG = [null,
      { n: 1, shapes: 3, colors: 3, two: false, near: 0.0, limit: 5000 },
      { n: 1, shapes: 5, colors: 4, two: false, near: 0.5, limit: 4500 },
      { n: 1, shapes: 5, colors: 4, two: true, near: 0.5, limit: 4500 },
      { n: 2, shapes: 4, colors: 3, two: false, near: 0.3, limit: 5000 },
      { n: 2, shapes: 6, colors: 4, two: false, near: 0.5, limit: 4500 },
      { n: 2, shapes: 6, colors: 4, two: true, near: 0.5, limit: 4500 },
      { n: 3, shapes: 5, colors: 4, two: false, near: 0.4, limit: 5000 },
      { n: 3, shapes: 6, colors: 5, two: false, near: 0.5, limit: 4500 },
      { n: 3, shapes: 6, colors: 4, two: true, near: 0.5, limit: 4500 },
      { n: 3, shapes: 8, colors: 5, two: true, near: 0.6, limit: 4000 },
      { n: 4, shapes: 6, colors: 4, two: false, near: 0.5, limit: 4500 },
      { n: 4, shapes: 8, colors: 5, two: true, near: 0.6, limit: 4000 },
    ];
    let cf, shapes, colors, hist = [], answers = 0, blockOk = 0, awaiting = false, isMatch = false, t0 = 0, limitId = null;

    const view = h('div', { class: 'echo' });
    const info = h('div', { class: 'echo-info' });
    const card = h('div', { class: 'echo-card' });
    const btnNo = h('button', { class: 'btn answer no', type: 'button', onclick: () => answer(false) }, h('span', { class: 'key' }, '←'), 'Different');
    const btnYes = h('button', { class: 'btn answer yes', type: 'button', onclick: () => answer(true) }, 'Same', h('span', { class: 'key' }, '→'));
    view.append(info, card, h('div', { class: 'answer-row' }, btnNo, btnYes));
    ctx.stage.append(view);

    const same = (a, b) => a.s === b.s && a.c === b.c && (a.c2 || null) === (b.c2 || null) && (!a.c2 || a.sp === b.sp);
    function randomItem() {
      const it = { s: R.pick(shapes), c: R.pick(colors) };
      if (cf.two) { it.c2 = R.pick(colors.filter((x) => x !== it.c)); it.sp = R.pick(['v', 'h']); }
      return it;
    }
    function nearMiss(p) {
      const it = { ...p };
      const opts = ['color', 'shape'];
      if (it.c2) opts.push('swap', 'split', 'color2');
      const kind = R.pick(opts);
      if (kind === 'color') it.c = R.pick(colors.filter((x) => x !== p.c && x !== p.c2));
      else if (kind === 'shape') it.s = R.pick(shapes.filter((x) => x !== p.s));
      else if (kind === 'swap') { it.c = p.c2; it.c2 = p.c; }
      else if (kind === 'split') it.sp = p.sp === 'v' ? 'h' : 'v';
      else it.c2 = R.pick(colors.filter((x) => x !== p.c && x !== p.c2));
      if (!it.c) it.c = R.pick(colors);
      if (it.c2 && it.c2 === it.c) it.c2 = R.pick(colors.filter((x) => x !== it.c));
      return it;
    }
    function show(it, label) {
      card.replaceChildren(
        h('div', { class: 'echo-shape pop', html: shapeSVG(it.s, it.c, { color2: it.c2, split: it.sp }) }),
        h('div', { class: 'echo-label' }, label));
      Sfx.blip();
    }
    function setButtons(on) { btnNo.disabled = !on; btnYes.disabled = !on; }
    function startBlock() {
      cf = CFG[Math.min(ctx.level, CFG.length - 1)];
      shapes = cf.shapes <= 3 ? ['circle', 'square', 'triangle'] : R.sample(ALL, cf.shapes);
      colors = R.sample(COLS, cf.colors);
      hist = []; answers = 0; blockOk = 0; awaiting = false;
      setButtons(false);
      info.replaceChildren(h('strong', {}, `${cf.n}-back`), h('span', {}, cf.n === 1 ? 'Same as the previous shape?' : `Same as the shape ${cf.n} back?`));
      card.replaceChildren(h('div', { class: 'echo-banner' },
        h('span', { class: 'nback' }, `${cf.n}-back`),
        h('span', {}, cf.n === 1 ? 'Compare each shape with the one right before it.' : `Compare each shape with the one ${cf.n} steps earlier.`)));
      ctx.after(1700, () => memorise(0));
    }
    function memorise(i) {
      if (i >= cf.n) { trial(); return; }
      const it = randomItem();
      hist.push(it);
      show(it, cf.n === 1 ? 'Remember this one' : `Remember ${i + 1} of ${cf.n}`);
      ctx.after(1400, () => memorise(i + 1));
    }
    function trial() {
      const prev = hist[hist.length - cf.n];
      let it;
      isMatch = R.chance(0.42);
      if (isMatch) it = { ...prev };
      else {
        let g = 0;
        do { it = R.chance(cf.near) ? nearMiss(prev) : randomItem(); } while (same(it, prev) && g++ < 50);
      }
      hist.push(it);
      show(it, `${answers + 1} of ${BLOCK}`);
      awaiting = true; setButtons(true);
      t0 = performance.now();
      limitId = ctx.after(cf.limit, () => { if (!awaiting) return; awaiting = false; resolve(false, true); });
    }
    function answer(saidSame) {
      if (!awaiting) return;
      awaiting = false;
      ctx.clear(limitId);
      resolve(saidSame === isMatch, false);
    }
    function resolve(ok, timedOut) {
      const rt = performance.now() - t0;
      answers++;
      setButtons(false);
      const back = cf.n === 1 ? 'the previous shape' : `the shape ${cf.n} back`;
      const expl = isMatch ? `It matched ${back}.` : `It was different from ${back}.`;
      if (ok) { blockOk++; ctx.correct({ rt, levelDelta: 0, note: 'Correct. ' + expl }); }
      else ctx.wrong({ rt: timedOut ? null : rt, levelDelta: 0, note: (timedOut ? 'Too slow. ' : 'Not quite. ') + expl });
      if (answers >= BLOCK) {
        const acc = blockOk / answers;
        ctx.after(650, () => {
          if (acc >= 0.8) ctx.setLevel(ctx.level + 1, { sound: true });
          else if (acc < 0.6) ctx.setLevel(ctx.level - 1, { sound: true });
          startBlock();
        });
      } else ctx.after(ctx.practice ? 1300 : 320, trial);
    }
    return {
      start: startBlock,
      onKey(e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); answer(true); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); answer(false); }
      },
    };
  },
});

/* =========================================================
   Recall Chain: digit and letter span
   ========================================================= */
registerGame({
  id: 'recall', group: 'numbers', name: 'Recall Chain', practiceFor: 'Digitspan', minutes: 3, practiceTrials: 4, practiceUnit: 'sequences',
  blurb: 'Watch a sequence, then type it back in order.',
  tests: 'Working memory and sequence recall.',
  rules: [
    'Digits flash in the centre one at a time. From level 4, letters are mixed in too.',
    'When the sequence ends, enter every item in the same order it appeared.',
    'The answer is checked as soon as you enter the last item.',
    'A correct sequence adds one item next round; a mistake removes one. Level 1 starts with three items.',
  ],
  controls: 'Use the on-screen keypad or type on your keyboard. Backspace deletes the last entry.',
  tip: 'Chunk long sequences into groups of three or four, like a phone number ("471, 9C2"). Rehearse the chunks silently while the rest are still appearing.',
  icon: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="12" width="10" height="16" rx="3" fill="currentColor" opacity=".3"/><rect x="15" y="12" width="10" height="16" rx="3" fill="currentColor"/><rect x="27" y="12" width="10" height="16" rx="3" fill="currentColor" opacity=".3"/></svg>',
  create(ctx) {
    const LETTERS = ['A', 'C', 'E', 'H', 'K', 'M', 'P', 'R', 'T', 'X'];
    const view = h('div', { class: 'recall' });
    const display = h('div', { class: 'recall-display', 'aria-live': 'off' });
    const slots = h('div', { class: 'recall-slots' });
    const pad = h('div', { class: 'keypad disabled' });
    view.append(display, slots, pad);
    ctx.stage.append(view);
    let seq = [], input = [], phase = 'idle', t0 = 0;
    const lettersOn = () => ctx.level >= 4;

    function buildPad() {
      const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((k) => h('button', { class: 'key-btn', type: 'button', onclick: () => press(k) }, k));
      const del = h('button', { class: 'key-btn del', type: 'button', 'aria-label': 'Delete last entry', onclick: back }, '⌫');
      const letters = lettersOn() ? h('div', { class: 'pad-letters' }, LETTERS.map((k) => h('button', { class: 'key-btn letter', type: 'button', onclick: () => press(k) }, k))) : null;
      pad.replaceChildren(...[h('div', { class: 'pad-digits' }, digits, del), letters].filter(Boolean));
    }
    function paintSlots(result) {
      slots.replaceChildren(...seq.map((_, i) => {
        const v = input[i];
        let cls = 'slot' + (v != null ? ' filled' : '');
        if (result) cls += v === seq[i] ? ' good' : ' bad';
        return h('div', { class: cls }, v || '');
      }));
    }
    function round() {
      const len = ctx.level + 2;
      const lp = ctx.level >= 7 ? 0.5 : ctx.level >= 4 ? 0.3 : 0;
      seq = [];
      for (let i = 0; i < len; i++) {
        let v, g = 0;
        do { v = R.chance(lp) ? R.pick(LETTERS) : String(R.int(0, 9)); } while (i > 0 && v === seq[i - 1] && g++ < 20);
        seq.push(v);
      }
      input = []; phase = 'show';
      buildPad(); pad.classList.add('disabled');
      paintSlots(false);
      display.className = 'recall-display';
      display.textContent = '';
      const on = ctx.level >= 8 ? 700 : 850, off = 250;
      seq.forEach((v, i) => ctx.after(600 + i * (on + off), () => {
        display.textContent = v;
        display.classList.remove('flash'); void display.offsetWidth; display.classList.add('flash');
        Sfx.blip();
        ctx.after(on, () => { display.textContent = ''; });
      }));
      ctx.after(600 + len * (on + off), () => {
        phase = 'input';
        pad.classList.remove('disabled');
        display.className = 'recall-display prompt';
        display.textContent = 'Your turn';
        t0 = performance.now();
      });
    }
    function press(k) {
      if (phase !== 'input') return;
      input.push(k);
      Sfx.tap();
      paintSlots(false);
      if (input.length === seq.length) check();
    }
    function back() {
      if (phase !== 'input' || !input.length) return;
      input.pop(); Sfx.deselect(); paintSlots(false);
    }
    function check() {
      phase = 'done';
      pad.classList.add('disabled');
      const ok = input.join('') === seq.join('');
      paintSlots(true);
      const rt = performance.now() - t0;
      if (ok) ctx.correct({ rt, note: `Correct: ${seq.join(' ')}` });
      else ctx.wrong({ rt, note: `The sequence was ${seq.join(' ')}` });
      ctx.after(ok ? 900 : (ctx.practice ? 2200 : 1300), round);
    }
    return {
      start: () => ctx.after(300, round),
      onKey(e) {
        if (phase !== 'input') return;
        const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
        if (/^[0-9]$/.test(k)) { e.preventDefault(); press(k); }
        else if (lettersOn() && LETTERS.includes(k)) { e.preventDefault(); press(k); }
        else if (k === 'Backspace') { e.preventDefault(); back(); }
      },
    };
  },
});

/* =========================================================
   Light Count: remember a light sequence, then add it up
   ========================================================= */
registerGame({
  id: 'lights', group: 'numbers', name: 'Light Count', practiceFor: 'Disconumbers', minutes: 3, practiceTrials: 6, practiceUnit: 'answers (3 rounds)',
  blurb: 'Repeat the light sequence, then add the numbers.',
  tests: 'Working memory and mental arithmetic together.',
  rules: [
    'Lights on the board switch on one at a time, each showing a number for a moment.',
    'First, tap the lights in the same order they lit up. One wrong tap ends that part.',
    'Then pick the total of all the numbers you saw from four options.',
    'Getting both parts right moves you up a level with longer sequences; a bigger 4 × 4 board arrives at level 6.',
  ],
  controls: 'Click or tap the lights. For the total, click an option or press 1 to 4.',
  tip: 'Keep a running total as the lights flash instead of trying to hold every number. Track the positions as a path shape (for example "top row, then down the middle").',
  icon: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="10" cy="10" r="5" fill="currentColor" opacity=".3"/><circle cx="20" cy="10" r="5" fill="currentColor"/><circle cx="30" cy="10" r="5" fill="currentColor" opacity=".3"/><circle cx="10" cy="20" r="5" fill="currentColor" opacity=".3"/><circle cx="20" cy="20" r="5" fill="currentColor" opacity=".3"/><circle cx="30" cy="20" r="5" fill="currentColor"/><circle cx="10" cy="30" r="5" fill="currentColor"/><circle cx="20" cy="30" r="5" fill="currentColor" opacity=".3"/><circle cx="30" cy="30" r="5" fill="currentColor" opacity=".3"/></svg>',
  create(ctx) {
    const view = h('div', { class: 'light' });
    const prompt = h('p', { class: 'prompt-line' });
    const grid = h('div', { class: 'light-grid' });
    const opts = h('div', { class: 'light-opts' });
    view.append(prompt, grid, opts);
    ctx.stage.append(view);
    let cells = [], order = [], nums = [], step = 0, phase = 'idle', t0 = 0, orderOk = true, optBtns = [];

    function round() {
      const L = ctx.level;
      const size = L >= 6 ? 4 : 3;
      const k = Math.min(L + 2, size * size - 2);
      const maxN = L >= 8 ? 15 : 9;
      order = R.sample([...Array(size * size).keys()], k);
      nums = order.map(() => R.int(1, maxN));
      grid.style.setProperty('--n', size);
      cells = Array.from({ length: size * size }, (_, i) => h('button', { class: 'disc', type: 'button', disabled: true, 'aria-label': 'Light ' + (i + 1), onclick: () => tapCell(i) }, h('span')));
      grid.replaceChildren(...cells);
      opts.replaceChildren();
      optBtns = [];
      prompt.replaceChildren('Watch the lights and remember the numbers.');
      phase = 'show';
      const on = L >= 7 ? 650 : 800, gap = 260;
      order.forEach((ci, j) => ctx.after(700 + j * (on + gap), () => {
        light(ci, nums[j]);
        ctx.after(on, () => unlight(ci));
      }));
      ctx.after(700 + k * (on + gap) + 150, startTap);
    }
    function light(ci, num) { const c = cells[ci]; c.classList.add('lit'); c.firstChild.textContent = num; Sfx.note(ci); }
    function unlight(ci) { const c = cells[ci]; c.classList.remove('lit'); c.firstChild.textContent = ''; }
    function startTap() {
      phase = 'tap'; step = 0; orderOk = true;
      prompt.replaceChildren(h('strong', {}, 'Tap the lights'), ' in the same order.');
      cells.forEach((c) => { c.disabled = false; });
      t0 = performance.now();
    }
    function tapCell(i) {
      if (phase !== 'tap') return;
      const c = cells[i];
      if (c.classList.contains('tapped')) return;
      Sfx.note(i);
      c.classList.add('tapped', 'lit');
      setTimeout(() => c.classList.remove('lit'), 200);
      c.firstChild.textContent = String(step + 1);
      if (i !== order[step]) orderOk = false;
      step++;
      if (!orderOk || step === order.length) {
        phase = 'sum';
        cells.forEach((x) => { x.disabled = true; });
        const rt = performance.now() - t0;
        if (orderOk) ctx.correct({ rt, levelDelta: 0, note: 'Order correct. Now the total.' });
        else {
          ctx.wrong({ rt, levelDelta: 0, note: 'The order was off. The correct order is numbered on the board.' });
          if (ctx.practice) showOrder();
        }
        ctx.after(orderOk ? 450 : (ctx.practice ? 1900 : 700), askSum);
      }
    }
    function showOrder() {
      cells.forEach((c) => { c.classList.remove('tapped'); c.firstChild.textContent = ''; });
      order.forEach((ci, j) => { cells[ci].classList.add('answer'); cells[ci].firstChild.textContent = String(j + 1); });
    }
    function askSum() {
      const total = nums.reduce((a, b) => a + b, 0);
      const set = new Set([total]);
      let g = 0;
      while (set.size < 4 && g++ < 100) {
        const v = total + R.pick([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);
        if (v > 0) set.add(v);
      }
      prompt.replaceChildren('What was the ', h('strong', {}, 'total'), ' of the numbers?');
      phase = 'sumWait';
      t0 = performance.now();
      optBtns = R.shuffle([...set]).map((v) => h('button', { class: 'btn opt', type: 'button', onclick: (e) => pickSum(v, e.currentTarget) }, String(v)));
      opts.replaceChildren(...optBtns);
    }
    function pickSum(v, btn) {
      if (phase !== 'sumWait') return;
      phase = 'done';
      const total = nums.reduce((a, b) => a + b, 0);
      const ok = v === total;
      btn.classList.add(ok ? 'good' : 'bad');
      if (!ok) optBtns.forEach((b) => { if (b.textContent === String(total)) b.classList.add('good'); });
      const rt = performance.now() - t0;
      if (ok) ctx.correct({ rt, levelDelta: 0, note: `Correct: ${nums.join(' + ')} = ${total}` });
      else ctx.wrong({ rt, levelDelta: 0, note: `The numbers were ${nums.join(' + ')} = ${total}` });
      ctx.setLevel(ctx.level + (ok && orderOk ? 1 : -1));
      ctx.after(ctx.practice ? 2000 : 1000, round);
    }
    return {
      start: round,
      onKey(e) {
        if (phase === 'sumWait' && /^[1-4]$/.test(e.key)) {
          const b = optBtns[Number(e.key) - 1];
          if (b) { e.preventDefault(); b.click(); }
        }
      },
    };
  },
});
