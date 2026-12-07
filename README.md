# Concourse — stadium edition

A local, animation-first landing page for stadium workforce management. One scroll walks a whole match day around a live Three.js stadium, from the crew arriving at dawn to the last steward signing out under the floodlights. Real stadium footage follows, then crew passes you can throw around, and a ticket you tear off to get the field guide.

## Run locally

Use a Node version supported by Vite 8 (20.19+ or 22.12+).

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the printed local URL at `/stadiums` or `/`. There are no API keys, analytics or backend services, and every asset is served locally. The field guide is available as [standalone HTML](public/field-guide/index.html) and a [two-page PDF](public/field-guide/stadium-field-guide.pdf).

```sh
npm run build        # TypeScript, Vite, and static HTML for / and /stadiums/
npm run preview      # Serve the production build locally
npm run lint
npx playwright install chromium
npm test             # Builds and tests production on a separate loopback port
npm run audit:design # Hallmark against the running dev site; optional URL argument
```

## How it works

- **One scroll position drives the match day.** `src/venue/script.ts` maps progress through the pinned `#match-day` section to chapters, a match clock and story beats: crew in, gates, the crowd filling, floodlights, the wave, relief runs, the crowd leaving and lights out. The text, the clock, the CSS variables and the 3D engine all read that one value, and the DOM is written directly each frame, so React doesn't re-render while you scroll.
- **The stadium** (`src/venue/matchday.ts`): keyframed camera shots with a horizontal view offset, so the ground sits beside the copy. Light moves through dawn, day, dusk and night. The floodlights ignite bank by bank. A GPU crowd fills the seats, sits down with a bounce, does a wave and leaves. Particle streams walk from the plaza to the gates. Staff markers drop in, take breaks and get relieved, and 3D-anchored callouts follow them. Drag to orbit, with inertia; tap the ground to drop another steward with a bounce.
- **The footage** (`src/components/Footage.tsx`): the scroll scrubs the video playhead while the window opens to full-bleed and an orange wipe swaps the empty bowl for a full stand. Clips load only when the section is near.
- **The crews** (`src/lib/lanyard.ts`): Verlet ropes with heavy badges. Grab, fling and tap to read a crew's brief. On narrow screens the middle pass hangs lower. The simulation sleeps when it settles or goes off-screen.
- **The field guide ticket:** pull the stub, the paper resists, then tears, flies, bounces, and triggers the PDF download. Press Enter on the stub to do the same from the keyboard.
- **Smooth scroll:** Lenis drives the scroll from GSAP's ticker, and ScrollTrigger handles every scroll-linked piece.

### Fallbacks

- **Without JavaScript,** the prerendered HTML reads as a normal document: every chapter, the footage posters, the passes and the guide.
- **Without WebGL,** a rendered still of the stadium stays behind the story.
- **With reduced motion,** smooth scrolling, footage scrubbing and the rope physics are off. The camera holds one overview while the light, the crowd and the crew still change with the scroll, and text fades rather than moves.
- **If the 3D scene is slow to start,** the intro "turnstile count" gives up waiting after a few seconds, and an inline safety timer opens the page anyway.

## Editing

- **Content:** chapter copy and callouts are in `src/components/MatchStory.tsx`. Calls, crews and edition metadata are in `src/venues/stadiums.ts`.
- **Timing:** `src/venue/script.ts` sets when everything happens. Camera shots and lighting keyframes are at the top of `src/venue/matchday.ts`.
- **Styles:** `src/styles/story.css` (match day), `sections.css` (footage, ticket, lanyards) and `edition.css` (base, masthead, credentials, footer).

The regeneration scripts are optional:

```sh
FOOTAGE_CONTACT=you@example.com node scripts/fetch-footage.mjs  # Download, trim and encode the clips (needs ffmpeg)
node scripts/capture-story.mjs http://127.0.0.1:5173/stadiums/ 1440 900 0,0.25,0.5  # Screenshot story progress marks
npm run guide                        # After editing public/field-guide/index.html
node scripts/build-posters.mjs       # Photograph the model for the no-WebGL still
node scripts/build-pass-prints.mjs   # Print the Hairline figures used on the passes; run dev first
```

## Footage

Both clips come from Wikimedia Commons under CC BY 4.0 and are credited on the page, in `public/video/CREDITS.txt` and in `public/video/credits.json`. `fetch-footage.mjs` identifies itself with a contact address, as the Wikimedia User-Agent policy requires, trims each clip, removes the audio, and encodes desktop and mobile H.264 files with short keyframe intervals so scrubbing stays smooth.

To swap in other clips, look for CC0 or CC BY footage on [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Videos_of_stadiums), [Pexels](https://www.pexels.com/search/videos/stadium/) or [Pixabay](https://pixabay.com/videos/search/stadium/), then add each one to the `clips` list in the script.

## Design tools and attribution

- [Three.js](https://threejs.org), [Lenis](https://github.com/darkroomengineering/lenis) (MIT) and [GSAP](https://gsap.com) with ScrollTrigger (GSAP Standard "no charge" license) run the animation.
- [Hairline](https://github.com/lucasmarkes/hairline) by Lucas Marques supplies the figures printed on the crew passes.
- [Unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0) informed the hierarchy and copy pass. [Hallmark](https://github.com/nutlope/hallmark) by Together AI supplies the rendered design checks. Both are installed locally in `.agents/skills/`, with revisions pinned in `skills-lock.json`.
- [shadcn/ui](https://ui.shadcn.com/) supplies the local Radix button source, with registry configuration in `components.json`.

See [design credits](public/design-credits.txt) for licenses. Production builds also emit `third-party-licenses.md`.
