// Check a saved try again, frame by frame, and print what the camera thought.
// A try is saved on the site with ?debug=1 and "Save the last 6 seconds" (hand points only, no picture).
// Usage: node tools/replay-try.js try-alphabet-c-123.json [sign key to compare with instead]
const fs = require("fs"), vm = require("vm"), path = require("path");
const ROOT = path.join(__dirname, "..");
const data = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const key = process.argv[3] || data.key;
const win = { location: { search: "" }, localStorage: { getItem: () => null, setItem() {} } };
const ctx = vm.createContext(Object.assign(win, {
  window: win, document: { body: { dataset: { lang: data.lang || "en" } }, baseURI: "http://localhost/", addEventListener() {} },
  URL, console, Math, JSON, Promise, setTimeout, navigator: {}, performance: { now: () => Date.now() }, WeakMap, Set, Map
}));
for (const f of ["assets/i18n.js", "assets/sign-checks.js", "assets/camera.js", "sign-templates.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx);
const X = win.HSHCamera._test;
const frames = data.frames.map(fr => ({
  t: fr.t, covered: fr.covered, body: fr.body,
  hands: fr.hands.map(h => ({ img: h.img, world: h.world, raw: (h.raw || h.img.map(p => [p[0], p[1]])).map(p => ({ x: p[0], y: p[1] })) }))
}));
const mode = X.modeFor(key);
const pct = v => v == null ? "  -" : String(Math.round(v * 100)).padStart(3);
console.log(`${key}: ${frames.length} frames over ${frames.length ? ((frames[frames.length - 1].t - frames[0].t) / 1000).toFixed(1) : 0} s. Screen said: ${data.screen || "?"}`);
if (mode.kind !== "template") { console.log("This sign is not checked from samples (" + mode.kind + ")."); process.exit(0); }
const parts = ["thumb", "index", "middle", "ring", "little", "thumbpos", "spread", "palm", "point", "place", "chin", "together"];
const keys = X.keyParts(key);
if (mode.live) {
  console.log("  ms  hands score ok  " + parts.map(p => (keys.includes(p) ? "*" : " ") + p.slice(0, 5).padEnd(5)).join(" "));
  for (const fr of frames) {
    if (!fr.hands.length) { console.log(String(fr.t - frames[0].t).padStart(5) + "  no hands"); continue; }
    const r = X.judgeStillFrame(key, mode.model, fr);
    console.log(String(fr.t - frames[0].t).padStart(5) + "  " + fr.hands.length + "     " + pct(r.score) + "  " + (r.ok ? "✓ " : "✗ ") + " " + parts.map(p => pct(r.parts[p]).padStart(6)).join(""));
  }
} else {
  const a = X.prepare(frames, false), b = X.prepare(frames, true);
  if (!a) { console.log("No hand was up during the try."); process.exit(0); }
  const r = X.judgeMoving(key, mode.model, [a, b]);
  console.log(`moving sign: score ${pct(r.score)} ${r.ok ? "passes" : "fails"}, frames passing ${Math.round(r.okFrames * 100)}%, weak key parts: ${r.weakKey.join(", ") || "none"}`);
  for (const p of Object.keys(r.parts)) console.log("  " + (keys.includes(p) ? "*" : " ") + p.padEnd(9) + pct(r.parts[p]));
}
