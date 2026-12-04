/* =========================================================
   Accounts and saved scores (Firebase Authentication + Firestore)
   Passwords go straight to Firebase Authentication, which hashes them
   with scrypt. This site never sees, stores or logs a password.
   ========================================================= */
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCwUDH3QB3kmYn0wZMohreUcSq3KHxHaoA',
  authDomain: 'cognidrome-1970f.firebaseapp.com',
  projectId: 'cognidrome-1970f',
  storageBucket: 'cognidrome-1970f.firebasestorage.app',
  messagingSenderId: '367950216669',
  appId: '1:367950216669:web:15e9894e699431d80c8a34',
};
const FIREBASE_VERSION = '13.4.0';

/* The real backend. Tests swap in window.CognidromeBackend instead. */
function firebaseBackend() {
  let A, F, auth, db;
  const info = (u) => (u ? {
    uid: u.uid, email: u.email || '', name: u.displayName || '',
    provider: (u.providerData && u.providerData[0] && u.providerData[0].providerId) || 'password',
    lastSignIn: u.metadata && u.metadata.lastSignInTime ? Date.parse(u.metadata.lastSignInTime) : Date.now(),
  } : null);
  const runFields = (r) => {
    const o = { game: String(r.game), mode: r.mode === 'sprint' ? 'sprint' : 'full', score: Math.max(0, Math.round(r.score)), acc: Math.max(0, Math.min(100, Math.round(r.acc))), lvl: Math.max(1, Math.min(12, Math.round(r.lvl))) };
    if (r.correct != null) o.correct = Math.round(r.correct);
    if (r.wrong != null) o.wrong = Math.round(r.wrong);
    if (r.avgRt != null) o.avgRt = Number(r.avgRt);
    if (r.secs != null) o.secs = Math.round(r.secs);
    return o;
  };
  return {
    async init() {
      const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
      const [appM, authM, fsM] = await Promise.all([
        import(base + 'firebase-app.js'),
        import(base + 'firebase-auth.js'),
        import(base + 'firebase-firestore-lite.js'),
      ]);
      A = authM; F = fsM;
      const app = appM.initializeApp(FIREBASE_CONFIG);
      auth = A.getAuth(app);
      db = F.getFirestore(app);
    },
    onUser(cb) { A.onAuthStateChanged(auth, (u) => cb(info(u))); },
    async signUpEmail(name, email, password) {
      const cred = await A.createUserWithEmailAndPassword(auth, email, password);
      if (name) await A.updateProfile(cred.user, { displayName: name });
      return info(cred.user);
    },
    async signInEmail(email, password) { return info((await A.signInWithEmailAndPassword(auth, email, password)).user); },
    async signInGoogle() {
      const provider = new A.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      return info((await A.signInWithPopup(auth, provider)).user);
    },
    resetPassword(email) { return A.sendPasswordResetEmail(auth, email); },
    signOut() { return A.signOut(auth); },
    async getProfile(uid) {
      const s = await F.getDoc(F.doc(db, 'users', uid));
      return s.exists() ? s.data() : null;
    },
    createProfile(uid, data) { return F.setDoc(F.doc(db, 'users', uid), { ...data, createdAt: F.serverTimestamp() }); },
    mergeProfile(uid, data) { return F.setDoc(F.doc(db, 'users', uid), data, { merge: true }); },
    addRun(uid, r) { return F.addDoc(F.collection(db, 'users', uid, 'runs'), { ...runFields(r), at: F.serverTimestamp() }); },
    async addRuns(uid, runs) {
      for (let i = 0; i < runs.length; i += 400) {
        const batch = F.writeBatch(db);
        runs.slice(i, i + 400).forEach((r) => batch.set(F.doc(F.collection(db, 'users', uid, 'runs')), { ...runFields(r), at: F.Timestamp.fromMillis(r.atMs) }));
        await batch.commit();
      }
    },
    async listRuns(uid) {
      const q = F.query(F.collection(db, 'users', uid, 'runs'), F.orderBy('at', 'asc'), F.limit(5000));
      const snap = await F.getDocs(q);
      return snap.docs.map((d) => { const v = d.data(); return { ...v, id: d.id, at: v.at && v.at.toDate ? v.at.toDate() : new Date() }; });
    },
    async deleteEverything(uid) {
      const snap = await F.getDocs(F.collection(db, 'users', uid, 'runs'));
      const refs = snap.docs.map((d) => d.ref);
      for (let i = 0; i < refs.length; i += 400) {
        const batch = F.writeBatch(db);
        refs.slice(i, i + 400).forEach((r) => batch.delete(r));
        await batch.commit();
      }
      await F.deleteDoc(F.doc(db, 'users', uid));
      await A.deleteUser(auth.currentUser);
    },
  };
}

