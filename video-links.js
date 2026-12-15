// Optional: a video link for any sign, used instead of the file in videos/.
// Keys are "<topic>:<file name>". A YouTube link may give the start and end of the sign in seconds:
//   "alphabet:a": "https://www.youtube.com/watch?v=XXXXXXXXXXX&t=12&end=16",
// Each linked sign also needs its line in video-checks.js.
//
// Sign clips: the ISL dictionary channel "Indian Sign Language RKMVU-CBE" (youtube.com/@isldictionary,
// indiansignlanguage.org), chosen by Ramnath S on 19 Nov 2026. This is Coimbatore / Tamil Nadu ISL;
// other regions sign some words differently. No dictionary video was found for uncle, aunt, hello, bye,
// please, yes, no, good morning, good night and how are you.
window.VIDEO_LINKS = {
  "alphabet:a": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=0&end=4",
  "alphabet:b": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=4&end=7",
  "alphabet:c": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=7&end=10",
  "alphabet:d": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=10&end=14",
  "alphabet:e": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=14&end=17",
  "alphabet:f": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=17&end=20",
  "alphabet:g": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=20&end=23",
  "alphabet:h": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=23&end=26",
  "alphabet:i": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=26&end=28",
  "alphabet:j": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=28&end=32",
  "alphabet:k": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=32&end=34",
  "alphabet:l": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=34&end=37",
  "alphabet:m": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=37&end=40",
  "alphabet:n": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=40&end=43",
  "alphabet:o": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=43&end=47",
  "alphabet:p": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=46&end=50",
  "alphabet:q": "videos/alphabet/q.mp4", // cartoon traced from a real signer (see video-checks.js)
  "alphabet:r": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=52&end=56",
  "alphabet:s": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=56&end=59",
  "alphabet:t": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=59&end=62",
  "alphabet:u": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=62&end=65",
  "alphabet:v": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=65&end=68",
  "alphabet:w": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=68&end=71",
  "alphabet:x": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=71&end=74",
  "alphabet:y": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=74&end=77",
  "alphabet:z": "https://www.youtube.com/watch?v=VlqddxqAYQo&t=77&end=81",
  "numbers:1": "https://www.youtube.com/watch?v=ZXqhw1b6_DY&t=0&end=4",
  "numbers:2": "https://www.youtube.com/watch?v=ZXqhw1b6_DY&t=4&end=7",
  "numbers:3": "https://www.youtube.com/watch?v=ZXqhw1b6_DY&t=7&end=11",
  "numbers:4": "https://www.youtube.com/watch?v=ZXqhw1b6_DY&t=11&end=14",
  "numbers:5": "https://www.youtube.com/watch?v=ZXqhw1b6_DY&t=14&end=18",
  "numbers:6": "https://www.youtube.com/watch?v=ZXqhw1b6_DY&t=18&end=21",
  "numbers:7": "https://www.youtube.com/watch?v=ZXqhw1b6_DY&t=21&end=24",
  "numbers:8": "https://www.youtube.com/watch?v=ZXqhw1b6_DY&t=24&end=28",
  "numbers:9": "https://www.youtube.com/watch?v=ZXqhw1b6_DY&t=28&end=31",
  "numbers:10": "https://www.youtube.com/watch?v=ZXqhw1b6_DY&t=31&end=40",
  "family:mother": "https://www.youtube.com/watch?v=YwR00ZeFcQY&t=0&end=3",
  "family:father": "https://www.youtube.com/watch?v=Gm2HCSz7Jqg&t=0&end=3",
  "family:baby": "https://www.youtube.com/watch?v=DPQ-TcGykDw&t=0&end=4",
  "family:brother": "https://www.youtube.com/watch?v=rOcFkQzLhLQ&t=0&end=5",
  "family:sister": "https://www.youtube.com/watch?v=q4UZa51yFUA&t=0&end=5",
  "family:grandmother": "https://www.youtube.com/watch?v=vFgAnpNlRF0&t=0&end=4",
  "family:grandfather": "https://www.youtube.com/watch?v=Fep0HNXm84k&t=0&end=4",
  "family:family": "https://www.youtube.com/watch?v=7swvJrXBA3I&t=1&end=4",
  "family:friend": "https://www.youtube.com/watch?v=HiKegjOx1kw&t=1&end=5",
  "family:love": "https://www.youtube.com/watch?v=LZreqlssnWQ&t=0&end=3",
  "greetings:thank-you": "https://www.youtube.com/watch?v=W_qFjH-GKzA&t=0&end=3",
  "greetings:sorry": "https://www.youtube.com/watch?v=v7LOMsrEiVI&t=1&end=3",
  "greetings:good": "https://www.youtube.com/watch?v=DG2hfDpWdMQ&t=0&end=2",
  "greetings:wait": "https://www.youtube.com/watch?v=5WjkSj17yjE&t=0&end=2",
};

// One lesson video per topic, shown at the top of the topic page as "Watch the full lesson".
// It loads from YouTube only when someone opens it. Pragya Gupta's "Indian Sign Language 101" lessons
// (Delhi ISL), chosen by Ramnath S on 19 Nov 2026. A few signs differ from the dictionary clips (E, 6).
window.TOPIC_VIDEOS = {
  "alphabet": "https://www.youtube.com/watch?v=qcdivQfA41Y",
  "numbers": "https://www.youtube.com/watch?v=vnH2BmcSRMA"
};
