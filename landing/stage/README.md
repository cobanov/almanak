# The landing page animation

One scene: the hand drags the timeline from this month back to the first post.
`npx vite --config vite.landing.config.ts` serves it alone; `npm run build`
writes it to `dist/stage/`.

- `hero.tsx`, `hero.css`: the scene. Every figure on screen follows `at`, the
  playhead's place in months.
- `kit/`: the parts of the Stageshow kit it uses (MIT, see `kit/LICENSE`),
  copied unchanged. Fix things in the scene, not here.

Two designs: 1180 × 560, and 358 × 508 below a 720px column. With reduced
motion it shows the last frame, March 2019, and stays still.
