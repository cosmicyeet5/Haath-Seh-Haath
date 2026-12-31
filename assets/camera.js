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
  // Debug view: open a page with ?debug=1 to colour each joint green (in range), amber (close) or red (off),
  // and list every part's score under the camera. Not saved: it lasts for that page only.
  const DEBUG = /[?&]debug=1/.test(location.search);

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

  // Which fingers are up, for the numbers. Measured on three ISL signers (17 Dec 2026): a raised finger bends less than
  // about 65 degrees over its three joints and a folded one more than 85, and the thumb is out when its tip is far from
  // the little finger's knuckle. In between (0.5) the skeleton comparison decides.
  function countStates(h) {
    const W = h.world, palm = dist(W[0], W[9]) || 1;
    const across = dist(W[4], W[17]) / palm;
    const near = Math.min(...[6, 7, 8, 10, 11, 12, 14, 15, 16, 18, 19, 20].map(i => dist(W[4], W[i]))) / palm;
    const out = [near < 0.28 || across < 0.78 ? 0 : across > 0.98 || near > 0.48 ? 1 : 0.5];
    for (let f = 1; f < 5; f++) {
      const [m, p, d, t] = FINGERS[f];
      const a = sub(W[m], W[0]), b = sub(W[p], W[m]), c = sub(W[d], W[p]), e = sub(W[t], W[d]);
      const bend = (angle(a, b) + angle(b, c) + angle(c, e)) * 180 / Math.PI;
      out.push(bend < 66 ? 1 : bend > 85 ? 0 : 0.5);
    }
    return out;
  }

  // ---------- Hand features from the whole skeleton ----------
  // MediaPipe gives 21 points per hand: the wrist (0) and 4 per finger and thumb. Every point is used.
  // One hand becomes 35 numbers (F2 says where each part is):
  //   j      15 joint bends in degrees, 3 per finger (thumb: base, middle, top; fingers: knuckle, middle, top).
  //          0 = straight, about 90 = folded.
  //   th     3: where the thumb tip is, from the first finger's knuckle, measured across the palm (toward the little
  //          finger), along the hand (toward the fingertips) and out of the palm, in palm sizes (wrist to middle knuckle),
  //          so the size of the hand and its distance from the camera don't matter.
  //   sp     4 angles between neighbouring fingers, in degrees (finger spread).
  //   n      3: which way the palm faces (a unit arrow, in the camera picture).
  //   d      2: which way the hand points (wrist to middle knuckle, in the picture).
  //   pos    2: where the hand is from the middle of the shoulders, in shoulder widths (null without shoulders).
  //   chin   2: where the hand is from the chin, in shoulder widths (null without a face).
  //   to     2: where the other hand is, from this hand, in hand sizes (null with one hand).
  //   tip    2: where the other hand's first fingertip is, from this hand's first fingertip, in hand sizes.
  const F2 = { j: 0, th: 15, sp: 18, n: 22, d: 25, pos: 27, chin: 29, to: 31, tip: 33, len: 35 };
  const deg = r => r * 180 / Math.PI;
  function handFeatures(h, body, flip) {
    const s = flip ? -1 : 1;
    const W = h.world.map(p => [p[0] * s, p[1], p[2]]);
    const P = h.img.map(p => [p[0] * s, p[1], p[2]]);
    const out = new Array(F2.len).fill(null);
    const bend = (a, b, c) => deg(angle(sub(W[b], W[a]), sub(W[c], W[b])));
    // Thumb: 1-2 against 0-1 (base), 2-3 against 1-2 (middle), 3-4 against 2-3 (top).
    out[0] = bend(0, 1, 2); out[1] = bend(1, 2, 3); out[2] = bend(2, 3, 4);
    for (let f = 1; f < 5; f++) {
      const [m, p, d, t] = FINGERS[f];
      out[3 * f] = bend(0, m, p); out[3 * f + 1] = bend(m, p, d); out[3 * f + 2] = bend(p, d, t);
    }
    // The palm's own directions: across (index knuckle to little knuckle), along (wrist to middle knuckle), out.
    const palm = dist(W[0], W[9]) || 1;
    const along = unit(sub(W[9], W[0])), across0 = sub(W[17], W[5]);
    const across = unit(sub(across0, along.map(v => v * dot(across0, along))));
    const outv = cross(across, along);
    const tv = sub(W[4], W[5]);
    out[15] = dot(tv, across) / palm; out[16] = dot(tv, along) / palm; out[17] = dot(tv, outv) / palm;
    const dir = (a, b) => sub(W[b], W[a]);
    out[18] = deg(angle(dir(2, 4), dir(5, 8))); out[19] = deg(angle(dir(5, 8), dir(9, 12)));
    out[20] = deg(angle(dir(9, 12), dir(13, 16))); out[21] = deg(angle(dir(13, 16), dir(17, 20)));
    const n = unit(cross(sub(P[5], P[0]), sub(P[17], P[0])));
    const dd = unit([P[9][0] - P[0][0], P[9][1] - P[0][1], 0]);
    out[22] = n[0]; out[23] = n[1]; out[24] = n[2]; out[25] = dd[0]; out[26] = dd[1];
    if (body) {
      const c = [0, 5, 9, 13, 17].reduce((a, i) => [a[0] + P[i][0] / 5, a[1] + P[i][1] / 5], [0, 0]);
      out[27] = (c[0] - body.m[0] * s) / body.sw; out[28] = (c[1] - body.m[1]) / body.sw;
      if (body.chin) { out[29] = (c[0] - body.chin[0] * s) / body.sw; out[30] = (c[1] - body.chin[1]) / body.sw; }
    }
    return out.map(round);
  }
  // How big a hand looks in the picture, steady when it is tilted, and the middle of its palm.
  const handSize = h => Math.max(dist2(h.img[0], h.img[9]), dist2(h.img[5], h.img[17]) * 1.3, dist2(h.img[0], h.img[5]), 0.001);
  const palmMid = h => [0, 5, 9, 13, 17].reduce((a, i) => [a[0] + h.img[i][0] / 5, a[1] + h.img[i][1] / 5], [0, 0]);
  function frameFeatures(fr, flip) {
    const out = fr.hands.map(h => handFeatures(h, fr.body, flip));
    if (fr.hands.length === 2) {
      const [a, b] = fr.hands, pa = palmMid(a), pb = palmMid(b), size = (handSize(a) + handSize(b)) / 2, s = flip ? -1 : 1;
      for (const [at, p, q] of [[F2.to, pa, pb], [F2.tip, a.img[8], b.img[8]]]) for (const k of [0, 1]) {
        const d = (q[k] - p[k]) / size * (k ? 1 : s);
        out[0][at + k] = round(d); out[1][at + k] = round(-d);
      }
    }
    return out;
  }
  // Samples recorded before 15 Dec 2026 (and the ones learned from the dictionary clips) hold 21 numbers per hand:
  // two bends per finger (no top joint), spread, palm, pointing and place, in other units. They are read into the
  // new layout; what they don't have (top joints, thumb position, chin) is left out of the comparison.
  function fromOld(a) {
    if (!a || a.length !== 21) return a;
    const out = new Array(F2.len).fill(null), d180 = v => v == null ? null : round(v * 180);
    out[1] = d180(a[0]); out[2] = d180(a[1]);
    for (let f = 1; f < 5; f++) { out[3 * f] = d180(a[2 * f]); out[3 * f + 1] = d180(a[2 * f + 1]); }
    for (let k = 0; k < 4; k++) out[18 + k] = d180(a[10 + k]);
    for (let k = 0; k < 5; k++) out[22 + k] = a[14 + k];
    out[27] = a[19]; out[28] = a[20];
    return out;
  }
  const POS = F2.pos;

  // How far the hands travel, in shoulder widths. A hand is followed from frame to frame, and a jump
  // bigger than half a shoulder width in one step is a tracking slip (or a second hand), not movement.
  function motionOf(seq, at) {
    const p = at == null ? POS : at;
    let m = 0;
    for (let i = 1; i < seq.length; i++) {
      const a = seq[i - 1], b = seq[i];
      if (a.length !== b.length) continue;
      let step = 0;
      for (const hb of b) {
        if (hb[p] == null) continue;
        let near = Infinity;
        for (const ha of a) if (ha[p] != null) near = Math.min(near, Math.hypot(hb[p] - ha[p], hb[p + 1] - ha[p + 1]));
        if (near < 0.5) step = Math.max(step, near);
      }
      m += step;
    }
    return m;
  }

  // A hand this far below the middle of the shoulders (in shoulder widths) is resting, not signing: a hand hanging
  // at the hip is about 1.7 below. In the signers' family and greeting signs the hands are never lower than 1.55.
  const LOW_HAND = 1.65;
  // Keep the part of a recording where a hand is up (above the waist), then squeeze it to N frames.
  // A hand resting low while the other one signs is left out. sides[i][k] says which of the learner's hands
  // hand k of frame i is ("R" or "L"; the camera picture is not mirrored, so the right hand is on the left).
  function prepare(frames, flip) {
    const low = (fr, h) => fr.body && (h.img[9][1] - fr.body.m[1]) / fr.body.sw >= LOW_HAND;
    const up = fr => fr.hands.some(h => !low(fr, h));
    let a = 0, b = frames.length - 1;
    while (a <= b && !up(frames[a])) a++;
    while (b >= a && !up(frames[b])) b--;
    if (a > b) return null;
    const seg = frames.slice(a, b + 1).map(fr => {
      const hands = fr.hands.length > 1 ? fr.hands.filter(h => !low(fr, h)) : fr.hands;
      return Object.assign({}, fr, { hands: hands.length ? hands : fr.hands });
    });
    const seq = [], sides = [];
    for (let i = 0; i < N; i++) {
      const fr = seg[Math.round(i * (seg.length - 1) / (N - 1))];
      seq.push(frameFeatures(fr, flip));
      sides.push(fr.hands.map((h, k) => sideOf(fr, k)));
    }
    const withBody = seg.filter(fr => fr.body).length / seg.length;
    return { seq, seg, sides, motion: motionOf(seq), dur: seg[seg.length - 1].t - seg[0].t, withBody };
  }

  // ---------- What a sign should look like: ranges learned from the signer's samples ----------
  // For each number of each hand, the samples give a middle value and how much they vary. The accepted range is
  // the middle value plus or minus twice that variation, but never narrower than MIN_HALF on each side, so a
  // child's hand, a different signer and camera wobble still fit. Outside the range the score falls off softly
  // over SOFT (it doesn't jump from right to wrong).
  // Joint bends: a range at least 20 degrees wide (10 each side), soft over 25 more degrees.
  // Still signs (the letters) get wider ranges, 28 degrees and 32 soft: that is how much two ISL signers differed when
  // making the same letter. What keeps look-alike letters apart is the comparison with the other letters (see rivalOf).
  const TOL = {
    moves: { half: { j: 10, th: 0.14, sp: 7, turn: 22, place: 0.22, chin: 0.16, to: 0.35 }, soft: { j: 25, th: 0.25, sp: 12, turn: 30, place: 0.35, chin: 0.25, to: 0.7 } },
    still: { half: { j: 14, th: 0.2, sp: 8, turn: 28, place: 0.22, chin: 0.16, to: 0.4 }, soft: { j: 32, th: 0.35, sp: 15, turn: 40, place: 0.35, chin: 0.25, to: 0.8 } }
  };
  const MOVE_SOFT = 0.6;
  const PART_NAMES = ["thumb", "index", "middle", "ring", "little", "thumbpos", "spread", "palm", "point", "place", "chin", "together", "move"];
  const FINGER_PARTS = PART_NAMES.slice(0, 5);
  const KEY_W = 3, OTHER_W = 0.5;
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const sd = (a, m) => Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / a.length);
  // Statistics for one hand from a list of feature arrays.
  function handStats(list, tol) {
    const MIN_HALF = tol.half;
    const st = { tol,  num: [], n: null, d: null, pos: null, chin: null, to: null, tip: null };
    for (let i = 0; i < 22; i++) {
      const v = list.map(h => h[i]).filter(x => x != null);
      if (!v.length) { st.num.push(null); continue; }
      const m = mean(v), kind = i < 15 ? "j" : i < 18 ? "th" : "sp";
      st.num.push({ m, h: Math.max(MIN_HALF[kind], 2 * sd(v, m)), kind });
    }
    const vec = (at, k, kind) => {
      const v = list.filter(h => h[at] != null).map(h => h.slice(at, at + k));
      if (!v.length) return null;
      const m = v[0].map((_, i) => mean(v.map(x => x[i])));
      if (kind === "turn") {
        const u = k === 3 ? unit(m) : unit([m[0], m[1], 0]);
        const spread = v.map(x => deg(angle(k === 3 ? x : [x[0], x[1], 0], u)));
        return { v: u, h: Math.max(MIN_HALF.turn, 2 * Math.sqrt(mean(spread.map(a => a * a)))) };
      }
      const spread = v.map(x => Math.hypot(x[0] - m[0], x[1] - m[1]));
      return { v: m, h: Math.max(MIN_HALF[kind], 2 * Math.sqrt(mean(spread.map(a => a * a)))) };
    };
    st.n = vec(F2.n, 3, "turn"); st.d = vec(F2.d, 2, "turn");
    st.pos = vec(POS, 2, "place"); st.chin = vec(F2.chin, 2, "chin"); st.to = vec(F2.to, 2, "to"); st.tip = vec(F2.tip, 2, "to");
    return st;
  }
  // Score 0 to 1: 1 inside the range, falling to 0 over the soft margin.
  const soft = (off, half, margin) => off <= half ? 1 : Math.max(0, 1 - (off - half) / margin);

  // Score one hand against the statistics: every part gets a score from 0 to 1 (null if it can't be measured),
  // plus each joint's score (for the debug colours) and what is off (for the hint).
  function scoreHand(x, st) {
    const SOFT = st.tol.soft;
    const parts = {}, joints = new Array(15).fill(null), info = {}, far = {};
    // How far off a part is, as a share of what is allowed (0 = exactly the sample's middle). Unlike the score it keeps
    // telling near from nearer inside the range, which is what separates look-alike signs (see rivalOf).
    const gap = (off, half, margin) => Math.min(1.5, off / (half + margin));
    for (let f = 0; f < 5; f++) {
      const sc = [], over = [], fr = [];
      for (let k = 0; k < 3; k++) {
        const i = 3 * f + k, r = st.num[i];
        if (!r || x[i] == null) continue;
        const off = Math.abs(x[i] - r.m), s1 = soft(off, r.h, SOFT.j);
        joints[i] = s1; sc.push(s1); fr.push(gap(off, r.h, SOFT.j)); over.push({ diff: x[i] - r.m, h: r.h, want: r.m });
      }
      if (sc.length) { far[PART_NAMES[f]] = mean(fr); parts[PART_NAMES[f]] = mean(sc); info[PART_NAMES[f]] = over; }
    }
    const th = [];
    for (let i = 15; i < 18; i++) { const r = st.num[i]; if (r && x[i] != null) th.push({ i, g: gap(Math.abs(x[i] - r.m), r.h, SOFT.th), s: soft(Math.abs(x[i] - r.m), r.h, SOFT.th), diff: x[i] - r.m, want: r.m }); }
    if (th.length) { far.thumbpos = mean(th.map(t => t.g)); parts.thumbpos = mean(th.map(t => t.s)); info.thumbpos = th; }
    const sp = [];
    for (let i = 18; i < 22; i++) { const r = st.num[i]; if (r && x[i] != null) sp.push({ s: soft(Math.abs(x[i] - r.m), r.h, SOFT.sp), diff: x[i] - r.m }); }
    if (sp.length) { parts.spread = mean(sp.map(t => t.s)); info.spread = mean(sp.map(t => t.diff)); }
    if (st.n && x[F2.n] != null) {
      const a = deg(angle(x.slice(F2.n, F2.n + 3), st.n.v));
      far.palm = gap(a, st.n.h, SOFT.turn); parts.palm = soft(a, st.n.h, SOFT.turn); info.palm = { a, want: st.n.v, now: x.slice(F2.n, F2.n + 3) };
    }
    if (st.d && x[F2.d] != null) {
      const a = deg(angle([x[F2.d], x[F2.d + 1], 0], [st.d.v[0], st.d.v[1], 0]));
      far.point = gap(a, st.d.h, SOFT.turn); parts.point = soft(a, st.d.h, SOFT.turn); info.point = { a, want: st.d.v };
    }
    if (st.pos && x[POS] != null) {
      const off = Math.hypot(x[POS] - st.pos.v[0], x[POS + 1] - st.pos.v[1]);
      parts.place = soft(off, st.pos.h, SOFT.place); info.place = { now: [x[POS], x[POS + 1]], want: st.pos.v };
    }
    if (st.chin && x[F2.chin] != null) {
      const off = Math.hypot(x[F2.chin] - st.chin.v[0], x[F2.chin + 1] - st.chin.v[1]);
      parts.chin = soft(off, st.chin.h, SOFT.chin); info.chin = { now: [x[F2.chin], x[F2.chin + 1]], want: st.chin.v };
    }
    if (st.to && x[F2.to] != null) {
      const now = [x[F2.to], x[F2.to + 1]], off = Math.hypot(now[0] - st.to.v[0], now[1] - st.to.v[1]);
      far.together = gap(off, st.to.h, SOFT.to); parts.together = soft(off, st.to.h, SOFT.to); info.together = { now, want: st.to.v };
      // Which part of one hand meets the other (K, P, T and D differ mostly in this).
      if (st.tip && x[F2.tip] != null) {
        const o2 = Math.hypot(x[F2.tip] - st.tip.v[0], x[F2.tip + 1] - st.tip.v[1]);
        far.together = (far.together + gap(o2, st.tip.h, SOFT.to)) / 2;
        parts.together = (parts.together + soft(o2, st.tip.h, SOFT.to)) / 2;
      }
    }
    const fv = Object.values(far);
    return { parts, joints, info, far: fv.length ? mean(fv) : 1 };
  }

  // Key parts of a sign (assets/sign-checks.js, "key"). Without a list: the shape of every finger and the thumb.
  function keyParts(key) {
    const chk = (window.SIGN_CHECKS || {})[key] || {};
    return chk.key && chk.key.length ? chk.key : FINGER_PARTS.concat(["thumbpos"]);
  }
  // Weighted score and the pass rule. Key parts count KEY_W, the rest OTHER_W, so a joint that doesn't matter
  // for this sign can't make it fail. A "weak" part scores under 0.5. The sign passes when the weighted score
  // is at least PASS and no key part is weak, or, if everything else is strong (0.85 or more), when only one key part
  // is weak (two, for signs with five or more key parts).
  const PASS = 0.72;
  const OFF = 0.1, OFF_PARTS = ["palm", "point"];
  function verdictOf(parts, keys0) {
    // Older samples have no chin or thumb position: then the place against the shoulders, or the thumb's bends, stand in.
    const keys = keys0.slice();
    if (keys.includes("chin") && parts.chin == null && !keys.includes("place")) keys.push("place");
    if (keys.includes("thumbpos") && parts.thumbpos == null && !keys.includes("thumb")) keys.push("thumb");
    let sw = 0, ws = 0, restW = 0, restS = 0;
    const weakKey = [];
    for (const p in parts) {
      const s = parts[p]; if (s == null) continue;
      const isKey = keys.includes(p), w = isKey ? KEY_W : OTHER_W;
      sw += w; ws += w * s;
      if (isKey && s < 0.5) weakKey.push(p); else { restW += w; restS += w * s; }
    }
    const score = sw ? ws / sw : 0, rest = restW ? restS / restW : 0;
    const keyCount = keys.filter(p => parts[p] != null).length;
    const allowed = rest >= 0.85 ? (keyCount >= 5 ? 2 : 1) : 0;
    // A part that isn't key still can't be completely wrong: a hand turned the other way, or pointing sideways
    // instead of up, is not the sign even if the fingers are right.
    const wrong = Object.keys(parts).filter(p => parts[p] != null && !keys.includes(p) && OFF_PARTS.includes(p) && parts[p] <= OFF);
    return { score, ok: sw > 0 && score >= PASS && weakKey.length <= allowed && !wrong.length, weakKey: weakKey.concat(wrong) };
  }

  // A sign's model, made once from its samples. A still sign (most letters) is one pose: the middle of each
  // sample, where the hands are held. A moving sign keeps all N frames: each sample is lined up in time with
  // the first one, and the statistics are taken frame by frame.
  const modelCache = new WeakMap();
  function modelOf(key, tpl) {
    if (modelCache.has(tpl)) return modelCache.get(tpl);
    const chk = (window.SIGN_CHECKS || {})[key] || {};
    const still = chk.move === "still";
    const hands = tpl.hands || 1;
    const samples = tpl.samples.map(s => {
      let f = s.f.map(fr => fr.map(fromOld));
      // For one-hand signs, the signer's other hand resting low in the shot is dropped.
      if (hands === 1) f = f.map(fr => fr.length === 2 && fr[0][POS + 1] != null && fr[1][POS + 1] != null ? [fr[0][POS + 1] <= fr[1][POS + 1] ? fr[0] : fr[1]] : fr);
      return { f, mm: motionOf(f), s: s.s };
    });
    // Put the hands of a frame in the same order as a reference frame (closest finger bends first).
    const handDist = (a, b) => { let s = 0, n = 0; for (let i = 0; i < 22; i++) if (a[i] != null && b[i] != null) { s += Math.abs(a[i] - b[i]) / (i < 15 ? 90 : i < 18 ? 1 : 45); n++; } return n ? s / n : 1; };
    const order = (fr, ref) => fr.length === 2 && ref && ref.length === 2 && handDist(fr[0], ref[1]) + handDist(fr[1], ref[0]) < handDist(fr[0], ref[0]) + handDist(fr[1], ref[1]) ? [fr[1], fr[0]] : fr;
    const statsFor = frames => {
      const ref = frames.find(fr => fr.length === hands) || frames[0] || [];
      const slots = Array.from({ length: hands }, () => []);
      for (const fr of frames) { if (fr.length !== hands) continue; order(fr, ref).forEach((h, k) => slots[k].push(h)); }
      return slots.map(l => l.length ? handStats(l, still ? TOL.still : TOL.moves) : null);
    };
    let frames;
    if (still) {
      // Samples marked with different signers ("s") make one pose each, and a try is compared with the closest. People
      // make the same letter a little differently, and the average of two people is a shape that neither makes.
      const bySigner = {};
      for (const s of samples) {
        const ok = s.f.filter(fr => fr.length === hands);
        const a = s.s ? 0 : Math.floor(ok.length * 0.2), b = s.s ? ok.length : Math.max(a + 1, Math.ceil(ok.length * 0.8));
        (bySigner[s.s || ""] = bySigner[s.s || ""] || []).push(...ok.slice(a, b));
      }
      frames = Object.values(bySigner).filter(l => l.length).map(statsFor);
      if (!frames.length) frames = [statsFor(samples.flatMap(s => s.f))];
    } else {
      const ref = samples.reduce((a, b) => b.f.filter(fr => fr.length === hands).length > a.f.filter(fr => fr.length === hands).length ? b : a);
      const groups = ref.f.map(fr => [fr]);
      for (const s of samples) {
        if (s === ref) continue;
        for (const [i, j] of dtwPath(ref.f.length, s.f.length, (i, j) => frameDist(ref.f[i], s.f[j], handDist))) groups[i].push(s.f[j]);
      }
      frames = groups.map(statsFor);
      // Where the tracker lost a hand in every sample, use the nearest moment that has both.
      const full = frames.map((fs, i) => fs.every(Boolean) ? i : -1).filter(i => i >= 0);
      if (full.length) frames = frames.map((fs, i) => fs.every(Boolean) ? fs : frames[full.reduce((a, b) => Math.abs(b - i) < Math.abs(a - i) ? b : a)]);
    }
    const placeKnown = frames.some(fs => fs.some(st => st && st.pos));
    const model = { still, hands, frames, mm: mean(samples.map(s => s.mm)), placeKnown };
    modelCache.set(tpl, model);
    return model;
  }
  function frameDist(A, B, handDist) {
    if (!A.length || !B.length) return A.length === B.length ? 0 : 1;
    if (A.length !== B.length) return 1;
    if (A.length === 1) return handDist(A[0], B[0]);
    return Math.min(handDist(A[0], B[0]) + handDist(A[1], B[1]), handDist(A[0], B[1]) + handDist(A[1], B[0])) / 2;
  }
  // Dynamic time warping, so a slower or faster signer still lines up. Returns the matched pairs [i, j].
  function dtwPath(n, m, cost) {
    const band = 3, INF = 1e9, D = [];
    for (let i = 0; i < n; i++) { D.push(new Array(m).fill(INF)); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      if (Math.abs(i - j) > band) continue;
      const prev = i === 0 && j === 0 ? 0 : Math.min(i > 0 ? D[i - 1][j] : INF, j > 0 ? D[i][j - 1] : INF, i > 0 && j > 0 ? D[i - 1][j - 1] : INF);
      D[i][j] = cost(i, j) + prev;
    }
    let i = n - 1, j = m - 1; const path = [[i, j]];
    while (i > 0 || j > 0) {
      const c = [];
      if (i > 0 && j > 0) c.push([D[i - 1][j - 1], i - 1, j - 1]);
      if (i > 0) c.push([D[i - 1][j], i - 1, j]);
      if (j > 0) c.push([D[i][j - 1], i, j - 1]);
      c.sort((a, b) => a[0] - b[0]); i = c[0][1]; j = c[0][2]; path.push([i, j]);
    }
    return path.reverse();
  }

  // Score one camera frame (its hands' features) against one frame of a model.
  // Tries both ways of pairing two hands. Part scores are the average of the hands; `hands` keeps each hand's detail.
  // A still one-hand sign with two hands in view: the hand that fits best counts (the other may be resting).
  // A two-hand sign with one hand hidden behind the other (`covered`, from the body's wrists): the hand that shows is
  // scored on its own, and has to be clearly right.
  const COVERED_PASS = 0.85;
  function scoreFrame(feats, mframe, keys, sides, covered) {
    const want = mframe.length;
    if (want === 1 && feats.length === 2 && mframe[0] && mframe[0].tol === TOL.still) {
      const r = [0, 1].map(k => { const o = scoreFrame([feats[k]], mframe, keys, sides && [sides[k]]); o.hands.forEach(h => { h.k = k; }); return o; });
      return r[0].score >= r[1].score ? r[0] : r[1];
    }
    if (want === 2 && feats.length === 1 && covered && keys.includes("together")) {
      const r = mframe.map(st => st && scoreFrame(feats, [st], keys, sides)).filter(Boolean).sort((a, b) => b.score - a.score)[0];
      if (r) return Object.assign(r, { ok: r.ok && r.score >= COVERED_PASS, covered: true });
    }
    if (feats.length !== want) return { parts: { hands: 0 }, score: 0, ok: false, weakKey: ["hands"], hands: [], count: feats.length, want };
    const pairings = want === 2 ? [[0, 1], [1, 0]] : [[0]];
    let best = null;
    for (const pr of pairings) {
      const hands = pr.map((j, k) => mframe[j] ? Object.assign(scoreHand(feats[k], mframe[j]), { k, side: sides ? sides[k] : null }) : null).filter(Boolean);
      const parts = {};
      for (const p of PART_NAMES) {
        const v = hands.map(h => h.parts[p]).filter(x => x != null);
        if (v.length) parts[p] = mean(v);
      }
      const v = verdictOf(parts, keys);
      if (!best || v.score > best.score) best = Object.assign(v, { parts, hands, far: hands.length ? mean(hands.map(h => h.far)) : 1 });
    }
    return best;
  }

  // A still sign, live: the best of the plain and mirrored (left-handed) frame.
  function judgeStillFrame(key, model, fr) {
    const keys = keyParts(key), sides = fr.hands.map((h, k) => sideOf(fr, k));
    // The features of a frame are worked out once, however many signs it is compared with.
    const both = fr.feats || (fr.feats = [frameFeatures(fr, false), frameFeatures(fr, true)]);
    let best = null;
    for (const f of both) for (const mf of model.frames) {
      const r = scoreFrame(f, mf, keys, sides, fr.covered);
      if (!best || r.score > best.score) best = r;
    }
    const chk = (window.SIGN_CHECKS || {})[key] || {};
    // Two-hand letters: the hands have to meet the way the signers' do. Two right hand shapes far apart are not the letter.
    if (best.ok && best.parts.together != null && keys.includes("together") && best.parts.together < 0.25) { best.ok = false; best.weakKey = ["together"].concat(best.weakKey.filter(p => p !== "together")); }
    // Vowels: the hand shapes are nearly the same, and the fingertip that is touched is what tells them apart.
    if (chk.finger != null && best.parts.hands == null) {
      const t = best.touch = touchOf(fr, chk);
      if (!t.ok) { best.ok = false; best.score = Math.min(best.score, TOUCH_MISS); }
    }
    // The 0 of a one-hand 10: the thumb and first fingertip meet. In the signers' 0 they are within 0.4 of a palm; in a 1
    // or an open hand they are further than 0.65 apart.
    if (chk.ring && best.hands.length) {
      const W = fr.hands[best.hands[0].k].world;
      if (dist(W[4], W[8]) / (dist(W[0], W[9]) || 1) > 0.5) { best.ok = false; best.score = Math.min(best.score, TOUCH_MISS); }
    }
    // Numbers: which fingers are up decides. A hand at another angle than the signers' still counts, if the rest is close.
    // And one finger that is clearly up or clearly folded against the number makes it another number.
    if (chk.n && COUNT_SETS[chk.n] && best.hands.length) {
      let fit = true, clash = false;
      for (const b of best.hands) {
        const h = fr.hands[b.k]; if (!h) continue;
        const st = h.states || (h.states = countStates(h));
        if (!COUNT_SETS[chk.n].some(set => fits(st, set))) fit = false;
        if (COUNT_SETS[chk.n].every(set => set.some((want, i) => Math.abs(st[i] - want) === 1))) clash = true;
      }
      if (clash) { best.ok = false; best.score = Math.min(best.score, TOUCH_MISS); }
      else if (!best.ok && fit && best.score >= COUNT_FLOOR) best.ok = true;
    }
    return best;
  }
  const TOUCH_MISS = 0.6, COUNT_FLOOR = 0.6;
  // Worked out once per frame and finger, however many letters the frame is compared with.
  function touchOf(fr, chk) {
    const c = fr.touch || (fr.touch = {});
    return c[chk.finger] || (c[chk.finger] = RULES.vowel(fr, chk));
  }

  // A recorded try at a moving sign: line it up with the model, score every frame, then average each part.
  // It passes when the averaged parts pass and at least half of the lined-up frames pass on their own.
  function judgeMoving(key, model, att) {
    const keys = keyParts(key);
    let best = null;
    for (const a of att) {
      const sc = [];
      const path = dtwPath(a.seq.length, model.frames.length, (i, j) => {
        const k = i + "," + j;
        if (!sc[k]) sc[k] = scoreFrame(a.seq[i], model.frames[j], keys, a.sides[i]);
        return 1 - sc[k].score;
      });
      const frames = path.map(([i, j]) => sc[i + "," + j] || scoreFrame(a.seq[i], model.frames[j], keys, a.sides[i]));
      const parts = {};
      for (const p of PART_NAMES) {
        const v = frames.map(f => f.parts[p]).filter(x => x != null);
        if (v.length) parts[p] = mean(v);
      }
      // One or two hands: the share of lined-up frames with the right number of hands. Hands coming into the
      // shot or going down at the ends are allowed for; most of the sign must have the right number.
      const handsOk = frames.filter(f => f.parts.hands == null).length / frames.length;
      if (handsOk < 0.4) parts.hands = handsOk;
      // Movement: as big as the signer's, give or take (a soft range on the ratio of the two).
      if (!model.still && model.mm > 0.3) parts.move = soft(Math.abs(Math.log((a.motion + 0.2) / (model.mm + 0.2))), 0.55, MOVE_SOFT);
      const v = verdictOf(parts, keys.concat(parts.hands != null ? ["hands"] : []));
      const okFrames = frames.filter(f => f.ok).length / frames.length;
      v.ok = v.ok && okFrames >= 0.5 && parts.hands == null;
      const worstFrame = frames.reduce((w, f) => !w || f.score < w.score ? f : w, null);
      const r = Object.assign(v, { parts, frames, worstFrame, okFrames, motion: a.motion });
      if (!best || r.score > best.score) best = r;
    }
    return best;
  }

  // ---------- Saying exactly what to change ----------
  // The hint names the single worst key part (or, if every key part is fine, the worst other part),
  // with what to do in plain words: "Straighten your middle finger.", "Move your thumb out, away from your hand."
  function worstPart(res, keys) {
    const cand = Object.keys(res.parts).filter(p => res.parts[p] != null && res.parts[p] < 1);
    if (!cand.length) return null;
    // A turn or pointing that is completely wrong comes first: it is what stops the sign, even if it isn't a key part.
    const off = cand.filter(p => OFF_PARTS.includes(p) && !keys.includes(p) && res.parts[p] <= OFF);
    if (off.length) return off.reduce((a, b) => res.parts[b] < res.parts[a] ? b : a);
    const keyC = cand.filter(p => keys.includes(p) || p === "hands");
    const pool = keyC.length && Math.min(...keyC.map(p => res.parts[p])) < 0.9 ? keyC : cand;
    return pool.reduce((a, b) => res.parts[b] < res.parts[a] ? b : a);
  }
  function hintFor(part, res, model, extra) {
    const L = T();
    if (part === "hands") return { part: "hands", text: model.hands === 2 ? L.camUseTwo : L.camUseOne };
    if (part === "move") {
      const tm = model.mm, am = (extra && extra.motion) || 0;
      if (am < tm) return { part: "move", text: fill(L.camFixMoveDir, { d: L.camDirs[model.dirKind != null ? model.dirKind : 2] }) };
      return { part: "move", text: L.camFixSmaller };
    }
    // The hand with the lowest score for this part.
    const hs = (res.hands || []).filter(h => h.parts[part] != null);
    if (!hs.length) return null;
    const h = hs.reduce((a, b) => b.parts[part] < a.parts[part] ? b : a);
    const pre = model.hands === 2 && h.side ? (h.side === "R" ? L.camRightHand : L.camLeftHand) : "";
    const info = h.info[part];
    const out = (text, more) => Object.assign({ part, text: pre + text, side: h.side, sev: 1 - h.parts[part] }, more || {});
    const fi = FINGER_PARTS.indexOf(part);
    if (fi >= 0) {
      // Joints outside their range: bent too much (positive) or too little (negative).
      const kindOf = (inf) => {
        const o = inf.filter(x => Math.abs(x.diff) > x.h), u = o.length ? o : inf;
        const d = mean(u.map(x => x.diff)), w = mean(inf.map(x => x.want));
        return d > 0 ? (w < 22 ? "Straighten" : "Loosen") : (w > 60 ? "Fold" : "Curve");
      };
      const kind = kindOf(info);
      // When all four fingers need the same change, say "fingers" rather than one finger.
      const same = [1, 2, 3, 4].filter(f => h.parts[PART_NAMES[f]] != null && h.parts[PART_NAMES[f]] < 0.6 && kindOf(h.info[PART_NAMES[f]]) === kind);
      if (fi > 0 && same.length === 4) return out(fill(L["camFix" + kind], { f: L.camFingersAll }), { fingers: same });
      return out(fill(L["camFix" + kind], { f: L.camFingerList[fi] }), { fingers: [fi] });
    }
    if (part === "thumbpos") {
      // Compare how far the thumb tip is from the first finger's knuckle, and whether it should cross the palm.
      const now = Math.hypot(...[0, 1, 2].map(k => { const t = info.find(x => x.i === 15 + k); return t ? t.want + t.diff : 0; }));
      const wantD = Math.hypot(...[0, 1, 2].map(k => { const t = info.find(x => x.i === 15 + k); return t ? t.want : 0; }));
      const acrossWant = (info.find(x => x.i === 15) || {}).want || 0;
      const text = now > wantD ? (acrossWant > 0.45 ? L.camFixThumbAcross : L.camFixThumbIn) : L.camFixThumbOut;
      return out(text, { fingers: [0] });
    }
    if (part === "together") {
      const n = Math.hypot(...info.now), w = Math.hypot(...info.want);
      return { part, sev: 1 - h.parts[part], text: n > w + 0.3 ? L.camFixCloser : n < w - 0.3 ? L.camFixApart : L.camFixLikePic };
    }
    if (part === "spread") return out(info > 0 ? L.camFixTogether : L.camFixSpread, { fingers: [1, 2, 3, 4] });
    if (part === "palm") {
      const nb = info.want, ax = nb.map(Math.abs), big = ax.indexOf(Math.max(...ax));
      return out(dot(unit(info.now), nb) < -0.3 ? L.camFixFlip : big === 2 ? L.camFixFaceCam : big === 0 ? L.camFixSideways : L.camFixFlat);
    }
    if (part === "point") {
      const db = info.want, lb = Math.hypot(db[0], db[1]) || 1, ux = Math.abs(db[0]) / lb, uy = db[1] / lb;
      return out(uy < -0.8 ? L.camFixPointUp : uy > 0.8 ? L.camFixPointDown : ux > 0.85 ? L.camFixPointSide : uy < 0 ? L.camFixPointUpSide : L.camFixPointDownSide);
    }
    if (part === "place") {
      const [nx, ny] = info.now, [wx, wy] = info.want, target = { x: wx, y: wy };
      if (Math.abs(ny - wy) >= Math.abs(Math.abs(nx) - Math.abs(wx))) return out(fill(ny > wy ? L.camFixUpTo : L.camFixDownTo, { p: L.camPlaces[placeName(wy)] }), { target });
      return out(Math.abs(nx) > Math.abs(wx) ? L.camFixInward : L.camFixOutward, { target });
    }
    if (part === "chin") return out(Math.hypot(...info.want) < 0.5 ? L.camFixToChin : info.now[1] > info.want[1] ? L.camFixUpTo.replace("{p}", L.camPlaces[2]) : L.camFixDownTo.replace("{p}", L.camPlaces[4]));
    return null;
  }
  const listOf = items => items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + T().camListAnd + items[items.length - 1];
  // Height on the body, in shoulder widths from the middle of the shoulders (negative is higher).
  function placeName(y) {
    return y < -0.95 ? 0 : y < -0.65 ? 1 : y < -0.35 ? 2 : y < 0.15 ? 3 : y < 0.85 ? 4 : 5;
  }
  // How the hand moves in the model: 0 up, 1 down, 2 to the side, 3 back and forth, 4 in a circle.
  function moveKind(model) {
    const pts = model.frames.map(fs => fs[0] && fs[0].pos && fs[0].pos.v).filter(Boolean);
    if (pts.length < 3) return 2;
    let path = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (d < 0.5) path += d; }
    const net = [pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const wx = Math.max(...xs) - Math.min(...xs), wy = Math.max(...ys) - Math.min(...ys);
    if (path > Math.hypot(...net) * 2.2) return wx > 0.15 && wy > 0.15 && Math.min(wx, wy) / Math.max(wx, wy) > 0.5 ? 4 : 3;
    if (Math.abs(net[1]) >= Math.abs(net[0])) return net[1] < 0 ? 0 : 1;
    return 2;
  }

  // Signer samples -> a template. How strict it is comes from the samples themselves (see modelOf).
  function buildTemplate(samples, by) {
    const hands = Math.round(samples.reduce((a, s) => a + s.f.reduce((b, fr) => b + fr.length, 0) / s.f.length, 0) / samples.length);
    return { by: by || "", at: new Date().toISOString().slice(0, 10), hands, samples };
  }

  // Another still sign of the topic that this pose fits clearly better (by more than RIVAL), or null.
  // One-hand signs are not rivals of a two-hand sign, because one of the two hands often looks like one of them,
  // unless the other hand is well below and so probably resting.
  const RIVAL = 0.06;
  let NEARER = 0.75;
  function rivalOf(key, mine, fr, topicKeys, all, margin) {
    const hands = modelOf(key, all[key]).hands;
    let other = null;
    // The other hand resting low (or lying across the body) while one hand signs is not a two-hand sign.
    const drop = fr.hands.length === 2 ? Math.abs(palmMid(fr.hands[0])[1] - palmMid(fr.hands[1])[1]) / Math.max(handSize(fr.hands[0]), handSize(fr.hands[1])) : 0;
    const resting = drop > 1.5, apart = drop > 1.3;
    // With one hand in view and the other taken to be hidden (covered), a one-hand sign that fits as well is the likelier one.
    for (const k of topicKeys) {
      if (k === key || !all[k]) continue;
      const m = modelOf(k, all[k]);
      if (!m.still || (m.hands < hands && !apart && !mine.covered) || (m.hands > hands && resting)) continue;
      const r = judgeStillFrame(k, m, fr);
      if (r.covered && m.hands > hands) continue;   // only one hand is seen, and one is what this sign needs
      // Two hands that make a two-hand sign are that sign, even if one of them alone fits a one-hand sign.
      // One that scores about the same wins only if it is much nearer in every detail (far).
      const nearer = m.hands >= hands && r.score > mine.score - 0.12 && r.far < mine.far * NEARER && mine.far - r.far > 0.04;
      if (r.ok && (nearer || r.score > mine.score + (m.hands > hands || (mine.covered && m.hands < hands) ? -0.05 : margin)) && (!other || r.score > other.score)) other = { key: k, score: r.score };
    }
    return other && other.key;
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
    9: [[1, 1, 1, 1, 0]],
    10: [[1, 1, 1, 1, 1]]   // both hands
  };
  // A thumb we're not sure about may count as folded, never as out (so an open hand isn't taken for 4).
  const fits = (st, set) => set.every((want, i) => st[i] === want || (i === 0 && want === 0 && st[i] === 0.5));
  const RULES = {
    count(fr, chk) {
      const L = T();
      if (!fr.hands.length) return { ok: false, hint: L.camShowHands };
      const sets = COUNT_SETS[chk.n];
      const states = fr.hands.map(countStates);
      if (states.some(st => sets.some(set => fits(st, set)))) return { ok: true };
      // Say which fingers to put up or fold down, and ring them on the picture.
      // Compare with the closest allowed shape; a thumb we're not sure about isn't mentioned.
      const st = states[0];
      let best = null;
      for (const set of sets) {
        const up = [], down = [];
        set.forEach((want, i) => { if (st[i] === 0.5) return; if (want === 1 && st[i] !== 1) up.push(i); if (want === 0 && st[i] === 1) down.push(i); });
        if (!best || up.length + down.length < best.up.length + best.down.length) best = { up, down };
      }
      const seen = st.filter(v => v === 1).length;
      const h = fr.hands[0], marks = best.up.concat(best.down).map(i => h.raw[TIPS[i]]);
      const parts = [];
      if (best.up.length) parts.push(fill(L.camFixPutUp, { f: listOf(best.up.map(i => L.camFingerList[i])) }));
      if (best.down.length) parts.push(fill(L.camFixFold, { f: listOf(best.down.map(i => L.camFingerList[i])) }));
      if (!parts.length) return { ok: false, hint: chk.n > 5 ? L["camShape" + chk.n] : L.camWhichFingers };
      // Counting still helps young children: "I can see 3 fingers. Show 2." comes first when the count is off
      // and every finger is clearly up or down.
      const count = chk.n <= 5 && seen !== chk.n && !st.includes(0.5) ? fill(seen === 1 ? L.camSeeOne : L.camSeeN, { a: seen, b: chk.n }) + " " : "";
      return { ok: false, hint: count + parts.join(" "), marks };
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
          // The thumb tip rests next to the middle and ring fingertips in an open, curved hand, so it doesn't count
          // as the touched one for E, I, O and U.
          const pool = chk.finger ? d.map((x, i) => i ? x : 9) : d;
          const k = pool.indexOf(Math.min(...pool));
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
      if (dt < 0.6 && dt <= dmin * 1.3 + 0.05 && (chk.finger || Math.min(...best.d.slice(1)) > 0.45)) return { ok: true, mark };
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
    if (cannot) return { kind: "practice" };
    const tpl = allTemplates()[key];
    if (tpl && tpl.samples && tpl.samples.length) {
      const model = modelOf(key, tpl);
      if (model.dirKind == null) model.dirKind = moveKind(model);
      // A still sign is checked live, like the built-in rules: make it and hold it. A moving sign is recorded.
      return { kind: "template", tpl, model, live: model.still };
    }
    const chk = (window.SIGN_CHECKS || {})[key] || {};
    if (chk.how && chk.how.indexOf("rule:") === 0 && RULES[chk.how.slice(5)]) return { kind: "rule", rule: chk.how.slice(5), chk };
    return { kind: "practice" };
  }

  // ---------- MediaPipe ----------
  let models = null;
  // The tracker needs the device's graphics (WebGL). Some phones don't have it, and a phone can take it away halfway
  // (it stops finding hands, with no error). It is then loaded again; if that fails within half a minute, the camera is
  // only a mirror (cannot).
  let cannot = false, revivedAt = -1e9;
  function loadModels() {
    if (models) return models;
    models = (async () => {
      const vision = await import(VENDOR + "vision_bundle.mjs");
      const files = await vision.FilesetResolver.forVisionTasks(VENDOR + "wasm");
      let lost = false;
      const on = (Kind, opts, delegate) => {
        const canvas = document.createElement("canvas");
        canvas.addEventListener("webglcontextlost", () => { lost = true; });
        return Kind.createFromOptions(files, Object.assign({}, opts, { canvas, baseOptions: Object.assign({}, opts.baseOptions, { delegate }) }));
      };
      const make = async (Kind, opts) => { try { return await on(Kind, opts, "GPU"); } catch (e) { return on(Kind, opts, "CPU"); } };
      const hands = await make(vision.HandLandmarker, {
        baseOptions: { modelAssetPath: VENDOR + "hand_landmarker.task" }, runningMode: "VIDEO", numHands: 4,
        minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4
      });
      let pose = null;
      try {
        pose = await make(vision.PoseLandmarker, {
          baseOptions: { modelAssetPath: VENDOR + "pose_landmarker_lite.task" }, runningMode: "VIDEO", numPoses: 2
        });
      } catch (e) { console.warn("Body tracking did not load; checking hands only", e); }
      // A second hand tracker for brightened frames, made only when the room is dim (see detect).
      const handsOpts = {
        baseOptions: { modelAssetPath: VENDOR + "hand_landmarker.task" }, runningMode: "VIDEO", numHands: 4,
        minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4
      };
      let bright = null;
      const brightHands = () => { if (!bright) { bright = make(vision.HandLandmarker, handsOpts).then(h => (out.bright = h)).catch(() => null); } return out.bright || null; };
      // The close-up tracker: looks again, frame by frame, at an enlarged cut-out around the hands (see secondLook).
      let close = null;
      const closeHands = () => {
        if (!close) close = make(vision.HandLandmarker, {
          baseOptions: { modelAssetPath: VENDOR + "hand_landmarker.task" }, runningMode: "IMAGE", numHands: 2,
          minHandDetectionConfidence: 0.25, minHandPresenceConfidence: 0.3
        }).then(h => (out.close = h)).catch(() => null);
        return out.close || null;
      };
      const out = { hands, pose, brightHands, closeHands, lost: () => lost };
      return out;
    })();
    models.then(() => store.set("hsh-cam-ready", true), () => { models = null; });
    return models;
  }

  // ---------- Camera, loop and panel ----------
  let stream = null, ui = null, loopId = 0, lastTs = 0, lastPose = null, lastPoseAt = 0, lastPoseRun = 0, frameNo = 0;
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
        <button class="pipbtn" data-cam="pip" aria-pressed="false" aria-label="${esc(L.camPipBig)}">⤢</button>
        <div class="cambig" hidden></div>
        <span class="camrec" hidden>● ${esc(L.camRecording)}</span>
        <div class="camwait"><span class="spin" aria-hidden="true"></span><span>${esc(L.camLoading)}</span></div>
        <span class="camlight" hidden>💡 ${esc(L.camBoost)}</span>
      </div>
      <p class="camsay" aria-live="polite"><b class="camstate"></b><span class="camhint"></span></p>
      ${mode.kind === "template" ? checklistHtml(opts.key, mode) : ""}
      ${DEBUG ? `<pre class="camdebug" aria-hidden="true"></pre><div class="camctl"><button data-cam="savetry">⬇ Save the last 6 seconds (hand points only)</button></div>` : ""}
      <div class="camctl">
      </div>
      <p class="camnote">${modeNote(opts.key, mode)}</p>
      ${teach}
    </div>`;
  }
  // "What the camera checks": one line for each part of the sign. After a try, each line shows ✓ or
  // the change to make, so the learner sees what was right as well as what to fix.
  const PARTS = [["hands", "✋"], ["fingers", "🖐"], ["palm", "🔄"], ["point", "👆"], ["place", "📍"], ["move", "↔"]];
  // Which parts of the skeleton each line covers.
  const ROW_PARTS = { hands: ["hands", "together"], fingers: ["thumb", "index", "middle", "ring", "little", "thumbpos", "spread"], palm: ["palm"], point: ["point"], place: ["place", "chin"], move: ["move"] };
  function checklistHtml(key, mode) {
    const L = T(), m = mode.model;
    const rows = PARTS.filter(([p]) => p !== "place" || m.placeKnown || keyParts(key).includes("chin"));
    return `<div class="camlist"><b>${esc(L.camChkTitle)}</b><ul>${rows.map(([p, icon]) =>
      `<li data-part="${p}"><span class="ico" aria-hidden="true">${icon}</span><span class="lbl">${esc(L["camChk_" + p] + (p === "move" ? " " + (m.still ? L.camChkStill : L.camChkMoves) : ""))}</span><span class="res"></span></li>`).join("")}</ul></div>`;
  }
  // After a try (or live, for still signs): ✓ for each line that is right, or the change to make.
  function markChecklist(res) {
    if (!ui || !ui.list) return;
    const keys = keyParts(ui.opts.key);
    ui.list.classList.add("done");
    ui.list.querySelectorAll("li").forEach(li => {
      const ps = ROW_PARTS[li.dataset.part].filter(p => res.parts[p] != null);
      let bad = null;
      for (const p of ps) if (res.parts[p] < (keys.includes(p) || p === "hands" ? 0.6 : 0.35) && (!bad || res.parts[p] < res.parts[bad])) bad = p;
      if (li.dataset.part === "move" && ui.mode.model.still && res.moved) bad = "still";
      const src = res.hands ? res : (res.worstFrame && res.worstFrame.parts[bad] != null ? res.worstFrame : null);
      const h = bad === "still" ? { text: T().camFixStill } : bad ? (["hands", "move"].includes(bad) ? hintFor(bad, res, ui.mode.model, res) : src && hintFor(bad, src, ui.mode.model, res)) || { text: T().camShape } : null;
      li.className = h ? "bad" : "good";
      li.querySelector(".res").textContent = h ? h.text : "✓";
    });
  }
  function modeNote(key, mode) {
    const L = T();
    const chk = (window.SIGN_CHECKS || {})[key] || {};
    const lock = `🔒 ${esc(L.camPrivate)}`;
    if (mode.kind === "practice") return `${lock}<br><span class="practice">🪞 ${esc(cannot ? L.camCannot : L.camPractice)}</span>`;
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
    ui = { slot, opts, mode, video: q(".camvid"), canvas: q(".camdraw"), state: q(".camstate"), hint: q(".camhint"), big: q(".cambig"), rec: q(".camrec"), wait: q(".camwait"), light: q(".camlight"), list: q(".camlist") };
    Object.assign(S, { keepHint: 0, auto: null, steps: null, mark: null, marks: null, fix: null, lastOkAt: 0, frames: [], recording: null, ruleOkSince: 0, hints: [], shownHint: "", hintAt: 0, done: false, lastHandsAt: performance.now(), startAt: performance.now() });
    slot.querySelector(".cam").addEventListener("click", onClick);
    const L = T();
    say(L.camLoading, "");
    let m;
    try {
      const [st, md] = await Promise.all([getStream(), cannot ? null : loadModels()]);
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
    say(readyText(mode), "");
    if (m) loop(my, m);
  }

  function readyText(mode) {
    const L = T();
    return mode.kind === "template" ? (mode.live ? L.camReadyRule : L.camReadyTemplate) : mode.kind === "rule" ? L.camReadyRule : L.camReadyPractice;
  }

  async function trackerBroke(my, m) {
    const { slot, opts } = ui;
    for (const t of [m.hands, m.pose, m.bright, m.close]) try { if (t) t.close(); } catch (e) { /* already gone */ }
    models = null;
    say(T().camLoading, "");
    if (performance.now() - revivedAt > 30000) {
      revivedAt = performance.now();
      const again = await loadModels().catch(() => null);
      if (my !== loopId || !ui) return;
      if (again) { say(readyText(ui.mode), ""); return loop(my, again); }
    }
    cannot = true;
    open(slot, opts);
  }

  function say(state, hint) {
    if (!ui) return;
    if (state != null) ui.state.textContent = state;
    if (hint != null) ui.hint.textContent = hint;
  }

  function loop(my, m) {
    const v = ui.video;
    let bad = 0;
    const step = () => {
      if (my !== loopId || !ui) return;
      if (m.lost && m.lost()) return trackerBroke(my, m);
      if (v.readyState >= 2 && v.videoWidth) {
        let ts = Math.round(performance.now()); if (ts <= lastTs) ts = lastTs + 1; lastTs = ts;
        let fr = null;
        try { fr = detect(m, v, ts); bad = 0; } catch (e) {
          if (++bad === 1) console.warn("The hand tracker failed on a frame", e);
          if (bad >= 5) return trackerBroke(my, m);
        }
        if (fr) { onFrame(fr); draw(fr, v); }
      }
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(step); else requestAnimationFrame(step);
    };
    step();
  }

  // ---------- Seeing well in poor light and busy rooms ----------
  // Light: a few times a second the site measures how bright the picture is. When it is dim or flat
  // (low contrast), each frame is brightened and stretched before the hand tracker sees it.
  // The learner sees their normal camera picture; only the tracker gets the brightened copy.
  const light = { at: 0, lut: null, level: "ok", work: null, small: null, used: 0 };
  // Drawing the camera straight into a canvas that is read back keeps a copy of every frame in memory for a while
  // (about 3 MB a second in Chrome). A VideoFrame can be let go at once.
  function drawFrame(g, v, w, h) {
    let f = null;
    if (window.VideoFrame && v instanceof HTMLVideoElement) { try { f = new VideoFrame(v); } catch (e) { /* draw the video itself */ } }
    try { g.drawImage(f || v, 0, 0, w, h); } finally { if (f) f.close(); }
  }
  function measureLight(v) {
    if (!light.small) { light.small = document.createElement("canvas"); light.small.width = 64; light.small.height = 48; }
    const g = light.small.getContext("2d", { willReadFrequently: true });
    drawFrame(g, v, 64, 48);
    const d = g.getImageData(0, 0, 64, 48).data, hist = new Array(256).fill(0);
    let sum = 0, mid = 0, midN = 0, edge = 0, edgeN = 0;
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const y = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      hist[y]++; sum += y;
      const x = p % 64, r = (p / 64) | 0;
      if (x > 16 && x < 48 && r > 8) { mid += y; midN++; } else if (r < 10 || x < 8 || x > 56) { edge += y; edgeN++; }
    }
    const n = 64 * 48, mean = sum / n / 255;
    const pct = q => { let c = 0; for (let k = 0; k < 256; k++) { c += hist[k]; if (c >= q * n) return k; } return 255; };
    const lo = pct(0.02), hi = Math.max(lo + 20, pct(0.98));
    light.level = mean < 0.13 ? "dark" : (edge / edgeN > 205 && mid / midN < (edge / edgeN) * 0.4) ? "backlit" : mean < 0.36 || hi - lo < 120 ? "dim" : "ok";
    if (light.level === "ok") { light.lut = null; return; }
    // Stretch the levels, then lift the dark parts (gamma) so the middle comes out near half brightness.
    const m = Math.min(0.9, Math.max(0.05, (mean * 255 - lo) / (hi - lo)));
    const gamma = Math.max(0.45, Math.min(1, Math.log(0.45) / Math.log(m)));
    const lut = light.lut || new Uint8ClampedArray(256);
    for (let k = 0; k < 256; k++) lut[k] = 255 * Math.pow(Math.min(1, Math.max(0, (k - lo) / (hi - lo))), gamma);
    light.lut = lut;
  }
  function trackerImage(v) {
    if (!light.lut) return v;
    const w = Math.min(640, v.videoWidth), h = Math.round(w * v.videoHeight / v.videoWidth);
    if (!light.work) light.work = document.createElement("canvas");
    const c = light.work;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d", { willReadFrequently: true });
    drawFrame(g, v, w, h);
    const img = g.getImageData(0, 0, w, h), d = img.data, lut = light.lut;
    for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
    g.putImageData(img, 0, 0);
    return c;
  }

  // Smoothing: in dim light the points shake from frame to frame. Each hand is followed from the last frame and
  // every point goes through a One Euro filter (Casiez et al. 2012): strong smoothing when the hand is still,
  // little when it moves fast, so movement doesn't lag. Picture points and hand-space (world) points have their own settings.
  const EURO = { img: { min: 1.2, beta: 8 }, world: { min: 1.2, beta: 40 }, dcut: 1 };
  const lowpass = (cut, dt) => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
  function euroStep(st, pts, dt, cfg) {
    if (!st) return { x: pts.map(p => p.slice()), dx: pts.map(p => p.map(() => 0)) };
    const ad = lowpass(EURO.dcut, dt);
    const x = [], dx = [];
    for (let i = 0; i < pts.length; i++) {
      x.push([]); dx.push([]);
      for (let k = 0; k < 3; k++) {
        const d = (pts[i][k] - st.x[i][k]) / dt, dh = st.dx[i][k] + ad * (d - st.dx[i][k]);
        const a = lowpass(cfg.min + cfg.beta * Math.abs(dh), dt);
        x[i].push(st.x[i][k] + a * (pts[i][k] - st.x[i][k])); dx[i].push(dh);
      }
    }
    return { x, dx };
  }
  let tracks = [];
  const meanGap = (a, b) => { let s = 0; for (let i = 0; i < 21; i++) s += dist2(a[i], b[i]); return s / 21; };
  const HOLD_MS = 600;      // how long a hand that slips behind the other one is remembered
  function smoothHands(hands, ts) {
    // Pair each hand with its track from the last frame: the pairing with the smallest total distance.
    const cost = (h, t) => meanGap(h.img, t.img.x);
    let pair = hands.map(() => null);
    if (hands.length === 2 && tracks.length === 2) {
      const same = cost(hands[0], tracks[0]) + cost(hands[1], tracks[1]), swap = cost(hands[0], tracks[1]) + cost(hands[1], tracks[0]);
      pair = same <= swap ? [tracks[0], tracks[1]] : [tracks[1], tracks[0]];
    } else if (hands.length && tracks.length) {
      let best = null;
      hands.forEach((h, i) => tracks.forEach(t => { const d = cost(h, t); if (!best || d < best.d) best = { i, t, d }; }));
      pair[best.i] = best.t;
    }
    const next = hands.map((h, i) => {
      const old = pair[i], fresh = !old || cost(h, old) > 0.15 || ts - old.t > 400;
      const dt = fresh ? 0 : Math.max(1, ts - old.t) / 1000;
      return { img: euroStep(fresh ? null : old.img, h.img, dt, EURO.img), world: euroStep(fresh ? null : old.world, h.world, dt, EURO.world), t: ts, seen: ts, aspect: h.aspect };
    });
    // Hands that touch or cross hide each other, and the tracker drops one for a moment. A hand that was right
    // next to the one still in view is kept where it was, moving along with the other, for up to HOLD_MS.
    if (next.length === 1 && tracks.length === 2 && pair[0]) {
      const lost = tracks.find(t => t !== pair[0]), kept = next[0], was = pair[0];
      const size = handSize({ img: was.img.x });
      if (ts - lost.seen < HOLD_MS && dist2(palmMid({ img: lost.img.x }), palmMid({ img: was.img.x })) < size * 2.2) {
        const a = palmMid({ img: was.img.x }), b = palmMid({ img: kept.img.x }), dx = b[0] - a[0], dy = b[1] - a[1];
        next.push(Object.assign({}, lost, { t: ts, held: true, img: { x: lost.img.x.map(p => [p[0] + dx, p[1] + dy, p[2]]), dx: lost.img.dx } }));
      }
    }
    tracks = next;
    return next.map(t => {
      const h = { img: t.img.x, world: t.world.x, held: !!t.held, raw: t.img.x.map(p => ({ x: p[0] / t.aspect, y: p[1], z: p[2] / t.aspect })) };
      h.box = boxOf(h.raw, 0.18);
      return h;
    });
  }

  // ---------- Finding the person and their hands ----------
  // 1. The body tracker finds the person (the biggest one in view) and where their two wrists are: a box around
  //    the person, and a box around each hand.
  // 2. The hand tracker looks only inside the person's box, enlarged. Hands are bigger there, and other people and
  //    things in the room are left out.
  // 3. When a sign needs two hands and only one was found, a second tracker looks closely at the box around the
  //    hands. That finds hands that touch or cover each other, which the first one often misses.
  // Boxes are in parts of the picture (0 to 1): { x, y, w, h }.
  function boxOf(pts, pad) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const px = (x1 - x0) * pad, py = (y1 - y0) * pad;
    return { x: x0 - px, y: y0 - py, w: x1 - x0 + 2 * px, h: y1 - y0 + 2 * py };
  }
  const clipBox = b => { const x = Math.max(0, b.x), y = Math.max(0, b.y); return { x, y, w: Math.max(0.02, Math.min(1, b.x + b.w) - x), h: Math.max(0.02, Math.min(1, b.y + b.h) - y) }; };
  // A square (in real pixels) around a point, in parts of the picture. cx, cy and r are in picture heights.
  const squareAt = (cx, cy, r, aspect) => clipBox({ x: (cx - r) / aspect, y: cy - r, w: 2 * r / aspect, h: 2 * r });
  const cuts = {};
  // An enlarged copy of one box of the picture, `size` pixels on its long side.
  function cutOut(name, src, box, size, aspect) {
    const c = cuts[name] || (cuts[name] = document.createElement("canvas"));
    const W = src.videoWidth || src.width, H = src.videoHeight || src.height, r = box.w * aspect / box.h;
    const w = Math.round(r >= 1 ? size : size * r), h = Math.round(r >= 1 ? size / r : size);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    c.getContext("2d").drawImage(src, box.x * W, box.y * H, box.w * W, box.h * H, 0, 0, w, h);
    return c;
  }
  // Tracker results back in the whole picture.
  function handsFrom(res, box, aspect) {
    return (res.landmarks || []).map((lm, i) => {
      const raw = lm.map(p => ({ x: box.x + p.x * box.w, y: box.y + p.y * box.h, z: p.z * box.w }));
      return { raw, aspect, img: raw.map(p => [p.x * aspect, p.y, p.z * aspect]), world: ((res.worldLandmarks || [])[i] || lm).map(p => [p.x, p.y, p.z]) };
    });
  }
  // The same hand found twice (nearly the same 21 points) counts once.
  // The tracker sometimes reports one hand twice, a little apart. In the signers' frames two real hands, even touching, are
  // at least 0.56 of a hand apart on average over the 21 points; doubles are at most 0.5.
  function addNew(list, more) {
    for (const h of more) if (!list.some(o => meanGap(o.img, h.img) < 0.48 * (handSize(o) + handSize(h)) / 2)) list.push(h);
    return list;
  }
  // Keep only the learner's hands: near their shoulders, about the right size for them, and at the end of one of their arms.
  // Hands of someone walking behind, or a hand-like shape in a busy background, are left out.
  function ownHands(hands, body) {
    if (!body) return hands.sort((a, b) => handSize(b) - handSize(a));
    const near = hands.filter(h => {
      const w = h.img[0], dx = Math.abs(w[0] - body.m[0]) / body.sw, dy = (w[1] - body.m[1]) / body.sw;
      const size = dist2(h.img[0], h.img[9]) / body.sw;
      return dx < 2.4 && dy > -2.2 && dy < 3.2 && Math.max(size, handSize(h) / body.sw) > 0.14 && size < 1.6;
    });
    const arms = body.wrists.filter(Boolean);
    const reach = h => arms.length ? Math.min(...arms.map(w => dist2(w, h.img[0]))) / body.sw : 0;
    const own = arms.length === 2 ? near.filter(h => reach(h) < 1) : near;
    // A big, clear hand that fits nowhere on the body means the body was guessed wrongly: trust the hand.
    if (!near.length) {
      const big = hands.filter(h => handSize(h) > 0.16);
      if (big.length) { lastPose = null; lastPoseRun += 600; return big.sort((a, b) => handSize(b) - handSize(a)); }
    }
    return (own.length ? own : near).sort((a, b) => reach(a) - reach(b));
  }
  function findBody(m, src, ts, aspect) {
    const pr = m.pose.detectForVideo(src, ts);
    let pick = null;
    for (const p of pr.landmarks || []) {
      const at = i => [p[i].x * aspect, p[i].y], seen = i => p[i].visibility == null || p[i].visibility > 0.5;
      const ls = at(11), rs = at(12), sw = dist2(ls, rs);
      if (sw <= 0.07 || (pick && sw <= pick.sw)) continue;
      // With the head out of the picture (a close-up of the hands) the body tracker guesses, often wrongly.
      // A body counts only when the face and both shoulders are really in view, the face above the shoulders.
      const real = i => seen(i) && p[i].x > -0.05 && p[i].x < 1.05 && p[i].y > -0.05 && p[i].y < 1.1;
      if (!real(0) || !real(11) || !real(12) || p[0].y > (ls[1] + rs[1]) / 2 - sw * 0.2) continue;
      if (tracks.some(t => handSize({ img: t.img.x }) > sw * 1.2)) continue;   // a hand bigger than the shoulders: not their body
      // The chin is not a body point MediaPipe gives, so it is placed below the mouth: as far below the
      // mouth corners as the mouth is below the nose.
      const nose = at(0), mouth = [(p[9].x + p[10].x) / 2 * aspect, (p[9].y + p[10].y) / 2];
      const chin = seen(9) && seen(0) ? [mouth[0] + (mouth[0] - nose[0]) * 0.9, mouth[1] + (mouth[1] - nose[1]) * 0.9] : null;
      const inView = i => seen(i) && p[i].x > -0.02 && p[i].x < 1.02 && p[i].y > -0.02 && p[i].y < 1.02;
      // Each hand: the wrist, and the middle of the hand (between the wrist and the knuckles).
      const hand = (w, i, l) => inView(w) ? [(p[w].x + p[i].x + p[l].x) / 3 * aspect, (p[w].y + p[i].y + p[l].y) / 3] : null;
      const wrists = [inView(16) ? at(16) : null, inView(15) ? at(15) : null];
      const palms = [hand(16, 20, 18), hand(15, 19, 17)];
      // The person: head, shoulders, hips, elbows and hands, with room for the fingers.
      const pts = [0, 7, 8, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24].filter(i => i < 13 || seen(i)).map(i => ({ x: p[i].x, y: p[i].y }));
      const b = boxOf(pts, 0), px = sw * 0.45 / aspect, py = sw * 0.45;
      const person = clipBox({ x: b.x - px, y: b.y - py * 1.2, w: b.w + 2 * px, h: b.h + 2.2 * py });
      pick = { m: [(ls[0] + rs[0]) / 2, (ls[1] + rs[1]) / 2], sw, nose, chin, wrists, palms, person };
    }
    return pick;
  }
  // The box the main tracker looks in: the person, held steady (a box that moves every frame would upset the tracking),
  // or the whole picture when there is no person or they fill it.
  const WHOLE = { x: 0, y: 0, w: 1, h: 1 };
  let view = WHOLE;
  function viewFor(body) {
    if (!body) return (view = WHOLE);
    const p = body.person;
    if (p.w * p.h > 0.7) return (view = WHOLE);
    const inside = p.x >= view.x - 0.01 && p.y >= view.y - 0.01 && p.x + p.w <= view.x + view.w + 0.01 && p.y + p.h <= view.y + view.h + 0.01;
    if (!inside || p.w * p.h < view.w * view.h * 0.5) view = clipBox({ x: p.x - p.w * 0.1, y: p.y - p.h * 0.08, w: p.w * 1.2, h: p.h * 1.16 });
    return view;
  }
  // Are both of the learner's hands up (not hanging at their side)?
  const raised = (body, p) => p && (p[1] - body.m[1]) / body.sw < 1.9;
  // The box for the close look: around both hands when they are near each other, or around the one that is missing.
  // Hands that touch are found at one size of the box and missed at another, so it changes size until a look finds both.
  const ZOOMS = [1.7, 1.2, 2.3];
  let zoomAt = 0;
  function closeBox(hands, body, aspect) {
    const z = ZOOMS[zoomAt];
    if (body && body.palms.every(p => raised(body, p))) {
      const [a, b] = body.palms, gap = dist2(a, b);
      if (gap < body.sw * 1.1) return squareAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (gap / 2 + body.sw * 0.5) * z, aspect);
      const miss = !hands.length ? a : dist2(a, palmMid(hands[0])) > dist2(b, palmMid(hands[0])) ? a : b;
      return squareAt(miss[0], miss[1], body.sw * 0.5 * z, aspect);
    }
    // No body in view (a close-up of the hands), or a wrist out of sight: look around the hand that was found.
    if (hands.length === 1 && (!body || body.palms.some(p => !p))) { const c = palmMid(hands[0]); return squareAt(c[0], c[1], handSize(hands[0]) * 2.4 * z, aspect); }
    return null;
  }
  let closeAt = 0, handsAt = 0;
  // Does the open sign need two hands? Then a missing one is worth a second look.
  let noPanelTwo = true;   // used by tests, which run without a panel
  function wantsTwo() {
    if (!ui) return noPanelTwo;
    if (ui.mode.kind === "template") return ui.mode.model.hands === 2;
    if (ui.mode.kind === "rule") return ui.mode.rule === "vowel";
    return false;
  }

  function detect(m, v, ts) {
    const aspect = v.videoWidth / v.videoHeight;
    if (ts - light.at > 400) { light.at = ts; try { measureLight(v); } catch (e) { light.lut = null; } }
    const src = trackerImage(v);
    frameNo++;
    if (m.pose && (ts - lastPoseRun > 120 || !lastPose)) {
      lastPoseRun = ts;
      try {
        const pick = findBody(m, src, ts, aspect);
        if (pick) { lastPose = pick; lastPoseAt = ts; } else if (ts - lastPoseAt > 1200) lastPose = null;
      } catch (e) { /* keep last */ }
    }
    const body = lastPose && ts - lastPoseAt < 1500 ? lastPose : null;
    // No hand for a while: look at the whole picture again, in case the box is in the wrong place.
    const box = ts - handsAt > 400 ? (view = WHOLE) : viewFor(body), whole = box === WHOLE;
    // In dim light the plain picture and the brightened one are both tried (each with its own tracker),
    // and the one where more hands are found is used. Brightening helps in a dark room, but sometimes
    // loses a hand that the plain picture still shows, so neither is trusted alone.
    let hands = addNew([], ownHands(handsFrom(m.hands.detectForVideo(whole ? v : cutOut("person", v, box, 640, aspect), ts), box, aspect), body));
    if (src !== v && hands.length < 2) {
      const bh = m.brightHands && m.brightHands();
      if (bh) {
        try {
          const more = addNew([], ownHands(handsFrom(bh.detectForVideo(whole ? src : cutOut("bright", src, box, 640, aspect), ts), box, aspect), body));
          if (more.length > hands.length) { hands = more; light.used++; }
        } catch (e) { /* keep the plain result */ }
      }
    }
    const two = wantsTwo();
    let looked = false;
    if (two && hands.length < 2 && m.closeHands) {
      const ch = m.closeHands(), cb = ch && ts - closeAt > 80 ? closeBox(hands, body, aspect) : null;
      if (cb) {
        closeAt = ts; looked = true;
        const had = hands.length;
        try { addNew(hands, ownHands(handsFrom(ch.detect(cutOut("close", src, cb, 384, aspect)), cb, aspect), body)); } catch (e) { /* keep what was found */ }
        if (hands.length < 2 || hands.length === had) zoomAt = (zoomAt + 1) % ZOOMS.length;
      }
    }
    hands = smoothHands(hands.slice(0, 2), ts);
    if (hands.length) handsAt = ts;
    // One hand found, but the body shows both hands up and together: the other one is hidden behind it.
    const covered = hands.length === 1 && !!body && body.palms.every(p => raised(body, p)) && dist2(body.palms[0], body.palms[1]) < body.sw * 0.55;
    return { t: ts, hands, body, person: body ? body.person : null, covered, looked };
  }

  const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
  function draw(fr, v) {
    const c = ui.canvas;
    if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
    const g = c.getContext("2d");
    g.clearRect(0, 0, c.width, c.height);
    const good = S.done || (S.ruleOkSince && fr.t - S.ruleOkSince > 150);
    const colors = good ? ["#2fbf71", "#2fbf71"] : ["#FFC43D", "#7FD3FF"];
    drawBoxes(g, c, fr, colors);
    fr.hands.forEach((h, i) => {
      g.strokeStyle = colors[i % 2]; g.lineWidth = Math.max(3, c.width / 160); g.lineCap = "round";
      g.beginPath();
      for (const [a, b] of BONES) { g.moveTo(h.raw[a].x * c.width, h.raw[a].y * c.height); g.lineTo(h.raw[b].x * c.width, h.raw[b].y * c.height); }
      g.stroke();
      g.fillStyle = "#fff";
      for (const p of h.raw) { g.beginPath(); g.arc(p.x * c.width, p.y * c.height, Math.max(2.5, c.width / 220), 0, 7); g.fill(); }
    });
    if (DEBUG && S.dbg) {
      // Each joint: green in range, amber close, red off, grey not measured.
      const col = v => v == null ? "#9aa3b5" : v >= 0.999 ? "#2fbf71" : v >= 0.5 ? "#FFB020" : "#E5484D";
      const jointAt = { 1: 0, 2: 1, 3: 2 };
      for (let f = 1; f < 5; f++) FINGERS[f].slice(0, 3).forEach((lm, k) => { jointAt[lm] = 3 * f + k; });
      fr.hands.forEach((h, k) => {
        let byLm = {};
        if (S.dbg.rule) {
          const st = S.dbg.rule[k] || [];
          FINGERS.forEach((ch, f) => ch.forEach(lm => { byLm[lm] = st[f] === 1 ? 1 : st[f] === 0.5 ? 0.6 : 0; }));
        } else {
          const hd = (S.dbg.hands || []).find(x => x.k === k);
          if (!hd) return;
          for (const lm in jointAt) byLm[lm] = hd.joints[jointAt[lm]];
          TIPS.forEach((lm, f) => { byLm[lm] = hd.parts[PART_NAMES[f]]; });
          byLm[4] = hd.parts.thumbpos != null ? hd.parts.thumbpos : hd.parts.thumb;
          byLm[0] = hd.parts.palm;
        }
        for (let i = 0; i < 21; i++) {
          g.fillStyle = col(byLm[i]); g.strokeStyle = "#fff"; g.lineWidth = 2;
          g.beginPath(); g.arc(h.raw[i].x * c.width, h.raw[i].y * c.height, Math.max(5, c.width / 90), 0, 7); g.fill(); g.stroke();
        }
      });
    }
    const ring = (pt, ok, scale) => {
      const r = c.width / 28 * (scale || 1), x = pt.x * c.width, y = pt.y * c.height;
      g.lineWidth = Math.max(4, c.width / 130); g.strokeStyle = ok || S.done ? "#2fbf71" : "#FF5A8A";
      g.beginPath(); g.arc(x, y, r * (1 + 0.15 * Math.sin(fr.t / 160)), 0, 7); g.stroke();
    };
    // Rings on the fingertips to touch, or to put up or fold down; green when right.
    if (S.mark && fr.hands.length) ring(S.mark, S.mark.ok);
    if (S.marks && fr.hands.length) S.marks.forEach(p => ring(p, false, 0.8));
    // After a try: the finger(s) to change glow pink on the learner's own hand, and a dashed circle
    // shows where the hand should go. It stays for a few seconds.
    const fx = S.fix;
    if (fx && !S.done && fr.t < fx.until) {
      const pulse = 0.6 + 0.4 * Math.sin(fr.t / 180);
      fr.hands.forEach((h, k) => {
        if (fx.side && sideOf(fr, k) !== fx.side && fr.hands.length > 1) return;
        g.strokeStyle = `rgba(255, 90, 138, ${pulse})`; g.lineWidth = Math.max(8, c.width / 70); g.lineCap = "round";
        g.beginPath();
        if (fx.fingers) for (const f of fx.fingers) { const ch = [0].concat(FINGERS[f]); for (let i = 1; i < ch.length; i++) { g.moveTo(h.raw[ch[i - 1]].x * c.width, h.raw[ch[i - 1]].y * c.height); g.lineTo(h.raw[ch[i]].x * c.width, h.raw[ch[i]].y * c.height); } }
        else if (fx.part === "palm" || fx.part === "point") for (const [a, b] of BONES) { g.moveTo(h.raw[a].x * c.width, h.raw[a].y * c.height); g.lineTo(h.raw[b].x * c.width, h.raw[b].y * c.height); }
        g.stroke();
      });
      if (fx.target && fr.body) {
        const asp = v.videoWidth / v.videoHeight, sgn = fx.target.flip ? -1 : 1;
        const x = (fr.body.m[0] + sgn * fx.target.x * fr.body.sw) / asp * c.width, y = (fr.body.m[1] + fx.target.y * fr.body.sw) * c.height;
        const r = fr.body.sw / asp * c.width * 0.28;
        g.setLineDash([12, 10]); g.lineWidth = Math.max(4, c.width / 130); g.strokeStyle = `rgba(255, 196, 61, ${0.5 + 0.5 * pulse})`;
        g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.setLineDash([]);
      }
    }
    ui.light.hidden = !light.lut;
  }
  // The person and each hand, framed with corner marks.
  function drawBoxes(g, c, fr, colors) {
    const corners = (b, color, width) => {
      const x = b.x * c.width, y = b.y * c.height, w = b.w * c.width, h = b.h * c.height, k = Math.min(w, h) * 0.22;
      g.strokeStyle = color; g.lineWidth = width; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath();
      for (const [px, py, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
        g.moveTo(px + dx * k, py); g.lineTo(px, py); g.lineTo(px, py + dy * k);
      }
      g.stroke();
    };
    if (fr.person) corners(fr.person, "rgba(255, 255, 255, 0.55)", Math.max(2, c.width / 320));
    fr.hands.forEach((h, i) => corners(h.box, colors[i % 2], Math.max(3, c.width / 200)));
  }
  // Which of the learner's hands hand k is (the camera picture is not mirrored: the right hand is on the left).
  function sideOf(fr, k) {
    const x = fr.hands[k].img[9][0];
    if (fr.hands.length === 2) return x <= fr.hands[1 - k].img[9][0] ? "R" : "L";
    return fr.body ? (x <= fr.body.m[0] ? "R" : "L") : "R";
  }
  const lightHint = () => { const L = T(); return light.level === "dark" ? L.camDark : light.level === "backlit" ? L.camBacklit : L.camShowHandsLight; };

  // A held sign passes after this long (and at least this many frames, so a slow phone still sees it a few times).
  // Time decides, so it feels the same on a fast laptop and a slow phone.
  const HOLD = { ms: 500, frames: 3 };
  function onFrame(fr) {
    const L = T();
    if (fr.hands.length) S.lastHandsAt = fr.t;
    if (DEBUG) { debugFrame(fr); keepForSave(fr); }
    if (S.recording) return recordFrame(fr);
    if (S.done) return;
    if (ui.mode.kind === "rule") {
      const r = RULES[ui.mode.rule](fr, ui.mode.chk);
      S.mark = r.mark ? { x: r.mark.x, y: r.mark.y, ok: r.ok } : null;
      S.marks = !r.ok && r.marks && r.marks.length ? r.marks : null;
      if (r.ok) {
        // Hold for half a second (and at least 3 frames, for slow phones).
        if (!S.ruleOkSince) { S.ruleOkSince = fr.t; S.okFrames = 0; }
        S.lastOkAt = fr.t; S.misses = 0; S.okFrames++;
        say(L.camHold, "");
        if (fr.t - S.ruleOkSince > HOLD.ms && S.okFrames >= HOLD.frames) success();
      } else {
        // Short tracking drop-outs (common when hands touch) don't restart the hold.
        S.misses = (S.misses || 0) + 1;
        if (S.ruleOkSince && (S.misses < 3 || fr.t - S.lastOkAt < 450)) return;
        S.ruleOkSince = 0;
        pushHint(fr.t, !fr.hands.length && light.level !== "ok" && light.level !== "dim" ? lightHint() : r.hint);
      }
    } else if (ui.mode.kind === "template" && ui.mode.live) {
      liveTemplate(fr);
    } else if (ui.mode.kind === "template") {
      watchMoving(fr);
    } else if (!fr.hands.length && fr.t - S.lastHandsAt > 2500 && fr.t - S.startAt > 2500) {
      say(null, lightHint());
    } else if (fr.hands.length && [L.camShowHandsLight, L.camDark, L.camBacklit].includes(ui.hint.textContent)) {
      say(null, "");
    }
  }
  // A still sign held in front of the camera: every frame is scored. It passes when the score stays above the
  // line for half a second (at least 4 frames, for slow phones); a short drop (a finger lost for a moment) doesn't restart it.
  function liveTemplate(fr) {
    const L = T(), m = ui.mode.model, key = ui.opts.key;
    if (!fr.hands.length) {
      S.ruleOkSince = 0;
      if (fr.t - S.lastHandsAt > 2500 && fr.t - S.startAt > 2500) say(null, lightHint());
      return;
    }
    const res = judgeStillFrame(key, m, fr);
    const all = ui.all || (ui.all = allTemplates()), rival = res.score > 0.4 ? rivalOf(key, res, fr, ui.opts.topicKeys || [], all, RIVAL) : null;
    if (rival) res.ok = false;
    const chk = (window.SIGN_CHECKS || {})[key] || {};
    S.mark = res.touch && res.touch.mark ? { x: res.touch.mark.x, y: res.touch.mark.y, ok: res.touch.ok } : null;
    S.marks = null;
    // A sign that can also be made as two shapes, one after the other (10 as a 1 and then a 0).
    if (chk.steps && !res.ok && stepsDone(fr, chk.steps, all)) return success();
    // Hands moving a lot (more than a third of a shoulder width in 0.3 s) isn't a held sign.
    S.track = (S.track || []).filter(p => fr.t - p.t < 300); if (fr.hands[0]) S.track.push({ t: fr.t, x: fr.hands[0].img[9][0], y: fr.hands[0].img[9][1] });
    const sw = fr.body ? fr.body.sw : 0.25, tr = S.track, moved = tr.length > 1 && Math.hypot(tr[tr.length - 1].x - tr[0].x, tr[tr.length - 1].y - tr[0].y) / sw > 0.35;
    res.moved = moved;
    if (fr.t - (S.listAt || 0) > 400) { S.listAt = fr.t; markChecklist(res); }
    if (res.ok && !moved) {
      if (!S.ruleOkSince) { S.ruleOkSince = fr.t; S.okFrames = 0; }
      S.lastOkAt = fr.t; S.misses = 0; S.okFrames++; S.lastRes = res;
      say(L.camHold, "");
      if (fr.t - S.ruleOkSince > HOLD.ms && S.okFrames >= HOLD.frames) {
        // Passed with one part a little off: say so as a tip, kindly.
        const keys = keyParts(key), weak = res.weakKey[0];
        const tip = weak ? hintFor(weak, res, m) : null;
        success(tip ? fill(L.camRightTip, { tip: tip.text }) : "");
      }
      return;
    }
    S.misses = (S.misses || 0) + 1;
    if (S.ruleOkSince && (S.misses < 3 || fr.t - S.lastOkAt < 450)) return;
    S.ruleOkSince = 0;
    const other = rival && judgeStillFrame(rival, modelOf(rival, all[rival]), fr).score >= 0.82 ? rival : null;   // name it only when it is clear
    const worst = moved ? null : worstPart(res, keyParts(key));
    // Vowels and numbers have their own, more exact hints: which fingertip to touch, or which fingers to put up.
    let own = null;
    if (!moved && res.touch && !res.touch.ok) own = { text: res.touch.hint };
    else if (!moved && chk.n && COUNT_SETS[chk.n] && m.hands === 1) {
      const c = RULES.count({ hands: [fr.hands[res.hands.length ? res.hands[0].k : 0]] }, chk);
      if (!c.ok) { own = { text: c.hint }; S.marks = c.marks && c.marks.length ? c.marks : null; }
    }
    const h = moved ? { text: L.camFixStill } : own || (res.covered ? { text: L.camCovered } : worst ? hintFor(worst, res, m) : null);
    S.fix = h && (h.fingers || h.target || h.part === "palm" || h.part === "point") ? Object.assign({}, h, { until: fr.t + 1500 }) : null;
    const w = other && (ui.opts.wordOf ? ui.opts.wordOf(other) : other);
    pushHint(fr.t, (w ? fill(L.camLooksLike, { w }) + " " : "") + (h ? h.text : L.camReadyRule));
  }
  // Two shapes, one after the other: each is held for a moment (3 frames), the second within 3 seconds of the first.
  function stepsDone(fr, steps, all) {
    const st = S.steps || (S.steps = { i: 0, n: 0, at: 0 });
    if (st.i && fr.t - st.at > 3000) { st.i = 0; st.n = 0; }
    const k = steps[st.i];
    if (!all[k] || !judgeStillFrame(k, modelOf(k, all[k]), fr).ok) {
      if (st.i && judgeStillFrame(steps[st.i - 1], modelOf(steps[st.i - 1], all[steps[st.i - 1]]), fr).ok) st.at = fr.t;
      st.n = 0; return false;
    }
    st.at = fr.t;
    if (++st.n < 3) return false;
    st.n = 0; st.i++;
    if (st.i < steps.length) return false;
    S.steps = null;
    return true;
  }
  // ?debug=1: score the current frame against the sign (the closest frame of a moving sign) for the colours.
  function debugFrame(fr) {
    S.dbg = null;
    if (!fr.hands.length) return;
    if (ui.mode.kind === "template") {
      const m = ui.mode.model, keys = keyParts(ui.opts.key), sides = fr.hands.map((h, k) => sideOf(fr, k));
      let best = null;
      for (const flip of [false, true]) {
        const f = frameFeatures(fr, flip);
        for (const mf of m.frames) { const r = scoreFrame(f, mf, keys, sides, fr.covered); if (!best || r.score > best.score) best = r; }
      }
      S.dbg = best;
      const el = ui.slot.querySelector(".camdebug");
      if (el && fr.t - (S.dbgAt || 0) > 250) {
        S.dbgAt = fr.t;
        el.textContent = `score ${Math.round(best.score * 100)}%  ${best.ok ? "PASS" : "-"}  (pass at ${Math.round(PASS * 100)}%, key parts *)\n` +
          Object.keys(best.parts).map(p => `${keys.includes(p) ? "*" : " "}${p.padEnd(9)} ${String(Math.round(best.parts[p] * 100)).padStart(3)}%`).join("\n") +
          `\nhands ${fr.hands.length}${fr.hands.some(h => h.held) ? " (one remembered)" : ""}${fr.covered ? " (one hidden)" : ""}  person ${fr.person ? "found" : "not found"}` +
          `\nlight ${light.level}${light.lut ? " (brightened)" : ""}`;
      }
    } else if (ui.mode.kind === "rule") {
      // Built-in rules: green finger out, red folded, amber not sure.
      S.dbg = { rule: fr.hands.map(fingerStates) };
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
    S.done = false; S.ruleOkSince = 0; S.shownHint = ""; S.hints = []; S.auto = null; S.recording = null; if (ui.rec) ui.rec.hidden = true;
    ui.big.hidden = true;
    ui.slot.querySelectorAll(".camagain").forEach(b => b.remove());
    ui.slot.querySelectorAll(".camgo").forEach(b => { b.hidden = false; b.disabled = false; });
    const L = T();
    say(ui.mode.kind === "template" && !ui.mode.live ? L.camReadyTemplate : L.camReadyRule, "");
  }
  function showBig(txt, pop) {
    ui.big.textContent = txt; ui.big.hidden = false;
    ui.big.classList.remove("pop"); if (pop) { void ui.big.offsetWidth; ui.big.classList.add("pop"); }
  }

  // The sign in the corner can be made larger: with its button, or by itself after a try that wasn't right.
  let pipTimer = 0;
  function pip(big) {
    clearTimeout(pipTimer);
    if (!ui) return;
    ui.slot.querySelector(".camstage").classList.toggle("pipbig", big);
    ui.slot.querySelector(".pipbtn").setAttribute("aria-pressed", big);
  }
  function pipReplay() {
    const mine = ui;
    if (!mine || !mine.slot.querySelector(".campip iframe, .campip video, .campip img, .campip svg")) return;   // nothing to show again
    if (mine.slot.querySelector(".pipbtn").getAttribute("aria-pressed") === "true") return;   // already large: leave it
    pipTimer = setTimeout(() => { if (ui !== mine || S.recording || S.done) return; pip(true); pipTimer = setTimeout(() => { if (ui === mine) pip(false); }, 4500); }, 900);
  }

  // ---------- ?debug=1: save a real try, to tune the checking from it ----------
  // Keeps the last 6 seconds of hand and body points (numbers only, never the picture) and, on a press, downloads
  // them as a file on this device. Nothing is sent anywhere. tools/replay-try.js checks a saved try again.
  const r4 = v => Math.round(v * 1e4) / 1e4;
  function keepForSave(fr) {
    const ring = S.ring || (S.ring = []);
    ring.push({
      t: fr.t, covered: fr.covered || false,
      hands: fr.hands.map(h => ({ img: h.img.map(p => p.map(r4)), world: h.world.map(p => p.map(r4)), raw: h.raw ? h.raw.map(p => [r4(p.x), r4(p.y)]) : null })),
      body: fr.body ? { m: fr.body.m.map(r4), sw: r4(fr.body.sw), chin: fr.body.chin ? fr.body.chin.map(r4) : null, nose: fr.body.nose ? fr.body.nose.map(r4) : null } : null
    });
    while (ring.length && fr.t - ring[0].t > 6000) ring.shift();
  }
  function saveTry() {
    const data = { key: ui.opts.key, lang: LANG, at: new Date().toISOString(), screen: ui.state.textContent + " | " + ui.hint.textContent, frames: S.ring || [] };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
    a.download = "try-" + ui.opts.key.replace(/[^a-z0-9]+/gi, "-") + "-" + Date.now() + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // ---------- Moving signs, watched all the time (no Start button) ----------
  // The camera watches without a button. A try starts when a hand comes up into signing space and stays up a moment,
  // and ends when the hands go down, or stay still for a moment after moving, or time runs out. Then it is checked like
  // a recording. After a try, the next one starts when the hands go down and come up again, or start moving again.
  const AUTO = {
    upMs: 200,      // a hand up this long starts a try
    downMs: 450,    // hands down this long ends it
    stillMs: 700,   // after moving, hands this still (less than `still` shoulder widths) for this long end it
    still: 0.07, moved: 0.3,
    minMs: 450,     // a hand up for less than this is not a try
    gapMs: 1200,    // pause after a try before the next can start
    pre: 4          // frames kept from just before the start
  };
  const handsUp = fr => fr.hands.length > 0 && (!fr.body || fr.hands.some(h => (h.img[9][1] - fr.body.m[1]) / fr.body.sw < LOW_HAND));
  // Where the hands are (the middle of the palms), in shoulder widths, to see movement.
  function handSpot(fr) {
    if (!fr.hands.length) return null;
    const sw = fr.body ? fr.body.sw : 0.25;
    const ps = fr.hands.map(palmMid);
    return [ps.reduce((a, q) => a + q[0], 0) / ps.length / sw, ps.reduce((a, q) => a + q[1], 0) / ps.length / sw];
  }
  function watchMoving(fr) {
    const L = T(), A = S.auto || (S.auto = { buf: [], coolUntil: 0, needDown: false, upSince: 0, track: [] });
    A.buf.push(fr); if (A.buf.length > AUTO.pre) A.buf.shift();
    // The correction after a try stays up for 6 seconds: the learner has just put their hands down to read it.
    if (!fr.hands.length && fr.t > (S.keepHint || 0) && fr.t - S.lastHandsAt > 2500 && fr.t - S.startAt > 2500) say(null, lightHint());
    else if (fr.hands.length && [L.camShowHandsLight, L.camDark, L.camBacklit].includes(ui.hint.textContent)) say(null, "");
    const up = handsUp(fr);
    if (A.needDown) {
      // After a try: wait for the hands to go down, or (after the pause) to start moving again.
      const p = handSpot(fr);
      A.track = (A.track || []).filter(q => fr.t - q.t < 400); if (p) A.track.push({ t: fr.t, p });
      const tr = A.track, movingAgain = tr.length > 2 && Math.hypot(tr[tr.length - 1].p[0] - tr[0].p[0], tr[tr.length - 1].p[1] - tr[0].p[1]) > 0.25;
      if (!up) A.needDown = false;
      else if (fr.t >= A.coolUntil && movingAgain) A.needDown = false;
      else return;
    }
    if (!up) { A.upSince = 0; return; }
    if (!A.upSince) A.upSince = fr.t;
    if (fr.t - A.upSince < AUTO.upMs) return;
    // Start a try, with the few frames from just before.
    const tpl = ui.mode.tpl;
    const avg = tpl.samples.reduce((a, s) => a + (s.d || 2000), 0) / tpl.samples.length;
    S.recording = { purpose: "attempt", auto: true, frames: A.buf.slice(), start: A.buf[0].t, max: Math.min(6000, Math.max(3000, avg * 1.8 + 1200)), seenUpAt: fr.t, downSince: 0, path: [], travel: 0, first: null };
    A.upSince = 0;
    S.fix = null; ui.big.hidden = true;
    // Only the "Watching" badge shows; the last hint stays up while the learner tries again.
    ui.rec.hidden = false;
  }

  // ---------- Recording an attempt or a signer sample ----------
  function startRecording(purpose) {
    const L = T();
    const my = loopId;
    S.done = false; S.fix = null; ui.big.hidden = true;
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
    const up = handsUp(fr);
    if (up) { r.seenUpAt = r.seenUpAt || fr.t; r.downSince = 0; } else if (r.seenUpAt && !r.downSince) r.downSince = fr.t;
    const el = fr.t - r.start;
    // A try started by itself (no Start button) also ends when the hands, after moving, stay still for a moment.
    if (r.auto) {
      const p = handSpot(fr);
      if (p) {
        r.path.push({ t: fr.t, p });
        r.path = r.path.filter(q => fr.t - q.t <= AUTO.stillMs);
        // How far the hands got from where the try started (summing every step would count the tracker's jitter).
        if (!r.first) r.first = p;
        r.travel = Math.max(r.travel, Math.hypot(p[0] - r.first[0], p[1] - r.first[1]));
      }
      const span = r.path.length > 2 && r.path[r.path.length - 1].t - r.path[0].t >= AUTO.stillMs * 0.8
        ? Math.max(...r.path.map(q => Math.hypot(q.p[0] - p[0], q.p[1] - p[1]))) : Infinity;
      if (p && r.travel > AUTO.moved && span < AUTO.still && el > 900) return finishRecording();
    }
    // Stop when the hands go down after signing, or when time runs out.
    if ((r.downSince && fr.t - r.downSince > (r.auto ? AUTO.downMs : 500) && el > 900) || el > r.max) finishRecording();
  }
  function finishRecording() {
    const L = T();
    const r = S.recording; S.recording = null;
    ui.rec.hidden = true;
    ui.slot.querySelectorAll("[data-cam=go],[data-cam=rec]").forEach(b => b.disabled = false);
    if (r.auto) {
      // Get ready for the next try: it starts when the hands go down and come up again, or move again after a pause.
      const A = S.auto; A.coolUntil = (r.frames.length ? r.frames[r.frames.length - 1].t : 0) + AUTO.gapMs; A.needDown = true; A.upSince = 0; A.track = [];
      // A hand that came up for a moment only (scratching a nose, waving at someone) is not a try.
      const upFrames = r.frames.filter(handsUp);
      if (upFrames.length < 3 || upFrames[upFrames.length - 1].t - upFrames[0].t < AUTO.minMs) return;
    }
    const a = prepare(r.frames, false);
    if (!a || a.seq.every(fr => !fr.length)) { say(L.camNoSign, L.camShowHandsLight); return; }
    if (r.purpose === "sample") return saveSample(a);
    say(L.camChecking, "");
    const b = prepare(r.frames, true);
    const key = ui.opts.key, model = ui.mode.model, keys = keyParts(key);
    const res = judgeMoving(key, model, [a, b]);
    markChecklist(res);
    // Another taught sign in the topic that this try matches clearly better?
    let other = null;
    for (const k of ui.opts.topicKeys || []) {
      const t = allTemplates()[k];
      if (k === key || !t) continue;
      const m2 = modelOf(k, t);
      if (m2.still) continue;
      const r2 = judgeMoving(k, m2, [a, b]);
      if (r2.ok && r2.score > res.score && (!other || r2.score > other.score)) other = { key: k, score: r2.score };
    }
    if (res.ok && !other) {
      const tip = res.weakKey[0] ? hintFor(res.weakKey[0], res.worstFrame || res, model, res) : null;
      return success(tip ? fill(L.camRightTip, { tip: tip.text }) : "");
    }
    const worst = worstPart(res, keys);
    const h = worst ? (["hands", "move"].includes(worst) ? hintFor(worst, res, model, res) : hintFor(worst, res.worstFrame && res.worstFrame.parts[worst] != null ? res.worstFrame : res, model, res)) : null;
    // Show the change on the learner's own hand for a few seconds.
    S.fix = h && (h.fingers || h.target || h.part === "palm" || h.part === "point") ? Object.assign({}, h, { until: performance.now() + 7000 }) : null;
    const hint = h ? h.text : L.camShape;
    const close = res.score >= PASS - 0.1;
    if (other) {
      const w = ui.opts.wordOf ? ui.opts.wordOf(other.key) : other.key;
      say(L.camNotQuite, fill(L.camLooksLike, { w }) + " " + hint);
    } else say(close ? L.camAlmost : L.camNotQuite, hint);
    S.keepHint = performance.now() + 6000;
    showBig(close ? "🙂" : "🔁", true);   // no hand emoji here: a child could copy it as the sign
    // Show the sign again, large, for a few seconds: a child who can't read yet sees what to copy.
    pipReplay();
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
    entry.samples.push({ v: 2, f: a.seq, m: round(a.motion), d: Math.round(a.dur) });
    const keep = { pic: pictureOf(a.seg) || entry.pic || null, picOk: false, text: entry.text || null };
    const tpl = Object.assign(entry.samples.length >= 2 ? buildTemplate(entry.samples, by.trim(), key) : Object.assign(entry, { by: by.trim() }), keep);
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
    else if (k === "again") reset();
    else if (k === "rec") startRecording("sample");
    else if (k === "clear") {
      const loc = localTemplates(); delete loc[ui.opts.key]; store.set(LOCAL_KEY, loc);
      refreshMode();
    }
    else if (k === "export") exportTemplates();
    else if (k === "savetry") saveTry();
    else if (k === "pip") pip(b.getAttribute("aria-pressed") !== "true");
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

  // The hand tracker (about 20 MB to download) loads only when the camera is switched on, never in the background:
  // many families pay for data by the day. After the first time it is kept on the device (sw.js).

  window.HSHCamera = {
    open, stop, pictureFor,
    // The signers' samples (small). Until they are here, checks() can't tell which signs the camera knows.
    ready: loadTemplates,
    signer: signerMode,
    // Whether the hand tracker has been downloaded on this device before.
    downloaded: () => !!store.get("hsh-cam-ready", false),
    // Whether the camera can check this sign (false: mirror practice only, no signer has taught it yet).
    checks: key => { try { return modeFor(key).kind !== "practice"; } catch (e) { return true; } },
    supported: () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    // For tests and the audit: pure functions with no camera.
    _test: { rivalOf, setTwo: v => { noPanelTwo = v; }, setNearer: v => { NEARER = v; }, stepsDone, S, fingerStates, handFeatures, fromOld, RULES, prepare, buildTemplate, modelOf, scoreFrame, scoreHand, verdictOf, judgeStillFrame, judgeMoving, worstPart, hintFor, keyParts, modeFor, loadModels, allTemplates, motionOf, detect, light, PASS, TOL, frameFeatures, smoothHands, handsFrom, addNew, ownHands, cutOut, clearTracks: () => { tracks = []; lastPose = null; lastPoseRun = 0; closeAt = 0; zoomAt = 0; view = WHOLE; } }
  };
})();
