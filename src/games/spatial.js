/* =========================================================
   Track Slide: slide tiles to connect a route
   ========================================================= */
registerGame({
  id: 'track', group: 'spatial', name: 'Track Slide', practiceFor: 'Pathfinder', minutes: 5, practiceTrials: 2, practiceUnit: 'boards',
  blurb: 'Slide tiles to connect start to finish.',
  tests: 'Spatial planning and thinking a few moves ahead.',
  rules: [
    'The board has one empty gap. Slide tiles into the gap to build an unbroken track from the green start on the left to the flag on the right.',
    'Only tiles next to the gap can move. Track that connects to the start lights up green, so you can see how far your route reaches.',
    'Any route counts, as long as it runs from the start to the flag.',
    'Each solved board moves you up a level with more scrambling, and bigger boards arrive at levels 3 and 6. Fewer moves score more.',
    'Stuck? New board gives you a fresh puzzle but counts as a miss.',
  ],
  controls: 'Click or tap a tile next to the gap to slide it. Arrow keys slide the tile on that side of the gap into it.',
  tip: 'Work backwards from the flag as well as forwards from the start. Park finished pieces of track and use the far side of the board to shuffle tiles around.',
  icon: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="15" height="15" rx="4" fill="currentColor" opacity=".25"/><rect x="22" y="3" width="15" height="15" rx="4" fill="currentColor" opacity=".25"/><rect x="3" y="22" width="15" height="15" rx="4" fill="currentColor" opacity=".25"/><path d="M3 10.5 H10.5 V29.5 H37" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  create(ctx) {
    const N = 1, E = 2, S = 4, W = 8;
    const FILL = [E | W, N | S, N | E, E | S, S | W, N | W, 0, E | W, N | S];
    const sizeFor = (L) => (L <= 2 ? 3 : L <= 5 ? 4 : 5);
    const scrambleFor = (L) => [0, 8, 14, 18, 26, 34, 32, 40, 50, 60, 70, 80, 90][Math.min(L, 12)];

    const view = h('div', { class: 'track' });
    const top = h('div', { class: 'track-top' });
    const board = h('div', { class: 'track-board' });
    const newBtn = h('button', { class: 'btn soft small', type: 'button', onclick: () => skip() }, 'New board');
    view.append(top, board, h('div', {}, newBtn));
    ctx.stage.append(view);

    let n, rs, rg, tiles, ids, els, moves, scrambled, t0, solved;

    function gen(size) {
      for (let attempt = 0; attempt < 50; attempt++) {
        const grid = Array.from({ length: size }, () => Array(size).fill(undefined));
        const start = R.int(0, size - 1), goal = R.int(0, size - 1);
        let r = start;
        for (let c = 0; c < size; c++) {
          const target = c === size - 1 ? goal : R.int(0, size - 1);
          const dir = Math.sign(target - r);
          if (dir === 0) grid[r][c] = E | W;
          else {
            grid[r][c] = W | (dir > 0 ? S : N);
            for (let y = r + dir; y !== target; y += dir) grid[y][c] = N | S;
            grid[target][c] = E | (dir > 0 ? N : S);
          }
          r = target;
        }
        const free = [];
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (grid[y][x] === undefined) free.push([y, x]);
        if (!free.length) continue;
        const [ey, ex] = R.pick(free);
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (grid[y][x] === undefined) grid[y][x] = R.pick(FILL);
        grid[ey][ex] = null;
        return { grid, start, goal };
      }
      return null;
    }
    function connGrid() { return ids.map((row) => row.map((id) => (id == null ? null : tiles[id]))); }
    function trace(g) {
      let r = rs, c = 0, from = W;
      const visited = [];
      for (let steps = 0; steps < n * n + 2; steps++) {
        if (r < 0 || r >= n || c < 0 || c >= n) return { visited, done: false };
        const t = g[r][c];
        if (t == null || !(t & from)) return { visited, done: false };
        visited.push(r * n + c);
        const out = t & ~from;
        if (out === E && c === n - 1) return { visited, done: r === rg };
        if (out === N) { r--; from = S; }
        else if (out === E) { c++; from = W; }
        else if (out === S) { r++; from = N; }
        else if (out === W) { c--; from = E; }
        else return { visited, done: false };
      }
      return { visited, done: false };
    }
    function emptyPos() {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (ids[y][x] == null) return [y, x];
      return null;
    }
    function tileSVG(c) {
      if (!c) return '<svg viewBox="0 0 100 100" aria-hidden="true"><rect class="tbg" width="100" height="100" rx="18"/><circle class="tdot" cx="50" cy="50" r="7"/></svg>';
      let p = '';
      if (c & N) p += '<line x1="50" y1="50" x2="50" y2="0"/>';
      if (c & E) p += '<line x1="50" y1="50" x2="100" y2="50"/>';
      if (c & S) p += '<line x1="50" y1="50" x2="50" y2="100"/>';
      if (c & W) p += '<line x1="50" y1="50" x2="0" y2="50"/>';
      return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect class="tbg" width="100" height="100" rx="18"/><g class="tpath">${p}<circle cx="50" cy="50" r="11" stroke="none"/></g></svg>`;
    }
    function newBoard() {
      n = sizeFor(ctx.level);
      const g = gen(n);
      rs = g.start; rg = g.goal;
      tiles = []; ids = g.grid.map((row) => row.map((v) => (v == null ? null : (tiles.push(v), tiles.length - 1))));
      // scramble by random legal slides
      const want = scrambleFor(ctx.level);
      let prev = null, done = 0, guard = 0;
      while ((done < want || trace(connGrid()).done) && guard++ < 2000) {
        const [ey, ex] = emptyPos();
        const nb = [[ey - 1, ex], [ey + 1, ex], [ey, ex - 1], [ey, ex + 1]].filter(([y, x]) => y >= 0 && y < n && x >= 0 && x < n && !(prev && prev[0] === y && prev[1] === x));
        const [ny, nx] = R.pick(nb);
        ids[ey][ex] = ids[ny][nx]; ids[ny][nx] = null;
        prev = [ey, ex];
        done++;
      }
      scrambled = done; moves = 0; solved = false;
      render();
      t0 = performance.now();
    }
    function render() {
      board.classList.remove('solved');
      board.style.setProperty('--n', n);
      const inner = h('div', { class: 'cells' });
      els = tiles.map((t, id) => {
        const e = h('button', { class: 'tile', type: 'button', 'aria-label': 'Track tile', html: tileSVG(t), onclick: () => clickTile(id) });
        e.style.width = e.style.height = (100 / n) + '%';
        inner.append(e);
        return e;
      });
      const flag = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M10 36 V5" stroke="#1B1F3B" stroke-width="3.5" stroke-linecap="round"/><path d="M11 6 H32 L26 13 L32 20 H11 Z" fill="#EA4A52"/></svg>';
      board.replaceChildren(
        h('div', { class: 'track-start', style: { top: `calc(6px + (100% - 12px) * ${(rs + 0.5) / n})` }, title: 'Start' }, h('span')),
        h('div', { class: 'track-inner' }, inner),
        h('div', { class: 'track-goal', style: { top: `calc(6px + (100% - 12px) * ${(rg + 0.5) / n})` }, title: 'Finish', html: flag }));
      place();
      paintTop();
    }
    function place() {
      const ep = emptyPos();
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const id = ids[y][x];
        if (id == null) continue;
        const e = els[id];
        e.style.left = (x / n * 100) + '%';
        e.style.top = (y / n * 100) + '%';
        e.classList.toggle('movable', !!ep && Math.abs(ep[0] - y) + Math.abs(ep[1] - x) === 1);
      }
      const tr = trace(connGrid());
      const live = new Set(tr.visited);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const id = ids[y][x];
        if (id != null) els[id].classList.toggle('live', live.has(y * n + x));
      }
      return tr.done;
    }
    function paintTop() {
      top.replaceChildren(
        h('span', { class: 'chip' }, 'Board ', h('b', {}, `${n} × ${n}`)),
        h('span', { class: 'chip' }, 'Moves ', h('b', {}, String(moves))));
    }
    function slideFrom(y, x) {
      if (solved) return;
      const ep = emptyPos();
      if (!ep || y < 0 || y >= n || x < 0 || x >= n) return;
      if (Math.abs(ep[0] - y) + Math.abs(ep[1] - x) !== 1) return;
      ids[ep[0]][ep[1]] = ids[y][x]; ids[y][x] = null;
      moves++;
      Sfx.slide();
      const done = place();
      paintTop();
      if (done) win();
    }
    function clickTile(id) {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (ids[y][x] === id) { slideFrom(y, x); return; }
    }
    function win() {
      solved = true;
      board.classList.add('solved');
      const rt = performance.now() - t0;
      const bonus = Math.max(0, scrambled * 2 - moves);
      ctx.correct({ rt, points: 20 * ctx.level + bonus, note: `Route complete in ${moves} moves.` });
      Sfx.levelUp();
      ctx.after(ctx.practice ? 1800 : 1300, newBoard);
    }
    function skip() {
      if (solved) return;
      solved = true;
      ctx.wrong({ note: 'Skipped. Here is a fresh board.' });
      ctx.after(500, newBoard);
    }
    return {
      start: newBoard,
      onKey(e) {
        const ep = emptyPos(); if (!ep) return;
        const [y, x] = ep;
        const map = { ArrowLeft: [y, x + 1], ArrowRight: [y, x - 1], ArrowUp: [y + 1, x], ArrowDown: [y - 1, x] };
        if (map[e.key]) { e.preventDefault(); slideFrom(...map[e.key]); }
      },
    };
  },
});

/* =========================================================
   Snapshot: memorise a picture, then rebuild it
   ========================================================= */
registerGame({
  id: 'snapshot', group: 'spatial', name: 'Snapshot', practiceFor: 'Puzzle', minutes: 7, practiceTrials: 1, practiceUnit: 'picture',
  blurb: 'Study a picture, then rebuild it from pieces.',
  tests: 'Visual memory and pattern reconstruction.',
  rules: [
    'A picture appears for a few seconds. Study it closely.',
    'It then breaks into shuffled pieces. Swap pieces until the picture is whole again.',
    'Tap one piece, then tap the spot you want it to go. The two pieces swap places.',
    'A piece that lands in its correct spot locks in place with a click.',
    'Each finished picture moves you up a level: more pieces and less study time. Fewer swaps score more.',
  ],
  controls: 'Click or tap two pieces to swap them. Tap a selected piece again to unselect it.',
  tip: 'While studying, anchor on two or three landmarks (a big circle top left, a stripe across the middle). Place the corner pieces first, then fill edges, then the centre.',
  icon: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="16" height="16" rx="4" fill="currentColor"/><rect x="21" y="3" width="16" height="16" rx="4" fill="currentColor" opacity=".3"/><rect x="3" y="21" width="16" height="16" rx="4" fill="currentColor" opacity=".3"/><rect x="21" y="21" width="16" height="16" rx="4" fill="currentColor"/></svg>',
  create(ctx) {
    const PALETTES = [
      ['#F1F4FF', '#3D5AFE', '#EA4A52', '#F2A20A', '#12A673'],
      ['#FFF6EA', '#7A4BD9', '#2FA8F0', '#F05FA6', '#1B1F3B'],
      ['#E8FAF2', '#12A673', '#1B1F3B', '#F2A20A', '#EA4A52'],
      ['#1B1F3B', '#2FA8F0', '#F2A20A', '#F05FA6', '#F1F4FF'],
      ['#FDF0F0', '#EA4A52', '#3D5AFE', '#12A673', '#F2A20A'],
    ];
    const sizeFor = (L) => (L <= 2 ? 3 : L <= 5 ? 4 : 5);
    const studyFor = (L) => (L <= 2 ? 6 : L <= 5 ? 5 : 4);

    const view = h('div', { class: 'snap' });
    const top = h('div', { class: 'track-top' });
    const boardEl = h('div', { class: 'snap-board' });
    const skipBtn = h('button', { class: 'btn soft small', type: 'button', onclick: () => skip() }, 'New picture');
    view.append(top, boardEl, h('div', { class: 'snap-actions' }, skipBtn));
    ctx.stage.append(view);

    let n, img, perm, sel = null, swaps = 0, phase = 'idle', t0 = 0;

    function drawPicture() {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 480;
      const g = cv.getContext('2d');
      const pal = R.pick(PALETTES);
      const grad = g.createLinearGradient(0, 0, 480, 480);
      grad.addColorStop(0, pal[0]);
      grad.addColorStop(1, pal[0] === '#1B1F3B' ? '#2C3260' : '#FFFFFF');
      g.fillStyle = grad; g.fillRect(0, 0, 480, 480);
      // concentric rings in one corner
      const rx = R.pick([0, 480]), ry = R.pick([0, 480]);
      for (let i = 6; i > 0; i--) { g.beginPath(); g.arc(rx, ry, i * 34, 0, Math.PI * 2); g.fillStyle = i % 2 ? pal[1] : pal[0]; g.globalAlpha = 0.85; g.fill(); }
      g.globalAlpha = 1;
      // stripes band
      g.save(); g.translate(240, 240); g.rotate(R.pick([-1, 1]) * (Math.PI / R.int(5, 9)));
      for (let i = -6; i <= 6; i++) { g.fillStyle = i % 2 ? pal[2] : pal[3]; g.fillRect(-400, i * 14, 800, 7); }
      g.restore();
      // big shapes
      for (let i = 0; i < 9; i++) {
        g.fillStyle = pal[1 + (i % 4)];
        const x = R.int(30, 450), y = R.int(30, 450), s = R.int(70, 170);
        const t = i % 4;
        g.save(); g.translate(x, y); g.rotate(Math.random() * Math.PI);
        g.beginPath();
        if (t === 0) g.arc(0, 0, s / 2, 0, Math.PI * 2);
        else if (t === 1) g.rect(-s / 2, -s / 4, s, s / 2);
        else if (t === 2) { g.moveTo(0, -s / 2); g.lineTo(s / 2, s / 2); g.lineTo(-s / 2, s / 2); g.closePath(); }
        else { g.arc(0, 0, s / 2, 0, Math.PI); g.closePath(); }
        g.fill();
        g.restore();
      }
      // dots for texture
      for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(R.int(0, 480), R.int(0, 480), R.int(4, 10), 0, Math.PI * 2); g.fillStyle = pal[R.int(1, 4)]; g.fill(); }
      return cv.toDataURL('image/png');
    }
    function derange(m) {
      let best = null;
      for (let a = 0; a < 60; a++) {
        const p = R.shuffle([...Array(m).keys()]);
        const fixed = p.filter((v, i) => v === i).length;
        if (!best || fixed < best.f) best = { p, f: fixed };
        if (fixed === 0) break;
      }
      return best.p;
    }
    function round() {
      n = sizeFor(ctx.level);
      img = drawPicture();
      phase = 'study'; sel = null; swaps = 0;
      boardEl.classList.remove('done');
      boardEl.style.setProperty('--n', n);
      boardEl.replaceChildren(h('img', { class: 'snap-full', src: img, alt: 'Picture to memorise' }));
      let left = studyFor(ctx.level);
      const paint = () => top.replaceChildren(h('span', { class: 'chip' }, 'Study the picture ', h('b', {}, `${left}s`)), h('span', { class: 'chip' }, 'Pieces ', h('b', {}, String(n * n))));
      paint();
      const tick = () => { left--; if (left <= 0) { scatter(); return; } paint(); Sfx.tick(); ctx.after(1000, tick); };
      ctx.after(1000, tick);
    }
    function scatter() {
      perm = derange(n * n);
      phase = 'solve';
      t0 = performance.now();
      Sfx.reveal();
      renderPieces();
    }
    function placedCount() { return perm.filter((p, i) => p === i).length; }
    function renderPieces() {
      const span = n > 1 ? n - 1 : 1;
      boardEl.replaceChildren(...perm.map((pid, pos) => {
        const r = Math.floor(pid / n), c = pid % n;
        return h('button', {
          class: 'piece' + (pid === pos ? ' placed' : '') + (sel === pos ? ' sel' : ''), type: 'button', 'aria-label': 'Picture piece',
          style: { backgroundImage: `url(${img})`, backgroundSize: `${n * 100}% ${n * 100}%`, backgroundPosition: `${(c / span) * 100}% ${(r / span) * 100}%` },
          onclick: () => clickPiece(pos),
        });
      }));
      top.replaceChildren(h('span', { class: 'chip' }, 'Swaps ', h('b', {}, String(swaps))), h('span', { class: 'chip' }, 'Placed ', h('b', {}, `${placedCount()} / ${n * n}`)));
    }
    function clickPiece(pos) {
      if (phase !== 'solve' || perm[pos] === pos) return;
      if (sel === null) { sel = pos; Sfx.select(); renderPieces(); return; }
      if (sel === pos) { sel = null; Sfx.deselect(); renderPieces(); return; }
      [perm[sel], perm[pos]] = [perm[pos], perm[sel]];
      swaps++;
      const landed = (perm[sel] === sel) || (perm[pos] === pos);
      if (landed) Sfx.place(); else Sfx.slide();
      sel = null;
      renderPieces();
      if (perm.every((p, i) => p === i)) finishPicture();
    }
    function finishPicture() {
      phase = 'done';
      boardEl.classList.add('done');
      boardEl.replaceChildren(h('img', { class: 'snap-full', src: img, alt: 'Completed picture' }));
      const rt = performance.now() - t0;
      const par = n * n;
      ctx.correct({ rt, points: 20 * ctx.level + Math.max(0, par - swaps) * 3, note: `Rebuilt in ${swaps} swaps.` });
      Sfx.levelUp();
      ctx.after(1500, round);
    }
    function skip() {
      if (phase === 'done') return;
      phase = 'done';
      ctx.wrong({ note: 'Skipped. Here is a new picture.' });
      ctx.after(500, round);
    }
    return { start: round };
  },
});

/* =========================================================
   Pattern Spin: find every rotated copy of a pattern
   ========================================================= */
registerGame({
  id: 'spin', group: 'spatial', name: 'Pattern Spin', practiceFor: 'Shapedance', minutes: 3, practiceTrials: 4, practiceUnit: 'rounds',
  blurb: 'Find every tile that matches the target.',
  tests: 'Mental rotation, pattern recognition and attention to detail.',
  rules: [
    'A target pattern of coloured shapes sits at the top. Below it are several tiles, each turned to a different angle.',
    'Select every tile that shows exactly the target pattern, just rotated. There is always at least one.',
    'Some tiles are near misses: one colour or shape changed, two cells swapped, or the pattern mirrored. A mirror image is not a match.',
    'Press Check when you have selected all the matches. A round only counts if you find every match and nothing else.',
    'Levels add larger 3 × 3 patterns, more tiles and subtler differences.',
  ],
  controls: 'Click or tap tiles to select or unselect them, then press Check (or Enter).',
  tip: 'Pick one distinctive cell in the target (a lone colour or shape) and find it in each tile first, then check its neighbours going clockwise. Mirrors reverse the clockwise order.',
  icon: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="4" y="4" width="14" height="14" rx="3" fill="currentColor"/><circle cx="29" cy="11" r="7" fill="currentColor" opacity=".3"/><circle cx="11" cy="29" r="7" fill="currentColor" opacity=".3"/><rect x="22" y="22" width="14" height="14" rx="3" fill="currentColor" transform="rotate(45 29 29)"/></svg>',
  create(ctx) {
    const SH = ['circle', 'square', 'diamond', 'cross', 'ring', 'star4'];
    const COLS = [C.blue, C.coral, C.mint, C.amber, C.violet];
    function cfg(L) {
      if (L <= 1) return { g: 2, cand: 6, decoys: ['color'], colors: 3, shapes: 3, fill: 4 };
      if (L === 2) return { g: 2, cand: 6, decoys: ['shape', 'color'], colors: 3, shapes: 4, fill: 4 };
      if (L === 3) return { g: 2, cand: 8, decoys: ['mirror', 'swap', 'color'], colors: 4, shapes: 4, fill: 4 };
      if (L === 4) return { g: 3, cand: 6, decoys: ['color', 'shape'], colors: 3, shapes: 4, fill: 5 };
      if (L <= 6) return { g: 3, cand: 8, decoys: ['swap', 'mirror', 'color', 'shape'], colors: 4, shapes: 5, fill: 6 };
      if (L <= 8) return { g: 3, cand: 9, decoys: ['swap', 'mirror', 'shape', 'swapcolor'], colors: 4, shapes: 6, fill: 7 };
      return { g: 3, cand: 9, decoys: ['swap', 'mirror', 'swapcolor'], colors: 5, shapes: 6, fill: 9 };
    }
    const clone = (p) => p.map((row) => row.map((c) => (c ? { ...c } : null)));
    const rot = (p) => { const g = p.length; return Array.from({ length: g }, (_, r) => Array.from({ length: g }, (_, c) => p[g - 1 - c][r])); };
    const rotN = (p, k) => { let q = p; for (let i = 0; i < ((k % 4) + 4) % 4; i++) q = rot(q); return q; };
    const mirror = (p) => p.map((row) => row.slice().reverse());
    const eqCell = (a, b) => (!a && !b) || (a && b && a.s === b.s && a.c === b.c);
    const eq = (a, b) => a.every((row, r) => row.every((c, k) => eqCell(c, b[r][k])));
    const filledCells = (p) => { const out = []; p.forEach((row, r) => row.forEach((c, k) => { if (c) out.push([r, k]); })); return out; };

    const view = h('div', { class: 'spin' });
    const head = h('div', { class: 'spin-head' });
    const grid = h('div', { class: 'spin-grid' });
    const checkBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => check() }, 'Check');
    view.append(head, grid, checkBtn);
    ctx.stage.append(view);
    let target, cands = [], els = [], picked = new Set(), locked = true, t0 = 0, cf;

    function makeTarget() {
      for (let a = 0; a < 200; a++) {
        const shapes = R.sample(SH, cf.shapes), colors = R.sample(COLS, cf.colors);
        const g = cf.g;
        const p = Array.from({ length: g }, () => Array(g).fill(null));
        const slots = R.sample([...Array(g * g).keys()], cf.fill);
        slots.forEach((i) => { p[Math.floor(i / g)][i % g] = { s: R.pick(shapes), c: R.pick(colors) }; });
        if (eq(p, rot(p)) || eq(p, rotN(p, 2))) continue;
        const kinds = new Set(slots.map((i) => { const c = p[Math.floor(i / g)][i % g]; return c.s + c.c; }));
        if (kinds.size < Math.min(3, cf.fill)) continue;
        return { p, shapes, colors };
      }
      return null;
    }
    const isMatch = (base) => [0, 1, 2, 3].some((j) => eq(base, rotN(target.p, j)));
    function decoy() {
      for (let a = 0; a < 200; a++) {
        const kind = R.pick(cf.decoys);
        let d = clone(target.p);
        const filled = filledCells(d);
        if (kind === 'color') { const [r, k] = R.pick(filled); d[r][k].c = R.pick(target.colors.concat(COLS).filter((x) => x !== d[r][k].c)); }
        else if (kind === 'shape') { const [r, k] = R.pick(filled); d[r][k].s = R.pick(SH.filter((x) => x !== d[r][k].s)); }
        else if (kind === 'mirror') d = mirror(d);
        else if (kind === 'swap') {
          const g = cf.g; const a1 = [R.int(0, g - 1), R.int(0, g - 1)], b1 = [R.int(0, g - 1), R.int(0, g - 1)];
          const tmp = d[a1[0]][a1[1]]; d[a1[0]][a1[1]] = d[b1[0]][b1[1]]; d[b1[0]][b1[1]] = tmp;
        } else if (kind === 'swapcolor') {
          const [p1, p2] = R.sample(filled, 2);
          if (!p2) continue;
          const c1 = d[p1[0]][p1[1]].c; d[p1[0]][p1[1]].c = d[p2[0]][p2[1]].c; d[p2[0]][p2[1]].c = c1;
        }
        if (!isMatch(d)) return d;
      }
      const d = clone(target.p); const [r, k] = R.pick(filledCells(d)); d[r][k].s = d[r][k].s === 'circle' ? 'square' : 'circle'; return d;
    }
    function miniGrid(p) {
      const g = p.length;
      return h('div', { class: 'mini', style: { '--g': g } }, p.flat().map((c) => h('div', { class: 'cell', html: c ? shapeSVG(c.s, c.c) : '' })));
    }
    function round() {
      cf = cfg(ctx.level);
      target = makeTarget();
      const m = R.int(1, Math.min(3, cf.cand - 3));
      const list = [];
      for (let i = 0; i < m; i++) list.push({ base: clone(target.p), match: true });
      while (list.length < cf.cand) list.push({ base: decoy(), match: false });
      cands = R.shuffle(list).map((c) => ({ ...c, k: R.int(0, 3) }));
      picked = new Set();
      locked = false;
      head.replaceChildren(h('div', { class: 'spin-target' }, miniGrid(target.p)), h('p', {}, 'Select every tile that is this pattern, rotated. Mirror images do not count.'));
      grid.style.setProperty('--cols', cf.cand > 6 ? (cf.cand === 8 ? 4 : 3) : 3);
      els = cands.map((c, i) => {
        const mg = miniGrid(c.base);
        mg.style.transform = `rotate(${c.k * 90}deg)`;
        if (!reduceMotion() && mg.animate) mg.animate([{ transform: `rotate(${c.k * 90 - 90}deg)` }, { transform: `rotate(${c.k * 90}deg)` }], { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)' });
        return h('button', { class: 'cand', type: 'button', 'aria-pressed': 'false', 'aria-label': 'Pattern tile ' + (i + 1), onclick: () => toggle(i) }, mg);
      });
      grid.replaceChildren(...els);
      checkBtn.disabled = false;
      t0 = performance.now();
    }
    function toggle(i) {
      if (locked) return;
      if (picked.has(i)) { picked.delete(i); Sfx.deselect(); } else { picked.add(i); Sfx.select(); }
      els[i].classList.toggle('on', picked.has(i));
      els[i].setAttribute('aria-pressed', String(picked.has(i)));
    }
    function check() {
      if (locked) return;
      locked = true;
      checkBtn.disabled = true;
      let ok = true;
      cands.forEach((c, i) => {
        const sel = picked.has(i);
        els[i].classList.remove('on');
        if (c.match && sel) els[i].classList.add('good');
        else if (c.match && !sel) { els[i].classList.add('miss'); ok = false; }
        else if (!c.match && sel) { els[i].classList.add('bad'); ok = false; }
      });
      const rt = performance.now() - t0;
      const total = cands.filter((c) => c.match).length;
      if (ok) ctx.correct({ rt, note: `Correct: all ${total} match${total > 1 ? 'es' : ''} found.` });
      else ctx.wrong({ rt, note: `There ${total > 1 ? 'were' : 'was'} ${total} match${total > 1 ? 'es' : ''}, shown in green. Red tiles were near misses.` });
      ctx.after(ok ? 900 : (ctx.practice ? 2600 : 1500), round);
    }
    return {
      start: round,
      onKey(e) { if (e.key === 'Enter') { e.preventDefault(); check(); } },
    };
  },
});

/* =========================================================
   Odd Out: spot the one that differs
   ========================================================= */
registerGame({
  id: 'odd', group: 'spatial', name: 'Odd Out', practiceFor: 'Singularity', minutes: 3, practiceTrials: 5,
  blurb: 'Spot the one shape that is different.',
  tests: 'Visual scanning speed and attention to detail.',
  rules: [
    'A grid of dial shapes appears. All of them are identical except one.',
    'The odd one differs in exactly one way: the angle of the hand, the position of the dot, the shade, the size, or a missing dot.',
    'From level 6 every dial is turned to a random angle, so compare the hand and dot relative to each other, not their direction on screen.',
    'Tap the odd one. Grids get bigger and the differences get subtler as you level up.',
  ],
  controls: 'Click or tap the shape that is different.',
  tip: 'Do not inspect shapes one by one. Relax your focus across the whole grid and let the odd one pop out, then sweep row by row if nothing stands out after a second.',
  icon: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="11" cy="11" r="6" fill="currentColor" opacity=".3"/><circle cx="29" cy="11" r="6" fill="currentColor" opacity=".3"/><circle cx="11" cy="29" r="6" fill="currentColor" opacity=".3"/><circle cx="29" cy="29" r="7.5" fill="currentColor"/></svg>',
  create(ctx) {
    const sizeFor = (L) => (L <= 1 ? 3 : L <= 4 ? 4 : L <= 8 ? 5 : 6);
    const view = h('div', { class: 'odd' });
    const prompt = h('p', { class: 'prompt-line' }, 'Tap the one that is ', h('strong', {}, 'different'), '.');
    const grid = h('div', { class: 'odd-grid' });
    view.append(prompt, grid);
    ctx.stage.append(view);
    let btns = [], oddIdx = -1, locked = true, t0 = 0, kind = '';

    function glyph(s, rot) {
      const r = 40 * s.size;
      const fill = `hsl(${s.hue} 70% ${s.light}%)`;
      const ha = (s.hand - 90) * Math.PI / 180;
      const da = (s.hand + s.dotOff - 90) * Math.PI / 180;
      const hx = 50 + Math.cos(ha) * r * 0.72, hy = 50 + Math.sin(ha) * r * 0.72;
      const dx = 50 + Math.cos(da) * r * 0.62, dy = 50 + Math.sin(da) * r * 0.62;
      return `<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(${rot} 50 50)"><circle cx="50" cy="50" r="${r.toFixed(2)}" fill="${fill}"/><line x1="50" y1="50" x2="${hx.toFixed(2)}" y2="${hy.toFixed(2)}" stroke="#fff" stroke-width="${(7 * s.size).toFixed(2)}" stroke-linecap="round"/>${s.noDot ? '' : `<circle cx="${dx.toFixed(2)}" cy="${dy.toFixed(2)}" r="${(6.5 * s.size).toFixed(2)}" fill="#fff"/>`}<circle cx="50" cy="50" r="${(5 * s.size).toFixed(2)}" fill="#fff"/></g></svg>`;
    }
    function round() {
      const L = Math.min(ctx.level, 12);
      const n = sizeFor(L), count = n * n;
      const base = { hue: R.pick([230, 352, 158, 38, 268, 200]), light: 52, size: 1, hand: R.int(0, 7) * 45, dotOff: R.pick([135, 180, 225]) };
      const angle = [0, 90, 75, 60, 45, 45, 40, 35, 30, 26, 22, 20, 18][L];
      const shade = [0, 24, 22, 18, 15, 13, 12, 11, 10, 9, 8, 7, 7][L];
      const size = [0, 0.7, 0.72, 0.76, 0.8, 0.82, 0.84, 0.86, 0.87, 0.88, 0.89, 0.9, 0.91][L];
      kind = R.pick(L <= 3 ? ['hand', 'dot', 'light', 'nodot'] : ['hand', 'dot', 'light', 'size']);
      const odd = { ...base };
      if (kind === 'hand') odd.hand = base.hand + R.pick([-1, 1]) * angle;
      if (kind === 'dot') odd.dotOff = base.dotOff + R.pick([-1, 1]) * angle;
      if (kind === 'light') odd.light = base.light + R.pick([-1, 1]) * shade;
      if (kind === 'size') odd.size = size;
      if (kind === 'nodot') odd.noDot = true;
      const rotate = L >= 6;
      oddIdx = R.int(0, count - 1);
      grid.style.setProperty('--n', n);
      btns = Array.from({ length: count }, (_, i) => h('button', {
        class: 'odd-item', type: 'button', 'aria-label': 'Shape ' + (i + 1),
        html: glyph(i === oddIdx ? odd : base, rotate ? R.int(0, 7) * 45 : 0),
        onclick: () => pick(i),
      }));
      grid.replaceChildren(...btns);
      locked = false;
      t0 = performance.now();
    }
    const KIND_TEXT = { hand: 'its hand angle', dot: 'its dot position', light: 'its shade', size: 'its size', nodot: 'a missing dot' };
    function pick(i) {
      if (locked) return;
      locked = true;
      const rt = performance.now() - t0;
      if (i === oddIdx) {
        btns[i].classList.add('good');
        ctx.correct({ rt, note: `Correct. It differed by ${KIND_TEXT[kind]}.` });
        ctx.after(380, round);
      } else {
        btns[i].classList.add('bad');
        if (ctx.practice) btns[oddIdx].classList.add('reveal');
        ctx.wrong({ rt, note: `Not that one. The odd one (highlighted) differed by ${KIND_TEXT[kind]}.` });
        ctx.after(ctx.practice ? 2000 : 750, round);
      }
    }
    return { start: round };
  },
});
