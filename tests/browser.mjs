// Opens the real pages in Chrome, on a phone-sized screen with a pretend camera, and uses them like a family would.
//   npm install --no-save puppeteer-core axe-core && node tests/browser.mjs
// Name parts to run only those, side by side: node tests/browser.mjs use & node tests/browser.mjs looks
// CHROME=/path/to/chrome if it isn't at /usr/bin/google-chrome. SHOTS=folder also saves screenshots.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const puppeteer = require("puppeteer-core"), axePath = require.resolve("axe-core/axe.min.js");
const root = fileURLToPath(new URL("../", import.meta.url)), SHOTS = process.env.SHOTS;
const wait = ms => new Promise(r => setTimeout(r, ms));

// A small web server with Vercel's clean addresses (/en.html goes to /en).
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2", ".wasm": "application/wasm", ".webmanifest": "application/manifest+json" };
const server = http.createServer((q, r) => {
  const u = new URL(q.url, "http://x");
  if (u.pathname.endsWith(".html")) { r.writeHead(308, { location: u.pathname.replace(/(index)?\.html$/, "") + u.search }); return r.end(); }
  let f = path.join(root, decodeURIComponent(u.pathname));
  if (u.pathname.endsWith("/")) f = path.join(f, "index.html"); else if (!path.extname(f)) f += ".html";
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" });
  fs.createReadStream(f).pipe(r);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://localhost:${server.address().port}/`;
const chrome = (...more) => puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", ...more] });
// The hand tracker needs WebGL; test machines have no graphics card, so Chrome draws in software.
const browser = await chrome("--use-angle=swiftshader", "--enable-unsafe-swiftshader");

let failed = 0, n = 0;
const ok = (name, good, more) => { n++; if (!good) failed++; console.log((good ? "ok   " : "FAIL ") + name + (good || more == null ? "" : "\n     " + (typeof more === "string" ? more : JSON.stringify(more)))); };

// Each visitor is a fresh browser profile. YouTube is replaced by a stand-in ("works") or cut off ("blocked").
async function visitor({ youtube = "works", width = 390, height = 844, on = browser } = {}) {
  const cx = await on.createBrowserContext(), page = await cx.newPage();
  await page.setViewport({ width, height, isMobile: width < 700, hasTouch: width < 700 });
  const seen = { errors: [], urls: [], bytes: 0 };
  page.on("pageerror", e => seen.errors.push(String(e.message || e)));
  page.on("response", r => { if (r.status() >= 400) seen.errors.push(r.status() + " " + r.url()); });
  page.on("request", r => seen.urls.push(r.url()));
  await page.setRequestInterception(true);
  page.on("request", r => {
    const u = r.url();
    if (/^(http:\/\/localhost|data:|blob:|about:)/.test(u)) return r.continue();
    if (!/youtube/.test(u) || youtube === "blocked") return r.abort();
    if (/iframe_api/.test(u)) return r.respond({ contentType: "text/javascript", body: "window.YT={PlayerState:{ENDED:0},Player:function(f,o){const p={mute(){},playVideo(){},seekTo(){},getCurrentTime:()=>0,setPlaybackRate(){}};setTimeout(()=>o.events.onReady({target:p}),50);return p}};window.onYouTubeIframeAPIReady();" });
    return r.respond({ contentType: "text/html", body: "<body style='background:#345'></body>" });
  });
  const v = {
    page, seen, cx,
    open: async p => { await page.goto(base + p, { waitUntil: "load" }); await page.evaluate(() => sessionStorage.setItem("hsh-intro", "1")); await wait(400); await page.evaluate(() => document.querySelector(".intro")?.remove()); },
    tap: async sel => { const done = await page.evaluate(s => { const e = document.querySelector(s); if (!e || e.disabled) return false; e.click(); return true; }, sel); if (!done) throw new Error("nothing to tap: " + sel); await wait(650); },
    back: async () => { await page.evaluate(() => history.back()); await wait(650); },
    text: sel => page.evaluate(s => document.querySelector(s)?.innerText || "", sel || "body"),
    count: sel => page.evaluate(s => document.querySelectorAll(s).length, sel),
    hash: () => page.evaluate(() => location.hash),
    shot: async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + ".png") }); } }
  };
  return v;
}
const only = process.argv.slice(2);
const run = async (name, fn) => { if (only.length && !only.includes(name === "accessibility" ? "looks" : "use")) return; try { await fn(); } catch (e) { ok(name, false, String(e.stack || e).split("\n").slice(0, 3).join(" | ")); } };

