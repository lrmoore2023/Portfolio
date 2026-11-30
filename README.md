# Liam Moore — Portfolio

Single-page portfolio (creative technology and AI research). Vite + GSAP (ScrollTrigger, Flip) + Three.js + Lenis, PP Neue Montreal self-hosted.

## Develop

```sh
npm install
npm run dev      # local dev server
npm run build    # production build → dist/
npm run preview  # serve the production build locally
```

Deploy by pointing any static host (Netlify, Vercel, GitHub Pages) at `dist/` — `base: './'` is set, so it works from subpaths too.

## Replacing the placeholders

- **Projects** — in `index.html`, each `<li class="project">` carries `data-title/category/year/role/stack/description` (used by the fullscreen overlay) plus visible meta text. Swap each `.cover`'s placeholder div content for a real `<img>`.
- **About** — bio paragraphs and the portrait block are marked with `PLACEHOLDER` comments.
- **Contact** — wired to lrmoore2023@gmail.com and the real LinkedIn profile.
- **Resume** — edit `resume/resume.html`, then run `node scripts/build-resume.mjs` to regenerate `public/resume.pdf`.

## Where things live

| File | Responsibility |
| --- | --- |
| `src/styles/main.css` | design tokens, light/dark themes, all layout |
| `src/js/smooth-scroll.js` | Lenis ↔ ScrollTrigger sync, anchor scrolling |
| `src/js/hero-scene.js` | Three.js point-field behind the hero type |
| `src/js/theme.js` | scroll-driven light/dark inversion (`data-theme` per section) |
| `src/js/reveals.js` | hero intro timeline, scroll reveals, rules, parallax |
| `src/js/wayfinder.js` | fixed section indicator + scroll-progress line |
| `src/js/projects.js` | expand-in-place project overlay (GSAP Flip) |
| `src/js/nav.js` | hide-on-scroll-down navbar |
| `src/js/cursor.js` | custom cursor dot (fine pointers only) |

All motion respects `prefers-reduced-motion`.

## Research case studies

Three cases (`case-resize`, `case-artist-lora`, `case-minimax`) are authored as `<template>` blocks in `index.html` like the others, styled in `src/styles/cases.css`, and driven by `src/js/case-resize.js`, `case-audio.js` and `case-minimax.js`.

Their media is generated from raw working folders that live outside this repo:

```sh
node scripts/build-case-assets.mjs        # WebP renders + 30 s AAC excerpts + audio manifest (RAW_ROOT defaults to ..)
node scripts/capture-covers.mjs           # cover loops from the ?cover=<name> dev harness (needs `npm run dev`)
node scripts/verify-cases.mjs --demo      # screenshot sweep into scripts/shots/
```

To add or swap an audio example, edit the `SETS` list in `scripts/build-case-assets.mjs` and re-run it with `audio`; the players are built from `public/projects/artist-lora/manifest.json`.

## Password gate

The deployed site sits behind `worker/index.js`. Visitors without the access
cookie get the landing page (`gate.html`, `src/gate.js`, `src/styles/gate.css`)
and can reach only that page's bundles, the fonts, `og.png`, `robots.txt` and
`resume.pdf`. The case studies (`index.html`, `/projects/*`, `/about/*`) are
served only after the password is entered; access lasts 30 days per browser.

- The repo stores only the SHA-256 of the password (`PASSWORD_SHA256` in the
  worker). To change it, replace that hash, or set a `SITE_PASSWORD` secret
  with `npx wrangler secret put SITE_PASSWORD` (the secret wins).
- `npm run dev` serves the site without the gate; open `/gate.html` there to
  work on the landing page. To run the real gate locally: `npm run build`,
  then `npx wrangler dev`.
- `/__lock` signs the current browser out.
