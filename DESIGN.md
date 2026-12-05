# DESIGN.md: Shipstory

## Direction
Design Read: landing + generated story for developers sharing their repo's year; warm, playful, poster-like.
  MODE      → Persuade (landing, docs/index.html); Experience (the generated story)
  PALETTE   → split-complementary warm set: ink #201a14 stage, paper #fbf1dc, tomato #d9472b, saffron #f2a516 (landing's only action colour), pine #174d3c, cobalt #2a3fc4 (slides only)
  TYPE      → Bricolage Grotesque 400-800 (display + story) / Instrument Sans (landing body) / JetBrains Mono (commands only)
  LAYOUT    → "stage": dark page, hero text left, a live phone-sized story right; sections alternate full-width slide strip, stacked text, option table
  MOTION    → springy but rare: the story's own slide transitions; landing static except copy-button feedback
  IMAGERY   → real output only: captured slides of honojs/hono 2025, the real share card
  SIGNATURE → a real, tappable Shipstory running inside the first screen
Dials: VARIANCE 7 / MOTION 3 / DENSITY 4. Shape: buttons 10px, story frame 22px, code 12px.

## Lint waivers
- impeccable `overused-font` on Instrument Sans: it is the body face only, never display (anti-slop item 5 allows it as body).
- impeccable `cramped-padding` on full-bleed sections and `flat-type-hierarchy`: static-analysis false positives (inset comes from `.wrap`, sizes from `clamp()`); checked in screenshots at 1440, 768 and 390px.
- impeccable `em-dash-overuse`: counts CLI flags such as `--fail-above`; visible copy has no em or en dashes.
