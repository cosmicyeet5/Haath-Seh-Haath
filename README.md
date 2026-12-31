# Haath Se Haath, trial website

A static website for deaf children and their families to learn Indian Sign Language (ISL).
No build step: open `index.html` through any web host.

## Pages
- `index.html`: choose a language
- `en.html`, `hi.html`, `mr.html`: the full site in English, Hindi and Marathi
- Each language page opens on today's three signs and the topic tiles, then the sign pages and the "Sign it!" game. There is no sign-in wall.
- Every page has its own address (`#family`, `#family/mother`, `#family/play`, `#privacy`), so the phone's Back button works and one sign can be shared as a link.
- Signs with no video and no picture (10 today) say "Coming soon": no star, no camera, not in the game, not counted in the progress.
- Each sign page and the game have **Try with camera**: the camera watches the learner's hands and says if the sign looks right. See `CAMERA.md`.

## Files
- `assets/signs.js`: the signs, with words in all three languages
- `assets/i18n.js`: all interface text for each language
- `assets/app.js`, `assets/styles.css`: the app
- `assets/prefs.js`: the Settings panel in the top bar (light/dark/auto, high contrast, text size, colour, animations on/less). Choices are saved on the device.
- `videos/`: sign videos (see `videos/README.md`)
- `video-links.js`: optional YouTube or .mp4 links per sign
- `video-checks.js`: who chose or checked each video. Only videos listed here play. **No video has been checked by a fluent ISL signer yet**, and the site says so.
- `assets/camera.js`, `assets/sign-checks.js`, `sign-templates.js`: camera practice (see `CAMERA.md`)
- `assets/vendor/mediapipe/`: on-device hand tracking used by the camera (no video leaves the device)
- `tools/sign_to_avatar.py`: turns a phone video of a signer into a cartoon signer video
- `sw.js`, `manifest.webmanifest`: keep the pages, pictures and camera working offline after the first visit, and let the site be added to the home screen. Videos still need the internet.
- `assets/fonts/`: Baloo 2, served from here (no request to Google Fonts)
- `tests/`: `node tests/run.mjs` (quick, nothing to install) and `tests/browser.mjs` (real pages in Chrome). Run both before pushing to `main`; GitHub runs them on every pull request.
- `firebase-config.js`: sign-in settings

## Turning on sign-in and saved progress (Firebase, free tier)
**Before you switch this on:** it stores data about families with children. India's Digital Personal Data Protection Act asks for a parent's
verifiable consent before a child's data is used. Get advice, add that consent step, and check the privacy page text
(`privacy` in `assets/i18n.js`) in all three languages first. None of that is built yet.

1. Go to https://console.firebase.google.com, create a project.
2. Build > Authentication > Get started. Enable **Google** and **Email/Password**.
3. Build > Firestore Database > Create database (production mode). Then open the Rules tab and paste:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /progress/{userId} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
     }
   }
   ```
4. Project settings > General > Your apps > add a **Web app**. Copy `apiKey`, `authDomain`, `projectId` and `appId` into `firebase-config.js`.
5. Authentication > Settings > Authorized domains: add the domain where the site is hosted.

Until `apiKey` is filled in, the site runs in guest mode and keeps stars on the device only.
Stars earned as a guest are added to the account the first time that person signs in.

## Hosting
The live site is https://haath-seh-haath.vercel.app. Every push to `main` goes live on Vercel in about a minute.

Any static host works, for example Firebase Hosting, Netlify, Vercel or GitHub Pages.
Sign-in and the camera need the site to be served over https (or localhost), not opened as a file.
