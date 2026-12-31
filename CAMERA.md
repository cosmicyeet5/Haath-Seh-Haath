# Camera practice: how it works, and what it can check

The learner opens a sign, taps **📷 Try with camera**, and signs to the front camera. The site watches their
hands and says **"That looks right!"** (and gives the star), or gives one friendly hint at a time, such as
*"I can see 3 fingers. Show 2."* or *"Use both hands for this sign."* It works in English, Hindi and Marathi,
on phones and computers, in the sign pages and in the **Sign it!** game.


## What changed on 31 Dec 2026: after the audit

* **Vowels no longer show the chart picture.** The alphabet chart signs A, E, I, O and U another way (its O and U use one hand) than
  the video on the page, and the camera checks the way in the video. A child who copied the picture was told "no". The corner now
  shows the video. The table of letters further down was written from the chart and is out of date for the vowels.
* **The hand tracker (about 20 MB) downloads only when the camera is switched on**, with its size shown first, and is then kept on the
  device (`sw.js`). It used to download in the background on every sign page. Any "faster start" note below is out of date.
* **When the phone's graphics fail**, the hand tracker is loaded again. If that fails too, or the phone has none (no WebGL), the
  camera says it is only a mirror. Before, checking stopped without a word while the page still said "hold it still".
* **Honest confidence.** C, J, N, R, S, Y, M and Q did worst on a signer left out of the samples, so they are now `level: "low"`
  ("only a hint, a grown-up should check too"). No sign says any more that the camera "checks it well".
* **After a try that wasn't right**, the sign plays large in the corner for a few seconds, and the correction stays up for 6 seconds
  after the hands go down. The hand emoji shown after a try are gone: a child could copy them as a sign.
* **In the game**, the corner no longer shows the answer before "Show me".

## Privacy

Everything runs inside the browser. Google's MediaPipe hand and body trackers (in `assets/vendor/mediapipe/`,
Apache 2.0 licence) find 21 points on each hand and the shoulders in each camera frame, on the device.
No picture or video is saved, uploaded or sent anywhere. The site hosts these files itself, so the camera
feature doesn't depend on any outside service.

## Three ways a sign is checked

| Way | What happens | Signs |
|---|---|---|
| **Built-in check** | A rule written for the sign runs live. Hold the sign still for about half a second. | "good" on its own; an extra check on the vowels, V and 1 to 9 |
| **Taught by a signer** | An ISL signer records the sign 3 or more times with **Teach the camera**. The learner signs and puts their hands down; the camera notices the try by itself (no Start button). Their movement is compared with the signer's samples. | All other signs, once taught |
| **Practice mode** | The camera is a mirror, with the sign's video or picture in the corner. A grown-up checks. | Signs not taught yet |

A sign taught by a signer always uses the signer's samples, even if it also has a built-in check. So if your
signer signs "3" or "good" differently, they can simply teach it and their version wins.

**Today, 50 of the 60 signs are checked by the camera.** "Good" uses a built-in check, the 26 letters and
10 numbers were learned from lesson videos (17 Dec, see below), and 13 from the ISL dictionary channel's clips (RKMVU-CBE, youtube.com/@isldictionary): mother,
father, baby, brother, sister, grandmother, grandfather, family, friend, love, thank you, sorry and wait.
The other 10 (uncle, aunt, hello, bye, please, yes, no, good morning, good night, how are you) have no dictionary
clip, so they stay in practice mode until a signer teaches them.
The learned checks have not yet been tried by a real person. If one says "no" to a correct sign or "yes" to a wrong
one, a signer can re-teach it with **Teach the camera**; their samples then win on that device.
Known weak spots: baby is still loose. These may reject correct signing because even the dictionary's own
samples vary more than the allowed limit: baby, brother, sister, mother, grandmother, grandfather, family, love,
friend, wait. Have a signer test these first.
This is on purpose, for the same reason videos wait for a signer's approval: I can't be sure how every ISL sign
is formed in your region, and a checker that says "right" to a wrong sign would teach children the wrong sign.

