/* =========================================================
   Account screens: sign in, create account, profile, progress chart
   ========================================================= */
const accountButtons = new Set();
function accountButton(locked) {
  const b = h('button', { class: 'hl-tool hl-account' + (locked ? ' nav' : ''), type: 'button', tabindex: locked ? '-1' : null });
  b.addEventListener('click', () => (Cloud.user ? renderProfile() : renderAuth('signin')));
  accountButtons.add(b);
  paintAccountButton(b);
  return b;
}
function paintAccountButton(b) {
  if (Cloud.status === 'offline') { b.textContent = 'Accounts offline'; return; }
  if (Cloud.status === 'loading') { b.textContent = 'Account'; return; }
  b.textContent = Cloud.user ? Cloud.displayName() : 'Sign in';
}
function paintAccountButtons() {
  accountButtons.forEach((b) => { if (!b.isConnected) accountButtons.delete(b); else paintAccountButton(b); });
}

const dateFmt = new Intl.DateTimeFormat('en-NZ', { day: 'numeric', month: 'short' });
const dateLongFmt = new Intl.DateTimeFormat('en-NZ', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const gameById = (id) => GAMES.find((g) => g.id === id);

/* ---------- Sign in / create account ---------- */
function renderAuth(mode) {
  mode = mode === 'signup' ? 'signup' : 'signin';
  if (Cloud.user) return renderProfile();
  const msg = h('p', { class: 'form-msg', role: 'status', 'aria-live': 'polite' });
  const say = (text, tone) => { msg.textContent = text || ''; msg.className = 'form-msg' + (tone ? ' ' + tone : ''); };
  let busy = false;
  const setBusy = (on) => { busy = on; form.querySelectorAll('button, input').forEach((el) => { el.disabled = on; }); googleBtn.disabled = on; };

  const googleBtn = h('button', { class: 'btn outline google', type: 'button' }, 'Continue with Google');
  googleBtn.addEventListener('click', async () => {
    if (busy) return;
    say('Opening Google sign-in...');
    setBusy(true);
    try { await Cloud.google(); say('Signed in. Loading your profile...', 'ok'); if (Cloud.user && Cloud.profile) renderProfile(); }
    catch (err) { say(friendlyError(err), 'bad'); }
    finally { if (googleBtn.isConnected) setBusy(false); }
  });

  const signinBtn = h('button', { type: 'button', 'aria-pressed': String(mode === 'signin') }, 'Sign in');
  const signupBtn = h('button', { type: 'button', 'aria-pressed': String(mode === 'signup') }, 'Create account');
  signinBtn.onclick = () => renderAuth('signin');
  signupBtn.onclick = () => renderAuth('signup');

  const field = (label, attrs) => {
    const input = h('input', attrs);
    return { input, el: h('label', { class: 'field' }, h('span', {}, label), input) };
  };
  const name = field('Name', { type: 'text', autocomplete: 'name', maxlength: '60', required: true });
  const email = field('Email', { type: 'email', autocomplete: 'email', required: true, spellcheck: 'false' });
  const pw = field('Password', { type: 'password', autocomplete: mode === 'signup' ? 'new-password' : 'current-password', required: true, minlength: mode === 'signup' ? '8' : null });
  const pw2 = field('Confirm password', { type: 'password', autocomplete: 'new-password', required: true });
  const show = h('button', { class: 'btn link small-link', type: 'button' }, 'Show password');
  show.onclick = () => {
    const t = pw.input.type === 'password' ? 'text' : 'password';
    pw.input.type = t; pw2.input.type = t;
    show.textContent = t === 'password' ? 'Show password' : 'Hide password';
  };
  const submit = h('button', { class: 'btn primary', type: 'submit' }, mode === 'signup' ? 'Create account' : 'Sign in');
  const forgot = h('button', { class: 'btn link small-link', type: 'button' }, 'Forgot password?');
  forgot.onclick = async () => {
    const e = email.input.value.trim();
    if (!e) { say('Enter your email above first, then press Forgot password again.', 'bad'); email.input.focus(); return; }
    setBusy(true);
    try { await Cloud.resetPassword(e); say(`If an account exists for ${e}, a reset link is on its way. Check your inbox.`, 'ok'); }
    catch (err) { say(friendlyError(err), 'bad'); }
    finally { setBusy(false); }
  };

  const form = h('form', { class: 'form', novalidate: true },
    mode === 'signup' ? name.el : null,
    email.el, pw.el,
    mode === 'signup' ? pw2.el : null,
    h('div', { class: 'form-row' }, show, mode === 'signin' ? forgot : h('span', { class: 'small' }, 'At least 8 characters.')),
    submit, msg);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (busy) return;
    const e = email.input.value.trim();
    const p = pw.input.value;
    if (mode === 'signup') {
      const n = name.input.value.trim();
      if (!n) return say('Enter your name.', 'bad');
      if (!/^\S+@\S+\.\S+$/.test(e)) return say("That email address doesn't look right.", 'bad');
      if (p.length < 8) return say('Use at least 8 characters for your password.', 'bad');
      if (p !== pw2.input.value) return say("The two passwords don't match.", 'bad');
      setBusy(true); say('Creating your account...');
      try { await Cloud.signUp(n, e, p); say('Account created. Loading your profile...', 'ok'); if (Cloud.user && Cloud.profile && App.current === 'auth') renderProfile(); }
      catch (err) { say(friendlyError(err), 'bad'); setBusy(false); }
    } else {
      if (!e || !p) return say('Enter your email and password.', 'bad');
      setBusy(true); say('Signing in...');
      try { await Cloud.signIn(e, p); say('Signed in. Loading your profile...', 'ok'); if (Cloud.user && Cloud.profile && App.current === 'auth') renderProfile(); }
      catch (err) { say(friendlyError(err), 'bad'); setBusy(false); }
    }
  });

  let left;
  if (Cloud.status === 'offline') {
    left = block('Accounts are unavailable', 'alert', h('p', {}, "The account service couldn't load. Check your connection and reload the page. You can still play, and scores are kept in this browser."));
  } else {
    left = block(mode === 'signup' ? 'Create your account' : 'Sign in to your account', '',
      googleBtn,
      h('div', { class: 'or' }, 'or use email'),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Account action' }, signinBtn, signupBtn),
      form);
  }
  const right = h('div', {},
    block('What an account gives you', '', itemize([
      'Every timed run saved with its date, score, accuracy and level.',
      'Best scores for each game, on any device you sign in from.',
      'A progress graph for each game on your profile.',
    ])),
    block('How your password is protected', 'example', itemize([
      'Passwords go straight to Firebase Authentication, which stores only a salted scrypt hash. This site never sees or stores your password.',
      'With Google sign-in, your password stays with Google.',
      'Your scores are private: database rules only let you read and write your own runs.',
    ])));
  App.show(page({ title: mode === 'signup' ? 'Create an account' : 'Sign in', sub: 'Save your scores and track your progress over time.', body: h('div', { class: 'columns' }, left, right) }), 'auth');
  if (Cloud.status === 'loading') Cloud.start().then(() => { if (App.current === 'auth') renderAuth(mode); });
  if (Cloud.status !== 'offline') (mode === 'signup' ? name.input : email.input).focus({ preventScroll: true });
}

