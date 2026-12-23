# Changelog

Everything that changes in Acerta no Preço!, written for the people who run it.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html): see [what each number means](CONTRIBUTING.md#what-the-version-number-means).

## [Unreleased]

### Added

- A link to the game shared in a message or on social media shows a preview, with a picture of the game.
- <kbd>N</kbd> starts a new game (press it twice) and <kbd>F</kbd> goes full screen, during the game too. The corner buttons can also be reached with <kbd>Tab</kbd>, even while a name or a bid is being typed.
- Screen readers now hear what happens on stage: the prize, each bid, the price, the winner and the wheel.

### Changed

- The game now lives at **[acerta.luiscosta.dev](https://acerta.luiscosta.dev/)**. A setup saved in the browser stays with the address it was made on: to bring one across, use **Guardar num ficheiro** on the old address and **Abrir um ficheiro** on the new one.
- The name in the credit line links to the site of the person who made the game, in a new tab, so the game keeps running.
- **Every prize looks better.** The platter is hand-painted and faces the audience, the present has printed paper and a proper bow, the hamper is woven and lined, the game stand has real covers and controllers, and the bottle has a back label. Prizes cast a soft shadow, the pedestal has its own lights, and a band of light crosses the prize when it appears and when its price is revealed.
- **The wheel** has marquee bulbs that run while it spins, raised numbers, and the number it lands on lights up. It stays inside the picture all the way round.
- **Smoother on old laptops.** The curtain opens without a hitch, the title screen shows up sooner, the wheel uses no power while it waits, and if a laptop still can't keep up, the 3D picture gets a little less sharp instead of jerky.
- Confetti turns over as it falls and is sharp on high-resolution screens.

### Fixed

- The corner buttons no longer sit on top of the first contestant.
- The version line no longer runs into the credit on the title screen.
- The wheel shows a dash instead of a 0 before the first spin lands.
- With reduced motion there is no confetti, and the wheel appears without rising into place.

## [1.1.0] - 2026-12-11

### Added

- **Ways to play**, with `preset` in `src/config.ts`: **Clássico** (the full show, as before), **Rápido** (no wheel: the two round winners who came closest to their price play the Montra Final) and **Miúdos** (the closest bid wins even if over, and every prize is a normal round). `bidRule`, `wheel` and `final` change one rule at a time.
- **Prize photos**: `photo` on a prize shows a photo of the real thing in a gold frame on the pedestal. If it can't be loaded, the prize's model shows instead.
- **Two new prize models** that suit most prizes: `'basket'`, a hamper full of good things, and `'envelope'`, a voucher envelope with a wax seal.
- **Four languages**: Português (Portugal), English, Português (Brasil) and Español, the last two in beta. The game follows the browser's language, and `language` in `src/config.ts` fixes one. Prices are written the way each language writes them (`12,49 €`, `€12.49`).
- **Personalizar.** Next to **Começar** on the title screen (or <kbd>P</kbd>), a panel beside the stage changes the event, the way to play and the prizes (name, real price, what stands on the pedestal, and a photo from the computer or phone). The stage is the preview: the title, the order of the show with its rough length, and each prize on its pedestal follow what is being edited. Changes are kept as you go; deleting a prize, **Repor o exemplo** and opening a file can be undone. Prices stay hidden unless asked for. A prize missing its name or price is kept, and **Começar** opens it before the show starts. **Testar som e imagem** checks the projector and speakers. On a first visit, a line under the buttons says the show is an example.
- **Setup files**: **Guardar num ficheiro** saves the whole setup, photos included, and **Abrir um ficheiro** opens it on another computer. Files from a newer version of the game say so instead of half-loading.
- A setup saved in the browser goes on top of `src/config.ts`.
- **Começar** goes full screen, so there is no key to remember on the night.
- **Plays with no internet.** After one visit online the whole game is kept in the browser, 3D, fonts and sounds included, and the title screen says when it's ready. It can be installed as an app. A new version is offered on the title screen (**Atualizar**, or <kbd>U</kbd>) and never replaces the running one by itself.

### Changed

- A game saved under other rules, or with a different number of prizes, starts fresh instead of resuming.
- With reduced motion, the prize appears without its pop and the turntable barely moves.
- The event's words and the prizes in `src/config.ts` are optional: left out, an example shows in the game's language. Setups that set them keep them.
- The on-screen text moved from `src/strings.ts` to `src/i18n/`, one file per language.
- The title screen shows up before the sounds have loaded, so it no longer waits on a slow laptop.

## [1.0.0] - 2026-12-10

### Added

- A price-guessing game show for the stage: three rounds where contestants bid on a prize, and the closest bid without going over wins it. If everyone goes over, they bid again.
- **The wheel**: each round's runner-up spins, up to twice, for a place in the final. Ties are broken with an extra spin.
- **Montra Final**: the two best on the wheel play for the last prize, and the best chooses to bid first or second.
- 3D prizes, a curtain reveal, a spotlight and confetti, all drawn in the browser.
- Sound cues, synthesised by default. Drop your own audio files in `public/local/sfx/` to replace any of them.
- Event setup in `src/config.ts` (event name, prizes, prices, who spins the wheel), with the first night's setup kept as a preset.
- Your own logo in `public/local/`, which git never commits.
- Every on-screen word in `src/strings.ts`, ready to reword or translate.
- Runs from the keyboard alone, with an on-screen button for every step. Undo goes back one step at a time.
- The game is saved in the browser, so a reload mid-show picks up where it stopped.
- A phone layout for when the screen is held upright.
- Respects reduced motion.
- A credit line on the title and end screens, which `showCredit` turns off.
- The version number on the title screen, and a favicon.

[Unreleased]: https://github.com/iWesper/acerta-no-preco/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/iWesper/acerta-no-preco/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/iWesper/acerta-no-preco/releases/tag/v1.0.0
