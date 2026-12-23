# Assets

Every image, sound, video, font file or 3D model committed to this repository is listed here, with where it came from and its licence.
CI checks this list (`pnpm check:assets`): a new file that isn't listed, a listed file that's gone, or anything committed under `public/local/` fails the build.

**Only add files you made yourself or that have an open licence that allows it.** TV logos, show music, brand names and product photos never go in the repository. Keep them in `public/local/`, which git ignores.

Fonts come from npm (`@fontsource/*`) under the SIL Open Font License and aren't committed, so they aren't listed.

| File | What it is | Source | Licence |
| --- | --- | --- | --- |
| `public/favicon.svg` | Browser tab icon: a gold price tag with a € on blue | Drawn in code for this project | MIT, same as the code |
| `public/favicon.ico` | Browser tab icon, 16/32/48 px | Rendered from `public/favicon.svg` | MIT, same as the code |
| `public/apple-touch-icon.png` | Home-screen icon, 180 px | Rendered from `public/favicon.svg` | MIT, same as the code |
| `public/pwa-192.png` | App icon, 192 px | Rendered from `public/favicon.svg` | MIT, same as the code |
| `public/pwa-512.png` | App icon, 512 px | Rendered from `public/favicon.svg` | MIT, same as the code |
| `public/pwa-maskable-512.png` | App icon for launchers that crop to a shape, 512 px | Rendered from `public/favicon.svg`, on a full blue background | MIT, same as the code |
| `public/og.jpg` | Preview image for links shared on social media and messaging apps, 1200 × 630 | Cropped from `docs/hero.jpg` | MIT, same as the code |
| `docs/hero.jpg` | README title image | Screenshot of the game, captured from the game itself | MIT, same as the code |
| `docs/gameplay.gif` | README animation of one round | Screen recording of the game itself | MIT, same as the code |
| `docs/screens/prize.jpg` | README screenshot: a prize presented | Screenshot of the game, captured from the game itself | MIT, same as the code |
| `docs/screens/reveal.jpg` | README screenshot: the price reveal | Screenshot of the game, captured from the game itself | MIT, same as the code |
| `docs/screens/wheel.jpg` | README screenshot: the wheel | Screenshot of the game, captured from the game itself | MIT, same as the code |
| `docs/screens/final.jpg` | README screenshot: the Montra Final | Screenshot of the game, captured from the game itself | MIT, same as the code |
| `docs/screens/end.jpg` | README screenshot: the end screen | Screenshot of the game, captured from the game itself | MIT, same as the code |
| `docs/screens/setup.jpg` | README screenshot: the setup screen | Screenshot of the game, captured from the game itself | MIT, same as the code |
| `docs/screens/phone.jpg` | README screenshot: the phone layout | Screenshot of the game, captured from the game itself | MIT, same as the code |
