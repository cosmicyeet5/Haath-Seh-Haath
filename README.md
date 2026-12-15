# Haath Se Haath, trial website

A static website for deaf children and their families to learn Indian Sign Language (ISL).
No build step: open `index.html` through any web host.

## Pages
- `index.html`: choose a language
- `en.html`, `hi.html`, `mr.html`: the full site in English, Hindi and Marathi
- Each language page has a sign-in screen, the topic tiles, the sign pages and the "Sign it!" game.
- Each sign page and the game have **Try with camera**: the camera watches the learner's hands and says if the sign looks right. See `CAMERA.md`.

## Files
- `assets/signs.js`: the signs, with words in all three languages
- `assets/i18n.js`: all interface text for each language
- `assets/app.js`, `assets/styles.css`: the app
- `assets/prefs.js`: the Settings panel in the top bar (light/dark/auto, high contrast, text size, colour, animations on/less). Choices are saved on the device.
- `videos/`: sign videos (see `videos/README.md`)
- `video-links.js`: optional YouTube or .mp4 links per sign
- `video-checks.js`: the list of videos a fluent ISL signer has approved. Only these play.
- `assets/camera.js`, `assets/sign-checks.js`, `sign-templates.js`: camera practice (see `CAMERA.md`)
- `assets/vendor/mediapipe/`: on-device hand tracking used by the camera (no video leaves the device)
- `tools/sign_to_avatar.py`: turns a phone video of a signer into a cartoon signer video
- `firebase-config.js`: sign-in settings

## Turning on sign-in and saved progress (Firebase, free tier)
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
