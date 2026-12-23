# Contributing to Acerta no Preço!

Thanks for wanting to help! This is a volunteer project, made for a parish youth group and looked after in spare time.
Everything here is written so you can find your way without waiting for an answer.

> 🇵🇹 **Em português:** há um resumo [no fim desta página](#em-português).

**Contents:** [Ways to help](#ways-to-help) · [Setup](#setup) · [Project map](#project-map) · [Making a change](#making-a-change) · [Checks](#checks) · [Pull requests](#pull-requests) · [Versions and releases](#versions-and-releases) · [Em português](#em-português)

## Ways to help

- **Ran it at your event?** Tell us how it went in an issue. Photos of the stage (with permission) are the best motivation there is.
- **Found a bug?** Open a [bug report](https://github.com/iWesper/acerta-no-preco/issues/new?template=bug.yml).
- **Have an idea?** Open a [feature request](https://github.com/iWesper/acerta-no-preco/issues/new?template=feature.yml) before writing code, so we can agree on the shape first. Small fixes (typos, obvious bugs) can go straight to a pull request.
- **Want your own version?** You don't need permission. Fork it and make it yours: that's what the [MIT License](LICENSE) is for. A credit back is appreciated, not required.

Replies may take a few days. Not every idea will be merged, and that's not a judgement of the idea: the game has to stay simple enough to run on a Saturday night with no rehearsal.

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Setup

You need **Node.js 22** (see `.nvmrc`) and **pnpm** (the exact version is pinned in `package.json`; `corepack enable` picks it up).

```bash
git clone https://github.com/iWesper/acerta-no-preco.git
cd acerta-no-preco
pnpm install
pnpm dev          # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `pnpm dev` | Runs the game with hot reload. |
| `pnpm check` | Everything CI runs except the browser tests: lint, types, unit tests, asset guard, build. Run it before pushing. |
| `pnpm test` | Unit tests (Vitest). |
| `pnpm test:e2e` | Builds, then plays the game in a real browser (Playwright). The first time, run `pnpm exec playwright install chromium`. |
| `pnpm lint` / `pnpm typecheck` | ESLint / TypeScript on their own. |
| `pnpm build && pnpm preview` | The production build, served like it will be on stage. |

## Project map

| Path | What lives there |
| --- | --- |
| `src/game.ts` | The rules: rounds, bids, the wheel, the Montra Final. Pure functions, unit-tested in `game.test.ts`. |
| `src/rules.ts` | The ways to play (Clássico, Rápido, Miúdos) and how a preset and single rules combine. Unit-tested in `rules.test.ts`. |
| `src/settings.ts` | The settings a game uses: `src/config.ts`, with a setup saved in the browser on top. Everything read from storage is checked field by field. |
| `src/main.ts` | Rendering, input and the flow between screens. |
| `src/stage.ts`, `src/studio.ts` | The three.js stage: what is on show, when it is drawn, and getting the next prize ready ahead of time. The pedestal and its lights. |
| `src/models.ts`, `src/prints.ts` | The 3D prizes and the framed prize photo, and the pictures and textures printed on them. All drawn in code. |
| `src/shapes.ts`, `src/materials.ts`, `src/occlusion.ts` | What models are made with: parts that are melted into a few meshes, the studio light (one small shader, no environment map), and shade worked out once when a model is built. |
| `src/quality.ts` | Lowers the resolution of the 3D picture on a laptop that can't keep up. Unit-tested. |
| `src/wheel.ts` | The wheel. |
| `src/sfx.ts` | Sound cues: your own files if present, otherwise synthesised. |
| `src/confetti.ts` | Confetti. |
| `src/config.ts`, `src/presets/` | Event setup: prizes, prices, names. |
| `src/offline.ts` | Keeps the game in the browser for playing with no internet (a service worker from `vite-plugin-pwa`), and offers new versions on the title screen. Tested in `e2e/offline.spec.ts`. |
| `src/setup.ts` | Personalizar: the side panel that edits the setup. Each change is applied to the stage at once and stored as you go; a prize still missing its name or price is kept as a draft until it is finished. The stage beside it previews what is being edited. Tested in `e2e/setup.spec.ts`. |
| `src/i18n/` | Every word shown on screen, one file per language. `src/strings.ts` picks the game's language. See [`docs/translations.md`](docs/translations.md). |
| `public/local/` | Your own logo and sounds. Ignored by git. |
| `e2e/` | Browser tests (Playwright), including the offline and accessibility checks. |
| `scripts/` | Asset guard and release helpers. |

## Making a change

1. **Branch from `main`** with a short descriptive name: `fix/wheel-tie`, `feat/english-strings`, `docs/setup-windows`.
2. **Keep the stage in mind.** This runs projected in a hall, operated by one volunteer, often on an old laptop.
   - Text must read from the back of the room. Test at 1280×720 and on a phone held upright.
   - Everything works **from the keyboard alone**, and every key has an on-screen button too.
   - Anything that moves respects **`prefers-reduced-motion`**. Test it (Chrome DevTools → Rendering → Emulate CSS media feature).
   - Use semantic HTML: real `<button>`s, headings, labels, `aria-live` for things the screen announces.
   - Keep it light. A prize is drawn in a handful of draw calls and shares its shaders with all the others: build it from `part()` and `paint()`, and add a `print()` only for a surface that needs a picture.
   - No new network requests at runtime. No analytics, no CDNs, no external fonts: it must work offline and collect nothing.
3. **Text.** All on-screen text lives in `src/i18n/`, in every language. Never hard-code words in `main.ts`; a new line goes into all four files.
4. **Assets.** Every image, sound, font or 3D model you commit must be **yours or openly licensed**, and listed in [ASSETS.md](ASSETS.md) with its source and licence. CI fails otherwise.
   **Never commit** TV logos, show music, brand names, product photos or anything you found on the web. Those belong in `public/local/`, which git ignores.
5. **Tests.** Game rules get unit tests next to the code (`*.test.ts`). A change to what happens on screen gets an end-to-end test in `e2e/` when it's practical.
6. **Changelog.** If someone running the game would notice your change, add one line under `## [Unreleased]` in [CHANGELOG.md](CHANGELOG.md), in the right group (`Added`, `Changed`, `Fixed`, `Removed`). Write it for an organiser, not a developer: *"The wheel now breaks ties with an extra spin"*, not *"refactor spin()"*.

### Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/) when you can: `feat: …`, `fix: …`, `docs: …`, `test: …`, `chore: …`.
It isn't enforced, because pull requests are squash-merged and the **PR title** becomes the commit on `main`. So it's the PR title that matters.

## Checks

Every pull request runs [CI](.github/workflows/ci.yml). Nothing is merged unless all of it is green:

| Check | Why it's there |
| --- | --- |
| Install with `--frozen-lockfile` | The lockfile matches `package.json`, so everyone gets the same dependencies. |
| Lint, type-check | Catches mistakes before anyone plays. |
| Unit tests | The game rules stay right (who wins, ties, undo, saved games). |
| Asset guard | No image, sound or font slips in without a known source and licence. This is what keeps the repo safe to share. |
| Build | The production build works. |
| End-to-end tests | A real browser plays the game on desktop, with reduced motion and on a phone, and fails on any console error. |
| Accessibility | [axe-core](https://github.com/dequelabs/axe-core) checks every setup step, the title screen, a round, the wheel, the Montra Final and the end screen against WCAG 2.2 AA (`e2e/a11y.spec.ts`). It doesn't replace trying it with a keyboard and a screen reader. |

If the end-to-end job fails, open the run, download the **playwright-report** artifact and open `index.html`: it has a trace, screenshot and video of what went wrong.
Vercel also deploys a **preview** of every pull request, so you can try the change on a phone before it's merged.

## Pull requests

- One change per pull request. Small PRs get reviewed sooner.
- Fill in the template: what changed, why, and how you tested it. Screenshots or a short video for anything visual.
- Link the issue it closes (`Closes #12`).
- Be patient and kind. Reviews happen in spare time.

## Versions and releases

### What the version number means

Releases follow [Semantic Versioning](https://semver.org): **MAJOR.MINOR.PATCH**. For this game it means:

| Bump | When | Example |
| --- | --- | --- |
| **MAJOR** (2.0.0) | Someone's existing setup needs changes after updating | a field in `src/config.ts` renamed or removed, a sound cue renamed so files in `public/local/sfx/` stop working, or a saved game that can no longer be resumed |
| **MINOR** (1.1.0) | Something new, and existing setups keep working untouched | a new round type, a new 3D prize model, a new option in `config.ts`, a translation |
| **PATCH** (1.0.1) | Fixes and polish, nothing new to learn | a bug fix, a clearer word, faster loading, dependency updates |

The version is shown on the title screen, so an organiser can always tell which one they're running.

### Where versions live

- **`CHANGELOG.md`** lists what changed in each version, in plain language ([Keep a Changelog](https://keepachangelog.com) format).
- **Git tags** (`v1.2.0`) and **[GitHub Releases](https://github.com/iWesper/acerta-no-preco/releases)** mark each version. Download a release if you want a fixed version for your event.
- **`main`** is always the latest, and it's what the [live site](https://acerta-no-preco.vercel.app/) runs. It deploys on every merge, so `main` must always be playable.

### Making a release (maintainers)

Two steps: a pull request, then a button.

**1. Prepare it in a pull request**

```bash
git switch main && git pull
git switch -c release/v1.2.0
pnpm release:prepare 1.2.0
git commit -am "chore(release): v1.2.0"
git push -u origin release/v1.2.0
```

`release:prepare` checks that the version is newer than the last one, sets it in `package.json`, and moves everything under *Unreleased* in the changelog into a dated `1.2.0` section.
Read the notes in the PR: they're what organisers will see. Merge once CI is green.

**2. Press the Release button**

On GitHub: **Actions → Release → Run workflow**, with *Use workflow from* set to `main`.

The [release workflow](.github/workflows/release.yml) then:
1. refuses to run from any branch other than `main`;
2. runs the full CI again on exactly that commit;
3. checks that `package.json` and `CHANGELOG.md` agree on the version, and that it hasn't been released yet;
4. creates the tag `v1.2.0` and a GitHub Release whose notes are that version's changelog section.

If any step fails, nothing is tagged or published. Fix it in a PR and press the button again.

---

## Em português

Obrigado por quereres ajudar! É um projeto voluntário, mantido nos tempos livres.

- **Usaste no teu evento?** Conta-nos como correu num *issue*.
- **Encontraste um erro?** Abre um [relatório de erro](https://github.com/iWesper/acerta-no-preco/issues/new?template=bug.yml).
- **Tens uma ideia?** Abre um [pedido de funcionalidade](https://github.com/iWesper/acerta-no-preco/issues/new?template=feature.yml) antes de escrever código.
- **Queres a tua versão?** Faz um *fork* e muda o que quiseres. A licença MIT permite-o.

**Para programar:** Node.js 22 e pnpm. `pnpm install`, `pnpm dev` para jogar, `pnpm check` antes de enviar.

**Regras de ouro:**
- tem de se ler ao fundo do salão e funcionar só com o teclado;
- respeita `prefers-reduced-motion`;
- **nunca** coloques logótipos de TV, músicas de programas ou fotografias de marcas no repositório: isso vai para `public/local/`;
- cada imagem, som ou letra nova entra no [ASSETS.md](ASSETS.md) com a origem e a licença;
- se a alteração se nota em palco, acrescenta uma linha em *Unreleased* no [CHANGELOG.md](CHANGELOG.md).

**Versões:** MAJOR quando quem já usa tem de mudar a sua configuração, MINOR quando há algo novo e tudo continua a funcionar, PATCH para correções. A versão aparece no ecrã inicial.

Ao participar, aceitas o [Código de Conduta](CODE_OF_CONDUCT.md).