### How the family and greeting signs were learned from the videos
`tools/learn-from-videos.html` plays each sign's dictionary clip in the browser, watches it with the same hand
tracker, and saves several samples per sign (both performances in each word video, several passes for letters).
`node tools/recalibrate.js sign-templates.js > new.js` then drops odd samples and sets how strict each sign is,
so it still tells apart signs that look alike (for example brother and sister). Only hand numbers are saved.

### Teaching the camera (for the ISL signer)
1. Open the site with `?signer=1` at the end of the address, for example `https://yoursite/en.html?signer=1`.
   (`?signer=0` hides it again.) A **Teach the camera** box appears under the camera on each sign.
2. Open a sign, turn on the camera, type your name, and press **Record a sample**. After the 3-2-1, sign it the way
   you'd teach a child, then put your hands down. Do this 3 to 5 times. Small natural differences between
   samples are good: they teach the camera how much a sign can vary.
3. The sign is now checked on that device. Try it yourself, and try it wrong on purpose, to see that it says no.
4. Press **Download sign-templates.js** and replace `sign-templates.js` on the website with it. Now it works for everyone.

Only numbers about the hands are saved (finger bends, which way the palm faces, where the hands are and how far
they move). Samples recorded in good light, with shoulders and both hands in frame, work best.

### How the comparison works (full hand skeleton, since 15 Dec 2026)
MediaPipe gives 21 points per hand (the wrist, and 4 points on each finger and the thumb), plus the shoulders and face.
`assets/camera.js` turns every frame into 35 numbers per hand:

* **Joint bends**: 3 per finger and thumb (15), in degrees. 0 is straight, about 90 is folded.
* **Thumb position**: where the thumb tip is from the first finger's knuckle, across the palm, along the hand and out
  of the palm, measured in palm sizes, so hand size and distance from the camera don't matter.
* **Spread** between neighbouring fingers, **which way the palm faces**, **which way the hand points**.
* **Place**: the hand from the middle of the shoulders, and from the chin, in shoulder widths. (The chin is placed below
  the mouth by the nose-to-mouth distance; MediaPipe has no chin point.)

Points are smoothed with a **One Euro filter** (steady when the hand is still, quick when it moves).

**Ranges, not exact values.** From the signer's samples, each number gets a middle value and an accepted range: the middle
plus or minus twice how much the samples vary, but never narrower than **20 degrees** for a joint (10 each side). So a
child's hand, a different signer and camera wobble still fit. Outside the range the score fades over 25 more degrees,
so each part gets a **soft score from 0 to 100%**, not right or wrong. (Settings: `MIN_HALF` and `SOFT` in `camera.js`.)

**Key parts.** Each sign lists the parts that make it that sign in `assets/sign-checks.js` (`key`), for example
C: every finger's bends and the thumb; mother: the first finger and the place at the chin. Key parts count 3 times,
other parts half, so a joint that doesn't matter for the sign can't make it fail. These lists are a first reading; an ISL
signer should check them.

**Passing.** The weighted score must reach **72%** (`PASS`) with no key part under 50%. If everything else is strong
(85% or more), one weak key part is allowed (two for signs with five or more key parts), and the "That looks right!" message
adds it as a tip for next time.
* **Still signs** (most letters) are checked live, like the built-in rules: make the sign and hold it. It passes when the
  score stays above the line for half a second (at least 6 frames in a row).
* **Moving signs** are watched all the time (no Start button since 30 Dec 2026): a try starts when a hand comes up into signing space, ends when the hands go down or stay still after moving, and then the try is lined up in time with the samples, every frame is scored, and it
  passes when the averaged parts pass and at least half of the frames pass on their own.
* The try is also mirrored, so a left-handed child matches. If another taught sign of the topic passes with a higher score,
  the site says *That looks like "father"* instead.

