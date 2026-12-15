// Re-tunes the signs learned from the dictionary videos in sign-templates.js.
// Usage (from the isl-website folder): node tools/recalibrate.js sign-templates.js > sign-templates.new.js
// It drops a sample that disagrees with the others (usually one that caught the move into the next sign),
// then sets each sign's limit so it accepts its own movement but stays below the nearest look-alike sign.
const fs = require("fs"), path = require("path"), vm = require("vm");
const site = path.join(__dirname, "..");
const file = process.argv[2] || path.join(site, "sign-templates.js");
const BY = "ISL dictionary video (RKMVU-CBE)";
// Load camera.js with just enough of a browser around it to reach its comparison functions.
const win = { STRINGS: {}, location: { search: "" }, localStorage: { getItem: () => null, setItem() {} } };
const ctx = vm.createContext(Object.assign(win, {
  window: win, document: { body: { dataset: { lang: "en" } }, baseURI: "http://localhost/", addEventListener() {} },
  URL, console, Math, JSON, Promise, setTimeout, navigator: {}, performance: { now: () => Date.now() }
}));
vm.runInContext(fs.readFileSync(path.join(site, "assets/camera.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(file, "utf8"), ctx);
const X = win.HSHCamera._test, all = win.SIGN_TEMPLATES;
const round = x => Math.round(x * 1000) / 1000;
const D = (a, b) => X.sampleDistance(a.f, a.m, b).total;
const flipF = f => f.map(fr => fr.map(h => h.map((v, i) => (i === 15 || i === 16 || i === 17 || i === 19) && v != null ? round(-v) : v)));
const best = (s, tpl) => Math.min(...tpl.samples.flatMap(t => [D(s, t), X.sampleDistance(flipF(s.f), s.m, t).total]));
const spread = ss => { let w = 0; for (const a of ss) for (const b of ss) if (a !== b) w = Math.max(w, D(a, b)); return w; };
const keys = Object.keys(all).filter(k => all[k].by === BY);
// 1. Drop an outlier sample when it makes the spread much bigger (keep at least 2).
for (const k of keys) {
  const t = all[k];
  while (t.samples.length > 2) {
    const before = spread(t.samples);
    if (before < 0.8) break;
    let drop = -1, after = before;
    t.samples.forEach((s, i) => { const w = spread(t.samples.filter((_, j) => j !== i)); if (w < after) { after = w; drop = i; } });
    if (drop < 0 || after > before * 0.75) break;
    t.samples.splice(drop, 1);
  }
}
// 2. New limits.
const rows = [];
for (const k of keys) {
  const t = all[k], topic = k.split(":")[0];
  let near = Infinity, nearKey = "";
  for (const o of keys) {
    if (o === k || o.split(":")[0] !== topic) continue;
    for (const s of all[o].samples) { const d = best(s, t); if (d < near) { near = d; nearKey = o; } }
  }
  const w = spread(t.samples);
  const wanted = Math.min(1.1, Math.max(0.55, w * 1.2 + 0.15));
  t.limit = round(Math.max(0.45, Math.min(wanted, near * 0.85)));
  rows.push(`${k}: ${t.samples.length} samples, spread ${round(w)}, nearest ${nearKey} ${near === Infinity ? "-" : round(near)}, limit ${t.limit}${w > t.limit ? " (own samples vary more than the limit)" : ""}`);
}
process.stderr.write(rows.join("\n") + "\n");
const lines = Object.keys(all).sort().map(k => `  ${JSON.stringify(k)}: ${JSON.stringify(all[k])}`);
process.stdout.write(`// Camera check samples. Entries "by": "${BY}" were learned from the ISL dictionary clips with
// tools/learn-from-videos.html and tuned with tools/recalibrate.js; others were recorded by ISL signers
// with "Teach the camera" (?signer=1). Numbers about hand shape, direction, position and movement only.
window.SIGN_TEMPLATES = {
${lines.join(",\n")}
};
`);