/* ---------- Profile ---------- */
function localUnsyncedRuns() {
  const hist = Store.get('hist', {});
  const out = [];
  Object.entries(hist).forEach(([game, list]) => (list || []).forEach((r) => {
    if (!r.c && gameById(game)) out.push({ game, mode: r.m === 'sprint' ? 'sprint' : 'full', score: r.s || 0, acc: r.a || 0, lvl: r.l || 1, atMs: r.d || Date.now(), secs: r.m === 'sprint' ? 60 : gameById(game).minutes * 60 });
  }));
  return out.sort((a, b) => a.atMs - b.atMs);
}
function markLocalSynced() {
  const hist = Store.get('hist', {});
  Object.values(hist).forEach((list) => (list || []).forEach((r) => { r.c = 1; }));
  Store.set('hist', hist);
}

function renderProfile() {
  if (!Cloud.user) return renderAuth('signin');
  const body = h('div', {}, h('p', { class: 'small' }, 'Loading your runs...'));
  App.show(page({ title: Cloud.displayName(), sub: Cloud.user.email, body }), 'profile');
  Cloud.runs(true).then((runs) => { if (App.current === 'profile') buildProfile(body, runs); })
    .catch((err) => { body.replaceChildren(block("Couldn't load your runs", 'alert', h('p', {}, friendlyError(err)), h('button', { class: 'btn outline', type: 'button', onclick: renderProfile }, 'Try again'))); });
}

