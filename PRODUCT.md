# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Young deaf children in India and their hearing families (parents, grandparents, siblings), learning Indian Sign Language (ISL) together. Most arrive on low-end Android phones, often on slow networks. They read English, Hindi or Marathi; many parents are not confident readers of English.

## Product Purpose
Haath Se Haath ("hand in hand") is a free, family-first ISL course. A parent and child open a topic, watch each sign, sign it together, and earn stars. Success is a family signing a few words together every day, not finishing a course alone.

## Positioning
Family-first and multilingual: it is built for a parent and child to learn side by side, in the family's own language, with an on-device camera that checks signing and gives hints without any video leaving the phone.

## Operating Context
Used at home, at eye level, child and grown-up together, often in short sessions. Flow: language page, home with today's three signs and 4 topics, topic grid, sign sheet (video or picture, Again / Slow / Mirror, camera practice, "I did it!" star, previous / next), and the "Sign it!" game (5 random signs, Show me / Got it / Skip, score).

## Capabilities and Constraints
- Static site: plain HTML, CSS, vanilla JS, no build, no npm. Hosted on Vercel; every push to main goes live.
- 4 topics, 60 signs: family (12), greetings (12), numbers (10), alphabet (26). 10 have no video yet and say "Coming soon". Every visible word exists in en, hi and mr.
- Camera practice runs MediaPipe self-hosted on the device; nothing is saved or sent. Must stay that way.
- Settings: light/dark/auto, high contrast, text size, colour, less motion. Saved in localStorage (`hsh-` keys must never be renamed).
- Firebase sign-in exists but is switched off; the site runs in guest mode.

## Brand Commitments
- Name: Haath Se Haath / हाथ से हाथ. Language stays simple, friendly and short.
- Only videos and pictures approved by a fluent ISL signer are shown; never AI-generated sign videos.
  Today (31 Dec 2026) no video has had that check yet: the 50 clips are reference videos from the ISL dictionary channel,
  and every one is labelled "not checked yet" until a signer approves it. The AI video for Q was removed.

## Evidence on Hand
Real content only: the 60 signs and their words, the ISL alphabet chart (assets/signs/alphabet), drawn sign pictures, YouTube clips from the ISL dictionary channel (Indian Sign Language RKMVU-CBE). No testimonials, user numbers or partner claims exist; never invent them.

## Product Principles
- A wrong sign taught to a child is worse than no sign.
- Learning comes first: nothing may slow, block or distract from watching and copying a sign.
- Works on a cheap phone on a slow network.
- Privacy by default: the camera never sends anything anywhere.
- Every language is a first-class language.

## Accessibility & Inclusion
Deaf children and adults: nothing may depend on sound. Big tap targets, visible focus, colour never the only signal, reduced motion respected, high contrast and large text options kept.
