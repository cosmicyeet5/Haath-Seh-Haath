// Display settings: light/dark theme, high contrast, text size, colour and animations.
// Loaded in <head> so the saved look is applied before the page draws (no flash of the wrong theme).
// Choices are kept on this device in localStorage under "hsh-prefs".
(function () {
  const KEY = "hsh-prefs";
  const DEFAULTS = { theme: "auto", contrast: "normal", size: "m", accent: "indigo", motion: "" };
  const root = document.documentElement;
  const osReduce = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  function read() {
    try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || "{}")); }
    catch (e) { return Object.assign({}, DEFAULTS); }
  }
  let prefs = read();

  function apply() {
    if (prefs.theme === "light" || prefs.theme === "dark") root.dataset.theme = prefs.theme; else delete root.dataset.theme;
    if (prefs.contrast === "high") root.dataset.contrast = "high"; else delete root.dataset.contrast;
    root.dataset.size = prefs.size;
    root.dataset.accent = prefs.accent;
    // Animations follow the device setting until the person picks for themselves.
    root.dataset.motion = (prefs.motion || (osReduce() ? "reduce" : "full"));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) requestAnimationFrame(() => { meta.content = getComputedStyle(root).getPropertyValue("--band").trim() || "#B4126E"; });
  }
  function set(k, v) {
    prefs[k] = v;
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {}
    // Changing theme or contrast cross-fades instead of snapping.
    const swap = () => apply();
    if (document.startViewTransition && reduced() === false && (k === "theme" || k === "contrast" || k === "accent")) document.startViewTransition(swap);
    else swap();
  }
  function reset() {
    prefs = Object.assign({}, DEFAULTS);
    try { localStorage.removeItem(KEY); } catch (e) {}
    apply(); refresh();
  }
  const reduced = () => root.dataset.motion === "reduce";
  apply();

  // ---------- The settings button and panel (placed in each page's top bar) ----------
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ACCENTS = ["indigo", "sunset", "ocean", "forest"];
  // Drawn icons for the panel (no emoji), matching the icons in app.js.
  const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IC = {
    sun: ic('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>'),
    moon: ic('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'),
    auto: ic('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>'),
    move: ic('<path d="M3 15c2.5-4 4.5-4 6 0s3.5 4 6 0 4.5-4 6 0"/><path d="M3 9c2.5-4 4.5-4 6 0s3.5 4 6 0 4.5-4 6 0" opacity=".5"/>'),
    gear: ic('<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>')
  };
  function group(T, name, legend, options) {
    const cur = name === "motion" ? root.dataset.motion : prefs[name];
    return `<fieldset class="pgroup pg-${name}"><legend>${esc(legend)}</legend><div class="seg">${options.map(([val, text, extra]) => `
      <label class="opt${extra ? " " + extra : ""}"><input type="radio" name="pref-${name}" value="${val}"${cur === val ? " checked" : ""}><span>${text}</span></label>`).join("")}</div></fieldset>`;
  }
  function panelBody(T) {
    return group(T, "theme", T.prefTheme, [["light", `<i>${IC.sun}</i>${esc(T.prefLight)}`], ["dark", `<i>${IC.moon}</i>${esc(T.prefDark)}`], ["auto", `<i>${IC.auto}</i>${esc(T.prefAuto)}`]])
      + group(T, "contrast", T.prefContrast, [["normal", esc(T.prefNormal)], ["high", `<svg class="hc-ic" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 2a8 8 0 0 1 0 16z" fill="currentColor"/></svg>${esc(T.prefHigh)}`]])
      + group(T, "size", T.prefSize, [["s", `<b class="aa s1">A</b><span class="sr">${esc(T.prefSizeS)}</span>`], ["m", `<b class="aa s2">A</b><span class="sr">${esc(T.prefSizeM)}</span>`], ["l", `<b class="aa s3">A</b><span class="sr">${esc(T.prefSizeL)}</span>`], ["xl", `<b class="aa s4">A</b><span class="sr">${esc(T.prefSizeXL)}</span>`]])
      + group(T, "accent", T.prefColour, ACCENTS.map(a => [a, `<b class="sw sw-${a}" aria-hidden="true"></b><span class="sr">${esc(T["prefAccent_" + a])}</span>`, "swatch"]))
      + group(T, "motion", T.prefMotion, [["full", `<i>${IC.move}</i>${esc(T.prefMotionOn)}`], ["reduce", esc(T.prefMotionLess)]])
      + `<div class="prefoot"><button type="button" class="linkish" data-prefs-reset>${esc(T.prefReset)}</button><button type="button" class="pdone" data-prefs-toggle>${esc(T.done)}</button></div>`;
  }
  let lastT = null;
  function button(T) {
    lastT = T;
    return `<div class="prefwrap">
      <button type="button" class="pill prefbtn" data-prefs-toggle aria-expanded="false" aria-controls="prefs"><span class="gear" aria-hidden="true">${IC.gear}</span><span class="pl">${esc(T.prefButton)}</span></button>
      <div class="prefs" id="prefs" role="dialog" aria-label="${esc(T.prefTitle)}" hidden><h2>${esc(T.prefTitle)}</h2><div class="pbody">${panelBody(T)}</div></div>
    </div>`;
  }
  function refresh() {
    document.querySelectorAll(".prefs .pbody").forEach(b => { if (lastT) b.innerHTML = panelBody(lastT); });
  }
  function toggle(open) {
    const p = document.getElementById("prefs"); const b = document.querySelector(".prefbtn");
    if (!p || !b) return;
    if (open == null) open = p.hidden;
    if (open) {
      p.hidden = false; b.setAttribute("aria-expanded", "true");
      p.classList.remove("out");
      const first = p.querySelector("input:checked") || p.querySelector("input"); if (first) first.focus();
    } else if (!p.hidden) {
      b.setAttribute("aria-expanded", "false");
      if (reduced()) { p.hidden = true; return; }
      p.classList.add("out");
      setTimeout(() => { p.hidden = true; p.classList.remove("out"); }, 160);
    }
  }
  document.addEventListener("change", e => {
    const m = e.target.name && e.target.name.match(/^pref-(\w+)$/);
    if (!m) return;
    const k = m[1], v = e.target.value;
    set(k, v);
  });
  document.addEventListener("click", e => {
    if (e.target.closest("[data-prefs-toggle]")) { toggle(); return; }
    if (e.target.closest("[data-prefs-reset]")) { reset(); return; }
    const p = document.getElementById("prefs");
    if (p && !p.hidden && !e.target.closest(".prefwrap")) toggle(false);
  });
  document.addEventListener("keydown", e => {
    const p = document.getElementById("prefs");
    if (e.key === "Escape" && p && !p.hidden) { e.stopImmediatePropagation(); toggle(false); const b = document.querySelector(".prefbtn"); if (b) b.focus(); }
  }, true);
  if (window.matchMedia) matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => { if (!prefs.motion) apply(); });

  window.HSHPrefs = { button, reduced, get: () => Object.assign({}, prefs) };
})();