for (const lang of ["en", "hi", "mr"]) await run(lang, async () => {
  const v = await visitor();
  await v.open(lang + ".html");
  ok(`${lang}: opens on the topics, with no sign-in wall`, await v.count(".topic") === 4 && !(await v.count("#authform")));
  ok(`${lang}: three signs for today`, await v.count(".today .card") === 3);
  await v.shot(lang + "-home");
  await v.tap("[data-topic=greetings]");
  ok(`${lang}: signs with no video come last and are marked`, await v.page.evaluate(() => { const c = [...document.querySelectorAll(".grid .card")]; return c.length === 12 && c.slice(0, 4).every(x => !x.matches(".soon")) && c.slice(4).every(x => x.matches(".soon")); }));
  await v.shot(lang + "-topic");
  await v.tap("[data-sign='4']");
  ok(`${lang}: a sign with nothing to copy has no star, camera or video buttons`, !(await v.count("[data-did]")) && !(await v.count("[data-camera]")) && !(await v.count("[data-vctl]")));
  await v.shot(lang + "-soon");
  await v.tap("[data-step='3']");
  ok(`${lang}: Back (previous sign) reaches a sign with a video`, await v.count("#stage iframe") === 1 && await v.count("[data-did]") === 1);
  ok(`${lang}: going back a sign keeps the sheet's shape`, await v.page.evaluate(() => getComputedStyle(document.querySelector(".sheet")).borderRadius === "0px"));
  await v.shot(lang + "-sign");
  ok(`${lang}: the page doesn't scroll sideways`, await v.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".panel")].every(p => p.scrollWidth <= p.clientWidth + 1)));
  await v.back();
  ok(`${lang}: the phone's Back button closes the sign and stays on the topic`, await v.hash() === "#greetings" && !(await v.count(".sheet")) && await v.count(".topichead") === 1);
  await v.back();
  ok(`${lang}: Back again goes to the home page`, await v.hash() === "" && await v.count(".topic") === 4);
  await v.tap("[data-privacy]");
  ok(`${lang}: the privacy page opens`, await v.count(".privacy h2") === 4);
  await v.shot(lang + "-privacy");
  ok(`${lang}: asks nothing from other sites except YouTube`, !v.seen.urls.some(u => !/^(http:\/\/localhost|data:|blob:|https:\/\/www\.youtube(-nocookie)?\.com)/.test(u)), v.seen.urls.filter(u => !/localhost|youtube/.test(u)));
  ok(`${lang}: no errors`, !v.seen.errors.length, v.seen.errors);
  await v.cx.close();
});

await run("links, stars and game", async () => {
  const v = await visitor();
  await v.open("en#family/mother");
  ok("a link opens one sign", /mother/i.test(await v.text(".sheet .wordline")));
  await v.tap("[data-did]");
  ok("a star is given and saved", await v.page.evaluate(() => JSON.parse(localStorage["hsh-stars"])["family:mother"] === true));
  await v.tap("[data-close]");
  ok("closing it goes to its topic, with keyboard focus on that sign", await v.hash() === "#family" && await v.page.evaluate(() => document.activeElement.dataset.sign === "0" && document.activeElement.matches(".done")));
  await v.tap("[data-up]");
  ok("then home, without leaving the site", await v.count(".topic") === 4 && /1 of 50/.test(await v.text(".plabel")), await v.text(".plabel"));
  await v.page.evaluate(() => localStorage.setItem("hsh-stars", JSON.stringify({ "greetings:hello": true, "family:mother": true })));
  await v.page.reload(); await wait(700);
  ok("a star from before on a sign with no video is kept but not counted", /1 of 50/.test(await v.text(".plabel")) && await v.page.evaluate(() => JSON.parse(localStorage["hsh-stars"])["greetings:hello"]));
  await v.tap(".today .card"); await v.back();
  ok("Back from one of today's signs goes home", await v.count(".topic") === 4 && !(await v.count(".sheet")));
  await v.tap("[data-topic=greetings]"); await v.tap("[data-play]");
  const asked = new Set();
  for (let i = 0; i < 4; i++) { asked.add(await v.text(".sheet .wordline")); await v.tap("[data-got]"); }
  ok("the game asks only signs that can be learned", asked.size === 4 && [...asked].every(w => /thank you|sorry|good$|wait/i.test(w.trim())), [...asked]);
  ok("the game ends with a score", await v.count(".trophy") === 1);
  await v.tap("[data-play]"); ok("and can be played again", await v.count("[data-got]") === 1);
  await v.back(); ok("Back leaves the game", await v.hash() === "#greetings" && !(await v.count(".sheet")));
  await v.open("en#nothing/here"); ok("a broken link opens the home page", await v.count(".topic") === 4);
  await v.tap("[data-topic=family]");
  ok("changing language keeps the topic", await v.page.evaluate(() => [...document.querySelectorAll(".langs a")].every(a => a.hash === "#family")));
  ok("no errors", !v.seen.errors.length, v.seen.errors);
  await v.cx.close();
});