**Hints** name the single worst key part: *"Bend your first finger a little more, in a soft curve, like holding a ball."*,
*"Move your thumb out, away from your fingers."*, *"Bring your hand to your chin."* (English, Hindi, Marathi).

**Debug view:** open a page with `?debug=1`. Each joint is drawn green (in range), amber (close) or red (off), and every
part's score is listed under the camera. It is not saved: it lasts for that page only.

**Older samples.** The samples learned from the dictionary clips hold an older, shorter set of numbers (two bends per
finger, no thumb position or chin). They still work: the parts they lack are left out, and the place against the shoulders
stands in for the chin. Samples recorded with Teach the camera from now on use the full skeleton (`"v": 2`).
`tools/recalibrate.js` set the old `limit` values; limits are no longer used (the ranges come from the samples).

Tested on the stored samples (each sample checked against a model made from the others): 100 of 106 accepted
(the same as the old comparison), and 4 of 476 tries with a different sign's sample accepted (H and J taken for R, T for S,
D for T; S was already a known weak spot). With every joint of the try shifted by about 10 degrees, as
for a different person's hand, 94 of 106 are still accepted (and 5 of 476 wrong ones).

## What changed on 30 Dec 2026: no Start button, wrong turns caught, saving real tries

* **No Start button anywhere.** The 13 moving family and greeting signs are watched all the time, like the letters. A try
  starts when a hand comes up into signing space for 0.2 s (a few frames from just before are kept), and ends when the
  hands go down for 0.45 s, or stay still (under 0.07 shoulder widths for 0.7 s) after moving at least 0.3 shoulder
  widths, or time runs out. A hand up for under 0.45 s is not a try. After a try the next one starts when the hands go
  down and up again, or move again after 1.2 s. The last hint stays on screen while the learner tries again.
* **A hand hanging at the hip is resting.** Hands lower than 1.65 shoulder widths below the shoulders are left out (was
  1.9). The signers' family and greeting signs never go below 1.55. Before, a hand at the hip made one-hand signs say
  "Use one hand".
* **A completely wrong turn or pointing direction fails the sign**, even where palm and pointing are not key parts
  (score 0.1 or less, about 65 degrees or more off). Before, the letter C passed on a test picture of an open hand held
  sideways at the chest, with palm and pointing both at 0%. The hint now names the turn first.
* **The hold is the same everywhere:** 500 ms and at least 3 frames (the rule signs and the letters differed).
* **Signs the camera can't check say so on the button** ("mirror practice"), not "the camera checks". Ten signs have no
  signer samples yet: hello, bye, please, yes, no, good morning, good night, how are you, uncle and aunt.
* **Saving real tries (?debug=1).** "Save the last 6 seconds" downloads the hand and body points of the last 6 seconds
  (numbers only, no picture, nothing sent anywhere). `node tools/replay-try.js try-....json` checks it again frame by
  frame. This is how the limits should be tuned from now on: the tests so far all use the signers' own videos.

Tests (leave one signer out: each letter and number is checked on a signer the model didn't learn from, at the level
of the hand features, without the count and fingertip rules that also run in the app):

| | right signs accepted | wrong signs accepted |
|---|---|---|
| live version (17 Dec) | 89 of 103 (86%) | 105 of 1890 (5.6%) |
| this version | 88 of 103 (85%) | 97 of 1890 (5.1%) |
| this version, 10 degrees of extra noise | 85 of 103 (83%) | 84 of 1890 (4.4%) |

Other scoring maths were tried on the same test and none did better; they only trade right signs for wrong ones:
a nearest-sign classifier with weights from how much signers differ (73% right, 1.4% wrong, or 81% and 2.5%), no weak
key parts allowed (82.5% and 4.8%), the worst joint of a finger instead of the average (70% and 2.8%), and narrower soft
margins (81% and 4.2%). With two or three signers per letter, filmed by good cameras, the data is the limit, not the
maths. Real tries from learners' own cameras (saved as above) and more signers are what will make it better.

