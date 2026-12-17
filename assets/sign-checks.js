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
// The vowels, V and the numbers have both: the samples score the whole hand, and the rule adds what must be exact
// (`finger`: which fingertip is touched, `n`: which fingers are up) and the hint for it.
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
//
// key: the parts of the hand that make this sign what it is. They count heavily (3x); every other part counts
//      lightly (0.5x), so a joint that doesn't matter for the sign can't make it fail. Without a list, the shape of
//      every finger and the thumb is key. Parts:
//        "thumb" "index" "middle" "ring" "little"  the bends of that finger's 3 joints
//        "thumbpos"  where the thumb tip is against the hand      "spread"  fingers apart or together
//        "palm"  which way the palm faces     "point"  which way the hand points
//        "place"  where the hand is against the shoulders     "chin"  where the hand is against the chin
//        "together"  where the two hands are against each other (touching, one above the other, ...)
//        "move"  how far the hands move (signs that move only)
//      These lists are a first reading of each sign (see CAMERA.md); an ISL signer should check them.
window.SIGN_CHECKS = {
  // Alphabet: two-handed ISL fingerspelling as in the ISL dictionary video (RKMVU-CBE) linked on each page.
  // The vowels A E I O U are the right index touching a fingertip of the open left hand (thumb, index,
  // middle, ring, little), so they have a built-in check. Other sources sign some letters differently
  // (Pragya Gupta's Delhi E, and the alphabet chart's A), so the check follows the linked video.
  "alphabet:a": { how: "rule:vowel", finger: 0, move: "still", level: "medium", notes: ["touch"] },
  "alphabet:b": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "palm", "together"] },
  "alphabet:c": { how: "signer", move: "still", level: "high", notes: [], key: ["thumb", "index", "middle", "ring", "little", "thumbpos"] },
  "alphabet:d": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "palm", "together"] },
  "alphabet:e": { how: "rule:vowel", finger: 1, move: "still", level: "medium", notes: ["touch"] },
  "alphabet:f": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "palm", "together"] },
  "alphabet:g": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "palm", "together"] },
  "alphabet:h": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["index", "middle", "ring", "little", "point", "together"] },
  "alphabet:i": { how: "rule:vowel", finger: 2, move: "still", level: "medium", notes: ["touch"] },
  "alphabet:j": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["index", "middle", "ring", "little", "together"] },
  "alphabet:k": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "palm", "together"] },
  "alphabet:l": { how: "signer", move: "still", level: "medium", notes: [], key: ["thumb", "index", "middle", "ring", "little", "thumbpos"] },
  "alphabet:m": { how: "signer", move: "still", level: "low", notes: ["overlap", "similar"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "together"] },
  "alphabet:n": { how: "signer", move: "still", level: "low", notes: ["overlap", "similar"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "palm", "together"] },
  "alphabet:o": { how: "rule:vowel", finger: 3, move: "still", level: "medium", notes: ["touch"] },
  "alphabet:p": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "palm", "together"] },
  "alphabet:q": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "palm", "together"] },
  "alphabet:r": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "together"] },
  "alphabet:s": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "palm", "together"] },
  "alphabet:t": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "palm", "together"] },
  "alphabet:u": { how: "rule:vowel", finger: 4, move: "still", level: "medium", notes: ["touch"] },
  "alphabet:v": { how: "rule:count", n: 2, move: "still", level: "high", notes: [] },
  "alphabet:w": { how: "signer", move: "still", level: "low", notes: ["overlap"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "palm", "together"] },
  "alphabet:x": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "palm", "together"] },
  "alphabet:y": { how: "signer", move: "still", level: "medium", notes: ["overlap"], key: ["thumb", "index", "middle", "ring", "little", "thumbpos", "palm", "together"] },
  "alphabet:z": { how: "signer", move: "still", level: "medium", notes: [], key: ["index", "middle", "ring", "little", "together"] },

  // Numbers (one hand), as in the ISL dictionary number video. 10 passes as two open hands, or as a 1
  // and then a 0 with one hand (`steps`).
  "numbers:1": { how: "rule:count", n: 1, move: "still", level: "high", notes: [] },
  "numbers:2": { how: "rule:count", n: 2, move: "still", level: "high", notes: [] },
  "numbers:3": { how: "rule:count", n: 3, move: "still", level: "high", notes: [] },
  "numbers:4": { how: "rule:count", n: 4, move: "still", level: "high", notes: [] },
  "numbers:5": { how: "rule:count", n: 5, move: "still", level: "high", notes: [] },
  "numbers:6": { how: "rule:count", n: 6, move: "still", level: "high", notes: [] },
  "numbers:7": { how: "rule:count", n: 7, move: "still", level: "high", notes: [] },
  "numbers:8": { how: "rule:count", n: 8, move: "still", level: "high", notes: [] },
  "numbers:9": { how: "rule:count", n: 9, move: "still", level: "high", notes: [] },
  "numbers:10": { how: "signer", n: 10, move: "still", steps: ["numbers:1", "numbers:10-zero"], level: "medium", notes: [], key: ["thumb", "index", "middle", "ring", "little"] },
  // The 0 that follows the 1 when 10 is made with one hand. Not a sign page of its own.
  "numbers:10-zero": { how: "signer", ring: true, move: "still", level: "medium", notes: [], key: ["thumb", "index", "thumbpos"] },

  // Family (most are signed at the face: nose for women, moustache for men)
  "family:mother": { how: "signer", level: "medium", notes: ["similar"], key: ["index", "chin"] },
  "family:father": { how: "signer", level: "medium", notes: ["similar"], key: ["index", "chin"] },
  "family:baby": { how: "signer", level: "medium", notes: [], key: ["palm", "place", "move"] },
  "family:brother": { how: "signer", level: "low", notes: ["parts", "similar"], key: ["index", "chin", "move"] },
  "family:sister": { how: "signer", level: "low", notes: ["parts", "similar"], key: ["index", "chin", "move"] },
  "family:grandmother": { how: "signer", level: "low", notes: ["parts", "similar"], key: ["index", "chin", "move"] },
  "family:grandfather": { how: "signer", level: "low", notes: ["parts", "similar"], key: ["index", "chin", "move"] },
  "family:uncle": { how: "signer", level: "low", notes: ["parts", "similar"], key: ["index", "chin", "move"] },
  "family:aunt": { how: "signer", level: "low", notes: ["parts", "similar"], key: ["index", "chin", "move"] },
  "family:family": { how: "signer", level: "medium", notes: [], key: ["index", "middle", "palm", "move"] },
  "family:friend": { how: "signer", level: "medium", notes: ["overlap"], key: ["index", "middle", "place"] },
  "family:love": { how: "signer", level: "medium", notes: ["overlap"], key: ["palm", "place"] },

  // Greetings
  "greetings:hello": { how: "signer", level: "medium", notes: [], key: ["index", "middle", "ring", "little", "palm", "place", "move"] },
  "greetings:bye": { how: "signer", level: "medium", notes: [], key: ["index", "middle", "ring", "little", "palm", "move"] },
  "greetings:thank-you": { how: "signer", level: "medium", notes: ["depth"], key: ["index", "middle", "ring", "little", "chin", "move"] },
  "greetings:please": { how: "signer", level: "medium", notes: [], key: ["palm", "place", "move"] },
  "greetings:sorry": { how: "signer", level: "low", notes: ["face"], key: ["palm", "place", "move"] },
  "greetings:yes": { how: "signer", level: "low", notes: ["face"], key: ["move"] },
  "greetings:no": { how: "signer", level: "medium", notes: ["face"], key: ["index", "move"] },
  "greetings:good-morning": { how: "signer", level: "low", notes: ["parts"], key: ["thumb", "move"] },
  "greetings:good-night": { how: "signer", level: "low", notes: ["parts"], key: ["thumb", "move"] },
  "greetings:how-are-you": { how: "signer", level: "low", notes: ["parts", "face"], key: ["place", "move"] },
  "greetings:good": { how: "rule:thumbsup", level: "high", notes: [] },
  "greetings:wait": { how: "signer", level: "medium", notes: [], key: ["index", "middle", "ring", "little", "palm", "place"] }
};
