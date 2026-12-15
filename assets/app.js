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
  const reduced = () => !!(window.HSHPrefs && window.HSHPrefs.reduced());
  const toTop = () => window.scrollTo({ top: 0, behavior: "instant" });
  function go(draw) {
    const run = () => { app.classList.add("enter"); draw(); };
    if (document.startViewTransition && !reduced() && !document.querySelector(".sheet:not(.closing)")) document.startViewTransition(run);
    else run();
  }
  // Redraw in place (for example after closing a sign), without replaying the entrance.
  function quiet(draw) { app.classList.remove("enter"); draw(); }

  const logo = `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="var(--marigold)"/>
    <path d="M14 38c4-1 8-4 11-8l6-7c1.5-1.6 4-.4 3.3 1.7L32 30l10-9c1.6-1.4 3.9.6 2.6 2.4L38 32l9-5c1.9-1 3.6 1.4 2 2.8L38 39c-5 4-12 6-18 5z" fill="#FFFFFF"/>
    <path d="M50 26c-4 1-8 4-11 8l-6 7c-1.5 1.6-4 .4-3.3-1.7L32 34 22 43c-1.6 1.4-3.9-.6-2.6-2.4L26 32l-9 5c-1.9 1-3.6-1.4-2-2.8L26 25c5-4 12-6 18-5z" fill="#252B63"/></svg>`;
  const gIcon = `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

  // ---------- Language chooser (index page) ----------
  if (!LANG) {
    const last = store.get("hsh-lang", "");
    const colors = { en: "--teal", hi: "--rose", mr: "--violet" };
    const blurbs = { en: "Learn in English", hi: "हिंदी में सीखें", mr: "मराठीत शिका" };
    app.classList.add("enter");
    app.innerHTML = `<div class="band short gutter"><div class="inner topbar"><span class="brand">${logo}<span><b>Haath Se Haath</b><span>हाथ से हाथ</span></span></span>
        <div class="tools">${window.HSHPrefs ? window.HSHPrefs.button(window.STRINGS.en) : ""}</div></div></div>
      <div class="gutter authwrap"><div class="authcard">
        <h1>Choose your language<br><span style="font-size:.8em">अपनी भाषा चुनें · तुमची भाषा निवडा</span></h1>
        <nav class="langgrid">${window.LANGS.map((l, n) => `
          <a class="langbtn" href="${l.page}" style="--i:${n + 1}${l.code === last ? ";border-color:var(--teal)" : ""}">
            <span class="lg" style="background:var(${colors[l.code]})">${l.code === "en" ? "A" : l.code === "hi" ? "अ" : "म"}</span>
            <span><b>${l.label}</b><span>${blurbs[l.code]}</span></span>
          </a>`).join("")}</nav>
      </div></div>`;
    return;
  }
  store.set("hsh-lang", LANG);
  document.documentElement.lang = LANG;

  const word = s => s.word[LANG] || s.word.en;
  const label = (t, s) => t.id === "alphabet" ? `${T.letter} ${s.glyph}` : t.id === "numbers" ? `${s.glyph} · ${word(s)}` : word(s);

  // ---------- Accounts and saved progress ----------
  // Guest progress lives in this browser. Signed-in progress lives in Firestore at progress/{uid}.
  const cfg = window.FIREBASE_CONFIG || {};
  const cloudReady = !!cfg.apiKey;
  let fb = null;          // { auth, db } once Firebase is loaded
  let user = null;        // { uid, name, email } when signed in
  let mode = store.get("hsh-mode", "");   // "guest" or "" (needs sign-in)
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
        mode = "";
        store.set("hsh-mode", "");
      } else {
        user = null;
        stars = store.get("hsh-stars", {});
      }
      route();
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
  const starCount = t => t ? t.signs.filter(s => stars[s.key]).length : Object.keys(stars).filter(k => stars[k]).length;

  // ---------- Shared pieces ----------
  function topbar() {
    const who = user ? (user.name || user.email) : T.guestName;
    return `<div class="inner topbar">
      <button class="brand" data-go="home" aria-label="${esc(T.brand)}">${logo}<span><b>${esc(T.brand)}</b><span>${esc(T.tagline)}</span></span></button>
      <div class="tools">
        ${window.HSHPrefs ? window.HSHPrefs.button(T) : ""}
        <nav class="langs" aria-label="${esc(T.language)}">${window.LANGS.map(l => `<a href="${l.page}"${l.code === LANG ? ' aria-current="page"' : ""}>${l.code === "en" ? "EN" : l.code === "hi" ? "हिं" : "म"}</a>`).join("")}</nav>
        <span class="pill" title="${esc(T.starsTitle)}"><span class="s">★</span>${starCount()}</span>
        <span class="pill" title="${esc(user ? T.savedCloud : T.savedLocal)}"><span class="avatar">${esc((who || "?").trim().charAt(0).toUpperCase())}</span>${esc(who)}</span>
        <button class="pill" data-signout>${esc(T.signOut)}</button>
      </div>
    </div>`;
  }
  const dots = n => `<span class="dots" aria-hidden="true">${"<i></i>".repeat(n)}</span>`;
  function cardPic(s) {
    if (s.glyph) return `<span class="glyph">${esc(s.glyph)}</span>${s.dots ? dots(s.dots) : `<span class="mini">${s.pic}</span>`}`;
    return `<span class="pic">${s.pic}</span>`;
  }

  // ---------- Sign-in page ----------
  let authView = "signin"; // or "create"
  function signinPage(msg) {
    const create = authView === "create";
    app.innerHTML = `<div class="band short gutter"><div class="inner topbar">
        <span class="brand">${logo}<span><b>${esc(T.brand)}</b><span>${esc(T.tagline)}</span></span></span>
        <div class="tools">${window.HSHPrefs ? window.HSHPrefs.button(T) : ""}
        <nav class="langs" aria-label="${esc(T.language)}">${window.LANGS.map(l => `<a href="${l.page}"${l.code === LANG ? ' aria-current="page"' : ""}>${l.code === "en" ? "EN" : l.code === "hi" ? "हिं" : "म"}</a>`).join("")}</nav></div>
      </div></div>
      <div class="gutter authwrap"><div class="authcard">
        <h1>${esc(T.signinTitle)}</h1>
        <p class="lede">${esc(T.signinSub)}</p>
        ${cloudReady ? "" : `<p class="banner">${esc(T.notSetUp)}</p>`}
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
      </div></div>`;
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
        if (name) { await cred.user.updateProfile({ displayName: name.trim() }); if (user) { user.name = name.trim(); route(); } }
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
  function home() {
    current = null;
    const name = user ? (user.name || "").split(" ")[0] : "";
    app.innerHTML = `<header class="band gutter">${topbar()}
        <div class="inner greet"><h1>${esc(name ? fill(T.hello, { name }) : T.helloNoName)}</h1><p>${esc(T.helloSub)}</p></div>
      </header>
      <main class="gutter"><div class="inner lift">
        <nav class="topics" aria-label="${esc(T.topics)}">${TOPICS.map((t, idx) => {
          const n = starCount(t), total = t.signs.length;
          return `<button class="topic" style="--c:var(${t.color});--i:${idx + 1}" data-topic="${t.id}">
            <span class="face"><span aria-hidden="true" style="view-transition-name:icon-${t.id}">${t.pic}</span></span>
            <span class="body"><span class="name">${esc(t.name[LANG])}</span>
              <span class="meter">${esc(fill(T.practised, { a: n, b: total }))} ★<span class="track"><span class="fill" style="width:${Math.round(n / total * 100)}%"></span></span></span>
            </span>
          </button>`; }).join("")}</nav>
        <section class="howto"><h2>${esc(T.parentsTitle)}</h2>
          <ol class="steps">${T.parentSteps.map((s, i) => `<li><span class="n">${i + 1}</span><span>${esc(s)}</span></li>`).join("")}</ol>
          <p class="note">${esc(T.source)} · ${esc(user ? T.savedCloud : T.savedLocal)}</p>
        </section>
      </div></main>`;
  }

  // ---------- Topic page ----------
  // A whole-topic lesson video (TOPIC_VIDEOS in video-links.js). YouTube loads only when it is opened.
  function lessonHtml(t) {
    const yt = ytParse((window.TOPIC_VIDEOS || {})[t.id]);
    if (!yt) return "";
    return `<details class="lesson" style="--c:var(${t.color})" data-yt="${esc(ytEmbed(yt))}">
      <summary>▶ ${esc(T.lessonVideo)}</summary><div class="stage lessonstage"></div><p class="note">${esc(T.lessonNote)}</p></details>`;
  }
  document.addEventListener("toggle", e => {
    const d = e.target;
    if (!d.classList || !d.classList.contains("lesson") || !d.open) return;
    const st = d.querySelector(".lessonstage");
    if (st && !st.firstChild) st.innerHTML = `<iframe src="${esc(d.dataset.yt)}" title="${esc(T.lessonVideo)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  }, true);
  function topicPage(t) {
    current = t;
    app.innerHTML = `<header class="band short gutter">${topbar()}
        <div class="inner"><div class="topichead">
          <button class="back" data-go="home">← ${esc(T.topics)}</button>
        </div>
        <div class="topichead"><span class="ic" aria-hidden="true" style="view-transition-name:icon-${t.id}">${t.pic}</span><h1>${esc(t.name[LANG])}</h1>
          <button class="play" data-play="${t.id}">${esc(T.play)} ▶</button></div>
        <p class="tipline">${esc(t.tip[LANG])} · ★ ${esc(fill(T.practised, { a: starCount(t), b: t.signs.length }))}</p></div>
      </header>
      <main class="gutter" style="padding-top:22px"><div class="inner">
        ${lessonHtml(t)}
        <div class="grid" style="--c:var(${t.color})">${t.signs.map(s => `
          <button class="card${stars[s.key] ? " done" : ""}" style="--i:${s.i + 2}" data-sign="${s.i}" aria-label="${esc(label(t, s))}">
            ${stars[s.key] ? '<span class="got" aria-hidden="true">★</span>' : ""}
            ${cardPic(s)}
            <span class="w">${esc(t.id === "numbers" ? word(s) : t.id === "alphabet" ? word(s) : word(s))}</span>
            ${LANG !== "en" && t.id !== "numbers" ? `<span class="sub">${esc(s.word.en)}</span>` : ""}
          </button>`).join("")}</div>
      </div></main>`;
  }

  // ---------- Video ----------
  // A video is shown only once a fluent ISL signer has checked it (see video-checks.js).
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
  function clipFrame(src, title, cls) {
    const clip = !!(src.start || src.end);
    const extra = "&autoplay=1&mute=1&controls=0&disablekb=1&fs=0&iv_load_policy=3" + (clip ? "&enablejsapi=1&origin=" + encodeURIComponent(location.origin) : "");
    return `<iframe${cls ? ` class="${cls}"` : ""}${clip ? ` data-clip="${src.start || 0},${src.end || 0}"` : ""} src="${ytEmbed(src, extra)}" title="${esc(title)}" allow="autoplay; encrypted-media"></iframe>`;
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
          timer = setInterval(() => {
            if (!document.body.contains(fr)) return clearInterval(timer);
            const t = player.getCurrentTime ? player.getCurrentTime() : 0;
            if (end && t >= end - 0.15) { player.seekTo(start, true); player.playVideo(); }
          }, 120);
        },
        onStateChange: e => { if (e.data === YT.PlayerState.ENDED) { player.seekTo(start, true); player.playVideo(); } }
      } });
    }).catch(() => {});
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
    const picture = pictureOf(s);
    if (src.kind === "none" && picture) {
      const badge = picture.chart ? T.picChart : picture.by ? (picture.by === "-" ? T.picSigner : fill(T.picSignerName, { name: picture.by })) : T.picDrawn;
      return `<div class="stage drawn" id="stage">${picture.svg}<span class="picbadge">✎ ${esc(badge)}</span></div>
        ${picture.text ? `<p class="howto-text">${esc(picture.text)}</p>` : ""}`;
    }
    const ph = `<div class="ph" id="ph">${s.glyph ? `<span class="glyph">${esc(s.glyph)}</span>` : `<span class="pic">${s.pic}</span>`}
      <b><span class="wave">👋</span> ${esc(T.videoSoon)}</b><small>${esc(T.videoSoonSub)}</small></div>`;
    const badge = hidden => `<span class="checked" id="checked"${hidden ? " hidden" : ""}>✓ ${esc(T.checkedBadge)}</span>`;
    if (src.kind === "none") return `<div class="stage" id="stage">${ph}</div>`;
    if (src.kind === "youtube") {
      // Clips from a chosen reference video (not one an ISL signer checked for this site) say so.
      const chosen = /^Chosen/.test((window.VIDEO_CHECKED || {})[s.key] || "");
      return `<div class="stage" id="stage">${chosen ? `<span class="checked" id="checked">▶ ${esc(T.vidChosen)}</span>` : badge(false)}${clipFrame(src, word(s))}</div>
        ${picture && picture.text ? `<p class="howto-text">${esc(picture.text)}</p>` : ""}`;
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
  const vctl = `<div class="vctl">
      <button data-vctl="again" disabled>↺ ${esc(T.again)}</button>
      <button data-vctl="slow" aria-pressed="false" disabled>🐢 ${esc(T.slow)}</button>
      <button data-vctl="mirror" aria-pressed="false" disabled>🪞 ${esc(T.mirror)}</button>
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
    document.body.classList.remove("sheet-open");
  }
  function openSheet(t, head, body, dir) {
    const reuse = !!overlay;
    if (!reuse) {
      const el = overlay = document.createElement("div");
      el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
      el.addEventListener("click", e => { if (e.target === el) dismiss(); });
      document.body.appendChild(el);
    }
    overlay.className = "sheet" + (reuse ? " swap" + (dir === 0 ? " still" : dir < 0 ? " back" : "") : "");
    overlay.style.setProperty("--c", `var(${t.color})`);
    overlay.innerHTML = `<div class="panel"><div class="panelhead"><span class="count">${head}</span>
      <button class="close" data-close aria-label="${esc(T.close)}">✕</button></div><div class="content">${body}</div></div>`;
    document.body.classList.add("sheet-open");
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
    b.innerHTML = Array.from({ length: 14 }, (_, k) => {
      const a = k / 14 * Math.PI * 2 + Math.random() * .4, d = 70 + Math.random() * 60;
      return `<i style="--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d).toFixed(1)}px;--r:${Math.round(Math.random() * 360 - 180)}deg">★</i>`;
    }).join("");
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 1000);
  }
  function dismiss() { closeSheet(); game = null; camOn = false; quiet(() => current ? topicPage(current) : home()); }

  // ---------- Camera practice (assets/camera.js) ----------
  // The sign's video (or its picture) shows small in the corner of the camera view.
  // A picture that ships with the site (the alphabet chart, the drawn numbers) is shown first: it is clear at
  // this small size and needs no internet. Signs that move keep their video.
  function refHtml(t, s, showVideo) {
    const src = showVideo ? videoSource(t, s) : { kind: "none" };
    const picture = pictureOf(s);
    if (src.kind === "file") return `<video src="${esc(src.url)}" muted loop playsinline autoplay></video>`;
    const still = ((window.SIGN_CHECKS || {})[s.key] || {}).move === "still" || /^rule:/.test(((window.SIGN_CHECKS || {})[s.key] || {}).how || "");
    if (picture && (still || src.kind !== "youtube")) return picture.svg;
    if (src.kind === "youtube") return clipFrame(src, word(s));
    return s.glyph ? `<span class="glyph">${esc(s.glyph)}</span>` : `<span class="pic">${s.pic}</span>`;
  }
  const camButton = () => `<button class="btn camtoggle" data-camera aria-pressed="${camOn}">${camOn ? `✕ ${esc(T.camOff)}<small>${esc(T.camOffSub)}</small>` : `📷 ${esc(T.camTry)}<small>${esc(T.camTrySub)}</small>`}</button>`;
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
    openSheet(t, esc(fill(T.of, { a: i + 1, b: t.signs.length })), `
      <div class="side side-a">${camOn ? `<div id="camslot" class="camslot"></div>` : stageHtml(t, s) + vctl}</div>
      <div class="side side-b">
      <div class="wordline"><span class="w">${esc(label(t, s))}</span>${LANG !== "en" ? `<span class="sub">${esc(t.id === "alphabet" ? s.word.en : s.word.en)}</span>` : ""}</div>
      <p class="tip">${esc(t.tip[LANG])}</p>
      <div class="actions">
        ${camButton()}
        <button class="btn star" data-did="${i}" aria-pressed="${got}">★ ${esc(T.didIt)}<small>${esc(got ? T.starEarned : T.tapStar)}</small></button>
      </div>
      <p class="cheer${cheer ? " pop" : ""}" aria-live="polite">${cheer ? esc(cheer) : ""}</p>
      <div class="nav">
        <button data-step="${i - 1}" ${i === 0 ? "disabled" : ""}>← ${esc(T.prev)}</button>
        <button data-step="${i + 1}" ${i === t.signs.length - 1 ? "disabled" : ""}>${esc(T.next)} →</button>
      </div>
      </div>`, dir);
    if (!camOn && CAM() && CAM().preload) CAM().preload();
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
  function startGame(t) {
    current = t;
    const order = t.signs.map(s => s.i).sort(() => Math.random() - .5).slice(0, 5);
    game = { t, order, at: 0, score: 0, reveal: false };
    gameCard();
  }
  function gameCard() {
    const { t, order, at, score } = game;
    if (at >= order.length) {
      openSheet(t, esc(T.play), `
        <div style="font-size:calc(96px * var(--fs));line-height:1.1" class="pop">🎉</div>
        <div class="wordline"><span class="w">${esc(T.wellDone)}</span><span class="sub" style="color:var(--star);font-size:calc(32px * var(--fs))">${"★".repeat(score)}${"☆".repeat(order.length - score)}</span></div>
        <p class="tip">${esc(fill(T.gameSummary, { s: score, n: order.length }))}</p>
        <div class="actions"><button class="btn primary" data-play="${t.id}">${esc(T.playAgain)}</button><button class="btn star" data-close>${esc(T.done)}</button></div>`);
      game = null; return;
    }
    const s = t.signs[order[at]];
    const big = s.glyph ? `<span class="glyph" style="font-size:calc(110px * var(--fs))">${esc(s.glyph)}</span>` : `<span style="font-size:calc(110px * var(--fs));line-height:1.1">${s.pic}</span>`;
    openSheet(t, esc(fill(T.gameAsk, { a: at + 1, b: order.length })), `
      ${camOn ? `<div id="camslot" class="camslot"></div>` : game.reveal ? stageHtml(t, s) + vctl : big}
      <div class="wordline"><span class="w">${esc(label(t, s))}</span></div>
      <div class="actions">
        <button class="btn star" data-reveal ${game.reveal ? "disabled" : ""}>▶ ${esc(T.showMe)}<small>${esc(T.showMeSub)}</small></button>
        <button class="btn primary" data-got>★ ${esc(T.gotIt)}<small>${esc(T.gotItSub)}</small></button>
      </div>
      <div class="actions" style="grid-template-columns:1fr">${camButton()}</div>
      <div class="nav"><span></span><button data-skip>${esc(T.skip)} →</button></div>`, game.still ? 0 : 1);
    game.still = false;
    if (camOn) {
      const g = game;
      startCamera(t, s, game.reveal, () => {
        // The camera saw the sign: count it as signed and move on after a moment.
        setTimeout(() => { if (game === g && g.order[g.at] === s.i) { stars[s.key] = true; save(); g.score++; g.at++; g.reveal = false; gameCard(); } }, 1600);
      });
    }
  }

  // ---------- Routing and events ----------
  function route() {
    closeSheet(); camOn = false;
    go(() => { if (!user && mode !== "guest") return signinPage(); current ? topicPage(current) : home(); });
  }

  document.addEventListener("click", e => {
    const el = e.target.closest("[data-go],[data-topic],[data-sign],[data-close],[data-did],[data-step],[data-play],[data-got],[data-skip],[data-reveal],[data-vctl],[data-google],[data-guest],[data-authview],[data-forgot],[data-signout],[data-camera]");
    if (!el) return;
    const d = el.dataset;
    if (d.go) { closeSheet(); current = null; go(() => { home(); toTop(); }); }
    else if (d.topic) go(() => { topicPage(TOPICS.find(t => t.id === d.topic)); toTop(); });
    else if ("sign" in d) signSheet(current, +d.sign);
    else if ("step" in d) {
      const from = +overlay.querySelector("[data-did]").dataset.did, dir = +d.step > from ? 1 : -1;
      signSheet(current, +d.step, "", dir);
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
    else if (d.play) startGame(TOPICS.find(t => t.id === d.play));
    else if ("reveal" in d) { game.reveal = true; game.still = true; gameCard(); }
    else if ("got" in d) { burst(el); const s = game.t.signs[game.order[game.at]]; stars[s.key] = true; save(); game.score++; game.at++; game.reveal = false; gameCard(); }
    else if ("skip" in d) { game.at++; game.reveal = false; gameCard(); }
    else if (d.vctl) videoControl(d.vctl, el);
    else if ("camera" in d) {
      camOn = !camOn;
      if (game) { game.still = true; gameCard(); } else if (current && overlay) signSheet(current, +overlay.querySelector("[data-did]").dataset.did, "", 0);
    }
    else if ("google" in d) googleSignIn();
    else if ("guest" in d) { mode = "guest"; store.set("hsh-mode", "guest"); route(); }
    else if (d.authview) { authView = d.authview; go(signinPage); }
    else if ("forgot" in d) forgot();
    else if ("signout" in d) {
      mode = ""; store.set("hsh-mode", "");
      if (user && fb) fb.auth.signOut(); else route();
    }
  });
  document.addEventListener("submit", e => { if (e.target.id === "authform") { e.preventDefault(); emailAuth(); } });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && overlay) dismiss(); });

  route();
  if (cloudReady) initFirebase().catch(e => { console.warn("Firebase did not load", e); });
})();
