<div align="center">

<img src="docs/hero.jpg" alt="Acerta no Preço! title screen: big gold and white lettering on a blue stage framed by marquee lights" width="100%">

# Acerta no Preço!

**A price-guessing game show for your community's stage.**<br>
Project it, call people up from the crowd, and let them guess what the prizes cost.

<sub>*Um concurso de adivinhar preços para o palco da tua comunidade.*</sub>

<br>

[![Play now](https://img.shields.io/badge/%E2%96%B6%20%20Play%20now-acerta--no--preco.vercel.app-ffdd00?style=for-the-badge&labelColor=0b2a8c)](https://acerta-no-preco.vercel.app/)

[![CI](https://github.com/iWesper/acerta-no-preco/actions/workflows/ci.yml/badge.svg)](https://github.com/iWesper/acerta-no-preco/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/iWesper/acerta-no-preco?label=release&color=2463ff)](https://github.com/iWesper/acerta-no-preco/releases)
[![MIT License](https://img.shields.io/badge/license-MIT-2463ff)](LICENSE)

[Run it at your event](#run-it-at-your-event) · [How a game runs](#how-a-game-runs) · [Make it yours](#make-it-yours) · [FAQ](#faq) · [🇵🇹 Como usar](#como-usar)

</div>

---

<div align="center">

<img src="docs/gameplay.gif" alt="One round: the curtain opens on a hot-air balloon prize, three contestants bid, the price is revealed and the closest bid wins with confetti" width="720">

<sub>One round, start to finish: the curtain, three bids, the reveal.</sub>

</div>

## Why it exists

Acerta no Preço! was made for the Magusto of **RH+ · Rumo ao Horizonte Positivo**, the youth group of Capela de São José, in 2026. It filled the hall, so it's shared here for any parish, youth group, school or community that wants a game night people talk about afterwards.

> Inspired by classic TV price-guessing shows. Not affiliated with, or endorsed by, any TV show or broadcaster.

<table>
<tr>
<td width="33%" valign="top">

### 🎤 Made for the stage
Big type that reads from the back of the hall, a curtain reveal, a spotlight, 3D prizes and confetti.

</td>
<td width="33%" valign="top">

### ⌨️ One person runs it
Every step has a gold button that says what happens next, and the keyboard does the same. Undo is always one key away.

</td>
<td width="33%" valign="top">

### 🎁 Your prizes, your night
A short setup in the browser: your event, your way to play, your prizes with their real prices and photos. Save it to a file to take it to another laptop.

</td>
</tr>
<tr>
<td valign="top">

### 💾 Survives a reload
The game saves itself in the browser. Close the tab by accident and it picks up where it stopped.

</td>
<td valign="top">

### 📱 Works on a phone
Held upright, the layout rearranges for touch. Handy for rehearsing on the bus.

</td>
<td valign="top">

### 🔒 Collects nothing
No accounts, no analytics, no requests to anyone. Names and bids stay in that browser.

</td>
</tr>
</table>

## How a game runs

There's one round per prize. The last prize is the **Montra Final** (the final showcase).

<table>
<tr>
<td width="50%"><img src="docs/screens/prize.jpg" alt="The first prize, a hot-air balloon, on a turntable, with three empty contestant podiums"></td>
<td width="50%"><img src="docs/screens/reveal.jpg" alt="The price is revealed: 12,49 €. Ana wins with 10,24 €, Rui goes to the wheel, Marta went over"></td>
</tr>
<tr>
<td><b>1. Rounds.</b> Three contestants come down. Type their names, present the prize, take each bid.</td>
<td>The closest bid <b>without going over</b> wins and sits out the rest of the game. If everyone goes over, the price stays secret and they bid again.</td>
</tr>
<tr>
<td><img src="docs/screens/wheel.jpg" alt="The wheel: Inês has spun 5 and chooses whether to spin again; the scoreboard lists the other contestants"></td>
<td><img src="docs/screens/final.jpg" alt="Montra Final: a bottle of wine from a made-up winery, and the best of the wheel choosing to bid first or second"></td>
</tr>
<tr>
<td><b>2. The wheel.</b> Each round's runner-up spins, up to twice. The closest to 100 without going over wins. Ties get an extra spin.</td>
<td><b>3. Montra Final.</b> The two best on the wheel play for the last prize. The best of the wheel chooses to bid first or second.</td>
</tr>
</table>

Nobody wins twice, and the end screen lists every winner with their prize. `wheelEntrants` in [`src/config.ts`](src/config.ts) changes who spins: `'runnerUp'`, `'losers'` (everyone who didn't win) or `'everyone'`.

### Ways to play

A full show with the wheel takes a while. Pick a shorter one with `preset` in [`src/config.ts`](src/config.ts):

| Preset | Who wins a round | The wheel | Montra Final |
| --- | --- | --- | --- |
| `'classico'` (default) | Closest **without going over** | ✅ | ✅ the two best on the wheel |
| `'rapido'` | Closest **without going over** | — | ✅ the two round winners who came closest to their price |
| `'miudos'` | Closest, **even if over**, so there's always a winner | — | — every prize is a normal round |

"Closest to their price" counts as a share of the price, so a 1 € miss on a 10 € prize counts the same as a 10 € miss on a 100 € one. Any single rule can still be changed on its own with `bidRule` (`'under'` or `'closest'`), `wheel` and `final`.

### Controls

| Key | What it does |
| --- | --- |
| <kbd>Enter</kbd> | The gold button: confirm a name or bid, continue, keep a wheel score |
| <kbd>Space</kbd> | Spin the wheel. The strength is wherever the bar is when you press. |
| <kbd>1</kbd> / <kbd>2</kbd> | Montra Final: bid first or second |
| <kbd>Ctrl</kbd>+<kbd>Z</kbd> | Undo the last step |
| <kbd>P</kbd> | On the title screen: open the setup |
| <kbd>N</kbd> | New game (press it twice) |
| <kbd>F</kbd> | Full screen |

**Undo**, **New game** (it asks for a second click) and **Full screen** sit in the bottom-left corner; while a name or a bid is being typed, <kbd>Tab</kbd> reaches them. Anything that moves respects reduced motion.

## Run it at your event

Pick whichever fits. None of them costs anything.

<details open>
<summary><b>A. Just play it</b> — nothing to install</summary>

<br>

Open **[acerta-no-preco.vercel.app](https://acerta-no-preco.vercel.app/)** on the laptop connected to the projector, and press any key to wake the sound. **Começar** goes full screen by itself.

It opens with an example show, ready to play. **Personalizar**, next to **Começar**, opens a panel beside the stage: the event, the way to play and the prizes, with photos if you like, and the stage shows each change as you make it. Everything is kept in that browser as you go, and deleting something can be undone. **Guardar num ficheiro** saves the whole setup, photos included, so the laptop on stage can open it. The prices are the secret of the show, so prepare them away from the projector; the panel keeps them hidden until you ask to see one.

<img src="docs/screens/setup.jpg" alt="Personalizar: a panel on the left edits a prize named Balão de Natal, with its price hidden and a choice of photo or model for the pedestal, while the stage on the right shows that prize on its pedestal" width="100%">

Open it once with internet and it keeps working without: the title screen says **Pronto para jogar sem internet** when it's ready. You can also install it as an app from the browser's menu.

Need a permanent link with your prizes built in, or your own logo and sounds? Use B or C.

</details>

<details>
<summary><b>B. Your own copy online</b> — no install, about 10 minutes</summary>

<br>

1. Make a free [GitHub](https://github.com) account and press **Fork** at the top of this page.
2. In your fork, open [`src/config.ts`](src/config.ts), press the ✏️ pencil, and change the event name and the prizes. **Commit changes**.
3. Make a free [Vercel](https://vercel.com) account, choose **Add New → Project**, and import your fork. Leave every setting as it is and press **Deploy**.

You get your own link. Every time you edit `config.ts` on GitHub, the site updates by itself.

</details>

<details>
<summary><b>C. On your laptop</b> — for your own logo and sounds</summary>

<br>

Install [Node.js 22](https://nodejs.org) and [pnpm](https://pnpm.io/installation), then:

```bash
git clone https://github.com/iWesper/acerta-no-preco.git
cd acerta-no-preco
pnpm install
pnpm build && pnpm preview   # the version you put on stage
```

Open the address it prints. `pnpm dev` is the same with live reload, for while you set things up. Want a fixed version for your event? Download it from [Releases](https://github.com/iWesper/acerta-no-preco/releases).

</details>

## Make it yours

| What | Where |
| --- | --- |
| Event name, prizes, prices, way to play, who spins the wheel | **Personalizar** on the title screen, no code needed. For a copy that always starts with your show: [`src/config.ts`](src/config.ts) |
| Your logo and sounds, kept out of git | [`public/local/`](public/local/README.md) |
| The language, and every word on screen | `language` in [`src/config.ts`](src/config.ts); the words are in [`src/i18n/`](src/i18n/), one file per language |
| Sound cues and their file names | [`public/sfx/README.md`](public/sfx/README.md) |
| What stands on the pedestal | `model` on each prize in [`src/config.ts`](src/config.ts): `'gift'` (a wrapped box), `'basket'` (a hamper), `'envelope'` (a voucher or money) or `'wine'` (a bottle) suit most prizes. Or add `photo: 'local/prizes/bike.jpg'` to show a photo of the real prize in a frame. |
| The credit line at the foot of the screen | `showCredit` in [`src/config.ts`](src/config.ts). It'd be lovely if you kept it, but it's your stage. |

[`src/presets/magusto-2026.ts`](src/presets/magusto-2026.ts) is the setup from the game's first night, as a real-world example.

## FAQ

<details>
<summary><b>Can I use the music and logo from the TV show?</b></summary>

<br>

Not in this repository, and not on a public website: they belong to their owners. If you have the right to use something at your event, put it in [`public/local/`](public/local/README.md) on your own laptop (option C). Git never commits that folder, so it stays with you.

</details>

<details>
<summary><b>Does it need internet?</b></summary>

<br>

Only the first time. Open the game once with a connection, wait for **Pronto para jogar sem internet** at the foot of the title screen, and from then on it loads and plays with no internet at all, reloads included. Do it on the laptop that goes on stage, in the browser you'll use there. A new version is offered on the title screen and only installs when you click **Atualizar**, never in the middle of a show.

</details>

<details>
<summary><b>What kind of laptop do I need?</b></summary>

<br>

Any laptop that runs a current Chrome, Edge or Firefox. Rehearse once on the laptop and projector you'll use, at the resolution you'll use.

</details>

<details>
<summary><b>Which languages does it speak?</b></summary>

<br>

Português (Portugal), English, Português (Brasil) and Español. It follows the browser's language, and `language` in [`src/config.ts`](src/config.ts) fixes one. The Brazilian Portuguese and Spanish are in beta until a native speaker has checked them. [`docs/translations.md`](docs/translations.md) has the words used in each and how to add another language. Prices are always in euros.

</details>

<details>
<summary><b>Which version am I running?</b></summary>

<br>

It's in the bottom-right corner of the title screen. [CHANGELOG.md](CHANGELOG.md) says what changed in each one.

</details>

## Roadmap

- [x] **v1**: the full show, config file, own logo and sounds, saved games, phone layout
- [x] **1.1**: ways to play, prize photos, four languages, Personalizar with a live preview, offline play
- [ ] A complete sound set synthesised in code, so it sounds like a show with no audio files at all

Ideas are welcome in [issues](https://github.com/iWesper/acerta-no-preco/issues/new/choose), or by email to [hello@luiscosta.dev](mailto:hello@luiscosta.dev).

## Contributing

Bug reports, ideas and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md): it covers setup, how the checks work, and how versions and releases are made. Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

This is a volunteer project, so replies may take a few days.

## Credits

Created by **[Luís Costa](https://luiscosta.dev)** ([@iWesper](https://github.com/iWesper)), for **RH+ · Rumo ao Horizonte Positivo** and every community that wants to use it.

### Uma nota do Luís

Olá, sou o Luís e faço parte do grupo de jovens RH+, da Capela de S. José, em Gondomar. Criei esta e outras atividades para uso nas nossas pequenas festas da comunidade, e como tiveram bastante sucesso, decidi partilhá-las como projetos open source, de modo a permitir que sejam reutilizadas ou até completamente alteradas para servir os objetivos de cada comunidade.

> _"Let all that you do be done in love."_<br>
> — 1 Corinthians 16:14

🌿

Fonts: [Bungee](https://fonts.google.com/specimen/Bungee) and [Archivo](https://fonts.google.com/specimen/Archivo) (SIL Open Font License), bundled. 3D by [three.js](https://threejs.org). Every image and sound in the repository is listed in [ASSETS.md](ASSETS.md).

Released under the [MIT License](LICENSE).

---

## Como usar

**Acerta no Preço!** é um concurso de adivinhar preços para projetar num palco. Foi criado pelo **[Luís Costa](https://luiscosta.dev)** para o grupo de jovens **RH+ · Rumo ao Horizonte Positivo** (Capela de São José) e estreou no nosso Magusto. Está aqui para qualquer paróquia, grupo ou comunidade usar nas suas festas.

### Três formas de o usar

1. **Jogar já:** abre **[acerta-no-preco.vercel.app](https://acerta-no-preco.vercel.app/)**. Começa com um exemplo pronto a jogar. Em **Personalizar** mudas o evento, a forma de jogar e os prémios, com fotos se quiseres, e o palco mostra cada mudança. Carrega numa tecla para ligar o som; **Começar** põe o ecrã inteiro.
2. **A tua cópia online, sem instalar nada:** faz *Fork* deste repositório no GitHub, edita os prémios em [`src/config.ts`](src/config.ts) diretamente no site (o lápis ✏️) e importa o teu *fork* no [Vercel](https://vercel.com). Ficas com o teu próprio link, e cada alteração no GitHub atualiza o site.
3. **No teu computador:** instala o [Node.js 22](https://nodejs.org) e o [pnpm](https://pnpm.io), e na pasta do projeto corre `pnpm install` e `pnpm build && pnpm preview`. É a opção para usar o teu logótipo e os teus sons.

Sem internet no salão? Abre o jogo uma vez com internet, no computador e no browser que vais usar, e espera por **Pronto para jogar sem internet** no ecrã inicial. A partir daí funciona sem ligação.

### Preparar a tua festa

- **Sem mexer em código:** carrega em **Personalizar** no ecrã inicial. Fica guardado neste browser à medida que mudas, e o que apagares pode ser desfeito. **Guardar num ficheiro** leva tudo, fotos incluídas, para outro computador. Os preços são segredo: prepara longe do projetor.
- **Prémios, preços e nome da festa, no código:** em [`src/config.ts`](src/config.ts), para uma cópia que já arranca com a tua festa. Com Montra Final, o último prémio da lista é o dela.
- **Forma de jogar:** `preset` em [`src/config.ts`](src/config.ts). **Clássico** é o espetáculo completo, com a roda e a Montra Final. **Rápido** salta a roda: vão à final os dois vencedores que ficaram mais perto do preço. **Miúdos** dá o prémio a quem ficar mais perto, mesmo que passe, e não tem roda nem final.
- **O que aparece no pedestal:** `model` em cada prémio (`'gift'` caixa, `'basket'` cabaz, `'envelope'` vale, `'wine'` garrafa), ou `photo` com uma fotografia do prémio verdadeiro em `public/local/prizes/`.
- **Logótipo e sons próprios:** na pasta [`public/local/`](public/local/README.md). Ficam só no teu computador. Usa apenas ficheiros que tenhas direito a usar.
- **Língua:** o jogo segue a língua do browser (português, inglês, português do Brasil ou espanhol), ou fixa-a com `language` em [`src/config.ts`](src/config.ts). Os textos estão em [`src/i18n/`](src/i18n/).

### Durante o espetáculo

Há sempre um botão dourado com o passo seguinte. <kbd>Enter</kbd> faz o mesmo, <kbd>Espaço</kbd> roda a roda, <kbd>Ctrl</kbd>+<kbd>Z</kbd> desfaz. Se a página recarregar, o jogo continua de onde estava. A versão aparece no canto do ecrã inicial.

Dúvidas ou ideias? Abre um [*issue*](https://github.com/iWesper/acerta-no-preco/issues/new/choose) ou escreve para [hello@luiscosta.dev](mailto:hello@luiscosta.dev): respondemos quando pudermos. Queres ajudar? Lê o [CONTRIBUTING.md](CONTRIBUTING.md#em-português).
