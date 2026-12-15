// The sign wheel on the home page: rings of rainbow dots and floating letters (English and Devanagari)
// in real 3D, drawn with WebGL and no library. Drag sideways to spin it; tap it to send a wave through it.
// It only runs on the home page. It starts when the browser is idle, pauses when it is off screen or the
// tab is hidden, and is switched off completely (its graphics memory released) whenever the page changes
// or a sign opens, so it never competes with sign videos or the camera.
// On data-saver, low-memory or slow devices, or with fewer animations, it draws one still picture instead.
(function () {
  const INK = [0.133, 0.035, 0.184];
  const PC = ["#FF3D7F", "#FF8A1F", "#FFC72C", "#22B866", "#12B5CB", "#3E5CFF", "#8A4DFF"];
  const GLYPHS = ["A", "अ", "B", "म", "1", "आ", "C", "इ", "2", "ह", "D", "3"]; // atlas cells 0-11; cell 12 is a star
  const STAR = 12;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  let cur = null; // the running wheel, if any

  // ---------- Scene: one list of points ----------
  function buildPoints() {
    const pts = [];
    const ring = (r, gap, y, size, kindAt, colAt) => {
      const n = Math.max(6, Math.round(Math.PI * 2 * r / gap));
      for (let j = 0; j < n; j++) {
        const a = j / n * Math.PI * 2 + r * 1.7;
        pts.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r, size, kind: kindAt(j), col: colAt(j), phase: a * 2 + r * 5, r });
      }
    };
    pts.push({ x: 0, y: 0.02, z: 0, size: 0.46, kind: 0, col: rgb("#FFC72C"), phase: 0, r: 0 });
    [0.36, 0.56, 0.76, 0.98, 1.2, 1.42].forEach((r, k) => ring(r, 0.165, 0, 0.1 + k * 0.004, () => 0, j => rgb(PC[(j + k * 3) % 7])));
    // Floating letters and stars above the floor
    ring(0.95, 0.38, 0.3, 0.3, j => (j % 4 === 3 ? STAR : (j - Math.floor(j / 4)) % GLYPHS.length) + 1, () => [1, 1, 1]);
    return pts;
  }

  // Letters drawn once into a small picture (4 x 4 cells) that the 3D points sample from.
  function buildAtlas() {
    const S = 128, c = document.createElement("canvas");
    c.width = c.height = S * 4;
    const g = c.getContext("2d");
    g.lineJoin = "round";
    g.font = `800 ${S * 0.66}px "Baloo 2", "Nirmala UI", sans-serif`;
    g.textAlign = "center";
    const cell = (k, draw) => { g.save(); g.translate((k % 4) * S + S / 2, Math.floor(k / 4) * S + S / 2); draw(); g.restore(); };
    GLYPHS.forEach((ch, k) => cell(k, () => {
      const m = g.measureText(ch);
      const y = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      g.fillStyle = "#22092F"; g.fillText(ch, 5, y + 5);
      g.lineWidth = 13; g.strokeStyle = "#22092F"; g.strokeText(ch, 0, y);
      g.fillStyle = PC[(k * 2 + 2) % 7]; g.fillText(ch, 0, y);
    }));
    cell(STAR, () => {
      const p = new Path2D();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 20 : 48; p[i ? "lineTo" : "moveTo"](Math.cos(a) * rr, Math.sin(a) * rr + 3); }
      p.closePath();
      g.save(); g.translate(5, 5); g.fillStyle = "#22092F"; g.fill(p); g.restore();
      g.lineWidth = 9; g.strokeStyle = "#22092F"; g.stroke(p);
      g.fillStyle = "#FFC72C"; g.fill(p);
    });
    return c;
  }

  // ---------- Matrices ----------
  function persp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2), nf = 1 / (n - f);
    return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0];
  }
  function mul(a, b) { // column-major 4x4: a * b
    const o = new Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s;
    }
    return o;
  }
  const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
  const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
  const move = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  function camera(asp, rot, tilt) {
    const dist = asp < 1.3 ? 4.2 : 3.7;
    return mul(persp(0.62, asp, 0.1, 30), mul(move(0, -0.08, -dist), mul(rotX(tilt), rotY(rot))));
  }
  const project = (m, p) => {
    const x = m[0] * p.x + m[4] * p.y + m[8] * p.z + m[12], y = m[1] * p.x + m[5] * p.y + m[9] * p.z + m[13], w = m[3] * p.x + m[7] * p.y + m[11] * p.z + m[15];
    return { x: x / w, y: y / w, w };
  };

  // ---------- Live wheel (WebGL) ----------
  const VS = `attribute vec3 aPos; attribute vec3 aCol; attribute float aSize; attribute float aKind; attribute float aPhase;
    uniform mat4 uM; uniform float uTime; uniform float uScale; uniform float uWave;
    varying vec3 vCol; varying float vKind; varying float vLit;
    void main() {
      vec3 p = aPos;
      float r = length(p.xz);
      p.y += sin(uTime * 1.7 + aPhase) * (aKind > 0.5 ? 0.07 : 0.018);
      float bump = uWave < 0.0 ? 0.0 : exp(-pow((r - uWave * 1.7) * 4.5, 2.0)) * exp(-uWave * 1.1);
      p.y += bump * 0.42;
      vec4 c = uM * vec4(p, 1.0);
      gl_Position = c;
      gl_PointSize = aSize * uScale / c.w * (1.0 + bump * 0.7);
      vCol = aCol; vKind = aKind; vLit = bump;
    }`;
  const FS = `precision mediump float;
    uniform sampler2D uAtlas; uniform vec3 uInk;
    varying vec3 vCol; varying float vKind; varying float vLit;
    void main() {
      vec2 pc = gl_PointCoord;
      if (vKind < 0.5) {
        float d = length(pc - 0.5);
        float a = smoothstep(0.5, 0.45, d);
        if (a <= 0.0) discard;
        vec3 col = mix(vCol, vec3(1.0), vLit * 0.35);
        col = mix(col, vec3(1.0), smoothstep(0.2, 0.0, length(pc - vec2(0.37, 0.33))) * 0.5);
        col = mix(col, uInk, smoothstep(0.33, 0.37, d));
        gl_FragColor = vec4(col * a, a);
      } else {
        float k = vKind - 1.0;
        vec4 t = texture2D(uAtlas, (vec2(mod(k, 4.0), floor(k / 4.0)) + pc) / 4.0);
        if (t.a < 0.02) discard;
        gl_FragColor = vec4(t.rgb + vLit * 0.15 * t.a, t.a);
      }
    }`;

  function canAnimate() {
    const root = document.documentElement;
    if (root.dataset.motion === "reduce") return false;
    const c = navigator.connection;
    if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""))) return false;
    if (navigator.deviceMemory && navigator.deviceMemory < 2) return false;
    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4) return false;
    return true;
  }

  function live(box, atlas, pts) {
    const cv = document.createElement("canvas");
    cv.setAttribute("aria-hidden", "true");
    const gl = cv.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "low-power" });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);

    const N = pts.length, data = new Float32Array(N * 9);
    pts.forEach((p, i) => data.set([p.x, p.y, p.z, p.col[0], p.col[1], p.col[2], p.size, p.kind, p.phase], i * 9));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [["aPos", 3, 0], ["aCol", 3, 3], ["aSize", 1, 6], ["aKind", 1, 7], ["aPhase", 1, 8]].forEach(([n, size, off]) => {
      const loc = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 36, off * 4);
    });
    const order = new Uint16Array(N);
    const ibuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order.byteLength, gl.DYNAMIC_DRAW);

    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const U = n => gl.getUniformLocation(prog, n);
    const uM = U("uM"), uTime = U("uTime"), uScale = U("uScale"), uWave = U("uWave");
    gl.uniform3fv(U("uInk"), INK);
    gl.uniform1i(U("uAtlas"), 0);

    box.appendChild(cv);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 1, h = 1;
    const size = () => {
      w = Math.max(1, Math.round(box.clientWidth * dpr)); h = Math.max(1, Math.round(box.clientHeight * dpr));
      cv.width = w; cv.height = h; gl.viewport(0, 0, w, h);
    };
    size();
    const ro = new ResizeObserver(size); ro.observe(box);

    // Spin: a gentle drift, plus whatever the finger gives it, slowing back to the drift.
    let rot = 0.4, vel = 0.22, tilt = 0.98, waveAt = -1, raf = 0, last = 0, seen = true;
    const drift = 0.22;
    let drag = null;
    const down = e => { drag = { x: e.clientX, y: e.clientY, sx: e.clientX, t: performance.now(), moved: 0 }; };
    const moveP = e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      drag.x = e.clientX; drag.moved += Math.abs(dx) + Math.abs(e.clientY - drag.y); drag.y = e.clientY;
      rot += dx * 0.012; vel = vel * 0.6 + dx * 0.012 * 60 * 0.4;
    };
    const up = () => {
      if (drag && drag.moved < 10 && performance.now() - drag.t < 450) waveAt = performance.now() / 1000;
      drag = null;
    };
    cv.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", moveP, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);

    const depth = new Float32Array(N);
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const t = now / 1000, dt = Math.min(0.05, last ? t - last : 0.016);
      last = t;
      if (!drag) { vel += (drift - vel) * Math.min(1, dt * 1.4); rot += vel * dt; }
      const m = camera(w / h, rot, tilt + Math.sin(t * 0.4) * 0.04);
      // Draw far points first so the soft edges blend correctly.
      for (let i = 0; i < N; i++) { const p = pts[i]; depth[i] = m[3] * p.x + m[7] * p.y + m[11] * p.z + m[15]; order[i] = i; }
      order.sort((a, b) => depth[b] - depth[a]);
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, order);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniformMatrix4fv(uM, false, m);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uScale, h / (2 * Math.tan(0.31)));
      const wv = waveAt < 0 ? -1 : t - waveAt;
      gl.uniform1f(uWave, wv > 4 ? -1 : wv);
      gl.drawElements(gl.POINTS, N, gl.UNSIGNED_SHORT, 0);
    }
    const play = () => { if (!raf && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };
    const pause = () => { cancelAnimationFrame(raf); raf = 0; };
    const io = new IntersectionObserver(es => { seen = es[0].isIntersecting; seen ? play() : pause(); });
    io.observe(box);
    const vis = () => (document.hidden ? pause() : play());
    document.addEventListener("visibilitychange", vis);
    play();

    return {
      box,
      stop() {
        pause(); io.disconnect(); ro.disconnect();
        document.removeEventListener("visibilitychange", vis);
        window.removeEventListener("pointermove", moveP); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
        const lose = gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext();
        cv.remove();
      }
    };
  }

  // ---------- Still picture (2D canvas), for devices where the live wheel is switched off ----------
  function still(box, atlas, pts) {
    const cv = document.createElement("canvas");
    cv.setAttribute("aria-hidden", "true");
    const g = cv.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(box.clientWidth * dpr)), h = Math.max(1, Math.round(box.clientHeight * dpr));
    cv.width = w; cv.height = h;
    const m = camera(w / h, 0.4, 0.98), sc = h / (2 * Math.tan(0.31));
    pts.map(p => ({ p, q: project(m, p) })).sort((a, b) => b.q.w - a.q.w).forEach(({ p, q }) => {
      const x = (q.x * 0.5 + 0.5) * w, y = (0.5 - q.y * 0.5) * h, s = p.size * sc / q.w;
      if (p.kind) {
        const k = p.kind - 1;
        g.drawImage(atlas, (k % 4) * 128, Math.floor(k / 4) * 128, 128, 128, x - s / 2, y - s / 2, s, s);
      } else {
        g.beginPath(); g.arc(x, y, s / 2, 0, Math.PI * 2); g.fillStyle = "#22092F"; g.fill();
        g.beginPath(); g.arc(x, y, s * 0.36, 0, Math.PI * 2); g.fillStyle = `rgb(${p.col.map(v => Math.round(v * 255)).join(",")})`; g.fill();
      }
    });
    box.appendChild(cv);
    return { box, stop() { cv.remove(); } };
  }

  async function mount(box) {
    if (cur && cur.box === box) return;
    unmount();
    const token = cur = { box, stop() {} };
    try { await document.fonts.load('800 80px "Baloo 2"', "Aअम"); } catch (e) {}
    if (cur !== token || !box.isConnected) return;
    const atlas = buildAtlas(), pts = buildPoints();
    let made = null;
    if (canAnimate()) made = live(box, atlas, pts);
    box.dataset.mode = made ? "live" : "still";
    if (!made) made = still(box, atlas, pts);
    if (cur !== token) { made.stop(); return; }
    cur = made;
  }
  function unmount() { if (cur) { const c = cur; cur = null; c.stop(); } }

  window.HSHStage = { mount, unmount };
})();