await run("the game's camera", async () => {
  const v = await visitor();
  await v.open("en#numbers/play"); await v.tap("[data-camera]"); await wait(300);
  ok("the game's camera doesn't show the answer", await v.count(".campip svg, .campip img") === 0 && await v.count(".campip .glyph") === 1);
  await v.cx.close();
});

await run("data and camera", async () => {
  const v = await visitor();
  await v.open("en"); await v.tap("[data-topic=alphabet]"); await v.tap("[data-sign='2']"); await wait(5000);
  ok("opening a sign doesn't download the hand tracker", !v.seen.urls.some(u => u.includes("/vendor/")));
  ok("the download size is shown before the camera is used", /MB/.test(await v.text(".camsize")));
  await v.tap("[data-camera]");
  await v.page.waitForFunction(() => document.querySelector(".camwait")?.hidden, { timeout: 90000 });
  ok("the camera starts", (await v.text(".camstate")).length > 0, await v.text(".cam"));
  ok("no Start button", !(await v.count("[data-cam=go]")));
  await v.shot("camera-letter");
  await v.tap("[data-cam=pip]");
  ok("the sign in the corner can be made bigger", await v.page.waitForFunction(() => document.querySelector(".campip").offsetWidth > document.querySelector(".camstage").offsetWidth * .6, { timeout: 15000 }).then(() => true, () => false));   // it grows slowly on a slow machine
  await v.shot("camera-letter-big");
  await v.back();
  ok("Back switches the camera off", await v.count(".camvid") === 0 && await v.count(".topichead") === 1);
  await v.tap("[data-sign='3']");
  ok("the size note goes away once it is downloaded", !(await v.count(".camsize")));
  await v.open("en#family/mother"); await v.tap("[data-camera]"); await wait(4000);
  ok("moving signs have no Start button either", !(await v.count("[data-cam=go]")) && !/press start/i.test(await v.text(".cam")));
  await v.shot("camera-moving");
  ok("no errors", !v.seen.errors.length, v.seen.errors);
  await v.cx.close();
});

await run("no graphics", async () => {
  const plain = await chrome("--disable-gpu", "--disable-software-rasterizer");
  try {
    const v = await visitor({ on: plain });
    await v.open("en#alphabet/c"); await v.tap("[data-camera]");
    await v.page.waitForFunction(() => /only a mirror/.test(document.querySelector(".camnote")?.innerText), { timeout: 60000 }).catch(() => {});
    ok("a device that can't run the hand tracker says the camera is only a mirror", /only a mirror/.test(await v.text(".camnote")) && !/hold it still/.test(await v.text(".camsay")), await v.text(".cam"));
    await v.tap("[data-step='3']");
    ok("and doesn't promise to check the next sign", !(await v.count(".camlist")) && !/hold it still/.test(await v.text(".sheet")), await v.text(".cam"));
    ok("no errors", !v.seen.errors.length, v.seen.errors);
  } finally { await plain.close(); }
});