function buildProfile(body, runs) {
  const played = new Set(runs.map((r) => r.game));
  const secs = runs.reduce((a, r) => a + (r.secs || (r.mode === 'sprint' ? 60 : ((gameById(r.game) || { minutes: 3 }).minutes * 60))), 0);
  const hours = Math.floor(secs / 3600), mins = Math.round((secs % 3600) / 60);
  const stats = h('div', { class: 'stat-row' },
    h('div', {}, h('span', {}, 'Timed runs'), h('b', {}, String(runs.length))),
    h('div', {}, h('span', {}, 'Time practised'), h('b', {}, hours ? `${hours} h ${mins} min` : `${mins} min`)),
    h('div', {}, h('span', {}, 'Games played'), h('b', {}, `${played.size} of ${GAMES.length}`)),
    h('div', {}, h('span', {}, 'Last played'), h('b', {}, runs.length ? dateFmt.format(runs[runs.length - 1].at) : 'Not yet')));

  // progress chart with game dropdown and run-length toggle
  const lastGame = runs.length ? runs[runs.length - 1].game : GAMES[0].id;
  const counts = {};
  runs.forEach((r) => { counts[r.game] = (counts[r.game] || 0) + 1; });
  const select = h('select', { class: 'select', 'aria-label': 'Game' },
    GAMES.map((g) => h('option', { value: g.id, selected: g.id === lastGame ? true : null }, `${g.name} (${counts[g.id] ? counts[g.id] + (counts[g.id] === 1 ? ' run' : ' runs') : 'no runs yet'})`)));
  const fullBtn = h('button', { type: 'button' }, 'Full length');
  const sprintBtn = h('button', { type: 'button' }, 'Sprint');
  const seg = h('div', { class: 'seg seg-inline', role: 'group', 'aria-label': 'Run length' }, fullBtn, sprintBtn);
  const chartHost = h('div', {});
  let mode = null;
  const draw = () => {
    const g = select.value;
    const forGame = runs.filter((r) => r.game === g);
    if (!mode) mode = forGame.filter((r) => r.mode === 'sprint').length > forGame.filter((r) => r.mode === 'full').length ? 'sprint' : 'full';
    fullBtn.setAttribute('aria-pressed', String(mode === 'full'));
    sprintBtn.setAttribute('aria-pressed', String(mode === 'sprint'));
    chartHost.replaceChildren(progressView(gameById(g), forGame.filter((r) => r.mode === mode), mode));
  };
  select.addEventListener('change', () => { mode = null; draw(); });
  fullBtn.onclick = () => { mode = 'full'; draw(); };
  sprintBtn.onclick = () => { mode = 'sprint'; draw(); };
  draw();

  // best scores table
  const bestRows = GAMES.map((g) => {
    const mine = runs.filter((r) => r.game === g.id);
    const bf = Math.max(Cloud.best(g.id + ':full'), ...mine.filter((r) => r.mode === 'full').map((r) => r.score), 0);
    const bs = Math.max(Cloud.best(g.id + ':sprint'), ...mine.filter((r) => r.mode === 'sprint').map((r) => r.score), 0);
    return [g.name, bf || '', bs || '', mine.length || '', mine.length ? dateFmt.format(mine[mine.length - 1].at) : ''];
  });
  const recent = runs.slice(-10).reverse().map((r) => [(gameById(r.game) || { name: r.game }).name, r.mode === 'sprint' ? 'Sprint' : 'Full', r.score, r.acc + '%', r.lvl, dateLongFmt.format(r.at)]);

  // local runs not yet in the account
  const pending = localUnsyncedRuns();
  let importBlock = null;
  if (pending.length) {
    const status = h('p', { class: 'small' });
    const btn = h('button', { class: 'btn outline', type: 'button' }, `Import ${pending.length} ${pending.length === 1 ? 'run' : 'runs'}`);
    btn.onclick = async () => {
      btn.disabled = true; status.textContent = 'Importing...';
      try { await Cloud.importRuns(pending); markLocalSynced(); renderProfile(); }
      catch (err) { status.textContent = friendlyError(err); btn.disabled = false; }
    };
    importBlock = block('Scores saved in this browser', 'example',
      h('p', {}, `This browser has ${pending.length} timed ${pending.length === 1 ? 'run' : 'runs'} from before you signed in. Add them to your account so they appear in your history and graphs.`),
      h('div', { class: 'actions' }, btn), status);
  }

  // account actions
  const nameInput = h('input', { type: 'text', value: Cloud.displayName(), maxlength: '60', 'aria-label': 'Display name' });
  const nameMsg = h('span', { class: 'small' });
  const saveName = h('button', { class: 'btn outline', type: 'button' }, 'Save name');
  saveName.onclick = async () => {
    const n = nameInput.value.trim();
    if (!n) { nameMsg.textContent = 'Enter a name.'; return; }
    try { await Cloud.rename(n); nameMsg.textContent = 'Saved.'; }
    catch (err) { nameMsg.textContent = friendlyError(err); }
  };
  const signOutBtn = h('button', { class: 'btn primary', type: 'button' }, 'Sign out');
  signOutBtn.onclick = async () => { await Cloud.signOut(); renderHome(); };
  const delArea = h('div', {});
  const delBtn = h('button', { class: 'btn link danger-link', type: 'button' }, 'Delete my account');
  delBtn.onclick = () => {
    const msgP = h('p', { class: 'small' });
    const yes = h('button', { class: 'btn danger', type: 'button' }, 'Yes, delete everything');
    const no = h('button', { class: 'btn outline', type: 'button' }, 'Cancel');
    no.onclick = () => delArea.replaceChildren(delBtn);
    yes.onclick = async () => {
      if (!Cloud.signedInRecently()) { msgP.textContent = 'For security, sign out and sign back in, then delete your account within 5 minutes.'; return; }
      yes.disabled = true; no.disabled = true; msgP.textContent = 'Deleting...';
      try { await Cloud.deleteAccount(); renderHome(); }
      catch (err) { msgP.textContent = friendlyError(err); yes.disabled = false; no.disabled = false; }
    };
    delArea.replaceChildren(block('Delete your account?', 'alert',
      h('p', {}, `This permanently deletes your account and all ${runs.length} saved ${runs.length === 1 ? 'run' : 'runs'}. It can't be undone.`),
      h('div', { class: 'actions' }, yes, no), msgP));
  };

  body.replaceChildren(...[
    stats,
    importBlock,
    h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, 'Progress over time'), h('p', {}, 'Every timed run for one game, oldest to newest.')),
      h('div', { class: 'chart-controls' }, h('label', { class: 'ctl' }, h('span', {}, 'Game'), select), seg),
      chartHost),
    h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, 'Best scores by game'), h('p', {}, 'Full-length and one minute sprint runs are scored separately.')),
      booktabs(['Game', 'Best, full', 'Best, sprint', 'Runs', 'Last played'], bestRows, [1, 2, 3])),
    runs.length ? h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, 'Recent runs')),
      booktabs(['Game', 'Length', 'Score', 'Accuracy', 'Level', 'When'], recent, [2, 3, 4])) : null,
    h('section', { class: 'section' },
      h('div', { class: 'section-head' }, h('h2', {}, 'Account')),
      h('div', { class: 'columns' },
        block('Profile', '',
          h('label', { class: 'field' }, h('span', {}, 'Display name'), nameInput),
          h('div', { class: 'actions' }, saveName, nameMsg),
          h('p', { class: 'small' }, `Signed in as ${Cloud.user.email || 'Google account'}.`)),
        h('div', { class: 'stack' }, signOutBtn, delArea))),
  ].filter(Boolean));
  delArea.append(delBtn);
}

