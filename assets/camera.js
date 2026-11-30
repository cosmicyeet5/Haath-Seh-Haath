// Camera practice: the learner signs to the camera and the site says if the sign looks right.
//
// Privacy: everything runs in the browser. MediaPipe (assets/vendor/mediapipe) finds the hands and
// shoulders in each camera frame on this device. No picture or video is saved or sent anywhere.
// Signer samples ("Teach the camera") are only numbers: finger angles, hand direction and position.
//
// How a sign is checked (see assets/sign-checks.js and CAMERA.md):
//   1. If an ISL signer has recorded samples for the sign, the learner's attempt is compared with them.
//   2. Otherwise, if the sign has a built-in rule (numbers 1-5, the vowels, "good"), the rule is used live.
//   3. Otherwise the sign is in practice mode: the camera is a mirror and a grown-up checks.
(function () {
  "use strict";

  const LANG = document.body.dataset.lang || "en";
  const T = () => window.STRINGS[LANG] || window.STRINGS.en;
  const SITE = new URL(".", document.baseURI).href;
  const VENDOR = SITE + "assets/vendor/mediapipe/";
  const N = 12;               // frames per resampled sign
  const MIN_SAMPLES = 3;      // signer samples needed before a sign is checked
  const LOCAL_KEY = "hsh-cam-templates";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fill = (str, vals) => String(str).replace(/\{(\w+)\}/g, (_, k) => vals[k] != null ? vals[k] : "");
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };

  // Signer mode: open any page with ?signer=1 to show "Teach the camera" (and ?signer=0 to hide it).
  (function () {
    const m = location.search.match(/[?&]signer=([01])/);
    if (m) store.set("hsh-signer", m[1] === "1");
  })();
  const signerMode = () => !!store.get("hsh-signer", false);

  // ---------- Geometry ----------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const dist = (a, b) => len(sub(a, b));
  const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const angle = (a, b) => { const la = len(a), lb = len(b); if (!la || !lb) return 0; return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (la * lb)))); };
  const round = x => x == null ? null : Math.round(x * 1000) / 1000;
  const FINGERS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
  const TIPS = [4, 8, 12, 16, 20];

  // A detected hand: img = 21 points in picture space (x scaled by the picture's width/height so
  // distances are true), world = 21 points in metres around the hand (good for finger angles).
  // A frame: { t, hands: [hand...], body: { m: [x, y] shoulder middle, sw: shoulder width } | null }

  // Which fingers are out: 1 = straight out, 0 = folded, 0.5 = not sure.
  function fingerStates(h) {
    const W = h.world, palm = dist(W[0], W[9]) || 1;
    const out = [];
    // Thumb: folded when its tip rests on another finger (as when it holds fingers down in "2"),
    // out when it is well away from the index knuckle and fairly straight.
    const away = dist(W[4], W[5]) / palm;
    const near = Math.min(...[6, 7, 8, 10, 11, 12, 14, 15, 16, 18, 19, 20].map(i => dist(W[4], W[i]))) / palm;
    const straight = dist(W[2], W[4]) / (dist(W[2], W[3]) + dist(W[3], W[4]));
    out.push(near < 0.25 || away < 0.5 ? 0 : away > 0.55 && straight > 0.85 ? 1 : 0.5);
    for (let f = 1; f < 5; f++) {
      const [m, p, d, t] = FINGERS[f];
      const s = dist(W[m], W[t]) / (dist(W[m], W[p]) + dist(W[p], W[d]) + dist(W[d], W[t]));
      const reach = dist(W[0], W[t]) / (dist(W[0], W[p]) || 1);
      out.push(s > 0.86 && reach > 1.1 ? 1 : (s < 0.7 || reach < 0.95) ? 0 : 0.5);
    }
    return out;
  }

  // 21 numbers per hand: 10 finger bends, 4 finger spreads, palm facing (3), hand direction (2), position (2).
  function handFeatures(h, body, flip) {
    const s = flip ? -1 : 1;
    const W = h.world.map(p => [p[0] * s, p[1], p[2]]);
    const P = h.img.map(p => [p[0] * s, p[1], p[2]]);
    const f = [];
    f.push(angle(sub(W[2], W[1]), sub(W[3], W[2])) / Math.PI, angle(sub(W[3], W[2]), sub(W[4], W[3])) / Math.PI);
    for (let i = 1; i < 5; i++) {
      const [m, p, d] = FINGERS[i];
      f.push(angle(sub(W[m], W[0]), sub(W[p], W[m])) / Math.PI, angle(sub(W[p], W[m]), sub(W[d], W[p])) / Math.PI);
    }
    const dir = (a, b) => sub(W[b], W[a]);
    f.push(angle(dir(2, 4), dir(5, 8)) / Math.PI, angle(dir(5, 8), dir(9, 12)) / Math.PI,
      angle(dir(9, 12), dir(13, 16)) / Math.PI, angle(dir(13, 16), dir(17, 20)) / Math.PI);
    const n = unit(cross(sub(P[5], P[0]), sub(P[17], P[0])));
    const d = unit([P[9][0] - P[0][0], P[9][1] - P[0][1], 0]);
    f.push(n[0], n[1], n[2], d[0], d[1]);
    if (body) {
      const c = [0, 5, 9, 13, 17].reduce((a, i) => [a[0] + P[i][0] / 5, a[1] + P[i][1] / 5], [0, 0]);
      f.push((c[0] - body.m[0] * s) / body.sw, (c[1] - body.m[1]) / body.sw);
    } else f.push(null, null);
    return f.map(round);
  }
  const frameFeatures = (fr, flip) => fr.hands.map(h => handFeatures(h, fr.body, flip));

  // ---------- Comparing an attempt with signer samples ----------
  function handCost(a, b) {
    let sh = 0, or = 0, lo = 0;
    for (let i = 0; i < 14; i++) sh += Math.abs(a[i] - b[i]);
    for (let i = 14; i < 19; i++) or += Math.abs(a[i] - b[i]);
    if (a[19] != null && b[19] != null) lo = Math.hypot(a[19] - b[19], a[20] - b[20]);
    return { sh: sh / 14, or: or / 5, lo, cnt: 0 };
  }
  const W8 = { sh: 3, or: 1, lo: 0.5, cnt: 0.8 };
  const total = c => W8.sh * c.sh + W8.or * c.or + W8.lo * Math.min(c.lo, 2) + W8.cnt * c.cnt;
  function frameCost(A, B) {
    if (!A.length && !B.length) return { sh: 0, or: 0, lo: 0, cnt: 0 };
    if (!A.length || !B.length) return { sh: 0.3, or: 0.5, lo: 1, cnt: 1 };
    const opts = [];
    if (A.length === 2 && B.length === 2) {
      for (const [i, j] of [[0, 1], [1, 0]]) {
        const c1 = handCost(A[0], B[i]), c2 = handCost(A[1], B[j]);
        opts.push({ sh: (c1.sh + c2.sh) / 2, or: (c1.or + c2.or) / 2, lo: (c1.lo + c2.lo) / 2, cnt: 0 });
      }
    } else {
      for (const a of A) for (const b of B) { const c = handCost(a, b); c.cnt = A.length === B.length ? 0 : 1; opts.push(c); }
    }
    return opts.reduce((best, c) => total(c) < total(best) ? c : best);
  }
  // Dynamic time warping, so a slower or faster signer still lines up with the sample.
  function seqCost(A, B) {
    const n = A.length, m = B.length, band = 3, INF = 1e9;
    const C = [], D = [];
    for (let i = 0; i < n; i++) { C.push([]); D.push(new Array(m).fill(INF)); for (let j = 0; j < m; j++) C[i].push(Math.abs(i - j) <= band ? frameCost(A[i], B[j]) : null); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      if (!C[i][j]) continue;
      const here = total(C[i][j]);
      const prev = i === 0 && j === 0 ? 0 : Math.min(i > 0 ? D[i - 1][j] : INF, j > 0 ? D[i][j - 1] : INF, i > 0 && j > 0 ? D[i - 1][j - 1] : INF);
      D[i][j] = here + prev;
    }
    // Walk back along the best path to split the cost into parts (shape, facing, place, hands).
    let i = n - 1, j = m - 1, steps = 0; const sum = { sh: 0, or: 0, lo: 0, cnt: 0 };
    while (true) {
      const c = C[i][j]; steps++; for (const k in sum) sum[k] += c[k];
      if (i === 0 && j === 0) break;
      const cands = [];
      if (i > 0 && j > 0) cands.push([D[i - 1][j - 1], i - 1, j - 1]);
      if (i > 0) cands.push([D[i - 1][j], i - 1, j]);
      if (j > 0) cands.push([D[i][j - 1], i, j - 1]);
      cands.sort((a, b) => a[0] - b[0]); i = cands[0][1]; j = cands[0][2];
    }
    for (const k in sum) sum[k] /= steps;
    return sum;
  }
  // How far the hands travel, in shoulder widths.
  function motionOf(seq) {
    let m = 0;
    for (let i = 1; i < seq.length; i++) {
      const a = seq[i - 1], b = seq[i];
      let step = 0;
      for (const hb of b) {
        if (hb[19] == null) continue;
        let near = Infinity;
        for (const ha of a) if (ha[19] != null) near = Math.min(near, Math.hypot(hb[19] - ha[19], hb[20] - ha[20]));
        if (near < Infinity) step = Math.max(step, near);
      }
      m += step;
    }
    return m;
  }
  const motionCost = (ma, mt) => 0.35 * Math.abs(Math.log((ma + 0.2) / (mt + 0.2)));
  function sampleDistance(seqA, motionA, sample) {
    const c = seqCost(seqA, sample.f);
    c.mo = motionCost(motionA, sample.m);
    c.total = total(c) + c.mo;
    return c;
  }

  // Keep the part of a recording where a hand is up (above the waist), then squeeze it to N frames.
  function prepare(frames, flip) {
    const up = fr => fr.hands.some(h => {
      if (!fr.body) return true;
      const c = h.img[9];
      return (c[1] - fr.body.m[1]) / fr.body.sw < 1.9;
    });
    let a = 0, b = frames.length - 1;
    while (a <= b && !up(frames[a])) a++;
    while (b >= a && !up(frames[b])) b--;
    if (a > b) return null;
    const seg = frames.slice(a, b + 1);
    const seq = [];
    for (let i = 0; i < N; i++) seq.push(frameFeatures(seg[Math.round(i * (seg.length - 1) / (N - 1))], flip));
    const withBody = seg.filter(fr => fr.body).length / seg.length;
    return { seq, seg, motion: motionOf(seq), dur: seg[seg.length - 1].t - seg[0].t, withBody };
  }

  // Signer samples -> template with an acceptance limit learned from how much the samples vary.
  const FLOOR = 0.42;
  function buildTemplate(samples, by) {
    let worst = 0;
    for (let i = 0; i < samples.length; i++) for (let j = i + 1; j < samples.length; j++) {
      const d = sampleDistance(samples[i].f, samples[i].m, samples[j]).total;
      worst = Math.max(worst, d);
    }
    const hands = Math.round(samples.reduce((a, s) => a + s.f.reduce((b, fr) => b + fr.length, 0) / s.f.length, 0) / samples.length);
    return {
      by: by || "", at: new Date().toISOString().slice(0, 10), hands,
      limit: round(Math.max(FLOOR, worst * 1.4 + 0.12)), samples
    };
  }

  function judgeTemplate(key, att, all, topicKeys) {
    const tpl = all[key];
    const best = side => {
      let b = null;
      for (const flip of [false, true]) {
        const a = side[flip ? 1 : 0];
        for (const s of side.tpl.samples) { const c = sampleDistance(a.seq, a.motion, s); if (!b || c.total < b.total) { b = c; b.sample = s; b.flip = flip; } }
      }
      return b;
    };
    const mine = best({ 0: att[0], 1: att[1], tpl });
    const ratio = mine.total / tpl.limit;
    // Does it look more like another sign that has samples?
    let other = null;
    for (const k of topicKeys) {
      if (k === key || !all[k]) continue;
      const o = best({ 0: att[0], 1: att[1], tpl: all[k] });
      const r = o.total / all[k].limit;
      if (r < 1 && r < ratio * 0.8 && (!other || r < other.r)) other = { key: k, r };
    }
    const ok = ratio <= 1 && !other;
    return { ok, ratio, other: other && other.key, hint: ok ? null : templateHint(mine, att[mine.flip ? 1 : 0], tpl) };
  }
  function templateHint(c, a, tpl) {
    const L = T();
    const handsNow = Math.round(a.seq.reduce((s, fr) => s + fr.length, 0) / a.seq.length);
    if (handsNow !== tpl.hands && c.cnt > 0.3) return tpl.hands === 2 ? L.camUseTwo : L.camUseOne;
    if (a.withBody < 0.5) return L.camStepBack;
    const tm = c.sample.m;
    if (tm > 0.6 && a.motion < tm * 0.45) return L.camMoveMore;
    if (tm < 0.4 && a.motion > tm + 0.8) return L.camKeepStill;
    const parts = [["sh", W8.sh * c.sh], ["or", W8.or * c.or], ["lo", W8.lo * c.lo]].sort((x, y) => y[1] - x[1]);
    if (parts[0][0] === "lo") {
      const ys = s => { let v = 0, n = 0; for (const fr of s) for (const h of fr) if (h[20] != null) { v += h[20]; n++; } return n ? v / n : 0; };
      const dy = ys(a.seq) - ys(c.sample.f);
      if (dy > 0.25) return L.camHigher;
      if (dy < -0.25) return L.camLower;
      return L.camPlace;
    }
    if (parts[0][0] === "or") return L.camTurn;
    return L.camShape;
  }

  // ---------- Built-in rules (checked live, frame by frame) ----------
  // Which fingers are out for each number: [thumb, index, middle, ring, little].
  // 1 to 9 follow the ISL dictionary (RKMVU-CBE) number video: 3 is index, middle and ring;
  // 6 is the thumb alone, 7 thumb and index, 8 thumb, index and middle, 9 all but the little finger.
  const COUNT_SETS = {
    1: [[0, 1, 0, 0, 0]],
    2: [[0, 1, 1, 0, 0]],
    3: [[0, 1, 1, 1, 0]],
    4: [[0, 1, 1, 1, 1]],
    5: [[1, 1, 1, 1, 1]],
    6: [[1, 0, 0, 0, 0]],
    7: [[1, 1, 0, 0, 0]],
    8: [[1, 1, 1, 0, 0]],
    9: [[1, 1, 1, 1, 0]]
  };
  // A thumb we're not sure about may count as folded, never as out (so an open hand isn't taken for 4).
  const fits = (st, set) => set.every((want, i) => st[i] === want || (i === 0 && want === 0 && st[i] === 0.5));
  const RULES = {
    count(fr, chk) {
      const L = T();
      if (!fr.hands.length) return { ok: false, hint: L.camShowHands };
      const sets = COUNT_SETS[chk.n];
      const states = fr.hands.map(fingerStates);
      if (states.some(st => sets.some(set => fits(st, set)))) return { ok: true };
      const st = states[0];
      const seen = st.filter(v => v === 1).length;
      if (chk.n > 5) return { ok: false, hint: L["camShape" + chk.n] };
      if (seen !== chk.n) return { ok: false, hint: fill(seen === 1 ? L.camSeeOne : L.camSeeN, { a: seen, b: chk.n }) };
      return { ok: false, hint: L.camWhichFingers };
    },
    thumbsup(fr) {
      const L = T();
      if (!fr.hands.length) return { ok: false, hint: L.camShowHands };
      for (const h of fr.hands) {
        const st = fingerStates(h), P = h.img;
        const palm = dist2(P[0], P[9]) || 1;
        const fist = st.slice(1).every(v => v === 0);
        const up = P[4][1] < Math.min(...P.slice(5).map(p => p[1])) && (P[4][1] - P[2][1]) < -0.5 * palm;
        if (st[0] !== 0 && fist && up) return { ok: true };
        if (!fist) return { ok: false, hint: L.camFist };
        if (!up) return { ok: false, hint: L.camThumbUp };
      }
      return { ok: false, hint: L.camThumbUp };
    },
    // Vowels: a finger of one hand touches a fingertip of the other, open hand.
    // Tolerant on purpose: the pointing finger may be bent, the open hand may have fingers together,
    // and either hand can be the pointing one. `mark` is the fingertip to touch, drawn as a ring.
    vowel(fr, chk) {
      const L = T();
      const target = fill(L.camTouchTip, { f: L.camFingerNames[chk.finger] });
      const T5 = TIPS[chk.finger];
      const openness = st => st.filter(v => v > 0).length;
      const sizeOf = b => Math.max(dist2(b.img[0], b.img[9]), dist2(b.img[5], b.img[17]) * 1.3) || 1;
      if (!fr.hands.length) return { ok: false, hint: L.camShowHands };
      if (fr.hands.length < 2) {
        const h = fr.hands[0];
        // One open hand: the pointing hand is probably hidden behind it, so point at the target.
        if (!chk.open || openness(fingerStates(h)) >= 3) return { ok: false, hint: target, mark: h.raw[T5] };
        return { ok: false, hint: L.camUseTwo };
      }
      const st = fr.hands.map(fingerStates);
      let best = null;
      for (const [pi, bi] of [[0, 1], [1, 0]]) {
        const p = fr.hands[pi], b = fr.hands[bi], size = sizeOf(b);
        // The touching point can be the index fingertip or the pad just below it.
        for (const pt of [8, 7]) {
          const d = TIPS.map(t => dist2(p.img[pt], b.img[t]) / size);
          const k = d.indexOf(Math.min(...d));
          const open = openness(st[bi]);
          // Prefer the open hand as the base; then the closest touch.
          const score = d[chk.finger] - (open >= 3 ? 3 : 0);
          const c = { d, k, open, b, score, tipOut: st[bi][chk.finger] > 0 };
          if (!best || c.score < best.score) best = c;
        }
      }
      const mark = best.b.raw[T5];
      if (chk.open && best.open < 3) return { ok: false, hint: L.camOpenOther, mark };
      // The finger being touched must be out, not folded into a fist.
      if (!best.tipOut) return { ok: false, hint: target, mark };
      const dt = best.d[chk.finger], dmin = best.d[best.k];
      // Right finger if it is the closest tip, or nearly as close (fingertips sit close together).
      if (dt < 0.6 && dt <= dmin * 1.3 + 0.05) return { ok: true, mark };
      return { ok: false, hint: target, mark };
    }
  };

  // ---------- Templates (signer samples) ----------
  let templatesLoaded = null;
  function loadTemplates() {
    if (!templatesLoaded) templatesLoaded = new Promise(res => {
      if (window.SIGN_TEMPLATES) return res();
      const s = document.createElement("script");
      s.src = SITE + "sign-templates.js"; s.onload = res; s.onerror = res;
      document.head.appendChild(s);
    });
    return templatesLoaded;
  }
  const localTemplates = () => store.get(LOCAL_KEY, {});
  function allTemplates() {
    const out = Object.assign({}, window.SIGN_TEMPLATES || {});
    const loc = localTemplates();
    for (const k in loc) {
      // Signs learned from the dictionary videos live in sign-templates.js; a copy the learning page left in
      // this browser must not hide a newer, re-tuned one there.
      if (out[k] && /dictionary video/.test(loc[k].by || "")) continue;
      if (loc[k].samples && loc[k].samples.length >= MIN_SAMPLES) out[k] = Object.assign({ local: true }, loc[k]);
    }
    return out;
  }
  function modeFor(key) {
    const tpl = allTemplates()[key];
    if (tpl && tpl.samples && tpl.samples.length) return { kind: "template", tpl };
    const chk = (window.SIGN_CHECKS || {})[key] || {};
    if (chk.how && chk.how.indexOf("rule:") === 0 && RULES[chk.how.slice(5)]) return { kind: "rule", rule: chk.how.slice(5), chk };
    return { kind: "practice" };
  }

  // ---------- MediaPipe ----------
  let models = null;
  function loadModels() {
    if (models) return models;
    models = (async () => {
      const vision = await import(VENDOR + "vision_bundle.mjs");
      const files = await vision.FilesetResolver.forVisionTasks(VENDOR + "wasm");
      const make = async (Kind, opts) => {
        try { return await Kind.createFromOptions(files, Object.assign({}, opts, { baseOptions: Object.assign({}, opts.baseOptions, { delegate: "GPU" }) })); }
        catch (e) { return await Kind.createFromOptions(files, Object.assign({}, opts, { baseOptions: Object.assign({}, opts.baseOptions, { delegate: "CPU" }) })); }
      };
      const hands = await make(vision.HandLandmarker, {
        baseOptions: { modelAssetPath: VENDOR + "hand_landmarker.task" }, runningMode: "VIDEO", numHands: 2,
        minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4
      });
      let pose = null;
      try {
        pose = await make(vision.PoseLandmarker, {
          baseOptions: { modelAssetPath: VENDOR + "pose_landmarker_lite.task" }, runningMode: "VIDEO", numPoses: 1
        });
      } catch (e) { console.warn("Body tracking did not load; checking hands only", e); }
      return { hands, pose };
    })();
    models.catch(() => { models = null; });
    return models;
  }

  // ---------- Camera, loop and panel ----------
  let stream = null, ui = null, loopId = 0, lastTs = 0, lastPose = null, lastPoseAt = 0, frameNo = 0;
  const S = { frames: [], recording: null, ruleOkSince: 0, hints: [], shownHint: "", hintAt: 0, done: false, lastHandsAt: 0, startAt: 0 };

  async function getStream() {
    if (stream && stream.active) return stream;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error("unsupported"), { name: window.isSecureContext ? "NotFoundError" : "InsecureError" });
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } } });
    return stream;
  }

  function stop() {
    loopId++;
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    ui = null;
  }

  function panelHtml(opts, mode) {
    const L = T();
    const teach = signerMode() ? teachHtml(opts) : "";
    return `<div class="cam">
      <div class="camstage">
        <video class="camvid" playsinline muted autoplay></video>
        <canvas class="camdraw"></canvas>
        <div class="campip" aria-hidden="true">${opts.refHtml || ""}</div>
        <div class="cambig" hidden></div>
        <span class="camrec" hidden>● ${esc(L.camRecording)}</span>
        <div class="camwait"><span class="spin" aria-hidden="true"></span><span>${esc(L.camLoading)}</span></div>
      </div>
      <p class="camsay" aria-live="polite"><b class="camstate"></b><span class="camhint"></span></p>
      <div class="camctl">
        ${mode.kind === "template" ? `<button class="btn primary camgo" data-cam="go" disabled>▶ ${esc(L.camStart)}</button>` : ""}
      </div>
      <p class="camnote">${modeNote(opts.key, mode)}</p>
      ${teach}
    </div>`;
  }
  function modeNote(key, mode) {
    const L = T();
    const chk = (window.SIGN_CHECKS || {})[key] || {};
    const lock = `🔒 ${esc(L.camPrivate)}`;
    if (mode.kind === "practice") return `${lock}<br><span class="practice">🪞 ${esc(L.camPractice)}</span>`;
    const level = { high: L.camLevelHigh, medium: L.camLevelMedium, low: L.camLevelLow }[chk.level || "medium"];
    const notes = (chk.notes || []).map(n => L["camNote_" + n]).filter(Boolean);
    const local = mode.kind === "template" && mode.tpl.local ? ` ${esc(L.camLocalOnly)}` : "";
    return `${lock}<br>${esc(level)}${notes.length ? " " + esc(notes.join(" ")) : ""}${local}`;
  }
  function teachHtml(opts) {
    const loc = localTemplates()[opts.key];
    const n = loc && loc.samples ? loc.samples.length : 0;
    const L = T();
    return `<div class="camteach">
      <b>${esc(L.camTeachTitle)}</b>
      <p>${esc(L.camTeachHow)}</p>
      <label class="field">${esc(L.camTeachName)}<input class="camby" value="${esc(store.get("hsh-signer-name", ""))}" autocomplete="name"></label>
      <p class="camcount">${esc(fill(L.camTeachCount, { n, m: MIN_SAMPLES }))}</p>
      <div class="camctl">
        <button data-cam="rec" disabled>● ${esc(L.camTeachRecord)}</button>
        <button data-cam="clear"${n ? "" : " disabled"}>${esc(L.camTeachClear)}</button>
        <button data-cam="export">⬇ ${esc(L.camTeachExport)}</button>
      </div>
      ${loc && loc.pic ? `<div class="campic">${drawPicture(loc.pic)}</div>
      <p>${esc(L.camPicHow)}</p>
      <label class="field">${esc(L.camPicText)}<textarea class="camtext" rows="3">${esc((loc.text || {})[LANG] || "")}</textarea></label>
      <label class="camok"><input type="checkbox" data-cam="picok"${loc.picOk ? " checked" : ""}> ${esc(L.camPicOk)}</label>` : ""}
    </div>`;
  }

  // opts: { key, topicKeys, refHtml, word, onSuccess }
  async function open(slot, opts) {
    loopId++;
    const my = loopId;
    await loadTemplates();
    if (my !== loopId) return;
    let mode = modeFor(opts.key);
    slot.innerHTML = panelHtml(opts, mode);
    const q = sel => slot.querySelector(sel);
    ui = { slot, opts, mode, video: q(".camvid"), canvas: q(".camdraw"), state: q(".camstate"), hint: q(".camhint"), big: q(".cambig"), rec: q(".camrec"), wait: q(".camwait") };
    Object.assign(S, { mark: null, lastOkAt: 0, frames: [], recording: null, ruleOkSince: 0, hints: [], shownHint: "", hintAt: 0, done: false, lastHandsAt: performance.now(), startAt: performance.now() });
    slot.querySelector(".cam").addEventListener("click", onClick);
    const L = T();
    say(L.camLoading, "");
    let m;
    try {
      const [st, md] = await Promise.all([getStream(), loadModels()]);
      m = md;
      if (my !== loopId) return;
      ui.video.srcObject = st;
      await ui.video.play().catch(() => {});
    } catch (e) {
      if (my !== loopId) return;
      ui.wait.hidden = true;
      const name = e && e.name;
      const msg = name === "NotAllowedError" || name === "SecurityError" ? L.camDenied
        : name === "InsecureError" ? L.camHttps
        : name === "NotFoundError" || name === "OverconstrainedError" ? L.camNone
        : name === "NotReadableError" ? L.camBusy : L.camFailed;
      say("", msg);
      console.warn("Camera practice could not start", e);
      return;
    }
    ui.wait.hidden = true;
    slot.querySelectorAll("[data-cam=go],[data-cam=rec]").forEach(b => b.disabled = false);
    say(mode.kind === "template" ? L.camReadyTemplate : mode.kind === "rule" ? L.camReadyRule : L.camReadyPractice, "");
    loop(my, m);
  }

  function say(state, hint) {
    if (!ui) return;
    if (state != null) ui.state.textContent = state;
    if (hint != null) ui.hint.textContent = hint;
  }

  function loop(my, m) {
    const v = ui.video;
    const step = () => {
      if (my !== loopId || !ui) return;
      if (v.readyState >= 2 && v.videoWidth) {
        let ts = Math.round(performance.now()); if (ts <= lastTs) ts = lastTs + 1; lastTs = ts;
        const fr = detect(m, v, ts);
        onFrame(fr);
        draw(fr, v);
      }
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(step); else requestAnimationFrame(step);
    };
    step();
  }

  function detect(m, v, ts) {
    const aspect = v.videoWidth / v.videoHeight;
    const res = m.hands.detectForVideo(v, ts);
    const hands = (res.landmarks || []).map((lm, i) => ({
      raw: lm,
      img: lm.map(p => [p.x * aspect, p.y, p.z * aspect]),
      world: ((res.worldLandmarks || [])[i] || lm).map(p => [p.x, p.y, p.z])
    }));
    frameNo++;
    if (m.pose && (frameNo % 3 === 0 || !lastPose)) {
      try {
        const pr = m.pose.detectForVideo(v, ts);
        const p = pr.landmarks && pr.landmarks[0];
        if (p) {
          const ls = [p[11].x * aspect, p[11].y], rs = [p[12].x * aspect, p[12].y];
          const sw = dist2(ls, rs);
          lastPose = sw > 0.04 ? { m: [(ls[0] + rs[0]) / 2, (ls[1] + rs[1]) / 2], sw, nose: [p[0].x * aspect, p[0].y] } : null;
          lastPoseAt = ts;
        } else if (ts - lastPoseAt > 600) lastPose = null;
      } catch (e) { /* keep last */ }
    }
    return { t: ts, hands, body: lastPose && ts - lastPoseAt < 800 ? lastPose : null };
  }

  const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
  function draw(fr, v) {
    const c = ui.canvas;
    if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
    const g = c.getContext("2d");
    g.clearRect(0, 0, c.width, c.height);
    const good = S.done || (S.ruleOkSince && fr.t - S.ruleOkSince > 150);
    const colors = good ? ["#2fbf71", "#2fbf71"] : ["#FFC43D", "#7FD3FF"];
    fr.hands.forEach((h, i) => {
      g.strokeStyle = colors[i % 2]; g.lineWidth = Math.max(3, c.width / 160); g.lineCap = "round";
      g.beginPath();
      for (const [a, b] of BONES) { g.moveTo(h.raw[a].x * c.width, h.raw[a].y * c.height); g.lineTo(h.raw[b].x * c.width, h.raw[b].y * c.height); }
      g.stroke();
      g.fillStyle = "#fff";
      for (const p of h.raw) { g.beginPath(); g.arc(p.x * c.width, p.y * c.height, Math.max(2.5, c.width / 220), 0, 7); g.fill(); }
    });
    if (S.mark && fr.hands.length) {
      // Ring on the fingertip to touch, green when the touch looks right.
      const r = c.width / 28, x = S.mark.x * c.width, y = S.mark.y * c.height;
      g.lineWidth = Math.max(4, c.width / 130); g.strokeStyle = S.mark.ok || S.done ? "#2fbf71" : "#FF5A8A";
      g.beginPath(); g.arc(x, y, r * (1 + 0.15 * Math.sin(fr.t / 160)), 0, 7); g.stroke();
    }
  }

  function onFrame(fr) {
    const L = T();
    if (fr.hands.length) S.lastHandsAt = fr.t;
    if (S.recording) return recordFrame(fr);
    if (S.done) return;
    if (ui.mode.kind === "rule") {
      const r = RULES[ui.mode.rule](fr, ui.mode.chk);
      S.mark = r.mark ? { x: r.mark.x, y: r.mark.y, ok: r.ok } : null;
      if (r.ok) {
        // Hold for half a second (and at least 3 frames, for slow phones).
        if (!S.ruleOkSince) { S.ruleOkSince = fr.t; S.okFrames = 0; }
        S.lastOkAt = fr.t; S.misses = 0; S.okFrames++;
        say(L.camHold, "");
        if (fr.t - S.ruleOkSince > 500 && S.okFrames >= 3) success();
      } else {
        // Short tracking drop-outs (common when hands touch) don't restart the hold.
        S.misses = (S.misses || 0) + 1;
        if (S.ruleOkSince && (S.misses < 3 || fr.t - S.lastOkAt < 450)) return;
        S.ruleOkSince = 0;
        pushHint(fr.t, r.hint);
      }
    } else if (!fr.hands.length && fr.t - S.lastHandsAt > 2500 && fr.t - S.startAt > 2500) {
      say(null, L.camShowHandsLight);
    } else if (fr.hands.length && ui.hint.textContent === L.camShowHandsLight) {
      say(null, "");
    }
  }
  // Show the most common hint of the last second, and change it at most every 0.8 s, so it doesn't flicker.
  function pushHint(t, hint) {
    S.hints.push([t, hint]);
    S.hints = S.hints.filter(h => t - h[0] < 1000);
    if (t - S.hintAt < 800) return;
    const count = {};
    S.hints.forEach(h => count[h[1]] = (count[h[1]] || 0) + 1);
    const top = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    if (top && top !== S.shownHint) { S.shownHint = top; S.hintAt = t; say(T().camKeepTrying, top); }
  }

  function success(text) {
    const L = T();
    S.done = true;
    const chk = (window.SIGN_CHECKS || {})[ui.opts.key] || {};
    const unsure = chk.level === "low" || (chk.notes || []).includes("face");
    say(L.camRight, text || (unsure ? L.camRightUnsure : ""));
    showBig("⭐", true);
    const again = document.createElement("button");
    again.className = "btn camagain"; again.dataset.cam = "again"; again.textContent = "↺ " + L.camAgain;
    const ctl = ui.slot.querySelector(".camctl"); ctl.querySelectorAll(".camgo").forEach(b => b.hidden = true); ctl.appendChild(again);
    if (ui.opts.onSuccess) ui.opts.onSuccess();
  }
  function reset() {
    S.done = false; S.ruleOkSince = 0; S.shownHint = ""; S.hints = [];
    ui.big.hidden = true;
    ui.slot.querySelectorAll(".camagain").forEach(b => b.remove());
    ui.slot.querySelectorAll(".camgo").forEach(b => { b.hidden = false; b.disabled = false; });
    const L = T();
    say(ui.mode.kind === "template" ? L.camReadyTemplate : L.camReadyRule, "");
  }
  function showBig(txt, pop) {
    ui.big.textContent = txt; ui.big.hidden = false;
    ui.big.classList.remove("pop"); if (pop) { void ui.big.offsetWidth; ui.big.classList.add("pop"); }
  }

  // ---------- Recording an attempt or a signer sample ----------
  function startRecording(purpose) {
    const L = T();
    const my = loopId;
    S.done = false; ui.big.hidden = true;
    ui.slot.querySelectorAll(".camagain").forEach(b => b.remove());
    ui.slot.querySelectorAll("[data-cam=go],[data-cam=rec]").forEach(b => b.disabled = true);
    say(L.camGetReady, "");
    let n = 3;
    const tick = () => {
      if (my !== loopId || !ui) return;
      if (n > 0) { showBig(String(n), true); n--; setTimeout(tick, 800); return; }
      showBig(L.camGo, true);
      setTimeout(() => { if (ui && my === loopId && S.recording) ui.big.hidden = true; }, 700);
      ui.rec.hidden = false;
      say(L.camSignNow, "");
      const tpl = ui.mode.kind === "template" ? ui.mode.tpl : null;
      const avg = tpl ? tpl.samples.reduce((a, s) => a + (s.d || 2000), 0) / tpl.samples.length : 2500;
      S.recording = { purpose, frames: [], start: performance.now(), max: Math.min(6000, Math.max(3000, avg * 1.8 + 1200)), seenUpAt: 0, downSince: 0 };
    };
    tick();
  }
  function recordFrame(fr) {
    const r = S.recording;
    r.frames.push(fr);
    const up = fr.hands.length > 0 && (!fr.body || fr.hands.some(h => (h.img[9][1] - fr.body.m[1]) / fr.body.sw < 1.9));
    if (up) { r.seenUpAt = r.seenUpAt || fr.t; r.downSince = 0; } else if (r.seenUpAt && !r.downSince) r.downSince = fr.t;
    const el = fr.t - r.start;
    // Stop when the hands go down after signing, or when time runs out.
    if ((r.downSince && fr.t - r.downSince > 500 && el > 900) || el > r.max) finishRecording();
  }
  function finishRecording() {
    const L = T();
    const r = S.recording; S.recording = null;
    ui.rec.hidden = true;
    ui.slot.querySelectorAll("[data-cam=go],[data-cam=rec]").forEach(b => b.disabled = false);
    const a = prepare(r.frames, false);
    if (!a || a.seq.every(fr => !fr.length)) { say(L.camNoSign, L.camShowHandsLight); return; }
    if (r.purpose === "sample") return saveSample(a);
    say(L.camChecking, "");
    const b = prepare(r.frames, true);
    const verdict = judgeTemplate(ui.opts.key, [a, b], allTemplates(), ui.opts.topicKeys || []);
    if (verdict.ok) return success();
    const close = verdict.ratio < 1.35;
    if (verdict.other) {
      const w = ui.opts.wordOf ? ui.opts.wordOf(verdict.other) : verdict.other;
      say(L.camNotQuite, fill(L.camLooksLike, { w }));
    } else say(close ? L.camAlmost : L.camNotQuite, verdict.hint);
    showBig(close ? "👍" : "💪", true);
  }

  // ---------- Pictures from the signer's recording ----------
  // A picture keeps the hand points of one moment (60% through the sign) and the path of each wrist,
  // measured from the shoulders in shoulder widths, so it can be redrawn as a simple figure.
  function pictureOf(seg) {
    const withBody = seg.filter(fr => fr.body && fr.hands.length);
    if (withBody.length < 3) return null;
    const rel = (b, p) => [round((p[0] - b.m[0]) / b.sw), round((p[1] - b.m[1]) / b.sw)];
    const fr = withBody[Math.floor(withBody.length * 0.6)];
    const hands = fr.hands.map(h => h.img.map(p => rel(fr.body, p)));
    const paths = hands.map(h => {
      const pts = [];
      for (const f of withBody) {
        let best = null, bd = Infinity;
        for (const g of f.hands) { const q = rel(f.body, g.img[9]); const d = Math.hypot(q[0] - h[9][0], q[1] - h[9][1]); if (d < bd) { bd = d; best = q; } }
        if (best) pts.push(best);
      }
      const step = Math.max(1, Math.floor(pts.length / 10));
      return pts.filter((_, i) => i % step === 0);
    });
    const nose = fr.body.nose ? rel(fr.body, fr.body.nose) : [0, -0.75];
    // Drawn as the camera saw it, which is how a child facing the signer sees the sign.
    return { hands, paths, nose };
  }
  function drawPicture(pic) {
    // Fit the head, shoulders and hands into the picture.
    const pts = [[-0.55, 0], [0.55, 0], [pic.nose[0], pic.nose[1] - 0.35]].concat(...pic.hands, ...pic.paths);
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const minX = Math.min(...xs) - 0.2, maxX = Math.max(...xs) + 0.2, minY = Math.min(...ys) - 0.1, maxY = Math.max(...ys) + 0.15;
    const S0 = Math.min(150, 320 / (maxX - minX), 240 / (maxY - minY));
    const cx = 160 - ((minX + maxX) / 2) * S0, cy = 120 - ((minY + maxY) / 2) * S0;
    const X = p => (cx + p[0] * S0).toFixed(1), Y = p => (cy + p[1] * S0).toFixed(1);
    const headR = 0.32 * S0, hx = cx + pic.nose[0] * S0, hy = cy + (pic.nose[1] - 0.05) * S0;
    let out = `<svg viewBox="0 0 320 240" role="img" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><rect width="320" height="240" fill="#EAF2F8"/>
      <g fill="#DCE6F0" stroke="#B8C6D6" stroke-width="2"><path d="M${cx - S0 * 0.85} ${Math.max(240, cy + S0 * 2)} C${cx - S0 * 0.8} ${cy + 8} ${cx - S0 * 0.6} ${cy - 2} ${cx} ${cy - 4} C${cx + S0 * 0.6} ${cy - 2} ${cx + S0 * 0.8} ${cy + 8} ${cx + S0 * 0.85} ${Math.max(240, cy + S0 * 2)}Z"/>
      <circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="${headR.toFixed(1)}"/></g>`;
    pic.paths.forEach(pa => {
      if (pa.length < 2) return;
      let len = 0; for (let i = 1; i < pa.length; i++) len += Math.hypot(pa[i][0] - pa[i - 1][0], pa[i][1] - pa[i - 1][1]);
      if (len < 0.35) return;
      const d = pa.map((p, i) => (i ? "L" : "M") + X(p) + " " + Y(p)).join(" ");
      const a = pa[pa.length - 1], b = pa[pa.length - 2], ang = Math.atan2(a[1] - b[1], a[0] - b[0]);
      const hp = (o) => `${(+X(a) + Math.cos(ang + o) * 12).toFixed(1)} ${(+Y(a) + Math.sin(ang + o) * 12).toFixed(1)}`;
      out += `<path d="${d}" fill="none" stroke="#E0457B" stroke-width="3.5" stroke-dasharray="7 6" stroke-linecap="round"/><path d="M${hp(Math.PI * 0.8)} L${X(a)} ${Y(a)} L${hp(-Math.PI * 0.8)}" fill="none" stroke="#E0457B" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    });
    const bones = BONES.map(([a, b]) => [a, b]);
    pic.hands.forEach((h, i) => {
      const skin = i ? "#E8B48C" : "#F2C29B";
      const palm = [0, 1, 5, 9, 13, 17].map(k => X(h[k]) + "," + Y(h[k])).join(" ");
      const lines = bones.map(([a, b]) => `M${X(h[a])} ${Y(h[a])} L${X(h[b])} ${Y(h[b])}`).join(" ");
      out += `<polygon points="${palm}" fill="#7A4B2A" stroke="#7A4B2A" stroke-width="16" stroke-linejoin="round"/>
        <path d="${lines}" stroke="#7A4B2A" stroke-width="13" stroke-linecap="round" fill="none"/>
        <polygon points="${palm}" fill="${skin}" stroke="${skin}" stroke-width="11" stroke-linejoin="round"/>
        <path d="${lines}" stroke="${skin}" stroke-width="8.5" stroke-linecap="round" fill="none"/>`;
    });
    return out + "</svg>";
  }
  // The picture and text for a sign, if a signer recorded it and approved the picture.
  function pictureFor(key, lang) {
    const tpl = allTemplatesAny()[key];
    if (!tpl || !tpl.pic || !tpl.picOk) return null;
    const text = tpl.text ? (tpl.text[lang] || tpl.text.en || Object.values(tpl.text)[0] || "") : "";
    return { svg: drawPicture(tpl.pic), text: text ? { [lang]: text } : null, signer: tpl.by || "" };
  }
  function allTemplatesAny() {
    const out = Object.assign({}, window.SIGN_TEMPLATES || {});
    const loc = localTemplates();
    for (const k in loc) out[k] = Object.assign({}, out[k] || {}, loc[k], { local: true });
    return out;
  }

  function saveSample(a) {
    const L = T();
    const key = ui.opts.key;
    const loc = localTemplates();
    const by = (ui.slot.querySelector(".camby") || {}).value || "";
    store.set("hsh-signer-name", by.trim());
    const entry = loc[key] && loc[key].samples ? loc[key] : { samples: [] };
    entry.samples.push({ f: a.seq, m: round(a.motion), d: Math.round(a.dur) });
    const keep = { pic: pictureOf(a.seg) || entry.pic || null, picOk: false, text: entry.text || null };
    const tpl = Object.assign(entry.samples.length >= 2 ? buildTemplate(entry.samples, by.trim()) : Object.assign(entry, { by: by.trim() }), keep);
    loc[key] = tpl;
    if (!store.set(LOCAL_KEY, loc)) { say("", L.camTeachFull); return; }
    const n = tpl.samples.length;
    say(fill(L.camTeachSaved, { n }), n >= MIN_SAMPLES ? L.camTeachReady : fill(L.camTeachMore, { m: MIN_SAMPLES - n }));
    showBig("✓", true);
    ui.slot.querySelector(".camcount").textContent = fill(L.camTeachCount, { n, m: MIN_SAMPLES });
    ui.slot.querySelector("[data-cam=clear]").disabled = false;
    if (n >= MIN_SAMPLES) refreshMode();
  }
  function refreshMode() {
    // Re-open the panel so the sign switches to the new samples (the camera stays on).
    open(ui.slot, ui.opts);
  }

  function exportTemplates() {
    const all = Object.assign({}, window.SIGN_TEMPLATES || {});
    const loc = localTemplates();
    for (const k in loc) if (loc[k].samples && loc[k].samples.length >= MIN_SAMPLES) { const c = Object.assign({}, loc[k]); delete c.local; all[k] = c; }
    const lines = Object.keys(all).sort().map(k => `  ${JSON.stringify(k)}: ${JSON.stringify(all[k])}`);
    const text = `// Camera check samples, recorded by ISL signers with "Teach the camera" (open the site with ?signer=1).
// Each entry holds numbers about hand shape, direction, position and movement. No pictures or video.
// Replace this file on the website with the one downloaded from "Teach the camera".
window.SIGN_TEMPLATES = {
${lines.join(",\n")}
};
`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
    a.download = "sign-templates.js";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    say(T().camTeachExported, "");
  }

  function onClick(e) {
    const b = e.target.closest("[data-cam]");
    if (!b || !ui) return;
    const k = b.dataset.cam;
    if (k === "go") startRecording("attempt");
    else if (k === "again") { reset(); if (ui.mode.kind === "template") startRecording("attempt"); }
    else if (k === "rec") startRecording("sample");
    else if (k === "clear") {
      const loc = localTemplates(); delete loc[ui.opts.key]; store.set(LOCAL_KEY, loc);
      refreshMode();
    }
    else if (k === "export") exportTemplates();
    else if (k === "picok") {
      const loc = localTemplates(), e = loc[ui.opts.key];
      if (!e) return;
      e.picOk = b.checked;
      const t = (ui.slot.querySelector(".camtext") || {}).value || "";
      e.text = Object.assign({}, e.text || {}, { [LANG]: t.trim() });
      store.set(LOCAL_KEY, loc);
      say(b.checked ? T().camPicSaved : "", "");
    }
  }

  window.HSHCamera = {
    open, stop, pictureFor,
    supported: () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    // For tests and the audit: pure functions with no camera.
    _test: { fingerStates, handFeatures, RULES, prepare, buildTemplate, judgeTemplate, sampleDistance, modeFor, loadModels, allTemplates }
  };
})();