await run("graphics lost halfway", async () => {
  const v = await visitor();
  await v.page.evaluateOnNewDocument(() => { window.gls = []; const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = get.call(this, t, ...a); if (c && /webgl/.test(t) && !gls.includes(c)) gls.push(c); return c; }; });
  await v.open("en#alphabet/c"); await v.tap("[data-camera]");
  const ready = () => v.page.waitForFunction(() => document.querySelector(".camwait")?.hidden && /hold it still/.test(document.querySelector(".camstate").innerText), { timeout: 60000 });
  await ready(); await wait(1500);
  const had = await v.page.evaluate(() => { const n = gls.length; gls.forEach(c => c.getExtension("WEBGL_lose_context").loseContext()); return n; });
  await v.page.waitForFunction(n => gls.slice(n).filter(c => !c.isContextLost()).length >= 2, { timeout: 60000 }, had).catch(() => {});
  await ready(); await wait(1000);
  ok("if the phone drops the hand tracker, it is loaded again and goes on checking", had >= 2 && await v.page.evaluate(n => gls.slice(n).filter(c => !c.isContextLost()).length >= 2, had) && await v.count(".camlist") === 1, await v.text(".cam"));
  ok("no errors", !v.seen.errors.length, v.seen.errors);
  await v.cx.close();
});

await run("YouTube blocked", async () => {
  const v = await visitor({ youtube: "blocked" });
  await v.open("en#family/mother"); await wait(1500);
  ok("blocked YouTube: a family sign says it needs the internet", /needs the internet/.test(await v.text("#stage")) && !(await v.count("#stage iframe")));
  await v.shot("blocked-family");
  await v.open("en#alphabet/c"); await wait(1500);
  ok("blocked YouTube: a letter shows its picture instead", await v.count("#stage img") === 1 && !(await v.count("#stage iframe")));
  await v.shot("blocked-letter");
  await v.open("en#alphabet/a"); await wait(1500);
  ok("a vowel shows how to make it in words, not the chart's other way", /fingers? .*tip/.test(await v.text(".howto-text")) && !(await v.count("#stage img")));
  await v.cx.close();
});

await run("offline", async () => {
  // No request interception here: it would bypass the service worker.
  const cx = await browser.createBrowserContext(), page = await cx.newPage();
  await page.goto(base + "en.html"); await page.evaluate(() => navigator.serviceWorker.ready); await wait(1500);
  const cdp = await page.createCDPSession(); await cdp.send("Network.enable");
  await page.setOfflineMode(true); server.closeAllConnections(); await new Promise(r => server.close(r));
  for (const p of ["en", "hi", "mr", "en.html", ""]) {
    let good = false; try { await page.goto(base + p); await wait(500); good = await page.evaluate(() => !!document.querySelector(".topic, .langbtn")); } catch (e) { /* reported below */ }
    ok(`offline: /${p} still opens`, good);
  }
  await cx.close();
  await new Promise(r => server.listen(+new URL(base).port, "127.0.0.1", r));
});

await run("accessibility", async () => {
  const looks = [{}, { theme: "dark" }, { contrast: "high" }, { size: "xl" }, { accent: "ocean" }, { accent: "sunset" }, { accent: "forest" }];
  for (const [i, look] of looks.entries()) for (const [name, hash] of [["home", ""], ["topic", "#greetings"], ["family", "#family"], ["numbers", "#numbers"], ["sign", "#family/mother"], ["soon", "#greetings/hello"], ["privacy", "#privacy"]]) {
    const v = await visitor({ width: i === 1 ? 1280 : 360, height: 800 });
    await v.page.evaluateOnNewDocument(l => localStorage.setItem("hsh-prefs", JSON.stringify(Object.assign({ motion: "reduce", theme: "light" }, l))), look);
    await v.open(["en", "hi", "mr"][i % 3] + hash); await wait(300);
    await v.page.addScriptTag({ path: axePath });
    const bad = await v.page.evaluate(async () => (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"], iframes: false })).violations.map(x => `${x.id}: ${x.nodes.slice(0, 3).map(k => k.target.join(" ") + " " + (k.any[0]?.message || "")).join(" ; ")}`));
    const cut = await v.page.evaluate(() => [...document.querySelectorAll(".stage, .card, .btn, .topic .body")].filter(e => e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2).map(e => "cut off: " + e.className));
    const wide = await v.page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    ok(`accessible: ${name} ${JSON.stringify(look)}`, !bad.length && !wide && !cut.length, [...bad, ...cut, ...(wide ? ["scrolls sideways"] : [])].join("\n     "));
    if (["{\"theme\":\"dark\"}", "{\"size\":\"xl\"}"].includes(JSON.stringify(look))) await v.shot(`look-${Object.values(look)[0]}-${name}`);
    await v.cx.close();
  }
});

await browser.close(); server.close();
console.log(failed ? `\n${failed} of ${n} checks failed` : `\nAll ${n} checks passed`);
process.exit(failed ? 1 : 0);
