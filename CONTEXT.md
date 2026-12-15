# Haath Se Haath: context for co-editing

Read this whole file before changing anything. It is meant to be enough on its own: a fresh Claude chat
(or a person) on any laptop should be able to start working on the website from this file and the repo alone.

Last updated: 15 Dec 2026.

---

## 1. What this is

**Haath Se Haath** ("hand in hand") is a free website that helps deaf children and their hearing families in
India learn **Indian Sign Language (ISL)** together. It is a family-first course: a parent and child open a
topic, watch each sign, sign it together, and earn stars. A camera feature checks the learner's signing on
the device and gives hints.

* Live site: **https://haath-seh-haath.vercel.app**
* Repo: **https://github.com/cosmicyeet5/haath-seh-haath** (public, default branch `main`)
* Owner: Krithik (GitHub `cosmicyeet5`)
* Audience: young deaf children and their families, in **English, Hindi and Marathi**.
  Keep language simple, friendly and short. Many parents read on low-end Android phones.

## 2. How changes go live (read this before pushing)

* Hosting is **Vercel**, project `haath-seh-haath`, on the Vercel account "Krithik Ramnath"
  (team slug `krithik-ramnath`). It is connected to this GitHub repo.
* **Every push to `main` deploys to production automatically** (about a minute).
  A push to any other branch makes a **preview** deployment with its own URL (previews need a Vercel login to view).
* There is **no build step**. Vercel serves the files as they are (`framework: null`). Settings live in `vercel.json`:
  clean URLs (`/en` serves `en.html`), a week of caching for `assets/vendor/`, and `Permissions-Policy: camera=(self)`.
* `.vercelignore` keeps `tools/`, `CONTEXT.md` and `CLAUDE.md` off the live site.

### Important: the Vercel Hobby plan and a second person