## What changed on 17 Dec 2026: every letter and number on the new checking

**All 26 letters and 1 to 10** now use full-skeleton samples, from up to three signers each: the ISL dictionary,
Pragya Gupta's lessons, the PM e-Vidya ISL alphabet video (letters) and CADRRE's numbers lesson (numbers). Only signers who
make a sign the way the video on our page does are used. Sources sign some letters differently (PM e-Vidya's A, E, O and U,
Pragya Gupta's vowels, 6, 7 and 9), and those forms are not accepted.

* **Vowels:** the pointing finger must also touch the right fingertip.
* **Numbers and V:** a finger clearly up or folded against the number fails it (`countStates`, `COUNT_SETS`).
* **10** passes as two open hands, or as a 1 and then a 0 within 3 seconds (`steps`).
* **Look-alikes:** another letter wins when the hand is clearly nearer to its samples, not only when it scores higher.
  A resting second hand no longer counts as part of a two-hand sign.
* **Touching hands:** the close look changes its zoom (`ZOOMS`) until both hands are found.

**Tested** on still pictures of the signers, not on live people:

* Same signers the samples came from: 940 of 945 frames of the right sign accepted, 20 of 18,585 wrong pairs accepted.
* Letters with the signer left out of the samples: 149 of 198 (PM e-Vidya) and 162 of 180 (Pragya Gupta) accepted, about 2 to 3%
  of wrong pairs accepted. **This is the better guide to a new person.** Weakest: C, J, N, R, S and Y, then M and Q.
* Numbers with CADRRE left out: 171 of 171, 14 of 1,539 wrong. The finger limits were set after looking at that signer too, so
  expect less from a new person.
* On the real pages with a test camera playing those pictures: 102 of 105 right signs passed, and the other 3 passed 5 of 5
  when repeated. On the final code, 0 of 76 wrong letters passed. 0 of 63 wrong numbers passed, run just before the last letter fixes.
* Memory: the light meter kept copies of video frames (over 1 GB after 3 minutes). Frames are now let go at once (`drawFrame`):
  about 500 MB in normal light, 600 MB in dim light, and steady over 120 camera openings. Measured in Chrome on a Mac, not on a phone.

One hand in view when a letter needs two: a one-hand sign that fits as well now wins, so V no longer passes as M, and one
hand reported twice by the tracker counts once (`addNew`).

## What changed on 16 Dec 2026: person and hand boxes, letters learned again

**Why G, H and other two-hand letters failed.** When two hands touch or cover each other, the hand tracker often found only
one, so the try scored 0 and the learner was told "Use both hands". The samples had the same fault: M, R and Z were stored as
one-hand letters, H had no usable two-hand samples in the middle, and H, J and Z were marked as moving only because the
dictionary video fades from one letter to the next.

**Person and hand boxes** (`findBody`, `viewFor`, `closeBox`, `detect` in `assets/camera.js`). The body tracker finds the
closest person and their wrists. The hand tracker looks only inside the person's box, enlarged. If a two-hand sign shows
only one hand, a second tracker looks at an enlarged cut-out around the hands. A hand that slips behind the other is remembered
for 0.6 s. The boxes are drawn as corner marks. In a close-up with no face in view, the whole picture is used.

**Letters learned again.** 20 letters (all but the vowels and V) use new samples from two signers: the ISL dictionary, and Pragya Gupta's
lesson for the 15 where hers could be used. A try is compared with the closest signer, not their average.

**How the hands meet** is a new part, `together`: where the other hand, and its first fingertip, is. D, K, P and T differ mostly
in this. **Look-alikes:** a letter doesn't pass when another letter fits clearly better (`rivalOf`). Letters have wider ranges than
moving signs (`TOL`), set from how much the two signers differ.

**Tested** on still pictures of the two signers, played to the tracker at three sizes with tilt and dimmer light: 119 of 120
pass (68 of 120 before; H went from 0 of 12 to 12 of 12). These are the same pictures the samples were learned from. With samples from one signer
only, tried on single frames of the other: 68 of 72, and 52 of 64. So expect a new person to be accepted less often than 119 of 120.
A wrong letter was accepted in about 2% of letter pairs, mostly between letters that look alike (H/M/W, P/T, L/Q, C/M).
Not tested on a live person. H and J are checked as a held shape: the brushing or tracing movement is not checked.

## What changed on 15 Dec 2026: exact corrections, still letters, dim light

**Exact corrections.** After a try, the site no longer says "Check your hand shape" or "Make the movement a bit
bigger". It lines the try up with the closest signer sample and compares each part of the hand, then says the one
change that matters most, in plain words a child can follow:

* fingers: *"Straighten your middle finger."*, *"Bend your fingers a little more, in a soft curve, like holding a ball."*,
  *"Fold your thumb, ring finger and little finger down."*, *"Spread your fingers apart."*
* palm: *"Turn your hand over…"*, *"Turn your hand sideways, so the camera sees its edge, like a karate chop."*
* pointing: *"Point your fingers up, to the sky."*
* place (signs at the face or body): *"Move your hand up, to your chin."* A dashed circle on the camera picture shows where.
* movement (moving signs only): *"Move your hand down, as big as in the video."*, or *"Hold your hand still."*
* two-hand signs say which hand: *"Left hand: …"*

The finger to change glows pink on the learner's own hand for a few seconds. Under the camera, **What the camera
checks** lists each part (hands, fingers, palm, pointing, place, movement) with ✓ or the change to make.
Number signs name fingers too: *"I can see 5 fingers. Show 2. Fold your thumb, ring finger and little finger down."*

**Still letters were being told to move.** The dictionary clips include the hand coming into the shot, so the samples
for still letters (C, B, D, …) recorded a lot of movement, and a learner holding C perfectly still was told
*"Make the movement a bit bigger"* and rejected. Checked on all 17 still letters held perfectly still: 16 were rejected that way before; now 16 pass, and the
one left (S, already a known weak spot) gets a finger correction, not a movement one. Letters and numbers are now marked `move: "still"` in `assets/sign-checks.js`, and movement is not compared
for them. Movement is also measured more carefully (tracking slips and the other hand resting don't count as movement),
and the place on the body is not compared for the alphabet clips (they are close-ups, so the body is mostly unknown).
Each sign's limit was re-set for the new comparison: held-out signer samples are accepted 100 of 106 times (same as before),
and 0 of 476 tries with a *different* sign's sample were accepted. A single finger that is clearly wrong now counts
on its own, so a C with one straight finger is caught.

**Dim light and busy rooms.**
* A few times a second the site measures the light. In a dim room, the tracker also gets a brightened copy of each frame
  (the learner still sees the normal picture), and the result with more hands found is used. On a very dark test clip
  this found 1.65 hands per frame instead of 1.
* *"It's too dark for the camera. Turn on a light in front of you."* and *"There is a bright light behind you…"* replace
  the general "good light helps" when the room is the problem.
* With more than one person in view, the learner is the closest (biggest) person. Hands far from their shoulders, or
  the wrong size for them (someone walking behind, a pattern on the wall), are ignored.
* Hand points are smoothed, so they shake less in low light.

**Faster start.** The hand tracker starts loading quietly when a sign page opens (not on "save data" or 2G connections),
so "Try with camera" opens faster. For still signs the corner of the camera shows the picture that ships with the
site (the alphabet chart, the drawn numbers) instead of the YouTube player, so it loads at once and is clear at that size.

## ISL dictionary videos and step-by-step text

Each sign page follows the ISL dictionary channel (RKMVU-CBE). 50 signs play the matching clip from its videos
(`video-links.js`): all 26 letters, numbers 1 to 10, mother, father, baby, brother, sister, grandmother, grandfather,
family, friend, love, thank you, sorry, good and wait. The channel has no clip for uncle, aunt, hello, bye, please,
yes, no, good morning, good night or how are you, so those keep practice mode until a signer records them.

Under the video, signs with a built-in check show a step-by-step breakdown in en/hi/mr (`assets/sign-pictures.js`):
which hand, which fingers, and where they touch. For example, the vowels are the right first finger touching one
fingertip of the open left hand (A thumb, E first finger, I middle, O ring, U little). The camera checks exactly that.

Moving signs and signs at the face can't be learned from a YouTube video by the site: the camera needs a few
recordings from a real person with **Teach the camera**. A parent or signer can record each one in about a minute,
copying the dictionary clip.

## Sign pictures and how-to text

When a sign has no checked video, its page shows a picture of the sign with short how-to text, in all three languages.

* **Alphabet (26):** the pictures from the ISL alphabet chart you sent, cut into one picture per letter in `assets/signs/alphabet/`. Check you have permission to use the chart if it came from elsewhere.
* **Drawn now (10):** numbers 1 to 9 and "good", in `assets/sign-pictures.js`. Each picture is made
  from a short description (which fingers are out, where the hand is), so a signer can correct one by changing numbers.
  **Please have your signer look at these 10.**
* **From the signer (the other 49):** when the signer records a sign with **Teach the camera**, the site draws a
  picture from their last sample: their hand shapes, where the hands are against the body, and a dashed arrow for
  movement. The signer writes the how-to text under it and ticks **This picture and text are right**. Only then do
  learners see it. It goes into `sign-templates.js` with the samples, so the same download puts it on the website.
  Write the text first, then tick the box (the text is saved when the box is ticked).

A checked video, when there is one, is still shown instead of the picture.

## Sign-by-sign audit

How each sign is formed below is my reading of the commonly taught ISL form (ISLRTC style). ISL varies by region,
so your signer has the final say. **Confidence** means how far the camera can be trusted once the check is on:

* **High**: one clear hand shape. Hand tracking is very good at this.
* **Medium**: two hands, hands touching, movement, or a place on the body. Usually right, sometimes fooled.
* **Low**: small details, two-part signs, or signs that look alike. The answer is a hint, and the site tells the family to check too.

What a single camera can't see well: **touch** (it sees fingers are close, not that they touch), **overlap**
(when one hand covers the other, tracking can lose fingers), **depth** (movement toward the camera),
and **facial expression** (it checks hands only; ISL uses the face for questions and feelings).

### Alphabet (26)

ISL letters are mostly two-handed. Following the alphabet chart: A is the two thumbs together, E is one index
finger touching the tip of the other index finger, I is a fingertip touching the raised index finger, and O and U
are one-handed. The reference video signs E differently from the chart, so no letter has a built-in check.
(An earlier version wrongly used "touch thumb, index, middle, ring, little tip" for A E I O U. That is BSL, not this chart.)

| Letter | What the camera must see | Check | Confidence | Why |
|---|---|---|---|---|
| A | Two fists, thumbs up, thumbs touching | Signer | Medium | Hands touch; thumbs are small. |
| E | Varies: the chart shows a finger touching the other index finger; the reference video (Delhi ISL) shows one finger laid on three fingers | Signer | Medium | Sources disagree, so the signer decides. |
| I | Index finger up; the other hand touches its tip from above | Signer | Medium | Hands overlap. |
| O | One hand, fingers curved into an O | Signer | High | One clear hand shape. |
| U | One hand, U shape | Signer | High | One clear hand shape. |
| B | Two hands held together, still | Signer | Medium | Hands overlap. |
| C | One curved hand, still | Signer | High | One clear hand shape. |
| D | Two hands, one shaping against the other, still | Signer | Medium | Hands overlap. |
| F | Two hands, fingers laid across each other | Signer | Medium | Hands overlap. |
| G | Two fists together | Signer | Medium | Hands overlap. |
| H | Palm moves across the other palm | Signer | Medium | Movement plus overlap. |
| J | A drawn movement | Signer | Medium | Movement is checked as a whole. |
| K | Two hands in contact, still | Signer | Medium | Hands overlap. |
| L | Finger and palm, or an L hand shape (varies) | Signer | Medium | Form varies by region. |
| M | Three fingers laid on the other palm | Signer | **Low** | Overlap, and very like N. |
| N | Two fingers laid on the other palm | Signer | **Low** | Overlap, and very like M. |
| P | Two hands in contact, still | Signer | Medium | Hands overlap. |
| Q | Two hands in contact, still | Signer | Medium | Hands overlap. |
| R | Finger curled against the other palm | Signer | Medium | Hands overlap. |
| S | Little fingers hooked together | Signer | Medium | Small fingers, overlap. |
| T | Index tip against the side of the other hand | Signer | Medium | Hands overlap. |
| V | V hand shape (one or two hands, varies) | Signer | Medium | Form varies by region. |
| W | Fingers interlaced | Signer | **Low** | Heavy overlap: tracking loses fingers. |
| X | Index fingers crossed | Signer | Medium | Hands overlap. |
| Y | Two hands in contact, still | Signer | Medium | Hands overlap. |
| Z | A drawn movement | Signer | Medium | Movement is checked as a whole. |

### Numbers (10)

| Number | What the camera must see | Check | Confidence | Why |
|---|---|---|---|---|
| 1 | Index finger up, others folded | Built-in | High | Tested on real hand photos: right. |
| 2 | Index and middle up | Built-in | High | Tested: right, and "1" and a thumbs-up are rejected. |
| 3 | Thumb, index, middle up (or index, middle, ring) | Built-in | High | Both common forms accepted. The thumb must be clearly out, so "2" isn't taken for "3". |
| 4 | Four fingers up, thumb folded | Built-in | High | Tested: an open hand is not taken for 4. |
| 5 | Open hand | Built-in | High | Tested on real photos: right. |
| 6 to 9 | One-hand shapes | Signer | High | Shapes vary a lot by region in ISL, so the signer teaches them. Once taught, hand shapes are what the camera checks best. |
| 10 | One or two hands, may shake | Signer | Medium | Varies by region; may include movement. |

The number checks count raised fingers and say *"I can see 3 fingers. Show 2."*, which works well for
children learning to count.

### Family (12)

Many ISL family signs are made at the face: at the nose (for women, from the nose ring) or the upper lip
(for men, from the moustache), often followed by a second part. The camera knows where the hands are compared
with the shoulders, so it can tell "at the nose" from "at the chest", but not small differences on the face.

| Sign | What the camera must see | Check | Confidence | Why |
|---|---|---|---|---|
| mother | Hand at the nose | Signer | Medium | Clear place, but looks like other women's signs. |
| father | Hand at the upper lip | Signer | Medium | Clear place, but looks like other men's signs. |
| baby | Arms rocking | Signer | Medium | Big movement is easy; arms partly leave the frame on phones. |
| brother | Man sign plus a second part | Signer | **Low** | Two parts; looks like father, uncle. |
| sister | Woman sign plus a second part | Signer | **Low** | Two parts; looks like mother, aunt. |
| grandmother | Woman sign plus "old" | Signer | **Low** | Two parts; looks like mother. |
| grandfather | Man sign plus "old" | Signer | **Low** | Two parts; looks like father. |
| uncle | Man sign plus a second part | Signer | **Low** | Two parts; looks like brother. |
| aunt | Woman sign plus a second part | Signer | **Low** | Two parts; looks like sister. |
| family | Two hands moving together | Signer | Medium | Movement is checked as a whole. |
| friend | Two hands linked | Signer | Medium | Hands overlap. |
| love | Hands crossed on the chest | Signer | Medium | Hands overlap the body and each other. |

When several family signs are taught, the site also checks the attempt against the look-alikes and says
*That looks like "aunt"* instead of a wrong "right". That makes the low-confidence signs much safer.

### Greetings (12)

| Sign | What the camera must see | Check | Confidence | Why |
|---|---|---|---|---|
| hello | Hand raised, wave or from the forehead | Signer | Medium | Movement near the head. |
| bye | Wave | Signer | Medium | A wave is easy to see. |
| thank you | Flat hand from the chin, moving out | Signer | Medium | The movement goes toward the camera, which is hard to see. |
| please | Hand movement at the chest | Signer | Medium | Movement is checked as a whole. |
| sorry | Hand circling on the chest, sorry face | Signer | **Low** | The face is part of the sign. Camera checks hands only. |
| yes | Small nodding hand | Signer | **Low** | Small movement; face often nods too. |
| no | Hand or finger shake | Signer | Medium | Clear side-to-side movement; face may be part of it. |
| good morning | "good" plus "morning" | Signer | **Low** | Two parts. |
| good night | "good" plus "night" | Signer | **Low** | Two parts. |
| how are you? | Two parts, question face | Signer | **Low** | Two parts, and the question face matters. |
| good | Thumb up, fingers in a fist | Built-in | High | Tested on real photos: right; a fist and "1" are rejected. |
| wait | Open palm held out | Signer | Medium | Simple, but small movement differences matter. |

### Summary

| | Signs |
|---|---|
| Checked by the camera now (built-in) | 6: numbers 1 to 5, good |
| Waiting for a signer to teach them | 54 |
| High confidence | 13: numbers 1 to 9, C, O, U, good |
| Medium | 33: most letters, 10, most family signs and greetings |
| Low (the site tells the family to check too) | 14: M, N, W, brother, sister, grandmother, grandfather, uncle, aunt, sorry, yes, good morning, good night, how are you? |

Signs that use the face (sorry, yes, no, how are you?) say "The hands look right. Ask a grown-up to check the rest."
instead of a plain "right".

## What was tested

* Real hand photos played to a fake webcam in a real browser: "1", "2", "5" and thumbs-up are recognised;
  "2" shown for "1" says *"I can see 2 fingers. Show 1."*; a thumbs-up and a fist are not taken for numbers or "good".
* The E check on real hand landmarks placed tip to tip: it accepts the index fingertip only, and not a fingertip folded into a fist.
* "2" is not taken for "3" or "4", and an open hand is not taken for "4" (the thumb check was tightened after testing).
* Teach the camera with the signer clip in `tools/`: 3 samples recorded, then the same clip is accepted
  (well inside the limit), a one-hand "2" is rejected with *"Use both hands"*, and two open hands are rejected.
* The **Sign it!** game with the camera on: a correct sign gives the star and moves to the next picture by itself.
* English, Hindi and Marathi pages, phone and computer widths, light and dark.

How strict a signer-taught check is (the limit in `assets/camera.js`, `FLOOR` and `worst * 1.4 + 0.12`) is a first
guess. It needs tuning with real children: if it says "not quite" to good signs, raise it; if it accepts wrong signs, lower it.

Not yet tested: children's hands, many skin tones and lighting conditions, and low-end phones. Please trial it
with a few families and your signer before relying on it, and tell me which signs give wrong answers.

## Files

* `assets/camera.js`: camera, hand tracking, checks and feedback
* `assets/sign-checks.js`: how each sign is checked and how far to trust it (this audit, as data)
* `sign-templates.js`: signer samples and approved pictures, made by **Teach the camera**
* `assets/sign-pictures.js`: the drawn pictures and how-to text, and the list of chart pictures
* `assets/signs/alphabet/`: one picture per letter, cut from the ISL alphabet chart
* `assets/vendor/mediapipe/`: MediaPipe Tasks Vision 1.2.2 and its hand and body models (about 28 MB, loaded only when the camera is turned on)