function friendlyError(e) {
  const code = (e && e.code) || '';
  const map = {
    'auth/invalid-email': "That email address doesn't look right.",
    'auth/missing-email': 'Enter your email address.',
    'auth/missing-password': 'Enter your password.',
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/invalid-login-credentials': 'Email or password is incorrect.',
    'auth/wrong-password': 'Email or password is incorrect.',
    'auth/user-not-found': 'Email or password is incorrect.',
    'auth/email-already-in-use': 'An account already uses this email. Sign in instead.',
    'auth/weak-password': 'Use at least 8 characters for your password.',
    'auth/password-does-not-meet-requirements': 'Use at least 8 characters for your password.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes, then try again.',
    'auth/popup-closed-by-user': 'The Google window closed before sign-in finished.',
    'auth/cancelled-popup-request': 'The Google window closed before sign-in finished.',
    'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.',
    'auth/network-request-failed': 'Network error. Check your connection and try again.',
    'auth/account-exists-with-different-credential': 'This email is already registered with a different sign-in method.',
    'auth/requires-recent-login': 'For security, sign out, sign back in, then try again.',
    'auth/unauthorized-domain': 'Sign-in is not enabled for this web address.',
    'permission-denied': 'The database refused that request.',
    unavailable: "Can't reach the database right now. Check your connection.",
  };
  return map[code] || 'Something went wrong. Please try again.';
}

const Cloud = (() => {
  let backend = null;
  let status = 'loading'; // loading | ready | offline
  let user = null;
  let profile = null;
  let runsCache = null;
  const subs = new Set();
  const emit = () => subs.forEach((fn) => { try { fn(); } catch (err) { console.error(err); } });

  async function ensureProfile(u) {
    let p = await backend.getProfile(u.uid);
    if (!p) {
      p = { name: u.name || (u.email ? u.email.split('@')[0] : ''), best: {} };
      await backend.createProfile(u.uid, p);
    }
    if (!p.best) p.best = {};
    return p;
  }

  let started = null;
  function start() {
    if (started) return started;
    started = (async () => {
      try {
        backend = window.CognidromeBackend || firebaseBackend();
        await backend.init();
        await new Promise((resolve) => {
          let first = true;
          backend.onUser(async (u) => {
            user = u; profile = null; runsCache = null;
            if (u) {
              try { profile = await ensureProfile(u); }
              catch (err) { console.warn('Could not load profile', err); profile = { name: u.name || '', best: {} }; }
            }
            status = 'ready';
            if (first) { first = false; resolve(); }
            emit();
          });
        });
      } catch (err) {
        console.warn('Accounts are unavailable right now', err);
        status = 'offline';
        emit();
      }
    })();
    return started;
  }

  return {
    start,
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    get status() { return status; },
    get user() { return user; },
    get profile() { return profile; },
    displayName() {
      if (!user) return '';
      return (profile && profile.name) || user.name || (user.email ? user.email.split('@')[0] : 'Account');
    },
    best(key) { return (profile && profile.best && profile.best[key]) || 0; },
    async signUp(name, email, password) {
      const u = await backend.signUpEmail(name, email, password);
      // the auth listener may already have created a profile before the name was set
      await backend.mergeProfile(u.uid, { name });
      if (profile) profile.name = name;
      if (user) user.name = name;
      emit();
    },
    signIn(email, password) { return backend.signInEmail(email, password); },
    google() { return backend.signInGoogle(); },
    resetPassword(email) { return backend.resetPassword(email); },
    async signOut() { await backend.signOut(); },
    async rename(name) {
      await backend.mergeProfile(user.uid, { name });
      profile.name = name;
      emit();
    },
    async saveRun(run) {
      if (!user) return { saved: false };
      await backend.addRun(user.uid, run);
      const key = run.game + ':' + run.mode;
      const prev = (profile && profile.best && profile.best[key]) || 0;
      let newBest = false;
      if (run.score > prev) {
        await backend.mergeProfile(user.uid, { best: { [key]: run.score } });
        profile.best = { ...(profile.best || {}), [key]: run.score };
        newBest = true;
      }
      runsCache = null;
      return { saved: true, newBest, prev };
    },
    async runs(force) {
      if (!user) return [];
      if (!runsCache || force) runsCache = await backend.listRuns(user.uid);
      return runsCache;
    },
    async importRuns(runs) {
      if (!user || !runs.length) return 0;
      await backend.addRuns(user.uid, runs);
      const best = { ...(profile.best || {}) };
      const changed = {};
      runs.forEach((r) => { const k = r.game + ':' + r.mode; if (r.score > (best[k] || 0)) { best[k] = r.score; changed[k] = r.score; } });
      await backend.mergeProfile(user.uid, { imported: true, ...(Object.keys(changed).length ? { best: changed } : {}) });
      profile.best = best;
      profile.imported = true;
      runsCache = null;
      return runs.length;
    },
    signedInRecently() { return !!user && Date.now() - (user.lastSignIn || 0) < 4.5 * 60 * 1000; },
    async deleteAccount() {
      await backend.deleteEverything(user.uid);
    },
  };
})();
