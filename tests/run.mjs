// Quick checks with no browser and nothing to install:  node tests/run.mjs
// They guard the promises the site makes to families. tests/browser.mjs checks the real pages.
import fs from "node:fs";
import vm from "node:vm";
const root = new URL("../", import.meta.url);
const read = f => fs.readFileSync(new URL(f, root), "utf8");
const has = f => fs.existsSync(new URL(f, root));
const win = {}; win.window = win;
const ctx = vm.createContext(win);
for (const f of ["video-links.js", "video-checks.js", "assets/signs.js", "assets/i18n.js", "assets/sign-checks.js", "assets/sign-pictures.js", "sign-templates.js", "firebase-config.js"]) vm.runInContext(read(f), ctx, { filename: f });

let failed = 0, n = 0;
const test = (name, fn) => {
  n++;
  const bad = [].concat(fn() || []);
  if (bad.length) { failed++; console.log("FAIL " + name + "\n     " + bad.slice(0, 8).join("\n     ")); } else console.log("ok   " + name);
};
const S = win.STRINGS, langs = ["en", "hi", "mr"], signs = win.TOPICS.flatMap(t => t.signs), keys = signs.map(s => s.key);
const files = p => [...read(p + ".html").matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1]);

test("60 signs, each with its own key", () => keys.length === 60 && new Set(keys).size === 60 ? [] : [`${keys.length} signs, ${new Set(keys).size} keys`]);
test("every text exists in English, Hindi and Marathi, with the same {placeholders}", () => {
  const bad = [], holes = v => (JSON.stringify(v).match(/\{\w+\}/g) || []).sort().join();
  for (const k of new Set(langs.flatMap(l => Object.keys(S[l])))) for (const l of langs) {
    if (S[l][k] == null || S[l][k] === "") bad.push(`${l}.${k} is missing`);
    else if (holes(S[l][k]) !== holes(S.en[k])) bad.push(`${l}.${k} has other placeholders`);
    else if (Array.isArray(S.en[k]) && S[l][k].length !== S.en[k].length) bad.push(`${l}.${k} has another length`);
  }
  return bad;
});
test("every sign has a word in all three languages", () => signs.flatMap(s => langs.filter(l => !s.word[l]).map(l => `${s.key} ${l}`)));
test("every text the code asks for exists", () => {
  const used = [...read("assets/app.js").matchAll(/\bT\.(\w+)/g), ...read("assets/camera.js").matchAll(/\b(?:L|T\(\))\.(\w+)/g), ...read("assets/prefs.js").matchAll(/\bT\.(\w+)/g)].map(m => m[1]);
  return [...new Set(used)].filter(k => !(k in S.en));
});
test("while any video is unchecked, every language says so", () => {
  if (Object.values(win.VIDEO_CHECKED).every(v => /^Checked by /.test(v))) return [];
  const says = { en: /No ISL signer has checked/, hi: /नहीं जाँचा/, mr: /तपासलेले नाहीत/ };
  return langs.filter(l => !says[l].test(S[l].source)).map(l => l + ".source");
});
test("no AI-made sign videos (PRODUCT.md)", () => Object.entries(win.VIDEO_CHECKED).filter(([, v]) => /^AI|\bVeo\b|\bSora\b/i.test(v)).map(([k]) => k));
test("every video has a note on who chose or checked it, and every note has a video", () => [...new Set([...keys, ...Object.keys(win.VIDEO_LINKS), ...Object.keys(win.VIDEO_CHECKED)])].filter(k => {
  if (!keys.includes(k)) return true;
  const [t, f] = k.split(":"), video = win.VIDEO_LINKS[k] || has(`videos/${t}/${f}.mp4`);
  return !!video !== !!win.VIDEO_CHECKED[k];
}));
test("clips cut from one long video don't run into the next sign", () => {
  const by = {}, bad = [];
  for (const [k, u] of Object.entries(win.VIDEO_LINKS)) {
    const m = u.match(/v=([\w-]+)&t=(\d+)&end=(\d+)/);
    if (!m) continue;
    if (+m[3] <= +m[2]) bad.push(k + " ends before it starts");
    (by[m[1]] ||= []).push([+m[2], +m[3], k]);
  }
  for (const v of Object.values(by)) v.sort((a, b) => a[0] - b[0]).forEach((c, i) => { if (i && c[0] < v[i - 1][1]) bad.push(`${v[i - 1][2]} runs into ${c[2]}`); });
  return bad;
});
test("a sign the camera checks has a video or picture to copy", () => Object.keys(win.SIGN_TEMPLATES).filter(k => keys.includes(k) && !win.VIDEO_LINKS[k] && !win.SIGN_PICTURES[k]));
test("sign pictures exist", () => Object.entries(win.SIGN_PICTURES).filter(([, p]) => p.img && !has(p.img)).map(([k]) => k));
test("no chart picture for the vowels, which the chart signs another way than the video and the camera", () => ["a", "e", "i", "o", "u"].filter(l => (win.SIGN_PICTURES["alphabet:" + l] || {}).img || !win.SIGN_TEXT["alphabet:" + l]));
test("pages load only files that exist, and nothing from another site", () => ["index", "en", "hi", "mr"].flatMap(p => files(p).filter(u => /^(https?:)?\/\//.test(u) || !has(u)).map(u => `${p}.html: ${u}`)));
test("the three language pages load the same files", () => ["hi", "mr"].filter(p => files(p).join() !== files("en").join()));
test("the offline list (sw.js) names real files and every script", () => {
  const list = JSON.parse(read("sw.js").match(/FILES = (\[[\s\S]*?\]);/)[1]);
  return [...list.filter(f => !has(f)), ...files("en").filter(f => /\.(js|css)$/.test(f) && !list.includes(f)).map(f => f + " is not in sw.js")];
});
test("the hand tracker never downloads in the background", () => /preload\(/.test(read("assets/app.js")) ? ["app.js asks for a preload"] : []);
test("no Start button for checking", () => /data-cam="go"/.test(read("assets/camera.js")) ? ["camera.js draws one"] : []);
console.log(failed ? `\n${failed} of ${n} checks failed` : `\nAll ${n} checks passed`);
process.exit(failed ? 1 : 0);
