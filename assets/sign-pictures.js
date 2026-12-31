// Drawn pictures and short how-to text for signs, shown on the sign page when there is no checked video.
// Only signs whose form is clear and widely taught are drawn here (the signs the camera checks with
// built-in rules, following the ISL dictionary videos). Others get a picture once an ISL signer has recorded them.
// Pictures are drawn from a small description, so a signer can correct one by editing its numbers.
(function () {
  "use strict";
  // fingers: [thumb, index, middle, ring, little], 1 = out, 0 = folded.
  // A hand: { x, y } centre of the palm on a 320 x 240 picture, rot (degrees, 0 = fingers up),
  // flip (true = the other hand), s (size), thumb angle when out, palm: "in" (back of hand shows) or "out".
  function hand(h) {
    const f = h.fingers, s = h.s || 1;
    const skin = h.skin || "#F2C29B", line = "#7A4B2A";
    const parts = [];
    const cap = (x, y, w, len, ang, fill) => `<rect x="${-w / 2}" y="${-len}" width="${w}" height="${len}" rx="${w / 2}" transform="translate(${x} ${y}) rotate(${ang})" fill="${fill || skin}" stroke="${line}" stroke-width="2.4"/>`;
    const xs = [-20, -6.5, 7, 20], lens = [46, 52, 48, 38];
    // Fingers behind the palm first.
    for (let i = 0; i < 4; i++) parts.push(f[i + 1] ? cap(xs[i], -24, 13, lens[i], (i - 1.5) * 3) : "");
    parts.push(`<rect x="-30" y="-32" width="60" height="64" rx="20" fill="${skin}" stroke="${line}" stroke-width="2.4"/>`);
    // Folded fingers show as knuckles over the top of the palm.
    for (let i = 0; i < 4; i++) if (!f[i + 1]) parts.push(cap(xs[i], -8, 13, 26, 0));
    if (f[0]) parts.push(cap(-24, 14, 15, 40, -48 + (h.thumb || 0)));
    else parts.push(`<rect x="-24" y="2" width="40" height="14" rx="7" fill="${skin}" stroke="${line}" stroke-width="2.4" transform="rotate(-12)"/>`);
    return `<g transform="translate(${h.x} ${h.y}) rotate(${h.rot || 0}) scale(${(h.flip ? -1 : 1) * s} ${s})">${parts.join("")}</g>`;
  }
  const body = `<g fill="#DCE6F0" stroke="#B8C6D6" stroke-width="2"><circle cx="160" cy="52" r="34"/><path d="M60 240 C64 150 100 118 160 118 C220 118 256 150 260 240Z"/></g>
    <g fill="#8496AD"><circle cx="148" cy="48" r="3"/><circle cx="172" cy="48" r="3"/></g><path d="M150 64 Q160 71 170 64" fill="none" stroke="#8496AD" stroke-width="2.5" stroke-linecap="round"/>`;
  const svg = inner => `<svg viewBox="0 0 320 240" role="img" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><rect width="320" height="240" fill="#EAF2F8"/>${body}${inner}</svg>`;

  const P = {};
  const COUNTS = { 1: [0, 1, 0, 0, 0], 2: [0, 1, 1, 0, 0], 3: [0, 1, 1, 1, 0], 4: [0, 1, 1, 1, 1], 5: [1, 1, 1, 1, 1], 6: [1, 0, 0, 0, 0], 7: [1, 1, 0, 0, 0], 8: [1, 1, 1, 0, 0], 9: [1, 1, 1, 1, 0] };
  for (const n in COUNTS) P["numbers:" + n] = { svg: svg(hand({ x: 200, y: 150, fingers: COUNTS[n], s: 1.05, flip: true })) };

  // Where a fingertip of a drawn hand ends up on the picture.
  function tipOf(h, finger) {
    const s = h.s || 1;
    let x, y;
    if (finger === 0) { const a = (-48 + (h.thumb || 0)) * Math.PI / 180; x = -24 + Math.sin(a) * 33; y = 14 - Math.cos(a) * 33; }
    else { const i = finger - 1, a = (i - 1.5) * 3 * Math.PI / 180, l = [46, 52, 48, 38][i] - 6; x = [-20, -6.5, 7, 20][i] + Math.sin(a) * l; y = -24 - Math.cos(a) * l; }
    x *= (h.flip ? -1 : 1) * s; y *= s;
    const r = (h.rot || 0) * Math.PI / 180;
    return [h.x + x * Math.cos(r) - y * Math.sin(r), h.y + x * Math.sin(r) + y * Math.cos(r)];
  }

  // Thumbs up: a sideways fist with the thumb on top.
  P["greetings:good"] = { svg: svg(hand({ x: 196, y: 168, fingers: [1, 0, 0, 0, 0], rot: -90, thumb: -42, s: 1.05, flip: true })) };

  // How-to text for each drawn sign.
  const TEXT = {
    "numbers:1": { en: "Hold one hand up in front of your chest. Raise your first finger. Fold the other fingers and your thumb.", hi: "एक हाथ छाती के सामने उठाएँ। तर्जनी उँगली ऊपर करें। बाक़ी उँगलियाँ और अँगूठा मोड़ लें।", mr: "एक हात छातीसमोर धरा. तर्जनी वर करा. बाकीची बोटे आणि अंगठा दुमडा." },
    "numbers:2": { en: "Hold one hand up in front of your chest. Raise your first and middle fingers. Fold the others and your thumb.", hi: "एक हाथ छाती के सामने उठाएँ। तर्जनी और बीच की उँगली ऊपर करें। बाक़ी उँगलियाँ और अँगूठा मोड़ लें।", mr: "एक हात छातीसमोर धरा. तर्जनी आणि मधले बोट वर करा. बाकीची बोटे आणि अंगठा दुमडा." },
    "numbers:3": { en: "Hold one hand up in front of your chest. Raise your first, middle and ring fingers. Hold your little finger down with your thumb.", hi: "एक हाथ छाती के सामने उठाएँ। तर्जनी, बीच की और अनामिका उँगली ऊपर करें। छोटी उँगली को अँगूठे से दबा लें।", mr: "एक हात छातीसमोर धरा. तर्जनी, मधले बोट आणि अनामिका वर करा. करंगळी अंगठ्याने दाबून धरा." },
    "numbers:4": { en: "Hold one hand up in front of your chest. Raise all four fingers. Fold your thumb across your palm.", hi: "एक हाथ छाती के सामने उठाएँ। चारों उँगलियाँ ऊपर करें। अँगूठा हथेली पर मोड़ लें।", mr: "एक हात छातीसमोर धरा. चारही बोटे वर करा. अंगठा तळहातावर दुमडा." },
    "numbers:5": { en: "Hold one hand up in front of your chest with all five fingers open.", hi: "एक हाथ छाती के सामने उठाएँ, पाँचों उँगलियाँ खुली रखें।", mr: "एक हात छातीसमोर धरा, पाचही बोटे उघडी ठेवा." },
    "numbers:6": { en: "Hold one hand up in front of your chest. Make a fist with only your thumb up.", hi: "एक हाथ छाती के सामने उठाएँ। मुट्ठी बनाएँ, सिर्फ़ अँगूठा ऊपर रखें।", mr: "एक हात छातीसमोर धरा. मूठ करा, फक्त अंगठा वर ठेवा." },
    "numbers:7": { en: "Hold one hand up in front of your chest. Raise your thumb and first finger, like an L. Fold the others.", hi: "एक हाथ छाती के सामने उठाएँ। अँगूठा और तर्जनी L की तरह ऊपर करें। बाक़ी उँगलियाँ मोड़ लें।", mr: "एक हात छातीसमोर धरा. अंगठा आणि तर्जनी L सारखे वर करा. बाकीची बोटे दुमडा." },
    "numbers:8": { en: "Hold one hand up in front of your chest. Raise your thumb, first and middle fingers. Fold the other two.", hi: "एक हाथ छाती के सामने उठाएँ। अँगूठा, तर्जनी और बीच की उँगली ऊपर करें। बाक़ी दो उँगलियाँ मोड़ लें।", mr: "एक हात छातीसमोर धरा. अंगठा, तर्जनी आणि मधले बोट वर करा. बाकीची दोन बोटे दुमडा." },
    "numbers:9": { en: "Hold one hand up in front of your chest. Raise your thumb and all fingers except the little finger.", hi: "एक हाथ छाती के सामने उठाएँ। छोटी उँगली छोड़कर अँगूठा और सारी उँगलियाँ ऊपर करें।", mr: "एक हात छातीसमोर धरा. करंगळी सोडून अंगठा आणि सगळी बोटे वर करा." },
    "greetings:good": { en: "Make a fist in front of your chest and point your thumb up. Smile!", hi: "छाती के सामने मुट्ठी बनाएँ और अँगूठा ऊपर करें। मुस्कुराएँ!", mr: "छातीसमोर मूठ करा आणि अंगठा वर करा. हसा!" }
  };
  // Vowels, as in the ISL dictionary video: open the left hand, palm facing you, and touch one of its
  // fingertips with the right first finger (A thumb, E first, I middle, O ring, U little).
  const VOWEL = [["a", "thumb", "के अँगूठे", "अंगठ्याच्या"], ["e", "first finger", "की तर्जनी", "तर्जनीच्या"], ["i", "middle finger", "की बीच की उँगली", "मधल्या बोटाच्या"], ["o", "ring finger", "की अनामिका", "अनामिकेच्या"], ["u", "little finger", "की छोटी उँगली", "करंगळीच्या"]];
  VOWEL.forEach(([L, en, hi, mr]) => {
    TEXT["alphabet:" + L] = {
      en: "Hold your left hand open, fingers up, palm facing you. With your right first finger, touch the tip of your left " + en + ".",
      hi: "बायाँ हाथ खुला रखें, उँगलियाँ ऊपर, हथेली अपनी ओर। दाएँ हाथ की तर्जनी से बाएँ हाथ " + hi + " के सिरे को छुएँ।",
      mr: "डावा हात उघडा धरा, बोटे वर, तळहात तुमच्याकडे. उजव्या हाताच्या तर्जनीने डाव्या हाताच्या " + mr + " टोकाला स्पर्श करा."
    };
  });
  TEXT["alphabet:v"] = { en: "Raise your first and middle fingers in a V. Fold the other fingers and your thumb.", hi: "तर्जनी और बीच की उँगली V की तरह ऊपर करें। बाक़ी उँगलियाँ और अँगूठा मोड़ लें।", mr: "तर्जनी आणि मधले बोट V सारखे वर करा. बाकीची बोटे आणि अंगठा दुमडा." };
  // Picture files (from the ISL alphabet chart), shown before any drawn picture. Not the vowels: the chart signs A, E, I, O
  // and U another way than the video on the page (its O and U use one hand), and the camera checks the way in the video.
  "bcdfghjklmnpqrstvwxyz".split("").forEach(L => {
    const k = "alphabet:" + L;
    P[k] = Object.assign({}, P[k] || {}, { img: "assets/signs/alphabet/" + L + ".png", source: "chart" });
  });

  for (const k in TEXT) if (P[k]) P[k].text = TEXT[k];
  window.SIGN_PICTURES = P;
  window.SIGN_TEXT = TEXT;   // how to make the sign, in words; also for signs with a video and no picture
})();
