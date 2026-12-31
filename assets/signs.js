// The sign list. Each word is given in English (en), Hindi (hi) and Marathi (mr).
// Videos are found automatically at videos/<topic>/<file>.mp4 (see videos/README.md),
// or set a link for any sign in video-links.js.
window.TOPICS = [
  {
    id: "alphabet", pic: "🔤", color: "--teal",
    name: { en: "Alphabet", hi: "अक्षर (ABC)", mr: "अक्षरे (ABC)" },
    tip: {
      en: "Most ISL letters use two hands. Face your child so they see your hands clearly.",
      hi: "ISL में ज़्यादातर अक्षर दोनों हाथों से बनते हैं। बच्चे के सामने रहें ताकि वह हाथ साफ़ देख सके।",
      mr: "ISL मध्ये बहुतेक अक्षरे दोन्ही हातांनी होतात. मुलाला हात नीट दिसतील असे समोर बसा."
    },
    signs: [
      ["🍎", "Apple", "सेब", "सफरचंद"], ["⚽", "Ball", "गेंद", "चेंडू"], ["🐱", "Cat", "बिल्ली", "मांजर"],
      ["🐶", "Dog", "कुत्ता", "कुत्रा"], ["🐘", "Elephant", "हाथी", "हत्ती"], ["🐟", "Fish", "मछली", "मासा"],
      ["🍇", "Grapes", "अंगूर", "द्राक्षे"], ["🏠", "House", "घर", "घर"], ["🍦", "Ice cream", "आइसक्रीम", "आईस्क्रीम"],
      ["🧃", "Juice", "जूस", "रस"], ["🪁", "Kite", "पतंग", "पतंग"], ["🦁", "Lion", "शेर", "सिंह"],
      ["🥭", "Mango", "आम", "आंबा"], ["🪺", "Nest", "घोंसला", "घरटे"], ["🦉", "Owl", "उल्लू", "घुबड"],
      ["🦜", "Parrot", "तोता", "पोपट"], ["👑", "Queen", "रानी", "राणी"], ["🌈", "Rainbow", "इंद्रधनुष", "इंद्रधनुष्य"],
      ["☀️", "Sun", "सूरज", "सूर्य"], ["🐯", "Tiger", "बाघ", "वाघ"], ["☂️", "Umbrella", "छाता", "छत्री"],
      ["🚐", "Van", "वैन", "व्हॅन"], ["⌚", "Watch", "घड़ी", "घड्याळ"], ["🎄", "Xmas tree", "क्रिसमस ट्री", "ख्रिसमस ट्री"],
      ["🧶", "Yarn", "ऊन", "लोकर"], ["🦓", "Zebra", "ज़ेबरा", "झेब्रा"]
    ].map(([pic, en, hi, mr], i) => {
      const L = String.fromCharCode(65 + i);
      return { file: L.toLowerCase(), glyph: L, pic, word: { en, hi, mr } };
    })
  },
  {
    id: "numbers", pic: "🔢", color: "--marigold",
    name: { en: "Numbers", hi: "गिनती", mr: "अंक" },
    tip: {
      en: "Count real things while you sign: fingers, toys, rotis.",
      hi: "साइन करते समय असली चीज़ें गिनें: उँगलियाँ, खिलौने, रोटियाँ।",
      mr: "साइन करताना खऱ्या वस्तू मोजा: बोटे, खेळणी, पोळ्या."
    },
    signs: [
      ["one", "एक", "एक"], ["two", "दो", "दोन"], ["three", "तीन", "तीन"], ["four", "चार", "चार"], ["five", "पाँच", "पाच"],
      ["six", "छह", "सहा"], ["seven", "सात", "सात"], ["eight", "आठ", "आठ"], ["nine", "नौ", "नऊ"], ["ten", "दस", "दहा"]
    ].map(([en, hi, mr], i) => ({ file: String(i + 1), glyph: String(i + 1), dots: i + 1, word: { en, hi, mr } }))
  },
  {
    id: "family", pic: "👨‍👩‍👧", color: "--rose",
    name: { en: "Family", hi: "परिवार", mr: "कुटुंब" },
    tip: {
      en: "Point to the person while you sign, so your child links the sign to them.",
      hi: "साइन करते समय उस व्यक्ति की ओर इशारा करें, ताकि बच्चा संकेत को उनसे जोड़ सके।",
      mr: "साइन करताना त्या व्यक्तीकडे बोट दाखवा, म्हणजे मूल संकेत त्यांच्याशी जोडेल."
    },
    signs: [
      ["👩", "mother", "माँ", "आई"], ["👨", "father", "पापा", "बाबा"], ["👶", "baby", "बच्चा", "बाळ"],
      ["👦", "brother", "भाई", "भाऊ"], ["👧", "sister", "बहन", "बहीण"], ["👵", "grandmother", "दादी / नानी", "आजी"],
      ["👴", "grandfather", "दादा / नाना", "आजोबा"], ["🧔", "uncle", "चाचा / मामा", "काका / मामा"], ["👩‍🦱", "aunt", "चाची / मौसी", "काकू / मावशी"],
      ["👨‍👩‍👧‍👦", "family", "परिवार", "कुटुंब"], ["🤝", "friend", "दोस्त", "मित्र"], ["❤️", "love", "प्यार", "प्रेम"]
    ].map(([pic, en, hi, mr]) => ({ file: en, pic, word: { en, hi, mr } }))
  },
  {
    id: "greetings", pic: "👋", color: "--violet",
    name: { en: "Greetings", hi: "अभिवादन", mr: "अभिवादन" },
    tip: {
      en: "Smile and make eye contact. In ISL your face is part of the sign.",
      hi: "मुस्कुराएँ और आँख मिलाएँ। ISL में चेहरा भी संकेत का हिस्सा है।",
      mr: "हसा आणि नजर मिळवा. ISL मध्ये चेहराही संकेताचा भाग असतो."
    },
    signs: [
      ["👋", "hello", "नमस्ते", "नमस्कार"], ["🙋", "bye", "टाटा", "टाटा"], ["🙏", "thank you", "धन्यवाद", "धन्यवाद"],
      ["🤲", "please", "कृपया", "कृपया"], ["😔", "sorry", "माफ़ करना", "माफ करा"], ["👍", "yes", "हाँ", "हो"],
      ["🙅", "no", "नहीं", "नाही"], ["🌅", "good morning", "सुप्रभात", "सुप्रभात"], ["🌙", "good night", "शुभ रात्रि", "शुभ रात्री"],
      ["🙂", "how are you?", "कैसे हो?", "कसं काय?"], ["⭐", "good", "अच्छा", "छान"], ["✋", "wait", "रुको", "थांब"]
    ].map(([pic, en, hi, mr]) => ({ file: en.replace(/\?/g, "").trim().replace(/\s+/g, "-"), pic, word: { en, hi, mr } }))
  }
];
// Signs a family uses every day come first; letters come last.
window.TOPICS.sort((a, b) => ["family", "greetings", "numbers", "alphabet"].indexOf(a.id) - ["family", "greetings", "numbers", "alphabet"].indexOf(b.id));
window.TOPICS.forEach(t => t.signs.forEach((s, i) => { s.i = i; s.key = t.id + ":" + s.file; }));
