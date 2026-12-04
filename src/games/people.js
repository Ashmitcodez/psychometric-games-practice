/* =========================================================
   Red Light: go / no-go impulse control
   ========================================================= */
registerGame({
  id: 'redlight', group: 'people', name: 'Red Light', practiceFor: 'Pulse', minutes: 2, practiceTrials: 12, practiceUnit: 'dots',
  blurb: 'React to red dots only. Hold back on the rest.',
  tests: 'Impulse control and reaction speed.',
  rules: [
    'Dots of different colours pop up one at a time around the board.',
    'When a red dot appears, press Space or tap the board as fast as you can.',
    'For any other colour, do nothing. Pressing on a non-red dot, or when no dot is showing, counts as a mistake.',
    'A red dot you miss also counts as a mistake. Holding back correctly earns a few points.',
    'Levels speed things up and add look-alike colours such as orange and pink.',
  ],
  controls: 'Press Space, or tap or click anywhere on the board.',
  tip: 'Rest a finger on Space and wait for the colour, not for movement. Speed matters, but in this game a false press costs more than a slightly slow hit.',
  icon: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="14" fill="currentColor" opacity=".25"/><circle cx="20" cy="20" r="7" fill="currentColor"/></svg>',
  create(ctx) {
    const RED = '#E3262D';
    const SAFE = ['#3D5AFE', '#12A673', '#2FA8F0', '#7A4BD9', '#1B1F3B'];
    const LURES = ['#FF9F1C', '#F05FA6', '#B4532A', '#D148E8'];
    const view = h('div', { class: 'pulse' });
    const arena = h('div', { class: 'pulse-arena', role: 'button', 'aria-label': 'Reaction board. Tap when a red dot appears.' });
    const ready = h('div', { class: 'pulse-ready' }, 'Get ready');
    arena.append(ready);
    const hint = h('p', { class: 'pulse-hint' }, 'Red dot: press Space or tap. Any other colour: hold still.');
    view.append(arena, hint);
    ctx.stage.append(view);
    let dot = null, isRed = false, answered = false, shownAt = 0, trialId = null, idleFlagged = false, bgTimer = 0;

    function params(L) {
      const t = Math.min(L, 12) - 1;
      return { show: 1150 - t * 60, gapMin: 600 - t * 22, gapMax: 1150 - t * 45, lure: L >= 3 ? Math.min(0.5, 0.12 + (L - 3) * 0.05) : 0, red: 0.33 };
    }
    function tint(cls) {
      arena.classList.remove('hit', 'err');
      arena.classList.add(cls);
      clearTimeout(bgTimer);
      bgTimer = setTimeout(() => arena.classList.remove('hit', 'err'), 220);
    }
    function trial() {
      ready.remove();
      const P = params(ctx.level);
      isRed = R.chance(P.red);
      answered = false; idleFlagged = false;
      const color = isRed ? RED : (R.chance(P.lure) ? R.pick(LURES) : R.pick(SAFE));
      const size = R.int(46, 76);
      dot = h('div', { class: 'pulse-dot', style: { left: R.int(10, 90) + '%', top: R.int(14, 86) + '%', width: size + 'px', height: size + 'px', background: color } });
      arena.append(dot);
      shownAt = performance.now();
      trialId = ctx.after(P.show, () => endTrial(false));
    }
    function respond() {
      if (!dot) {
        if (!idleFlagged && ctx.level) {
          idleFlagged = true;
          tint('err');
          ctx.wrong({ note: 'No dot was showing. Wait for red.' });
        }
        return;
      }
      if (answered) return;
      answered = true;
      ctx.clear(trialId);
      endTrial(true);
    }
    function endTrial(pressed) {
      const rt = performance.now() - shownAt;
      if (dot) { dot.remove(); dot = null; }
      if (isRed && pressed) { tint('hit'); ctx.correct({ rt, note: `Hit in ${Math.round(rt)} ms.` }); }
      else if (isRed) ctx.wrong({ note: 'Missed a red dot. React as soon as you see red.' });
      else if (pressed) { tint('err'); ctx.wrong({ note: "That dot wasn't red. Hold back on other colours." }); }
      else ctx.correct({ sound: false, flash: false, points: 2, levelDelta: 0, note: 'Good hold: that one was not red.' });
      const P = params(ctx.level);
      ctx.after(R.int(P.gapMin, P.gapMax), trial);
    }
    const onDown = (e) => { e.preventDefault(); respond(); };
    arena.addEventListener('pointerdown', onDown);
    return {
      start: () => ctx.after(1000, trial),
      onKey(e) { if (e.code === 'Space' || e.key === ' ') { e.preventDefault(); if (!e.repeat) respond(); } },
      destroy() { arena.removeEventListener('pointerdown', onDown); clearTimeout(bgTimer); },
    };
  },
});

