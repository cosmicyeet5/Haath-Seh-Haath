# Sign videos

Put one short `.mp4` per sign in the matching folder. The site plays it on the sign page with Again, Slow and Mirror buttons.

**Every video should be checked by a fluent ISL signer.** That hasn't happened yet for the 50 YouTube clips on the site, so each one is labelled "not checked yet". A video plays only if it has a line in `video-checks.js`; without one the sign says "Video coming soon", even if the file is already here.

## Making a video (cartoon signer)
1. Record a fluent ISL signer on a phone, one sign per clip, 2 to 4 seconds. Plain wall, good light, phone fixed at chest height, upper body and both hands in frame, hands down at the start and end. Get the signer's written permission.
2. Turn it into a cartoon signer (needs Python, once: `pip install mediapipe opencv-python-headless numpy`, and ffmpeg):
   ```
   cd tools
   python sign_to_avatar.py hello_raw.mp4 ../videos/greetings/hello.mp4
   python sign_to_avatar.py hello_raw.mp4 check_hello.mp4 --side-by-side
   ```
3. The signer watches the side-by-side copy at normal and slow speed. If the cartoon matches the real sign, add the line to `video-checks.js`, for example `"greetings:hello": "Checked by <signer's name>, 20 Nov 2026",`. If not, re-record.

## File names

| Topic | Folder | File names |
|---|---|---|
| Greetings (start here: 8 of these 12 have no video) | `videos/greetings/` | `hello.mp4`, `bye.mp4`, `thank-you.mp4`, `please.mp4`, `yes.mp4`, `no.mp4`, then `sorry.mp4`, `good-morning.mp4`, `good-night.mp4`, `how-are-you.mp4`, `good.mp4`, `wait.mp4` |
| Alphabet | `videos/alphabet/` | `a.mp4` … `z.mp4` |
| Numbers | `videos/numbers/` | `1.mp4` … `10.mp4` |
| Family | `videos/family/` | `mother.mp4`, `father.mp4`, `baby.mp4`, `brother.mp4`, `sister.mp4`, `grandmother.mp4`, `grandfather.mp4`, `uncle.mp4`, `aunt.mp4`, `family.mp4`, `friend.mp4`, `love.mp4` |

If a sign's video is on YouTube instead, add its link to `video-links.js`. It still needs its line in `video-checks.js`.

Only add videos you have permission to use. Do not use AI text-to-video tools (Veo, Sora, Kling text mode) to make signs: they get hand shapes wrong.