/* ---------- Progress chart (SVG, pgfplots-style) ---------- */
const SERIES = { score: '#4656C8', best: '#C27C00' };
function niceStep(raw) {
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
function progressView(g, runs, mode) {
  const wrap = h('div', { class: 'progress-view' });
  if (!runs.length) {
    wrap.append(h('div', { class: 'chart-empty' },
      h('p', {}, `No ${mode === 'sprint' ? 'sprint' : 'full-length'} runs of ${g.name} yet. Finish a timed run and it will appear here.`),
      h('button', { class: 'btn primary', type: 'button', onclick: () => { App.duration = mode; Store.set('duration', mode); renderIntro(g); } }, `Play ${g.name}`)));
    return wrap;
  }
  const n = runs.length;
  let running = 0;
  const best = runs.map((r) => (running = Math.max(running, r.score)));
  const top = Math.max(...best, 1);
  const step = niceStep(top / 4);
  const maxY = Math.ceil((top * 1.06) / step) * step;
  const W = 820, H = 340, m = { l: 62, r: 86, t: 22, b: 56 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const X = (i) => m.l + (n === 1 ? iw / 2 : (i * iw) / (n - 1));
  const Y = (v) => m.t + ih - (v / maxY) * ih;
  const f1 = (v) => v.toFixed(1);
  let s = '';
  for (let t = 0; t <= maxY + 1e-9; t += step) {
    s += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${f1(Y(t))}" y2="${f1(Y(t))}"/>`;
    s += `<text class="tick" x="${m.l - 10}" y="${f1(Y(t) + 4.5)}" text-anchor="end">${Math.round(t).toLocaleString('en-NZ')}</text>`;
  }
  s += `<line class="axis" x1="${m.l}" x2="${W - m.r}" y1="${f1(Y(0))}" y2="${f1(Y(0))}"/>`;
  const labelCount = Math.min(n, 6);
  const spanDays = (runs[n - 1].at - runs[0].at) / 864e5;
  const fmt = spanDays > 300 ? new Intl.DateTimeFormat('en-NZ', { month: 'short', year: '2-digit' }) : dateFmt;
  const used = new Set();
  for (let k = 0; k < labelCount; k++) {
    const i = labelCount === 1 ? 0 : Math.round((k * (n - 1)) / (labelCount - 1));
    if (used.has(i)) continue;
    used.add(i);
    s += `<line class="xtick" x1="${f1(X(i))}" x2="${f1(X(i))}" y1="${f1(Y(0))}" y2="${f1(Y(0) + 5)}"/>`;
    s += `<text class="tick" x="${f1(X(i))}" y="${f1(Y(0) + 22)}" text-anchor="middle">${fmt.format(runs[i].at)}</text>`;
  }
  s += `<text class="axis-title" x="${m.l + iw / 2}" y="${H - 10}" text-anchor="middle">Timed runs, oldest to newest</text>`;
  s += `<text class="axis-title" x="${m.l - 10}" y="${m.t - 8}" text-anchor="end">Points</text>`;
  const pts = runs.map((r, i) => [X(i), Y(r.score)]);
  if (n > 1) {
    s += `<path class="area" fill="${SERIES.score}" d="M${f1(pts[0][0])} ${f1(Y(0))} ${pts.map((p) => `L${f1(p[0])} ${f1(p[1])}`).join(' ')} L${f1(pts[n - 1][0])} ${f1(Y(0))} Z"/>`;
    let d = `M${f1(X(0))} ${f1(Y(best[0]))}`;
    for (let i = 1; i < n; i++) d += ` H${f1(X(i))} V${f1(Y(best[i]))}`;
    s += `<path class="line" stroke="${SERIES.best}" d="${d}"/>`;
    s += `<path class="line" stroke="${SERIES.score}" d="M${pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join(' L')}"/>`;
  }
  if (n <= 80) pts.forEach((p) => { s += `<circle class="dot" cx="${f1(p[0])}" cy="${f1(p[1])}" r="4.5" fill="${SERIES.score}"/>`; });
  else s += `<circle class="dot" cx="${f1(pts[n - 1][0])}" cy="${f1(pts[n - 1][1])}" r="4.5" fill="${SERIES.score}"/>`;
  // selective direct labels at the right end
  const lastY = Y(runs[n - 1].score), bestY = Y(best[n - 1]);
  const ex = X(n - 1) + 12;
  s += `<text class="end" x="${f1(ex)}" y="${f1(bestY + 4.5)}">Best ${best[n - 1]}</text>`;
  if (Math.abs(lastY - bestY) >= 16) s += `<text class="end" x="${f1(ex)}" y="${f1(lastY + 4.5)}">Latest ${runs[n - 1].score}</text>`;
  s += `<line class="cross" x1="0" x2="0" y1="${m.t}" y2="${f1(Y(0))}" visibility="hidden"/>`;
  s += `<circle class="hi" r="6" fill="${SERIES.score}" visibility="hidden"/><circle class="hi-best" r="5" fill="${SERIES.best}" visibility="hidden"/>`;
  s += `<rect class="hit" x="${m.l - 10}" y="${m.t}" width="${iw + 20}" height="${ih + 10}" fill="transparent"/>`;

  const svg = h('div', { class: 'chart-svg', html: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${g.name} score for each timed run, with best so far">${s}</svg>` });
  const tip = h('div', { class: 'chart-tip', 'aria-hidden': 'true' });
  const legend = h('div', { class: 'legend' },
    h('span', {}, h('i', { style: { background: SERIES.score } }), 'Score per run'),
    h('span', {}, h('i', { style: { background: SERIES.best } }), 'Best so far'));
  const chart = h('div', { class: 'chart', tabindex: '0', 'aria-label': 'Progress chart. Use the left and right arrow keys to read each run.' }, svg, tip);
  const svgEl = svg.firstChild;
  const cross = svgEl.querySelector('.cross'), hi = svgEl.querySelector('.hi'), hiB = svgEl.querySelector('.hi-best');
  let cur = -1;
  function showAt(i) {
    cur = Math.max(0, Math.min(n - 1, i));
    const r = runs[cur];
    const x = X(cur);
    cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.setAttribute('visibility', 'visible');
    hi.setAttribute('cx', x); hi.setAttribute('cy', Y(r.score)); hi.setAttribute('visibility', 'visible');
    hiB.setAttribute('cx', x); hiB.setAttribute('cy', Y(best[cur])); hiB.setAttribute('visibility', best[cur] !== r.score ? 'visible' : 'hidden');
    const rows = [['Score', String(r.score)], ['Best so far', String(best[cur])], ['Accuracy', r.acc + '%'], ['Highest level', String(r.lvl)]];
    tip.replaceChildren(
      h('div', { class: 'tip-head' }, `Run ${cur + 1} of ${n}`),
      h('div', { class: 'tip-date' }, dateLongFmt.format(r.at)),
      ...rows.map(([k, v], j) => h('div', { class: 'tip-row' }, j < 2 ? h('i', { style: { background: j === 0 ? SERIES.score : SERIES.best } }) : h('i', { class: 'blank' }), h('span', {}, k), h('b', {}, v))));
    const pct = x / W;
    tip.style.left = (pct * 100) + '%';
    tip.style.transform = pct > 0.62 ? 'translate(calc(-100% - 14px), 0)' : 'translate(14px, 0)';
    tip.classList.add('on');
  }
  function hide() {
    cross.setAttribute('visibility', 'hidden'); hi.setAttribute('visibility', 'hidden'); hiB.setAttribute('visibility', 'hidden');
    tip.classList.remove('on');
  }
  svgEl.addEventListener('pointermove', (e) => {
    const rect = svgEl.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    showAt(n === 1 ? 0 : Math.round(((px - m.l) / iw) * (n - 1)));
  });
  svgEl.addEventListener('pointerleave', hide);
  chart.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); showAt(cur < 0 ? n - 1 : cur + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); showAt(cur < 0 ? n - 1 : cur - 1); }
    else if (e.key === 'Escape') hide();
  });
  chart.addEventListener('blur', hide);

  // summary and table view
  const lastFive = runs.slice(-5);
  const avg5 = Math.round(lastFive.reduce((a, r) => a + r.score, 0) / lastFive.length);
  const change = runs[n - 1].score - runs[0].score;
  const summary = h('div', { class: 'track-top chart-summary' },
    h('span', { class: 'chip' }, 'Runs ', h('b', {}, String(n))),
    h('span', { class: 'chip' }, 'Best ', h('b', {}, String(best[n - 1]))),
    h('span', { class: 'chip' }, 'Average of last 5 ', h('b', {}, String(avg5))),
    n > 1 ? h('span', { class: 'chip' }, 'Since first run ', h('b', {}, (change >= 0 ? '+' : '') + change)) : null);
  const tableHost = h('div', {});
  const tableBtn = h('button', { class: 'btn link', type: 'button' }, 'Show these runs as a table');
  tableBtn.onclick = () => {
    if (tableHost.firstChild) { tableHost.replaceChildren(); tableBtn.textContent = 'Show these runs as a table'; return; }
    tableHost.replaceChildren(booktabs(['Run', 'When', 'Score', 'Best so far', 'Accuracy', 'Level'],
      runs.map((r, i) => [i + 1, dateLongFmt.format(r.at), r.score, best[i], r.acc + '%', r.lvl]).reverse(), [0, 2, 3, 4, 5]));
    tableBtn.textContent = 'Hide the table';
  };
  wrap.append(legend, chart, summary, tableBtn, tableHost);
  return wrap;
}