/* =========================================================
   Face Read: recognise emotions in drawn faces
   ========================================================= */
registerGame({
  id: 'faces', group: 'people', name: 'Face Read', practiceFor: 'E-Motions', minutes: 4, practiceTrials: 6, practiceUnit: 'faces',
  blurb: 'Name the emotion on each face.',
  tests: 'Emotion recognition from facial expressions.',
  rules: [
    'A face appears. Choose the emotion that best matches its expression.',
    'The six emotions are happy, sad, angry, surprised, afraid and disgusted.',
    'Early levels show strong expressions and four options. Later levels show subtler expressions, all six options, and from level 7 the face only shows briefly.',
    'Answer within 8 seconds. Correct answers move you up a level.',
  ],
  controls: 'Click an emotion, or press its number key (1 to 6).',
  tip: 'Read the brows and mouth together. Raised inner brows suggest sad or afraid; lowered, pinched brows suggest angry or disgusted. Wide eyes split surprise (open round mouth) from fear (stretched mouth).',
  icon: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" fill="currentColor" opacity=".25"/><circle cx="14" cy="17" r="2.6" fill="currentColor"/><circle cx="26" cy="17" r="2.6" fill="currentColor"/><path d="M12.5 24.5 Q20 31 27.5 24.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  create(ctx) {
    const EMO = {
      happy: { label: 'Happy', browIn: -3, browOut: -3, eye: 0.6, smile: 1, open: 0.38, width: 30, blush: 1 },
      sad: { label: 'Sad', browIn: -12, browOut: 5, eye: 0.78, smile: -0.9, open: 0, width: 21, droop: 1 },
      angry: { label: 'Angry', browIn: 12, browOut: -4, pinch: 6, eye: 0.58, smile: -0.35, open: 0, width: 20, press: 1 },
      surprised: { label: 'Surprised', browIn: -16, browOut: -16, eye: 1.45, smile: 0, open: 1, width: 13 },
      afraid: { label: 'Afraid', browIn: -15, browOut: -4, pinch: 6, eye: 1.35, smile: -0.45, open: 0.5, width: 28 },
      disgusted: { label: 'Disgusted', browIn: 8, browOut: 1, pinch: 3, eye: 0.6, smile: -0.25, open: 0.2, width: 22, sneer: 1, wrinkle: 1 },
    };
    const KEYS = Object.keys(EMO);
    const NEUTRAL = { browIn: 0, browOut: 0, pinch: 0, eye: 1, smile: 0, open: 0, width: 23, blush: 0, droop: 0, press: 0, sneer: 0, wrinkle: 0 };
    const SKINS = ['#F7D7BF', '#EDC3A2', '#D9A47E', '#BC8159', '#8F5B3C', '#6A4128'];
    const HAIRS = ['#2B1D14', '#4A3020', '#7A4A26', '#C9A15B', '#191919', '#8E8E8E', '#A3522C'];
    const IRIS = ['#4B3621', '#2E5E8C', '#3F6B3A', '#6B4A2B', '#1F1F1F'];
    let uid = 0;

    function params(key, intensity) {
      const e = EMO[key], p = {};
      for (const k of Object.keys(NEUTRAL)) p[k] = NEUTRAL[k] + ((e[k] != null ? e[k] : NEUTRAL[k]) - NEUTRAL[k]) * intensity;
      return p;
    }
    function look() {
      return { skin: R.pick(SKINS), hair: R.pick(HAIRS), iris: R.pick(IRIS), w: R.int(62, 70), style: R.int(0, 2) };
    }
    function faceSVG(p, L) {
      const id = 'fc' + (++uid);
      const W = L.w, cy = 118, eyeY = 114, mouthY = 168;
      const shade = 'rgba(70,30,10,.22)';
      const browCol = L.hair === '#C9A15B' || L.hair === '#8E8E8E' ? '#6B5434' : L.hair;
      let back = '', front = '';
      if (L.style === 2) back = `<path d="M${100 - W - 8} 112 C ${100 - W - 14} -2, ${100 + W + 14} -2, ${100 + W + 8} 112 L ${100 + W + 10} 196 Q 100 214 ${100 - W - 10} 196 Z" fill="${L.hair}"/>`;
      if (L.style === 0) front = `<path d="M${100 - W - 1} 112 C ${100 - W - 6} 4, ${100 + W + 6} 4, ${100 + W + 1} 112 C ${100 + W - 6} 60, ${100 - W + 6} 60, ${100 - W - 1} 112 Z" fill="${L.hair}"/>`;
      else if (L.style === 1) front = `<path d="M${100 - W - 1} 114 C ${100 - W - 6} 4, ${100 + W + 6} 4, ${100 + W + 1} 114 C ${100 + W - 2} 80, ${100 + 30} 64, 100 70 C ${100 - 34} 74, ${100 - W + 4} 80, ${100 - W - 1} 114 Z" fill="${L.hair}"/>`;
      else front = `<path d="M${100 - W - 1} 112 C ${100 - W - 6} 4, ${100 + W + 6} 4, ${100 + W + 1} 112 C ${100 + W - 8} 56, ${100 - W + 8} 56, ${100 - W - 1} 112 Z" fill="${L.hair}"/>`;
      const ears = `<ellipse cx="${100 - W + 1}" cy="124" rx="9" ry="15" fill="${L.skin}"/><ellipse cx="${100 + W - 1}" cy="124" rx="9" ry="15" fill="${L.skin}"/>`;
      const head = `<ellipse cx="100" cy="${cy}" rx="${W}" ry="86" fill="${L.skin}"/>`;
      let eyes = '';
      for (const side of [-1, 1]) {
        const ex = 100 + side * 28;
        const ry = Math.max(3, 10 * p.eye);
        const rotA = side * p.droop * 9;
        const cid = `${id}e${side > 0 ? 'r' : 'l'}`;
        eyes += `<g transform="rotate(${rotA.toFixed(2)} ${ex} ${eyeY})"><clipPath id="${cid}"><ellipse cx="${ex}" cy="${eyeY}" rx="14" ry="${ry.toFixed(2)}"/></clipPath><ellipse cx="${ex}" cy="${eyeY}" rx="14" ry="${ry.toFixed(2)}" fill="#fff"/><g clip-path="url(#${cid})"><circle cx="${ex}" cy="${eyeY}" r="7.5" fill="${L.iris}"/><circle cx="${ex}" cy="${eyeY}" r="3.6" fill="#111"/><circle cx="${ex + 2.4}" cy="${eyeY - 2.6}" r="1.6" fill="#fff"/></g><path d="M${ex - 14} ${eyeY} A14 ${ry.toFixed(2)} 0 0 1 ${ex + 14} ${eyeY}" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/></g>`;
      }
      let brows = '';
      for (const side of [-1, 1]) {
        const ix = 100 + side * (13 - p.pinch), iy = 94 + p.browIn;
        const ox = 100 + side * 44, oy = 95 + p.browOut;
        const mx = (ix + ox) / 2, my = Math.min(iy, oy) - 5;
        brows += `<path d="M${ox} ${oy.toFixed(2)} Q ${mx} ${my.toFixed(2)} ${ix} ${iy.toFixed(2)}" fill="none" stroke="${browCol}" stroke-width="7" stroke-linecap="round"/>`;
      }
      const nose = `<path d="M100 124 Q 92 146 98 150 Q 102 152 107 148" fill="none" stroke="${shade}" stroke-width="3.5" stroke-linecap="round"/>`;
      const wrinkle = p.wrinkle > 0.05 ? `<g opacity="${p.wrinkle.toFixed(2)}" stroke="${shade}" stroke-width="2.6" fill="none" stroke-linecap="round"><path d="M92 115 q 8 -5 16 0"/><path d="M94 122 q 6 -4 12 0"/></g>` : '';
      const blush = p.blush > 0.05 ? `<g fill="#FF7A8A" opacity="${(0.32 * p.blush).toFixed(2)}"><circle cx="${100 - 42}" cy="146" r="12"/><circle cx="${100 + 42}" cy="146" r="12"/></g>` : '';
      const w = p.width;
      const cornerDy = -p.smile * 11;
      const lx = 100 - w, rx = 100 + w;
      const ly = mouthY + cornerDy + p.sneer * 3, ry2 = mouthY + cornerDy - p.sneer * 7;
      let mouth;
      if (p.open < 0.07) {
        const cyq = mouthY + p.smile * 10 - p.sneer * 4;
        mouth = `<path d="M${lx.toFixed(2)} ${ly.toFixed(2)} Q 100 ${cyq.toFixed(2)} ${rx.toFixed(2)} ${ry2.toFixed(2)}" fill="none" stroke="#8A3B3B" stroke-width="${(5 + p.press * 1.5).toFixed(2)}" stroke-linecap="round"/>`;
      } else {
        const up = mouthY + p.smile * 7 - p.open * 7 - p.sneer * 7;
        const lo = mouthY + p.smile * 12 + p.open * 22;
        const d = `M${lx.toFixed(2)} ${ly.toFixed(2)} Q 100 ${up.toFixed(2)} ${rx.toFixed(2)} ${ry2.toFixed(2)} Q 100 ${lo.toFixed(2)} ${lx.toFixed(2)} ${ly.toFixed(2)} Z`;
        const mid = 'm' + id;
        const teeth = p.smile > 0.4 && p.open > 0.15 ? `<clipPath id="${mid}"><path d="${d}"/></clipPath><rect x="${lx}" y="${(mouthY - 16).toFixed(2)}" width="${2 * w}" height="${(Math.min(up, ly) - mouthY + 24).toFixed(2)}" fill="#fff" clip-path="url(#${mid})"/>` : '';
        mouth = `<path d="${d}" fill="#6B1E2A"/>${teeth}<path d="${d}" fill="none" stroke="#8A3B3B" stroke-width="3" stroke-linejoin="round"/>`;
      }
      return `<svg viewBox="0 0 200 220" aria-hidden="true">${back}${ears}${head}${front}${blush}${brows}${eyes}${nose}${wrinkle}${mouth}</svg>`;
    }

    const view = h('div', { class: 'face' });
    const card = h('div', { class: 'face-card' });
    const mini = h('div', { class: 'mini-timer' }, h('i'));
    const opts = h('div', { class: 'face-opts' });
    view.append(card, mini, opts);
    ctx.stage.append(view);
    let answerKey = '', btns = [], locked = true, t0 = 0, limitId = null;

    function round() {
      const L = Math.min(ctx.level, 12);
      const intensity = Math.max(0.42, 1 - (L - 1) * 0.055);
      answerKey = R.pick(KEYS);
      card.classList.remove('hidden');
      card.innerHTML = faceSVG(params(answerKey, intensity), look());
      const choices = L <= 3 ? R.shuffle([answerKey].concat(R.sample(KEYS.filter((k) => k !== answerKey), 3))) : R.shuffle(KEYS);
      btns = choices.map((k, i) => h('button', { class: 'btn', type: 'button', 'data-k': k, onclick: () => pick(k) }, h('span', { class: 'key' }, String(i + 1)), EMO[k].label));
      opts.style.gridTemplateColumns = choices.length === 4 ? 'repeat(2, minmax(140px, 1fr))' : '';
      opts.replaceChildren(...btns);
      locked = false;
      t0 = performance.now();
      restartBar(mini, 8000);
      if (L >= 7) ctx.after(1800, () => card.classList.add('hidden'));
      limitId = ctx.after(8000, () => {
        if (locked) return;
        locked = true;
        mark(null);
        ctx.wrong({ note: `Time ran out. It was ${EMO[answerKey].label.toLowerCase()}.` });
        ctx.after(1200, round);
      });
    }
    function mark(chosen) {
      btns.forEach((b) => {
        if (b.dataset.k === answerKey) b.classList.add('good');
        else if (b.dataset.k === chosen) b.classList.add('bad');
      });
      card.classList.remove('hidden');
    }
    function pick(k) {
      if (locked) return;
      locked = true;
      ctx.clear(limitId);
      freezeBar(mini);
      const rt = performance.now() - t0;
      mark(k);
      if (k === answerKey) { ctx.correct({ rt, note: `Correct: ${EMO[k].label.toLowerCase()}.` }); ctx.after(650, round); }
      else { ctx.wrong({ rt, note: `It was ${EMO[answerKey].label.toLowerCase()}, not ${EMO[k].label.toLowerCase()}.` }); ctx.after(ctx.practice ? 2000 : 1100, round); }
    }
    return {
      start: round,
      onKey(e) {
        if (/^[1-6]$/.test(e.key)) {
          const b = btns[Number(e.key) - 1];
          if (b) { e.preventDefault(); pick(b.dataset.k); }
        }
      },
    };
  },
});
