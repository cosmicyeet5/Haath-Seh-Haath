// How the camera checks each sign. The full audit, with reasons, is in CAMERA.md.
//
// how:
//   "rule:..."  a built-in check, written from the commonly taught ISL form of the sign.
//               Ask your ISL signer to confirm it. If they sign it differently in your region,
//               change it to "signer" and record samples with "Teach the camera".
//   "signer"    checked against samples that an ISL signer records with "Teach the camera"
//               (open the site with ?signer=1). Until then the sign is in practice mode:
//               the camera is a mirror and a grown-up checks.
// A sign with signer samples always uses them, even if it also has a built-in rule.
//
// level: how far a camera check can be trusted once it is switched on.
//   "high"    one clear hand shape. The camera is good at this.
//   "medium"  two hands, hands touching, movement or a place on the body. Usually right, sometimes fooled.
//   "low"     small details, two-part signs or signs that look alike. Treat the result as a hint.
//
// notes: what the camera can't fully see.
//   "overlap" the hands cover each other, so tracking can lose fingers
//   "face"    the facial expression is part of the sign; the camera checks hands only
//   "parts"   a two-part sign; the camera checks the whole movement, not each part
//   "similar" looks like other signs in the same topic
//   "depth"   moves toward or away from the camera, which a single camera sees poorly
//   "touch"   the camera can't feel a touch, only see that the hands are close
//
// move: "still" means the sign is a hand shape held still, so the camera doesn't compare movement
//       (the dictionary clips include the hand coming into view, which is not part of the sign).
//       "moves" means the movement is part of the sign. Not set: compared as the signer's samples move.
window.SIGN_CHECKS = {
  // Alphabet: two-handed ISL fingerspelling as in the ISL dictionary video (RKMVU-CBE) linked on each page.
  // The vowels A E I O U are the right index touching a fingertip of the open left hand (thumb, index,
  // middle, ring, little), so they have a built-in check. Other sources sign some letters differently
  // (Pragya Gupta's Delhi E, and the alphabet chart's A), so the check follows the linked video.
  "alphabet:a": { how: "rule:vowel", finger: 0, move: "still", level: "medium", notes: ["touch"] },
  "alphabet:b": { how: "signer", move: "still", level: "medium", notes: ["overlap"] },
  "alphabet:c": { how: "signer", move: "still", level: "high", notes: [] },
  "alphabet:d": { how: "signer", move: "still", level: "medium", notes: ["overlap"] },
  "alphabet:e": { how: "rule:vowel", finger: 1, move: "still", level: "medium", notes: ["touch"] },
  "alphabet:f": { how: "signer", move: "still", level: "medium", notes: ["overlap"] },
  "alphabet:g": { how: "signer", move: "still", level: "medium", notes: ["overlap"] },
  "alphabet:h": { how: "signer", move: "moves", level: "medium", notes: ["overlap"] },
  "alphabet:i": { how: "rule:vowel", finger: 2, move: "still", level: "medium", notes: ["touch"] },
  "alphabet:j": { how: "signer", move: "moves", level: "medium", notes: ["overlap"] },
  "alphabet:k": { how: "signer", move: "still", level: "medium", notes: ["overlap"] },
  "alphabet:l": { how: "signer", move: "still", level: "medium", notes: [] },
  "alphabet:m": { how: "signer", move: "still", level: "low", notes: ["overlap", "similar"] },
  "alphabet:n": { how: "signer", move: "still", level: "low", notes: ["overlap", "similar"] },
  "alphabet:o": { how: "rule:vowel", finger: 3, move: "still", level: "medium", notes: ["touch"] },
  "alphabet:p": { how: "signer", move: "still", level: "medium", notes: ["overlap"] },
  "alphabet:q": { how: "signer", move: "still", level: "medium", notes: ["overlap"] },
  "alphabet:r": { how: "signer", move: "still", level: "medium", notes: ["overlap"] },
  "alphabet:s": { how: "signer", move: "still", level: "medium", notes: ["overlap"] },
  "alphabet:t": { how: "signer", move: "still", level: "medium", notes: ["overlap"] },
  "alphabet:u": { how: "rule:vowel", finger: 4, move: "still", level: "medium", notes: ["touch"] },
  "alphabet:v": { how: "rule:count", n: 2, move: "still", level: "high", notes: [] },
  "alphabet:w": { how: "signer", move: "still", level: "low", notes: ["overlap"] },
  "alphabet:x": { how: "signer", move: "still", level: "medium", notes: ["overlap"] },
  "alphabet:y": { how: "signer", move: "still", level: "medium", notes: ["overlap"] },
  "alphabet:z": { how: "signer", move: "moves", level: "medium", notes: [] },

  // Numbers (one hand), as in the ISL dictionary number video. 10 has two forms there, so a signer teaches it.
  "numbers:1": { how: "rule:count", n: 1, move: "still", level: "high", notes: [] },
  "numbers:2": { how: "rule:count", n: 2, move: "still", level: "high", notes: [] },
  "numbers:3": { how: "rule:count", n: 3, move: "still", level: "high", notes: [] },
  "numbers:4": { how: "rule:count", n: 4, move: "still", level: "high", notes: [] },
  "numbers:5": { how: "rule:count", n: 5, move: "still", level: "high", notes: [] },
  "numbers:6": { how: "rule:count", n: 6, move: "still", level: "high", notes: [] },
  "numbers:7": { how: "rule:count", n: 7, move: "still", level: "high", notes: [] },
  "numbers:8": { how: "rule:count", n: 8, move: "still", level: "high", notes: [] },
  "numbers:9": { how: "rule:count", n: 9, move: "still", level: "high", notes: [] },
  "numbers:10": { how: "signer", level: "medium", notes: [] },

  // Family (most are signed at the face: nose for women, moustache for men)
  "family:mother": { how: "signer", level: "medium", notes: ["similar"] },
  "family:father": { how: "signer", level: "medium", notes: ["similar"] },
  "family:baby": { how: "signer", level: "medium", notes: [] },
  "family:brother": { how: "signer", level: "low", notes: ["parts", "similar"] },
  "family:sister": { how: "signer", level: "low", notes: ["parts", "similar"] },
  "family:grandmother": { how: "signer", level: "low", notes: ["parts", "similar"] },
  "family:grandfather": { how: "signer", level: "low", notes: ["parts", "similar"] },
  "family:uncle": { how: "signer", level: "low", notes: ["parts", "similar"] },
  "family:aunt": { how: "signer", level: "low", notes: ["parts", "similar"] },
  "family:family": { how: "signer", level: "medium", notes: [] },
  "family:friend": { how: "signer", level: "medium", notes: ["overlap"] },
  "family:love": { how: "signer", level: "medium", notes: ["overlap"] },

  // Greetings
  "greetings:hello": { how: "signer", level: "medium", notes: [] },
  "greetings:bye": { how: "signer", level: "medium", notes: [] },
  "greetings:thank-you": { how: "signer", level: "medium", notes: ["depth"] },
  "greetings:please": { how: "signer", level: "medium", notes: [] },
  "greetings:sorry": { how: "signer", level: "low", notes: ["face"] },
  "greetings:yes": { how: "signer", level: "low", notes: ["face"] },
  "greetings:no": { how: "signer", level: "medium", notes: ["face"] },
  "greetings:good-morning": { how: "signer", level: "low", notes: ["parts"] },
  "greetings:good-night": { how: "signer", level: "low", notes: ["parts"] },
  "greetings:how-are-you": { how: "signer", level: "low", notes: ["parts", "face"] },
  "greetings:good": { how: "rule:thumbsup", level: "high", notes: [] },
  "greetings:wait": { how: "signer", level: "medium", notes: [] }
};
