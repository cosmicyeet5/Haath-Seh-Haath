(function () {
  const LANG = document.body.dataset.lang || "";
  const T = window.STRINGS[LANG] || window.STRINGS.en;
  const TOPICS = window.TOPICS;
  const app = document.getElementById("app");

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fill = (str, vals) => str.replace(/\{(\w+)\}/g, (_, k) => vals[k] != null ? vals[k] : "");
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  // Page changes: the new page slides in (View Transitions where supported) and its tiles rise in turn.
  // The very first page is drawn straight away, with no transition, so nothing waits.
  const reduced = () => !!(window.HSHPrefs && window.HSHPrefs.reduced());
  const toTop = () => window.scrollTo({ top: 0, behavior: "instant" });
  let booted = false;
  function go(draw) {
    const run = () => { app.classList.add("enter"); draw(); };
    if (booted && document.startViewTransition && !reduced() && !document.hidden && !document.querySelector(".sheet:not(.closing)")) document.startViewTransition(run);
    else run();
    booted = true;
  }
  // Redraw in place (for example after closing a sign), without replaying the entrance.
  function quiet(draw) { app.classList.remove("enter"); draw(); }


  // The logo: two hands meeting on a sun-yellow sticker, a little spark above.
  // Each part has its own class so the opening animation can move them.
  const hand = fill => `<g transform="translate(33.5 67) rotate(16)">
      <path d="M-7.5 0V-18.5M-2.5 0V-25M2.5 0V-27.5M7.5 0V-24.5M8.5 9.5L17 -.5" stroke="#22092F" stroke-width="10.5" stroke-linecap="round" fill="none"/>
      <rect x="-13" y="-8" width="26" height="28" rx="10.5" fill="#22092F"/>
      <path d="M-7.5 0V-18.5M-2.5 0V-25M2.5 0V-27.5M7.5 0V-24.5M8.5 9.5L17 -.5" stroke="${fill}" stroke-width="5.5" stroke-linecap="round" fill="none"/>
      <rect x="-9.6" y="-4.6" width="19.2" height="21.2" rx="7.6" fill="${fill}"/>
      <ellipse cx="-3.5" cy="3" rx="2.6" ry="5" fill="#fff" opacity=".35"/>
    </g>`;
  const mark = cls => `<svg class="mark${cls ? " " + cls : ""}" viewBox="0 0 100 100" aria-hidden="true">
    <g class="disc"><circle cx="50" cy="53" r="44" fill="#FFC72C" stroke="#22092F" stroke-width="4"/>
      <circle cx="50" cy="53" r="36" fill="none" stroke="#22092F" stroke-width="2.2" stroke-dasharray=".1 6.2" stroke-linecap="round" opacity=".45"/></g>
    <g class="hl">${hand("#E0115F")}</g>
    <g class="hr"><g transform="translate(100 0) scale(-1 1)">${hand("#7A2CF5")}</g></g>
    <g class="spark"><path d="M50 4.5l3.2 8.3 8.3 3.2-8.3 3.2L50 27.5l-3.2-8.3-8.3-3.2 8.3-3.2z" fill="#fff" stroke="#22092F" stroke-width="2.6" stroke-linejoin="round"/></g>
  </svg>`;

  // Drawn icons, one stroke weight, so buttons do not depend on emoji.
  const ICONS = {
    back: '<path d="M15 5l-7 7 7 7"/>',
    next: '<path d="M9 5l7 7-7 7"/>',
    play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
    again: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5"/><path d="M4.5 4.5V9H9"/>',
    slow: '<path d="M2.5 16h17"/><path d="M5 16c0-4 3-7.2 6.8-7.2s6.8 3.2 6.8 7.2"/><path d="M18.4 12.6c.9-1.6 2.3-2 3.1-1.8"/><path d="M7 16v2.6M16.4 16v2.6"/><path d="M9.5 9.6l1.6 6.4M14.2 9.6l-1.6 6.4"/>',
    mirror: '<path d="M12 3v18"/><path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
    camera: '<path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h2l1.5-2h6l1.5 2h2A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    star: '<path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.3l-5.8 3.1 1.1-6.4-4.7-4.6 6.5-.9z" fill="currentColor" stroke-width="1.6"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    skip: '<path d="M5 5l7 7-7 7M13 5l7 7-7 7"/>'
  };
  const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`;
  const prefsBtn = strings => window.HSHPrefs ? window.HSHPrefs.button(strings) : "";

  // ---------- Opening animation ----------
  // Plays once per visit (not again when moving between pages or languages), over the page that is
  // already drawn underneath, so it never delays anything. A tap or any key skips it. It is left out
  // when animations are turned down.
  function intro() {
    let seen = false;
    try { seen = sessionStorage.getItem("hsh-intro") === "1"; sessionStorage.setItem("hsh-intro", "1"); } catch (e) {}
    if (seen || reduced()) return;
    const pc = ["#FF3D7F", "#FF8A1F", "#FFC72C", "#22B866", "#12B5CB", "#3E5CFF", "#8A4DFF"];
    const petals = Array.from({ length: 21 }, (_, k) => `<i style="--a:${Math.round(k * 360 / 21)}deg;--d:${95 + (k % 3) * 34}px;--pc:${pc[k % 7]}"></i>`).join("");
    let n = 0;
    const word = "Haath Se Haath".split(" ").map(w => `<b>${Array.from(w).map(c => `<i style="--k:${n++}">${esc(c)}</i>`).join("")}</b>`).join("");
    const el = document.createElement("div");
    el.className = "intro"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<div class="imark"><div class="petals">${petals}</div>${mark()}</div><div class="iword">${word}</div><div class="isub" lang="hi">हाथ से हाथ</div>`;
    // The opening closes into the logo in the top bar.
    const m = document.querySelector(".brand .mark");
    if (m) { const r = m.getBoundingClientRect(); el.style.setProperty("--ox", Math.round(r.left + r.width / 2) + "px"); el.style.setProperty("--oy", Math.round(r.top + r.height / 2) + "px"); }
    document.body.appendChild(el);
    const done = () => { if (el.isConnected) el.remove(); document.removeEventListener("keydown", skip, true); };
    const skip = () => { if (!el.isConnected) return; el.classList.add("skip"); setTimeout(done, 220); };
    el.addEventListener("animationend", e => { if (e.target === el && e.animationName === "introOut") done(); });
    el.addEventListener("pointerdown", skip);
    document.addEventListener("keydown", skip, true);
    setTimeout(done, 3200);
  }
  const gIcon = `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

  // ---------- Language chooser (index page) ----------
  if (!LANG) {
    const last = store.get("hsh-lang", "");
    const colors = { en: "--teal", hi: "--rose", mr: "--violet" };
    const blurbs = { en: "Learn in English", hi: "हिंदी में सीखें", mr: "मराठीत शिका" };
    app.classList.add("enter");
    app.innerHTML = `<header class="band gutter"><div class="inner topbar"><span class="brand">${mark()}<span><b>Haath Se Haath</b><span class="tag">हाथ से हाथ</span></span></span>
        <div class="tools solo">${prefsBtn(window.STRINGS.en)}</div></div></header>
      <main class="gutter authwrap"><div class="langhero">
        ${mark("big")}
        <h1 class="display">Choose your language</h1>
        <p>अपनी भाषा चुनें · तुमची भाषा निवडा</p>
        <nav class="langgrid">${window.LANGS.map((l, n) => `
          <a class="langbtn" href="${l.page}" style="--i:${n + 1}" lang="${l.code}">
            <span class="lg" style="background:var(${colors[l.code]})" aria-hidden="true">${l.code === "en" ? "A" : l.code === "hi" ? "अ" : "म"}</span>
            <span><b>${l.label}</b><span>${blurbs[l.code]}</span></span>
            ${l.code === last ? `<span class="lastmark">${icon("check")}</span>` : ""}
          </a>`).join("")}</nav>
      </div></main>`;
    intro();
    return;
  }
  store.set("hsh-lang", LANG);
  document.documentElement.lang = LANG;

  const word = s => s.word[LANG] || s.word.en;
  const topicOf = s => TOPICS.find(t => t.signs.includes(s));
  const label = (t, s) => t.id === "alphabet" ? `${T.letter} ${s.glyph}` : t.id === "numbers" ? `${s.glyph} · ${word(s)}` : word(s);

  // ---------- Accounts and saved progress ----------
  // Guest progress lives in this browser. Signed-in progress lives in Firestore at progress/{uid}.
  const cfg = window.FIREBASE_CONFIG || {};
  const cloudReady = !!cfg.apiKey;
  let fb = null;          // { auth, db } once Firebase is loaded
  let user = null;        // { uid, name, email } when signed in
  let stars = store.get("hsh-stars", {});
  let saveTimer = null;

  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  async function initFirebase() {
    const base = "https://cdn.jsdelivr.net/npm/firebase@10.12.2/";
    await loadScript(base + "firebase-app-compat.js");
    await loadScript(base + "firebase-auth-compat.js");
    await loadScript(base + "firebase-firestore-compat.js");
    firebase.initializeApp(cfg);
    fb = { auth: firebase.auth(), db: firebase.firestore() };
    fb.auth.languageCode = LANG;
    fb.auth.onAuthStateChanged(async u => {
      if (u) {
        user = { uid: u.uid, name: u.displayName || (u.email || "").split("@")[0], email: u.email };
        try {
          const doc = await fb.db.collection("progress").doc(u.uid).get();
          const cloud = (doc.exists && doc.data().stars) || {};
          // Keep stars earned as a guest on this device too.
          const local = store.get("hsh-stars", {});
          stars = Object.assign({}, cloud);
          Object.keys(local).forEach(k => { if (local[k]) stars[k] = true; });
          saveNow();
        } catch (e) { console.warn("Could not load progress", e); }
      } else {
        user = null;
        stars = store.get("hsh-stars", {});
      }
      if (parse().page === "signin") visit("", true);
      if (!overlay) show();
    });
  }
  function saveNow() {
    store.set("hsh-stars", user ? {} : stars);
    if (user && fb) {
      fb.db.collection("progress").doc(user.uid).set({
        stars, name: user.name || "", lang: LANG, updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true }).catch(e => console.warn("Could not save progress", e));
    }
  }
  function save() { if (!user) store.set("hsh-stars", stars); clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); }

  // ---------- Which signs can be learned ----------
  // A sign with no video and no picture has nothing to copy, so it says "coming soon": it has no star and no camera
  // check, isn't in the game, and isn't counted in the progress. (Stars already saved for it are kept.)
  const canLearn = s => videoSource(topicOf(s), s).kind !== "none" || !!pictureOf(s);
  const ready = t => t.signs.filter(s => s.ready);
  // Signs to learn first, "coming soon" signs last. Returns true if anything changed.
  function sortSigns() {
    let changed = false;
    TOPICS.forEach(t => {
      t.signs.forEach(s => { const r = canLearn(s); if (r !== s.ready) changed = true; s.ready = r; });
      t.signs.sort((a, b) => (b.ready - a.ready) || (a.first - b.first)).forEach((s, i) => { s.i = i; });
    });
    return changed;
  }
  TOPICS.forEach(t => t.signs.forEach((s, i) => { s.first = i; }));
  const starCount = t => (t ? [t] : TOPICS).reduce((n, x) => n + ready(x).filter(s => stars[s.key]).length, 0);

  // ---------- Shared pieces ----------
  const langNav = () => `<nav class="langs" aria-label="${esc(T.language)}">${window.LANGS.map(l => `<a href="${l.page}${current ? "#" + current.id : ""}" lang="${l.code}"${l.code === LANG ? ' aria-current="page"' : ""}>${l.code === "en" ? "EN" : l.code === "hi" ? "हिं" : "म"}</a>`).join("")}</nav>`;
  function topbar() {
    const who = user ? (user.name || user.email) : T.guestName;
    return `<div class="inner topbar">
      <button class="brand" data-go="home" aria-label="${esc(T.brand)}">${mark()}<span><b>${esc(T.brand)}</b><span class="tag">${esc(T.tagline)}</span></span></button>
      <div class="tools">
        ${langNav()}
        <span class="pill starpill" title="${esc(T.starsTitle)}"><span class="s">${icon("star")}</span>${starCount()}<span class="sr">${esc(T.starsTitle)}</span></span>
        ${cloudReady ? `<div class="acct">
          <button class="pill avatarbtn" data-acct aria-expanded="false" aria-controls="acctmenu" aria-label="${esc(T.account)}: ${esc(who)}"><span class="avatar" aria-hidden="true">${esc((who || "?").trim().charAt(0).toUpperCase())}</span><span class="who">${esc(who)}</span></button>
          <div class="acctmenu" id="acctmenu" hidden><b>${esc(who)}</b><span>${esc(user ? T.savedCloud : T.savedLocal)}</span><button class="smallbtn" ${user ? "data-signout" : "data-signin"}>${esc(user ? T.signOut : T.signIn)}</button></div>
        </div>` : ""}
        ${prefsBtn(T)}
      </div>
    </div>
    ${progressBar()}`;
  }
  // How far the family has got: stars earned out of every sign on the site. The rainbow fills in as they learn.
  function progressBar() {
    const total = TOPICS.reduce((n, t) => n + ready(t).length, 0);
    const n = starCount();
    const text = fill(T.practised, { a: n, b: total });
    return `<div class="inner progress" role="progressbar" aria-label="${esc(T.starsTitle)}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${n}" aria-valuetext="${esc(text)}">
      <span class="ptrack" style="--p:${(n / total * 100).toFixed(1)}%" aria-hidden="true"></span>
      <span class="plabel" aria-hidden="true">${icon("star")}${esc(text)}</span>
    </div>`;
  }
  function acctMenu(open) {
    const m = document.getElementById("acctmenu"), b = document.querySelector("[data-acct]");
    if (!m || !b) return;
    if (open == null) open = m.hidden;
    m.hidden = !open; b.setAttribute("aria-expanded", open);
    if (open) { const s = m.querySelector("button"); if (s) s.focus(); }
  }
  const dots = n => `<span class="dots" aria-hidden="true">${"<i></i>".repeat(n)}</span>`;
  function cardPic(s) {
    if (s.glyph) return `<span class="glyph">${esc(s.glyph)}</span>${s.dots ? dots(s.dots) : `<span class="mini">${s.pic}</span>`}`;
    return `<span class="pic">${s.pic}</span>`;
  }

  // ---------- Sign-in page ----------
  // Opened from the account button, and only when sign-in is switched on (firebase-config.js). The site never asks
  // anyone to sign in before showing a sign.
  let authView = "signin"; // or "create"
  function signinPage(msg) {
    const create = authView === "create";
    app.innerHTML = `<header class="band gutter"><div class="inner topbar">
        <span class="brand">${mark()}<span><b>${esc(T.brand)}</b><span class="tag">${esc(T.tagline)}</span></span></span>
        <div class="tools">${langNav()}${prefsBtn(T)}</div>
      </div></header>
      <main class="gutter authwrap"><div class="authcard">
        <h1>${esc(T.signinTitle)}</h1>
        <p class="lede">${esc(T.signinSub)}</p>
        <button class="gbtn" data-google>${gIcon}${esc(T.google)}</button>
        <div class="divider">${esc(T.or)}</div>
        <form class="auth" id="authform" novalidate>
          ${create ? `<label class="field">${esc(T.name)}<input id="f-name" autocomplete="name"></label>` : ""}
          <label class="field">${esc(T.email)}<input id="f-email" type="email" autocomplete="email" required></label>
          <label class="field">${esc(T.password)}<input id="f-pass" type="password" autocomplete="${create ? "new-password" : "current-password"}" minlength="6" required></label>
          <p class="err" id="f-msg" role="alert">${msg ? esc(msg) : ""}</p>
          <button class="submit" type="submit">${esc(create ? T.createAccount : T.signIn)}</button>
          <div class="row">
            <button type="button" class="linkish" data-authview="${create ? "signin" : "create"}">${esc(create ? T.toSignIn : T.toCreate)}</button>
            ${create ? "" : `<button type="button" class="linkish" data-forgot>${esc(T.forgot)}</button>`}
          </div>
        </form>
        <div class="divider">${esc(T.or)}</div>
        <button class="guestbtn" data-guest>${esc(T.guest)}</button>
        <p class="note">${esc(T.guestNote)}</p>
        ${T.promise ? `<p class="promise">${icon("lock")}<span>${esc(T.promise)}</span></p>` : ""}
      </div></main>`;
  }
  function authError(e) {
    const c = (e && e.code) || "";
    if (c.includes("weak-password")) return T.errWeak;
    if (c.includes("email-already-in-use")) return T.errUsed;
    return T.errGeneric;
  }
  function setMsg(text, ok) { const m = document.getElementById("f-msg"); if (m) { m.textContent = text; m.className = ok ? "ok" : "err"; } }

  async function googleSignIn() {
    if (!cloudReady || !fb) return setMsg(T.notSetUp);
    const provider = new firebase.auth.GoogleAuthProvider();
    try { await fb.auth.signInWithPopup(provider); }
    catch (e) {
      if (e && (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")) fb.auth.signInWithRedirect(provider);
      else if (e && e.code !== "auth/popup-closed-by-user") setMsg(authError(e));
    }
  }
  async function emailAuth() {
    if (!cloudReady || !fb) return setMsg(T.notSetUp);
    const email = document.getElementById("f-email").value.trim();
    const pass = document.getElementById("f-pass").value;
    if (!email) return setMsg(T.errEmail);
    if (pass.length < 6) return setMsg(T.errWeak);
    try {
      if (authView === "create") {
        const cred = await fb.auth.createUserWithEmailAndPassword(email, pass);
        const name = (document.getElementById("f-name") || {}).value;
        if (name) { await cred.user.updateProfile({ displayName: name.trim() }); if (user) { user.name = name.trim(); show(); } }
      } else {
        await fb.auth.signInWithEmailAndPassword(email, pass);
      }
    } catch (e) { setMsg(authError(e)); }
  }
  async function forgot() {
    if (!cloudReady || !fb) return setMsg(T.notSetUp);
    const email = document.getElementById("f-email").value.trim();
    if (!email) return setMsg(T.errEmail);
    try { await fb.auth.sendPasswordResetEmail(email); setMsg(T.resetSent, true); } catch (e) { setMsg(authError(e)); }
  }

  // ---------- Home ----------
  let current = null;
  // Today's signs: three to do together, the same three all day. New ones first (family and greetings before letters),
  // and one the family already knows, so old signs come back.
  function todaySigns() {
    const now = new Date(), day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].join("-");
    const all = TOPICS.flatMap(ready), saved = store.get("hsh-today", null);
    if (saved && saved.day === day && Array.isArray(saved.keys)) {
      const kept = saved.keys.map(k => all.find(s => s.key === k)).filter(Boolean);
      if (kept.length === 3) return kept;
    }
    const known = all.filter(s => stars[s.key]), fresh = all.filter(s => !stars[s.key]);
    const n = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
    const pick = known.length ? [known[n % known.length]] : [];
    pick.push(...fresh.slice(0, 3 - pick.length));
    for (let k = 1; pick.length < 3 && k < known.length; k++) pick.push(known[(n + k) % known.length]);
    store.set("hsh-today", { day, keys: pick.map(s => s.key) });
    return pick;
  }
  function home() {
    current = null;
    const name = user ? (user.name || "").split(" ")[0] : "";
    app.innerHTML = `<header class="band gutter">${topbar()}</header>
      <main class="gutter">
        <div class="inner">
          <section class="hero">
            <div class="greet"><h1 class="display">${esc(name ? fill(T.hello, { name }) : T.helloNoName)}</h1><p>${esc(T.helloSub)}</p></div>
          </section>
          <section class="today" aria-labelledby="today-h"><h2 id="today-h">${esc(T.todayTitle)}</h2>
            <div class="grid three">${todaySigns().map((s, i) => signCard(topicOf(s), s, i, true)).join("")}</div></section>
          <h2 class="topicsh">${esc(T.topics)}</h2>
          <nav class="topics" aria-label="${esc(T.topics)}">${TOPICS.map((t, idx) => {
            const n = starCount(t), total = ready(t).length;
            return `<button class="topic" style="--c:var(${t.color});--i:${idx + 3}" data-topic="${t.id}">
              <span class="face"><span aria-hidden="true" style="view-transition-name:icon-${t.id}">${t.pic}</span></span>
              <span class="body"><span class="name">${esc(t.name[LANG])}</span>
                <span class="meter">${esc(fill(T.practised, { a: n, b: total }))} ★<span class="track"><span class="fill" style="width:${Math.round(n / total * 100)}%"></span></span></span>
              </span>
            </button>`; }).join("")}</nav>
        </div>
        <div class="inner">
          <section class="howto"><h2>${esc(T.parentsTitle)}</h2>
            <ol class="steps">${T.parentSteps.map((s, i) => `<li><span class="n">${i + 1}</span><span>${esc(s)}</span></li>`).join("")}</ol>
            <p class="note">${esc(T.source)}</p>
            <p class="note">${esc(user ? T.savedCloud : T.savedLocal)}</p>
            <p class="promise">${icon("lock")}<span>${esc(T.promise)} <button class="linkish inline" data-privacy>${esc(T.privacyMore)}</button></span></p>
          </section>
        </div>
      </main>`;
  }

  // ---------- Privacy page ----------
  function privacyPage() {
    current = null;
    app.innerHTML = `<header class="band gutter">${topbar()}</header>
      <main class="gutter"><div class="inner topicwrap">
        <div><button class="back" data-up>${icon("back")}${esc(T.topics)}</button></div>
        <h1 class="display">${esc(T.privacyTitle)}</h1>
        <section class="howto privacy">${T.privacy.filter(p => !p.when || (p.when === "cloud") === cloudReady).map(p => `<div><h2>${esc(p.h)}</h2><p>${esc(p.p)}</p></div>`).join("")}</section>
      </div></main>`;
  }

  // ---------- Topic page ----------
  // full: the card also names the topic's sign in words (home page), for letters too.
  function signCard(t, s, i, full) {
    const letter = t.id === "alphabet";
    return `<button class="card${stars[s.key] && s.ready ? " done" : ""}${letter ? " letter" : ""}${s.ready ? "" : " soon"}" style="--i:${i + 2};--c:var(${t.color})" ${full ? `data-open="${t.id}/${s.file}"` : `data-sign="${s.i}"`} aria-label="${esc(label(t, s) + (s.ready ? "" : ", " + T.soon) + (stars[s.key] && s.ready ? ", " + T.starEarned : ""))}">
            ${stars[s.key] && s.ready ? `<span class="got" aria-hidden="true">${icon("star")}</span>` : ""}
            ${letter ? `<span class="glyph">${esc(s.glyph)}</span>` : `${cardPic(s)}
            <span class="w">${esc(word(s))}</span>
            ${LANG !== "en" && t.id !== "numbers" ? `<span class="sub">${esc(s.word.en)}</span>` : ""}`}
            ${s.ready ? "" : `<span class="soonmark">${esc(T.soon)}</span>`}
          </button>`;
  }
  // A whole-topic lesson video (TOPIC_VIDEOS in video-links.js). YouTube loads only when it is opened.
  function lessonHtml(t) {
    const yt = ytParse((window.TOPIC_VIDEOS || {})[t.id]);
    if (!yt) return "";
    return `<details class="lesson" style="--c:var(${t.color})" data-yt="${esc(ytEmbed(yt))}">
      <summary>${icon("play")} ${esc(T.lessonVideo)}</summary><div class="stage lessonstage"></div><p class="note">${esc(T.lessonNote)}</p></details>`;
  }
  document.addEventListener("toggle", e => {
    const d = e.target;
    if (!d.classList || !d.classList.contains("lesson") || !d.open) return;
    const st = d.querySelector(".lessonstage");
    if (st && !st.firstChild) st.innerHTML = `<iframe src="${esc(d.dataset.yt)}" title="${esc(T.lessonVideo)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  }, true);
  function topicPage(t) {
    current = t;
    app.innerHTML = `<header class="band gutter">${topbar()}</header>
      <main class="gutter"><div class="inner topicwrap" style="--c:var(${t.color})">
        <div><button class="back" data-up>${icon("back")}${esc(T.topics)}</button></div>
        <div class="topichead"><span class="tic" aria-hidden="true" style="view-transition-name:icon-${t.id}">${t.pic}</span><h1 class="display">${esc(t.name[LANG])}</h1></div>
        <p class="tipline"><span>${esc(t.tip[LANG])}</span><span class="count">${icon("star")}${esc(fill(T.practised, { a: starCount(t), b: ready(t).length }))}</span></p>
        <div><button class="play" data-play="${t.id}">${icon("play")}${esc(T.play)}</button></div>
        ${lessonHtml(t)}
        <div class="grid">${t.signs.map((s, i) => signCard(t, s, i)).join("")}</div>
      </div></main>`;
  }

  // ---------- Video ----------
  // A video is shown only if it has a line in video-checks.js, which says who chose or checked it.
  function videoSource(t, s) {
    if (!(window.VIDEO_CHECKED || {})[s.key]) return { kind: "none" };
    const link = (window.VIDEO_LINKS || {})[s.key];
    const url = link || `videos/${t.id}/${s.file}.mp4`;
    const yt = ytParse(url);
    if (yt) return Object.assign({ kind: "youtube" }, yt);
    return { kind: "file", url };
  }
  // YouTube links may say where the sign starts and ends: ...?v=ID&t=83&end=88 (seconds, or 1m23s).
  function ytParse(url) {
    const m = String(url || "").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
    if (!m) return null;
    const secs = v => { if (!v) return 0; const p = v.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/); return p ? (+p[1] || 0) * 3600 + (+p[2] || 0) * 60 + (+p[3] || 0) : 0; };
    const q = k => { const r = url.match(new RegExp("[?&#]" + k + "=([\\w]+)")); return r ? r[1] : ""; };
    return { id: m[1], start: secs(q("t") || q("start")), end: secs(q("end")) };
  }
  function ytEmbed(src, extra) {
    const clip = src.start || src.end ? `&start=${src.start || 0}${src.end ? `&end=${src.end}` : ""}` : `&loop=1&playlist=${src.id}`;
    return `https://www.youtube-nocookie.com/embed/${src.id}?rel=0&playsinline=1&modestbranding=1${clip}${extra || ""}`;
  }
  // A clip from a longer YouTube video (one letter of the alphabet video) plays as its own short video:
  // no YouTube controls, and it loops from its start to its end instead of running on into the next sign.
  function clipFrame(src, s) {
    const clip = !!(src.start || src.end);
    const extra = "&autoplay=1&mute=1&controls=0&disablekb=1&fs=0&iv_load_policy=3" + (clip ? "&enablejsapi=1&origin=" + encodeURIComponent(location.origin) : "");
    return `<iframe data-key="${esc(s.key)}"${clip ? ` data-clip="${src.start || 0},${src.end || 0}"` : ""} src="${ytEmbed(src, extra)}" title="${esc(label(topicOf(s), s))}" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  }
  let ytApi = null;
  function loadYtApi() {
    if (ytApi) return ytApi;
    ytApi = new Promise((resolve, reject) => {
      if (window.YT && window.YT.Player) return resolve(window.YT);
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) prev(); resolve(window.YT); };
      const sc = document.createElement("script");
      sc.src = "https://www.youtube.com/iframe_api"; sc.async = true;
      sc.onerror = () => { ytApi = null; reject(new Error("YouTube API did not load")); };
      document.head.appendChild(sc);
    });
    return ytApi;
  }
  function wireClip(fr) {
    if (fr.dataset.wired) return; fr.dataset.wired = "1";
    const [start, end] = fr.dataset.clip.split(",").map(Number);
    loadYtApi().then(YT => {
      let timer = 0;
      const player = new YT.Player(fr, { events: {
        onReady: () => {
          player.mute(); player.playVideo();
          fr._clip = { player, start };
          fr._ready = true;
          timer = setInterval(() => {
            if (!document.body.contains(fr)) return clearInterval(timer);
            const t = player.getCurrentTime ? player.getCurrentTime() : 0;
            if (end && t >= end - 0.15) { player.seekTo(start, true); player.playVideo(); }
          }, 120);
        },
        onError: () => videoBlocked(fr),
        onStateChange: e => { if (e.data === YT.PlayerState.ENDED) { player.seekTo(start, true); player.playVideo(); } }
      } });
      // YouTube blocked (a school network, for example): the player never gets ready.
      setTimeout(() => { if (!fr._ready) videoBlocked(fr); }, 12000);
    }).catch(() => videoBlocked(fr));
  }
  // YouTube can't be reached: show the sign's picture if the site has one, or say that the video needs the internet,
  // instead of a broken frame.
  function videoBlocked(fr) {
    if (!document.body.contains(fr)) return;
    const s = TOPICS.flatMap(t => t.signs).find(x => x.key === fr.dataset.key);
    if (!s) return;
    const pic = pictureOf(s), box = document.createElement("div");
    if (fr.closest("#stage")) {
      const stage = fr.closest("#stage"), badge = stage.querySelector(".checked");
      if (badge) badge.remove();
      if (pic) { stage.classList.add("drawn"); stage.querySelectorAll("iframe").forEach(x => x.remove()); stage.insertAdjacentHTML("beforeend", `${pic.svg}<span class="picbadge">${esc(pic.chart ? T.picChart : T.picDrawn)}</span>`); wireVideo(); return; }
      box.className = "ph"; box.innerHTML = `<span class="pic" aria-hidden="true">🎬</span><b>${esc(T.videoOffline)}</b><small>${esc(T.videoOfflineSub)}</small>`;
      fr.replaceWith(box); wireVideo();
    } else { box.innerHTML = pic ? pic.svg : `<span class="pic">${s.pic}</span>`; fr.replaceWith(...box.childNodes); }
  }
  new MutationObserver(() => document.querySelectorAll("iframe[data-clip]:not([data-wired])").forEach(wireClip))
    .observe(document.documentElement, { childList: true, subtree: true });

  // A drawn picture of the sign (assets/sign-pictures.js), or one made from a signer's recording
  // with "Teach the camera" once the signer has approved it.
  function pictureOf(s) {
    const own = (window.SIGN_PICTURES || {})[s.key];
    if (own) {
      const art = own.img ? `<img src="${esc(own.img)}" alt="">` : own.svg;
      return { svg: art, text: own.text && (own.text[LANG] || own.text.en), by: "", chart: !!own.img };
    }
    const rec = window.HSHCamera && window.HSHCamera.pictureFor(s.key, LANG);
    if (rec) return { svg: rec.svg, text: rec.text && rec.text[LANG], by: rec.signer || "-" };
    return null;
  }
  function stageHtml(t, s) {
    const src = videoSource(t, s);
    const picture = pictureOf(s), how = (window.SIGN_TEXT || {})[s.key] || {};
    const words = (picture && picture.text) || how[LANG] ? `<p class="howto-text">${esc((picture && picture.text) || how[LANG])}</p>` : "";
    if (src.kind === "none" && picture) {
      const badge = picture.chart ? T.picChart : picture.by ? (picture.by === "-" ? T.picSigner : fill(T.picSignerName, { name: picture.by })) : T.picDrawn;
      return `<div class="stage drawn" id="stage">${picture.svg}<span class="picbadge">${esc(badge)}</span></div>
        ${words}`;
    }
    const ph = `<div class="ph" id="ph">${s.glyph ? `<span class="glyph">${esc(s.glyph)}</span>` : `<span class="pic" aria-hidden="true">🎬</span>`}
      <b>${esc(T.videoSoon)}</b><small>${esc(T.videoSoonSub)}</small></div>`;
    const approval = (window.VIDEO_CHECKED || {})[s.key] || "";
    // A cartoon traced from a real signer says so; only a signer-checked video says "Checked".
    const badge = hidden => /^(Traced|AI)/.test(approval)
      ? `<span class="checked" id="checked"${hidden ? " hidden" : ""}>${esc(/^AI/.test(approval) ? T.vidAI : T.vidTraced)}</span>`
      : `<span class="checked" id="checked"${hidden ? " hidden" : ""}>${icon("check")} ${esc(T.checkedBadge)}</span>`;
    if (src.kind === "youtube") {
      // Clips from a chosen reference video (not one an ISL signer checked for this site) say so.
      const chosen = /^Chosen/.test((window.VIDEO_CHECKED || {})[s.key] || "");
      return `<div class="stage" id="stage">${chosen ? `<span class="checked" id="checked">${icon("play")} ${esc(T.vidChosen)}</span>` : badge(false)}${clipFrame(src, s)}</div>
        ${words}`;
    }
    return `<div class="stage" id="stage">${ph}${badge(true)}<video id="vid" src="${esc(src.url)}" muted loop playsinline autoplay preload="auto" hidden></video></div>`;
  }
  function wireVideo() {
    const v = document.getElementById("vid");
    const ctl = document.querySelectorAll("[data-vctl]");
    const yt = !!document.querySelector("#stage iframe");
    const drawn = !!document.querySelector("#stage.drawn");
    const clip = !!document.querySelector("#stage iframe[data-clip]");
    ctl.forEach(b => { b.disabled = !(yt || drawn); if ((yt || drawn) && b.dataset.vctl !== "mirror" && !clip) b.disabled = true; });
    if (!v) return;
    v.addEventListener("loadeddata", () => {
      v.hidden = false; const ph = document.getElementById("ph"); if (ph) ph.hidden = true;
      const ok = document.getElementById("checked"); if (ok) ok.hidden = false;
      ctl.forEach(b => b.disabled = false);
      v.play().catch(() => {});
    });
    v.addEventListener("error", () => { v.remove(); });
  }
  function videoControl(kind, btn) {
    const v = document.getElementById("vid");
    const stage = document.getElementById("stage");
    const c = (document.querySelector("#stage iframe[data-clip]") || {})._clip;
    if (kind === "again" && c) { c.player.seekTo(c.start, true); c.player.playVideo(); }
    if (kind === "slow" && c) { const on = btn.getAttribute("aria-pressed") !== "true"; c.player.setPlaybackRate(on ? 0.5 : 1); btn.setAttribute("aria-pressed", on); }
    if (kind === "again" && v) { v.currentTime = 0; v.play().catch(() => {}); }
    if (kind === "slow" && v) { const on = btn.getAttribute("aria-pressed") !== "true"; v.playbackRate = on ? 0.5 : 1; btn.setAttribute("aria-pressed", on); }
    if (kind === "mirror" && stage) { const on = stage.classList.toggle("mirrored"); btn.setAttribute("aria-pressed", on); }
  }
  const vctl = () => `<div class="vctl">
      <button data-vctl="again" disabled>${icon("again")}${esc(T.again)}</button>
      <button data-vctl="slow" aria-pressed="false" disabled>${icon("slow")}${esc(T.slow)}</button>
      <button data-vctl="mirror" aria-pressed="false" disabled>${icon("mirror")}${esc(T.mirror)}</button>
    </div>`;

  // ---------- Sheet (sign + game) ----------
  let overlay = null;
  let camOn = false;   // camera practice switched on (stays on while moving between signs)
  const CAM = () => window.HSHCamera;
  // The sheet fades out when closed. While it stays open (next sign, star, camera), only its content changes:
  // dir 1 slides in from the right, -1 from the left, 0 redraws in place.
  function closeSheet(keepCam, instant) {
    if (!keepCam && CAM()) CAM().stop();
    if (overlay) {
      const o = overlay; overlay = null;
      if (instant || reduced()) o.remove();
      else { o.classList.add("closing"); setTimeout(() => o.remove(), 200); }
    }
    document.body.classList.remove("sheet-open"); app.inert = false;
  }
  function openSheet(t, head, body, dir) {
    const reuse = !!overlay;
    if (!reuse) {
      const el = overlay = document.createElement("div");
      el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
      el.addEventListener("click", e => { if (e.target === el) dismiss(); });
      document.body.appendChild(el);
    }
    overlay.className = "sheet" + (reuse ? " swap" + (dir === 0 ? " still" : dir < 0 ? " rev" : "") : "");
    overlay.style.setProperty("--c", `var(${t.color})`);
    overlay.innerHTML = `<div class="panel"><div class="panelhead"><span class="count">${head}</span>
      <button class="close" data-close aria-label="${esc(T.close)}">${icon("close")}</button></div><div class="content">${body}</div></div>`;
    document.body.classList.add("sheet-open"); app.inert = true;   // Tab and screen readers stay in the sheet
    wireVideo();
    if (!overlay.querySelector("#camslot") && CAM()) CAM().stop();
    if (!reuse) overlay.querySelector(".close").focus();
  }
  // A shower of little stars from a button when a star is earned.
  function burst(el) {
    if (!el || reduced()) return;
    const r = el.getBoundingClientRect();
    const b = document.createElement("div");
    b.className = "burst"; b.setAttribute("aria-hidden", "true");
    b.style.left = (r.left + r.width / 2) + "px"; b.style.top = (r.top + r.height / 2) + "px";
    const pc = ["#FF3D7F", "#FF8A1F", "#FFC72C", "#22B866", "#12B5CB", "#3E5CFF", "#8A4DFF"];
    b.innerHTML = Array.from({ length: 18 }, (_, k) => {
      const a = k / 18 * Math.PI * 2 + Math.random() * .4, d = 80 + Math.random() * 70, st = k % 3 === 0;
      return `<i${st ? ' class="st"' : ""} style="--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d).toFixed(1)}px;--r:${Math.round(Math.random() * 540 - 270)}deg;--pc:${pc[k % 7]}">${st ? icon("star") : ""}</i>`;
    }).join("");
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 1000);
  }
  function dismiss() { up(current ? current.id : ""); }

  // ---------- Camera practice (assets/camera.js) ----------
  // The sign's video (or its picture) shows small in the corner of the camera view.
  // A picture that ships with the site (the alphabet chart, the drawn numbers) is shown first: it is clear at
  // this small size and needs no internet. Signs that move keep their video.
  function refHtml(t, s, showVideo) {
    const src = showVideo ? videoSource(t, s) : { kind: "none" };
    const picture = showVideo ? pictureOf(s) : null;   // in the game the answer stays hidden until "Show me"
    if (src.kind === "file") return `<video src="${esc(src.url)}" muted loop playsinline autoplay></video>`;
    const still = ((window.SIGN_CHECKS || {})[s.key] || {}).move === "still" || /^rule:/.test(((window.SIGN_CHECKS || {})[s.key] || {}).how || "");
    if (picture && (still || src.kind !== "youtube")) return picture.svg;
    if (src.kind === "youtube") return clipFrame(src, s);
    return s.glyph ? `<span class="glyph">${esc(s.glyph)}</span>` : `<span class="pic">${s.pic}</span>`;
  }
  const camButton = s => `<button class="btn camtoggle" data-camera aria-pressed="${camOn}">${camOn ? `<span class="lbl">${icon("close")}${esc(T.camOff)}</span><small>${esc(T.camOffSub)}</small>` : `<span class="lbl">${icon("camera")}${esc(T.camTry)}</span><small>${esc(s && CAM() && CAM().checks && !CAM().checks(s.key) ? T.camTrySubMirror : T.camTrySub)}</small>`}</button>`;
  // The hand tracker is a big download, so say so before it starts (until it has been downloaded once).
  const camSize = () => CAM() && !CAM().downloaded() ? `<p class="note camsize">${esc(T.camSize)}</p>` : "";
  function startCamera(t, s, showVideo, onSuccess) {
    const slot = overlay && overlay.querySelector("#camslot");
    if (!slot || !CAM()) return;
    CAM().open(slot, {
      key: s.key, topicKeys: t.signs.map(x => x.key), refHtml: refHtml(t, s, showVideo),
      wordOf: k => { const x = t.signs.find(y => y.key === k); return x ? label(t, x) : k; },
      onSuccess
    });
  }

  function signSheet(t, i, cheer, dir) {
    const s = t.signs[i];
    const got = !!stars[s.key];
    const teach = CAM() && CAM().signer();   // an ISL signer can teach the camera any sign
    if (camOn && !(teach || s.ready)) camOn = false;
    current = t; shown = s;
    openSheet(t, esc(fill(T.of, { a: i + 1, b: t.signs.length })), `
      <div class="side side-a">${camOn ? `<div id="camslot" class="camslot"></div>` : stageHtml(t, s) + (s.ready ? vctl() : "")}</div>
      <div class="side side-b">
      <div class="wordline"><span class="w">${esc(label(t, s))}</span>${LANG !== "en" && t.id !== "alphabet" ? `<span class="sub">${esc(s.word.en)}</span>` : ""}</div>
      <p class="tip">${esc(t.tip[LANG])}</p>
      <div class="actions">
        ${teach || s.ready ? camButton(s) : ""}
        ${s.ready ? `<button class="btn star" data-did="${i}" aria-pressed="${got}"><span class="lbl">${icon("star")}${esc(T.didIt)}</span><small>${esc(got ? T.starEarned : T.tapStar)}</small></button>` : ""}
      </div>
      ${(teach || s.ready) && !camOn ? camSize() : ""}
      <p class="cheer${cheer ? " pop" : ""}" aria-live="polite">${cheer ? esc(cheer) : ""}</p>
      <div class="nav">
        <button data-step="${i - 1}" ${i === 0 ? "disabled" : ""}>${icon("back")}${esc(T.prev)}</button>
        <button data-step="${i + 1}" ${i === t.signs.length - 1 ? "disabled" : ""}>${esc(T.next)}${icon("next")}</button>
      </div>
      </div>`, dir);
    // The camera's samples load now (small); its hand tracker (large) only when the camera is switched on.
    if (!camOn && CAM()) CAM().ready().then(() => {
      const b = overlay && shown === s && overlay.querySelector("[data-camera] small");
      if (b && !camOn) b.textContent = CAM().checks(s.key) ? T.camTrySub : T.camTrySubMirror;
    });
    if (camOn) startCamera(t, s, true, () => {
      // The camera saw the sign: give the star without redrawing the sheet (the camera keeps running).
      stars[s.key] = true; save();
      const b = overlay && overlay.querySelector("[data-did]");
      if (b) { b.setAttribute("aria-pressed", "true"); b.querySelector("small").textContent = T.starEarned; burst(b); }
      const c = overlay && overlay.querySelector(".cheer");
      if (c) { c.textContent = T.cheers[s.i % T.cheers.length]; c.classList.remove("pop"); void c.offsetWidth; c.classList.add("pop"); }
    });
  }

  // "Sign it!" game: a picture appears, the child signs it, a grown-up taps the result.
  let game = null;
  let shown = null;   // the sign on the open sheet
  function startGame(t) {
    current = t;
    const order = ready(t).map(s => s.i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    order.length = Math.min(5, order.length);
    game = { t, order, at: 0, score: 0, reveal: false };
    gameCard();
  }
  function gameCard() {
    const { t, order, at, score } = game;
    if (at >= order.length) {
      openSheet(t, esc(T.play), `
        <svg class="trophy" viewBox="0 0 24 24" aria-hidden="true">${ICONS.star.replace('stroke-width="1.6"', 'stroke="#22092F" stroke-width="1.2" stroke-linejoin="round"')}</svg>
        <div class="wordline"><span class="w">${esc(T.wellDone)}</span></div>
        <div class="scorestars" role="img" aria-label="${esc(fill(T.gameSummary, { s: score, n: order.length }))}">${Array.from({ length: order.length }, (_, k) => `<span class="${k < score ? "" : "off"}">${icon("star")}</span>`).join("")}</div>
        <p class="tip">${esc(fill(T.gameSummary, { s: score, n: order.length }))}</p>
        <div class="actions"><button class="btn primary" data-play="${t.id}">${esc(T.playAgain)}</button><button class="btn star" data-close>${esc(T.done)}</button></div>`);
      return;
    }
    const s = t.signs[order[at]];
    const big = s.glyph ? `<span class="bigpic glyph">${esc(s.glyph)}</span>` : `<span class="bigpic">${s.pic}</span>`;
    openSheet(t, esc(fill(T.gameAsk, { a: at + 1, b: order.length })), `
      ${camOn ? `<div id="camslot" class="camslot"></div>` : game.reveal ? stageHtml(t, s) + vctl() : big}
      <div class="wordline"><span class="w">${esc(label(t, s))}</span></div>
      <div class="actions">
        <button class="btn star" data-reveal ${game.reveal ? "disabled" : ""}><span class="lbl">${icon("eye")}${esc(T.showMe)}</span><small>${esc(T.showMeSub)}</small></button>
        <button class="btn primary" data-got><span class="lbl">${icon("star")}${esc(T.gotIt)}</span><small>${esc(T.gotItSub)}</small></button>
      </div>
      <div class="actions" style="grid-template-columns:1fr">${camButton(s)}</div>
      ${camOn ? "" : camSize()}
      <div class="nav"><span></span><button data-skip>${esc(T.skip)}${icon("skip")}</button></div>`, game.still ? 0 : 1);
    game.still = false;
    if (camOn) {
      const g = game;
      startCamera(t, s, game.reveal, () => {
        // The camera saw the sign: count it as signed and move on after a moment.
        setTimeout(() => { if (game === g && g.order[g.at] === s.i) { stars[s.key] = true; save(); g.score++; g.at++; g.reveal = false; gameCard(); } }, 1600);
      });
    }
  }

  // ---------- Pages and the Back button ----------
  // Every page has its own address: "" home, #family a topic, #family/mother a sign, #family/play the game, #privacy.
  // So the phone's Back button goes back one page (and closes an open sign), and a link to one sign can be shared.
  // history.state.d counts the pages opened on this visit: 0 means there is no page of ours to go back to.
  const depth = () => (history.state && history.state.d) || 0;
  function parse() {
    let h = ""; try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
    const [a, b] = h.split("/"), t = TOPICS.find(x => x.id === a);
    if (a === "privacy") return { page: "privacy" };
    if (a === "signin" && cloudReady && !user) return { page: "signin" };
    if (!t) return { page: "home" };
    if (b === "play") return { page: "game", t };
    const s = b && t.signs.find(x => x.file === b);
    return s ? { page: "sign", t, s } : { page: "topic", t };
  }
  function visit(hash, replace) {
    history[replace ? "replaceState" : "pushState"]({ d: depth() + (replace ? 0 : 1) }, "", hash ? "#" + hash : location.pathname + location.search);
  }
  const open = hash => { visit(hash); show(); };
  // Up one level: the page this one was opened from, or its parent when it was opened from a link.
  function up(hash) { if (depth() > 0) history.back(); else { visit(hash, true); show(); } }
  function show(dir) {
    const r = parse(), was = overlay && shown;
    const name = r.page === "sign" ? label(r.t, r.s) : r.t ? r.t.name[LANG] : r.page === "privacy" ? T.privacyTitle : "";
    document.title = (name ? name + " · " : "") + T.brand;
    if (r.page === "sign" || r.page === "game") {
      if (current !== r.t || !app.querySelector(".topichead")) topicPage(r.t);
      if (r.page === "sign") { game = null; signSheet(r.t, r.s.i, "", dir); }
      else if (!game || game.t !== r.t) startGame(r.t); else gameCard();
      return;
    }
    const stay = !!overlay && r.page === "topic";
    closeSheet(); game = null; shown = null; camOn = false;
    const draw = () => { if (r.page === "topic") topicPage(r.t); else if (r.page === "privacy") privacyPage(); else if (r.page === "signin") signinPage(); else home(); };
    if (stay) {
      quiet(draw);
      const card = was && app.querySelector(`[data-sign="${was.i}"]`);   // back to the sign that was open
      if (card) card.focus({ preventScroll: true });
    } else go(() => { draw(); toTop(); });
  }
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.addEventListener("popstate", () => show());

  // ---------- Events ----------

  document.addEventListener("click", e => {
    const el = e.target.closest("[data-acct],[data-go],[data-up],[data-open],[data-privacy],[data-signin],[data-topic],[data-sign],[data-close],[data-did],[data-step],[data-play],[data-got],[data-skip],[data-reveal],[data-vctl],[data-google],[data-guest],[data-authview],[data-forgot],[data-signout],[data-camera]");
    if (!el) return;
    const d = el.dataset;
    if ("acct" in d) { acctMenu(); return; }
    if (d.go) { if (parse().page !== "home") up(""); else toTop(); }
    else if ("up" in d) up("");
    else if (d.open) open(d.open);
    else if ("privacy" in d) open("privacy");
    else if ("signin" in d) open("signin");
    else if (d.topic) open(d.topic);
    else if ("sign" in d) open(current.id + "/" + current.signs[+d.sign].file);
    else if ("step" in d) {
      // The next sign takes this one's place, so Back still goes to the topic.
      const dir = +d.step > shown.i ? 1 : -1;
      visit(current.id + "/" + current.signs[+d.step].file, true); show(dir);
      // Keep keyboard focus on the same arrow so Next can be pressed again.
      const nb = overlay.querySelectorAll("[data-step]")[dir > 0 ? 1 : 0];
      (nb && !nb.disabled ? nb : overlay.querySelector(".close")).focus();
    }
    else if ("close" in d) dismiss();
    else if ("did" in d) {
      const s = current.signs[+d.did];
      stars[s.key] = !stars[s.key]; save();
      signSheet(current, s.i, stars[s.key] ? T.cheers[s.i % T.cheers.length] : "", 0);
      const sb = overlay.querySelector("[data-did]");
      if (sb) { sb.focus(); if (stars[s.key]) burst(sb); }
    }
    else if (d.play) { if (parse().page === "game") startGame(current); else open(d.play + "/play"); }
    else if ("reveal" in d) { game.reveal = true; game.still = true; gameCard(); }
    else if ("got" in d) { burst(el); const s = game.t.signs[game.order[game.at]]; stars[s.key] = true; save(); game.score++; game.at++; game.reveal = false; gameCard(); }
    else if ("skip" in d) { game.at++; game.reveal = false; gameCard(); }
    else if (d.vctl) videoControl(d.vctl, el);
    else if ("camera" in d) {
      camOn = !camOn;
      if (game) { game.still = true; gameCard(); } else if (current && overlay) signSheet(current, shown.i, "", 0);
    }
    else if ("google" in d) googleSignIn();
    else if ("guest" in d) up("");
    else if (d.authview) { authView = d.authview; go(signinPage); }
    else if ("forgot" in d) forgot();
    else if ("signout" in d) {
      if (user && fb) fb.auth.signOut();
    }
  });
  document.addEventListener("submit", e => { if (e.target.id === "authform") { e.preventDefault(); emailAuth(); } });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    const m = document.getElementById("acctmenu");
    if (m && !m.hidden) { acctMenu(false); const b = document.querySelector("[data-acct]"); if (b) b.focus(); return; }
    if (overlay) dismiss();
  });
  // Clicking anywhere else closes the account menu.
  document.addEventListener("click", e => {
    const m = document.getElementById("acctmenu");
    if (m && !m.hidden && !e.target.closest(".acct")) acctMenu(false);
  });

  // Cards lean towards the mouse a little, like a real card in the hand (mouse only, and only with full animations).
  if (window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    let tilted = null;
    const flat = el => { el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); };
    document.addEventListener("pointermove", e => {
      const el = reduced() ? null : e.target.closest(".topic, .card");
      if (tilted && tilted !== el) flat(tilted);
      tilted = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--ry", (((e.clientX - r.left) / r.width - .5) * 12).toFixed(1) + "deg");
      el.style.setProperty("--rx", ((.5 - (e.clientY - r.top) / r.height) * 12).toFixed(1) + "deg");
    }, { passive: true });
  }

  sortSigns();
  show();
  intro();
  // A signer may have taught a sign with no video: once the camera's samples are here, its picture counts too.
  if (CAM()) CAM().ready().then(() => { if (sortSigns() && !overlay) show(); });
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  if (cloudReady) initFirebase().catch(e => { console.warn("Firebase did not load", e); });
})();