The Vercel account is on the free **Hobby** plan. On Hobby, Vercel only deploys commits **authored by the account
owner** when the repo is **private**. A commit pushed by anyone else is **blocked** ("commit author does not have
contributing access"), and the live site does not change. See
https://vercel.com/docs/deployments/troubleshoot-project-collaboration

**Chosen setup (15 Dec 2026): the repo is public**, so collaboration is free and pushes from either person deploy.
If the repo is ever made private again while Vercel is on Hobby, the table below says what to do.

| Setup | What the co-editor does |
|---|---|
| Repo made **public** (collaboration is free for public repos) | Push to `main` (or merge a PR). It deploys. |
| Repo stays private, Vercel stays Hobby | Push to a **branch** and open a **pull request**. The owner merges it on GitHub using **"Create a merge commit"**; the merge commit is authored by the owner, so it deploys. |
| Vercel upgraded to **Pro**, co-editor added to the Vercel team | Push to `main`. It deploys. |

Either way the co-editor needs **write access to the GitHub repo** (owner invites them in
GitHub > repo > Settings > Collaborators).

If a deployment looks stuck, check https://vercel.com/krithik-ramnath/haath-seh-haath/deployments (owner login),
or the commit's status checks on GitHub.

## 3. Starting work on another laptop

**Option A: Claude Code on the web (nothing to install).** Go to https://claude.ai/code, connect GitHub when asked,
pick `cosmicyeet5/haath-seh-haath`, and start a chat. Claude reads `CLAUDE.md`, which points here.

**Option B: on the laptop.**
```bash
git clone https://github.com/cosmicyeet5/haath-seh-haath.git
cd haath-seh-haath
python3 -m http.server 8000        # or: npx serve .
# open http://localhost:8000/en.html
```
Then run `claude` (Claude Code) in that folder, or edit by hand.

The camera and sign-in need **https or localhost**. Opening the HTML file directly (`file://`) will not work for them.
To test the camera on a phone, push a branch and open its Vercel preview URL, or use a tunnel.

**Before each session:** `git pull` (the other person may have pushed). **After:** commit with a clear message and push.
Keep commits small, one change each, so two people rarely edit the same lines.

## 4. Stack

* Plain **HTML + CSS + vanilla JavaScript**. No framework, no npm, no bundler, no build. Scripts are classic
  `<script>` tags that set globals on `window` (`window.TOPICS`, `window.STRINGS`, ...). Each file is an IIFE.
* Fonts from Google Fonts: Baloo 2 (headings) and Mukta (body, covers Devanagari).
* **MediaPipe Tasks Vision 1.2.2** (Google, Apache 2.0), **self-hosted** in `assets/vendor/mediapipe/`
  (hand landmarker + pose landmarker lite + wasm, about 28 MB). Loaded only when the camera is turned on.
  Do not switch it to a CDN: the site must not depend on outside services for the camera.
* **Firebase** (Auth + Firestore, compat SDK 10.12.2 from jsDelivr) for sign-in and saved stars, **switched off** today:
  `firebase-config.js` has an empty `apiKey`, so the site runs in guest mode and keeps stars in `localStorage`.
  Steps to turn it on are in `README.md`.
* YouTube embeds (IFrame API) for the reference sign clips.

## 5. File map

```
index.html            Language chooser (no data-lang). Remembers the last language.
en.html hi.html mr.html  The whole app for one language. Identical except <body data-lang="..">
                      and <html lang>. If you add a script, add it to ALL THREE (index.html loads fewer scripts).
vercel.json           Vercel headers and clean URLs.
.vercelignore         Files not deployed.
firebase-config.js    Firebase web config (empty = guest mode). Web config is public by design; no secrets here.
video-links.js        window.VIDEO_LINKS: "topic:file" -> YouTube URL with &t=start&end=end (or an .mp4).
video-checks.js       window.VIDEO_CHECKED: a video plays ONLY if its key is listed here (who approved it, when).
sign-templates.js     window.SIGN_TEMPLATES: camera samples per sign (numbers only) + approved signer pictures.
                      Generated by "Teach the camera" and tools/; do not hand-edit the sample arrays.
assets/
  app.js              The app: routing, sign-in/guest, home, topic pages, sign sheet, "Sign it!" game, stars.
  camera.js           Camera practice: MediaPipe loading, hand features, rule checks, template matching,
                      hints, "Teach the camera" signer mode, picture drawing from samples.
  sign-checks.js      window.SIGN_CHECKS: per sign, how it is checked (rule:... or signer), trust level, caveats.
  sign-pictures.js    Drawn SVG pictures + how-to text (en/hi/mr) for rule-checked signs; list of chart pictures.
  signs.js            window.TOPICS: the 4 topics and 60 signs, each word in en/hi/mr, emoji picture, file key.
  i18n.js             window.STRINGS.en/hi/mr: ALL interface text, plus window.LANGS. Later sections add keys
                      with Object.assign(window.STRINGS.en, {...}) per feature.
  prefs.js            Settings panel: theme light/dark/auto, high contrast, text size, accent colour, motion.
                      Loaded in <head>; sets data-* attributes on <html>.
  styles.css          Design system. All colours/sizes are CSS variables at the top; themes switch by
                      [data-theme], [data-contrast], [data-accent], [data-size], [data-motion] on <html>.
  signs/alphabet/     a.png ... z.png, cut from an ISL alphabet chart.
  vendor/mediapipe/   Self-hosted MediaPipe (do not edit).
videos/               Optional own .mp4 per sign (videos/<topic>/<file>.mp4). Empty today. See videos/README.md.
tools/                Not deployed. learn-from-videos.html (learn camera samples from the dictionary clips),
                      recalibrate.js (node; drops odd samples, sets each sign's limit), sign_to_avatar.py
                      (turn a signer's phone video into a cartoon signer video), preview images.
README.md             Short overview + how to turn on Firebase sign-in.
CAMERA.md             Full description of the camera feature and a sign-by-sign audit. Read before camera work.
```

## 6. Content model

* 4 topics, 60 signs: **alphabet** (A-Z, 26), **numbers** (1-10), **family** (12), **greetings** (12).
* A sign's key is `"<topic id>:<file>"`, e.g. `alphabet:c`, `numbers:3`, `family:mother`, `greetings:thank-you`.
  The same key is used in `video-links.js`, `video-checks.js`, `sign-checks.js`, `sign-templates.js`,
  stars in storage, and `videos/<topic>/<file>.mp4`.
* Sign page media, in order of preference: an approved video (own .mp4 or YouTube link, only if listed in
  `video-checks.js`), else a sign picture (alphabet chart / drawn / signer-approved), else "Video coming soon".
* Reference clips come from the ISL dictionary channel **Indian Sign Language RKMVU-CBE**
  (youtube.com/@isldictionary), chosen 19 Nov 2026. No clip exists there for uncle, aunt, hello, bye, please,
  yes, no, good morning, good night, how are you.
* **Never add AI-generated sign videos** (text-to-video gets hand shapes wrong) and never mark a video as checked
  unless a fluent ISL signer approved it. A wrong sign taught to a child is worse than no sign.

## 7. Languages

* Every piece of visible text must exist in **en, hi and mr**. UI text goes in `assets/i18n.js`
  (same key in all three objects); sign words go in `assets/signs.js`; how-to text in `sign-pictures.js`.
* Placeholders like `{name}`, `{n}`, `{a}` are filled by `fill()` in the app. Keep them in every translation.
* Use everyday Hindi and Marathi a parent would speak, not formal/Sanskritised words. Devanagari script.
  If you are not sure of a translation, say so in the commit/PR rather than guessing silently.
* A new key missing from hi/mr falls back to nothing in some places, so always add all three.

## 8. Camera feature (summary; details in CAMERA.md)

* Runs 100% in the browser. No image or video is saved or sent. Keep it that way.
* Per frame, MediaPipe gives 21 points per hand + shoulders. `camera.js` turns that into features
  (finger bends, spread, palm direction, hand position relative to the shoulders).
* Three check modes per sign (`modeFor(key)`):
  1. **Signer samples** in `sign-templates.js` (or recorded on this device): the attempt is time-aligned
     (DTW, `seqCost`) to each sample and compared with the sign's `limit`. Also mirrored for left-handers,
     and compared against other signs in the topic ("That looks like father").
  2. **Built-in rule** (`rule:...` in `sign-checks.js`): numbers 1-5, vowels A E I O U, V, "good". Live check.
  3. **Practice mode**: the camera is a mirror; a grown-up checks.
* Hints are produced in `templateHint()` and the rule checks, with text in `i18n.js` (`cam*` keys).
* Signer mode: open any page with `?signer=1` to show **Teach the camera** (record 3-5 samples, then
  **Download sign-templates.js** and commit it). `?signer=0` hides it.
* Strictness: `FLOOR` and `worst * 1.4 + 0.12` in `camera.js`. First guess, needs tuning with real children.
* Known weak spots (from CAMERA.md): touch, overlapping hands, movement toward the camera, facial expression;
  signs S and baby are loose; M/N/W are low confidence.
* Open request from the owner (Dec 2026): make hints **specific and easy for a child/parent to act on**.
  For example, when signing "C" it said the movement was "too small" / "make the movement bigger", which did not
  tell the user what to change. Hints should name the hand, the finger or the place ("Curve your fingers
  more, like holding a cup", "Move your hand up to your chin"), in all three languages.

## 9. Conventions

* No build tools or dependencies. Keep it a static site that works on cheap phones and slow networks.
* Match the existing style: 2-space indent, double quotes, `const`/arrow functions, small helpers (`esc`, `fill`,
  `store`). Always escape user/data text into HTML with `esc()`.
* `localStorage` keys start with `hsh-` (`hsh-stars`, `hsh-lang`, `hsh-mode`, `hsh-prefs`, `hsh-signer`,
  `hsh-cam-templates`). Don't rename them: it would wipe people's progress.
* Styling: use the CSS variables in `styles.css`; check light, dark and high contrast, and a phone width (~375px).
  Respect `data-motion="reduce"` for animations.
* Accessibility: big tap targets, visible focus, alt text/aria labels, colour is never the only signal.
* Comments and user-facing text in plain, friendly English (no jargon for parents).
* Test before pushing: run locally, open `/en.html`, `/hi.html`, `/mr.html`, open a sign, play the game,
  turn the camera on, and check the browser console has no errors.
* Commit messages: short imperative line ("Make camera hints name the finger"), details below if needed.

## 10. Current status and open work (15 Dec 2026)

* Live and working in guest mode. Firebase sign-in not configured yet.
* Repo is public and Vercel is on Hobby, so pushes from the co-editor deploy too. For anything big or risky,
  push a branch and open a pull request first: Vercel posts a preview link on the PR so both people can check it.
* Camera checks have not been tried by many real users yet. Next work the owner wants:
  1. Better, more specific camera hints (see section 8).
  2. More robust tracking in poor light / shaky video.
  3. A better teaching flow for signs.
* Signs still in practice mode (no clip/samples): uncle, aunt, hello, bye, please, yes, no, good morning,
  good night, how are you. They need a real ISL signer to record them with Teach the camera.
* Need a fluent ISL signer to review: the 10 drawn pictures (numbers 1-9, good) and the weak camera signs.

## 11. Things not to do

* The repo is **public**: never commit secrets, passwords, API tokens or private data about children or families.
  (There are none today. A Firebase web config is fine to commit; protect data with Firestore rules instead.)
* Don't add trackers, analytics that record video, or send camera data anywhere.
* Don't approve sign videos or sign pictures on a signer's behalf.
* Don't force-push or rewrite history on `main`.
* Don't delete `assets/vendor/mediapipe/` or move it to a CDN.
