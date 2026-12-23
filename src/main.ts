import '@fontsource/archivo/600.css';
import '@fontsource/archivo/800.css';
import '@fontsource/bungee/400.css';
import './style.css';
import { Confetti } from './confetti';
import { bidWinner, closestWinners, parseBid, rankWheel, wheelScore, wheelSeats, type WheelEntry } from './game';
import { applySettings, RULES, SETTINGS } from './settings';
import { startOffline, type Offline } from './offline';
import { showMinutes } from './rules';
import { Setup, wasWelcomed, type Preview } from './setup';
import { Sfx } from './sfx';
import { Stage } from './stage';
import { followLanguage, STRINGS as T } from './strings';

// ------------------------------------------------------------------ state

type RoundStep = 'names' | 'showcase' | 'order' | 'bids' | 'reveal' | 'result';
type WheelStep = 'intro' | 'aim' | 'spinning' | 'decide' | 'turnEnd' | 'tbIntro' | 'ranking';

interface RoundState {
  step: RoundStep;
  /** In bidding order. */
  playerIds: number[];
  /** Cents, parallel to playerIds. */
  bids: number[];
  winnerId: number | null;
}

interface WheelState {
  step: WheelStep;
  /** Who spins in the current pass (all the entrants, or just the tied ones). */
  order: number[];
  idx: number;
  spins: Record<number, number[]>;
  /** Tiebreak spins: one per pass, highest wins. */
  tb: Record<number, number[]>;
  tiebreak: boolean;
  finalists: number[];
}

interface State {
  phase: 'title' | 'round' | 'wheel' | 'end';
  /** A player's id is their index here. */
  players: string[];
  roundIdx: number;
  round: RoundState;
  wheel: WheelState;
  /** Contestants who earned a seat at the wheel, in the order they earned it. */
  wheelIds: number[];
  /** `bid` and `price` (cents) were added with the presets; older saves lack them. */
  winners: { prizeIdx: number; playerId: number; bid?: number; price?: number }[];
  /** The rules and sizes the game was started with; a save from other ones is not resumed. */
  setup?: string;
}

// What the game is played with, worked out from the settings (again whenever Personalizar changes them).
let PER_ROUND = 0;
/** Prizes played as normal rounds; with a final, the last prize is kept for it. */
let NORMAL = 0;
/** The Montra Final's round, or -1 when this game has none. */
let FINAL = -1;
/** The rules and prizes a game was started with: a saved game only carries on with the same ones. */
let SETUP_SIGNATURE = '';
let PRICES: number[] = [];
/** The steps of the show, as the trail at the top shows them. */
let STEPS: string[] = [];
const SAVE_KEY = 'acerta-no-preco';

function derive(): void {
  PER_ROUND = SETTINGS.contestantsPerRound;
  NORMAL = SETTINGS.prizes.length - (RULES.final ? 1 : 0);
  FINAL = RULES.final ? SETTINGS.prizes.length - 1 : -1;
  PRICES = SETTINGS.prizes.map((p) => Math.round(p.price * 100));
  SETUP_SIGNATURE = JSON.stringify({
    rules: RULES,
    perRound: PER_ROUND,
    entrants: SETTINGS.wheelEntrants,
    prizes: SETTINGS.prizes.map((p) => [p.name, p.price]),
  });
  STEPS = [
    ...SETTINGS.prizes.slice(0, NORMAL).map((_, i) => T.prizeNumber(i + 1)),
    ...(RULES.wheel ? [T.wheel] : []),
    ...(RULES.final ? [T.final] : []),
  ];
}
derive();

const newRound = (playerIds: number[]): RoundState => ({ step: 'names', playerIds, bids: [], winnerId: null });
const newWheel = (order: number[]): WheelState => ({
  step: 'intro', order, idx: 0, spins: {}, tb: {}, tiebreak: false, finalists: [],
});
const freshState = (): State => ({
  phase: 'title', players: [], roundIdx: 0, round: newRound([]), wheel: newWheel([]), wheelIds: [], winners: [],
  setup: SETUP_SIGNATURE,
});

/** Steps that are mid-animation cannot be resumed; fall back to the step before. */
function settle(s: State): State {
  if (s.round.step === 'reveal') s.round.step = 'bids';
  if (s.wheel.step === 'spinning') s.wheel.step = 'aim';
  // Games saved before the wheel had its own guest list: everyone spins.
  s.wheelIds ??= s.players.map((_, id) => id);
  return s;
}

function loadSave(): State | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const saved = raw ? (JSON.parse(raw) as State) : null;
    if (!saved || saved.phase === 'title') return null;
    // A game started with other rules or another number of prizes cannot carry on.
    if (saved.setup !== undefined && saved.setup !== SETUP_SIGNATURE) return null;
    return settle(saved);
  } catch {
    return null;
  }
}

/** Whether a game is waiting in this browser: none, one that can carry on, or one the setup has changed under. */
function savedGame(): 'none' | 'kept' | 'lost' {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw || (JSON.parse(raw) as State).phase === 'title') return 'none';
  } catch {
    return 'none';
  }
  return loadSave() ? 'kept' : 'lost';
}

let state = freshState();
let pendingSave = loadSave();
/** What the stage shows while Personalizar is open. */
let preview: Preview | null = null;
/** After the panel closes, the focus goes back to Personalizar once the title is painted. */
let refocusSetup = false;
/** The setup screen; created at boot, once the page is ready. */
let setup: Setup | undefined;
/** Whether the game is kept for playing with no internet, and any new version waiting. */
let offline: Offline | undefined;
const history: string[] = [];

const ui = document.getElementById('ui')!;
const tools = document.getElementById('tools')!;
const entryWrap = document.getElementById('entry-wrap')!;
const entryLabel = document.getElementById('entry-label')!;
const entry = document.getElementById('entry') as HTMLInputElement;
const curtain = document.getElementById('curtain')!;
const live = document.getElementById('live')!;
let curtainMoving = false;

const sfx = new Sfx();
const confetti = new Confetti(document.getElementById('confetti') as HTMLCanvasElement);
let stage: Stage;

function mutate(change: () => void, record = true): void {
  if (record) {
    history.push(JSON.stringify(state));
    if (history.length > 80) history.shift();
  }
  change();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Saving is a convenience; the show goes on without it.
  }
  render();
}

const busy = (): boolean =>
  curtainMoving ||
  (state.phase === 'round' && state.round.step === 'reveal') ||
  (state.phase === 'wheel' && state.wheel.step === 'spinning');

function undo(): void {
  const prev = history.pop();
  if (busy() || !prev) return;
  state = settle(JSON.parse(prev) as State);
  render();
}

// ---------------------------------------------------------------- actions

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const name = (id: number) => esc(state.players[id]);

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

type EntryMode = 'name' | 'bid' | null;

function entryMode(): EntryMode {
  if (state.phase !== 'round') return null;
  const r = state.round;
  if (r.step === 'names' && state.roundIdx !== FINAL && r.playerIds.length < PER_ROUND) return 'name';
  if (r.step === 'bids' && r.bids.length < r.playerIds.length) return 'bid';
  return null;
}

function rejectEntry(): void {
  entryWrap.classList.remove('shake');
  void entryWrap.offsetWidth;
  entryWrap.classList.add('shake');
}

function submitEntry(): void {
  const mode = entryMode();
  const text = entry.value.trim();
  if (mode === 'name') {
    if (!text) return rejectEntry();
    entry.value = '';
    mutate(() => {
      state.players.push(text);
      state.round.playerIds.push(state.players.length - 1);
    });
    sfx.play('chamada');
  } else if (mode === 'bid') {
    const cents = parseBid(text);
    if (cents === null || state.round.bids.includes(cents)) return rejectEntry();
    entry.value = '';
    mutate(() => state.round.bids.push(cents));
    sfx.play('lance');
  }
}

async function reveal(): Promise<void> {
  const r = state.round;
  const price = PRICES[state.roundIdx];
  const winner = bidWinner(r.bids, price, RULES.bidRule);
  if (winner < 0) {
    // Everyone is over: the price stays secret and they bid again.
    mutate(() => (r.step = 'result'));
    sfx.play('acima');
    return;
  }
  mutate(() => (state.round.step = 'reveal'));
  sfx.play('suspense', { loop: true });
  const el = document.getElementById('price-value')!;
  const started = performance.now();
  while (performance.now() - started < 3200) {
    el.textContent = T.money(Math.round(price * (0.3 + Math.random() * 2.2)));
    await wait(70);
  }
  sfx.stop('suspense');
  sfx.play('preco');
  el.textContent = T.money(price);
  el.classList.add('landed');
  stage.shine();
  await wait(1100);
  const isFinal = state.roundIdx === FINAL;
  mutate(() => {
    const round = state.round;
    round.step = 'result';
    round.winnerId = round.playerIds[winner];
    state.winners.push({ prizeIdx: state.roundIdx, playerId: round.winnerId, bid: round.bids[winner], price });
    if (!isFinal && RULES.wheel) {
      const seats = wheelSeats(round.bids, price, SETTINGS.wheelEntrants, RULES.bidRule);
      state.wheelIds.push(...seats.map((i) => round.playerIds[i]));
    }
  }, false);
  sfx.play(isFinal ? 'final' : 'vitoria');
  confetti.burst(isFinal ? 400 : 220);
  setTimeout(() => sfx.play('espetaculo'), isFinal ? 2200 : 1400);
}

/** The curtain closes, a spotlight hunts across it, then it opens on the prize. */
async function presentPrize(): Promise<void> {
  curtainMoving = true;
  curtain.className = 'closing';
  sfx.play('suspense', { loop: true });
  await wait(700);
  // Swap the scene behind the closed curtain.
  mutate(() => (state.round.step = 'showcase'));
  curtain.className = 'closed';
  stage.cover(true);
  await wait(1700);
  sfx.stop('suspense');
  sfx.play('montra');
  stage.cover(false);
  stage.replayEntrance();
  curtain.className = 'opening';
  await wait(1300);
  curtain.className = '';
  curtainMoving = false;
}

function wheelEntries(): WheelEntry[] {
  const w = state.wheel;
  return state.wheelIds.map((id) => ({ id, key: [wheelScore(w.spins[id] ?? []), ...(w.tb[id] ?? [])] }));
}

function nextTurn(): void {
  let ranked = false;
  mutate(() => {
    const w = state.wheel;
    if (w.idx + 1 < w.order.length) {
      w.idx++;
      w.step = 'aim';
      return;
    }
    const { sorted, tied } = rankWheel(wheelEntries());
    if (tied.length) {
      w.order = tied.sort((a, b) => a - b);
      w.idx = 0;
      w.tiebreak = true;
      w.step = 'tbIntro';
    } else {
      w.finalists = sorted.slice(0, 2);
      w.step = 'ranking';
      ranked = true;
    }
  });
  if (ranked) sfx.play('vitoria');
}

async function spin(power: number): Promise<void> {
  mutate(() => (state.wheel.step = 'spinning'));
  // Arcade music while the wheel flies, fading into the clacks as it slows.
  sfx.play('roda-musica', { loop: true, volume: 0 });
  sfx.setVolume('roda-musica', 1, 0.35);
  const value = await stage.wheel.spin(power, (progress) => {
    // Crossfade: 0 is all music, 1 is all wheel.
    const x = Math.min(1, Math.max(0, (progress - 0.25) / 0.4));
    const mix = x * x * (3 - 2 * x);
    sfx.setVolume('roda-musica', 1 - mix, 0.15);
    if (mix > 0.03) sfx.play('roda-tick', { volume: mix });
  });
  sfx.stop('roda-musica', 0.4);
  let cue = 'preco' as 'preco' | 'rebentou' | 'roda-cem';
  mutate(() => {
    const w = state.wheel;
    const id = w.order[w.idx];
    if (w.tiebreak) {
      (w.tb[id] ??= []).push(value);
      w.step = 'turnEnd';
      return;
    }
    const spins = (w.spins[id] ??= []);
    spins.push(value);
    const total = sum(spins);
    if (total > 100) cue = 'rebentou';
    if (total === 100) cue = 'roda-cem';
    w.step = total < 100 && spins.length === 1 ? 'decide' : 'turnEnd';
  }, false);
  sfx.play(cue);
  if (cue === 'roda-cem') {
    confetti.burst();
    setTimeout(() => sfx.play('espetaculo'), 1100);
  }
}

/** Strength of the spin: a bar that sweeps up and down until Space is pressed. */
function meterPower(): number {
  const phase = (performance.now() / 850) % 2;
  return phase < 1 ? phase : 2 - phase;
}

function advance(): void {
  if (state.phase === 'title') {
    // A prize still missing its name or price: finish it first.
    if (setup?.incomplete()) {
      setup.open(true);
      return;
    }
    // A show is for the big screen; Esc leaves full screen.
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => undefined);
    if (pendingSave) {
      state = pendingSave;
      pendingSave = null;
      render();
    } else {
      mutate(() => {
        state.phase = 'round';
        state.round = newRound([]);
      });
    }
    return;
  }

  if (state.phase === 'round') {
    const r = state.round;
    const isFinal = state.roundIdx === FINAL;
    if (r.step === 'names' && (isFinal || r.playerIds.length === PER_ROUND)) {
      void presentPrize();
    } else if (r.step === 'showcase') {
      mutate(() => (r.step = isFinal ? 'order' : 'bids'));
    } else if (r.step === 'bids' && r.bids.length === r.playerIds.length) {
      void reveal();
    } else if (r.step === 'result' && r.winnerId === null) {
      mutate(() => {
        r.bids = [];
        r.step = 'bids';
      });
    } else if (r.step === 'result') {
      const last = isFinal || (!RULES.final && state.roundIdx === NORMAL - 1);
      const toFinal = !isFinal && RULES.final && state.roundIdx === NORMAL - 1;
      mutate(() => {
        if (last) {
          state.phase = 'end';
        } else if (toFinal && RULES.wheel) {
          state.phase = 'wheel';
          state.wheel = newWheel([...state.wheelIds]);
        } else if (toFinal) {
          state.roundIdx = FINAL;
          state.round = newRound(closestFinalists());
        } else {
          state.roundIdx++;
          state.round = newRound([]);
        }
      });
      if (last) {
        sfx.play('vitoria');
        confetti.burst(400);
      }
      if (toFinal && !RULES.wheel) sfx.play('chamada');
    }
    return;
  }

  if (state.phase === 'wheel') {
    const w = state.wheel;
    if (w.step === 'intro' || w.step === 'tbIntro') mutate(() => (w.step = 'aim'));
    else if (w.step === 'decide' || w.step === 'turnEnd') nextTurn();
    else if (w.step === 'ranking') {
      mutate(() => {
        state.phase = 'round';
        state.roundIdx = FINAL;
        state.round = newRound([...w.finalists]);
      });
      sfx.play('chamada');
    }
  }
}

/** Without the wheel: the two round winners who came closest to their price, best first. */
function closestFinalists(): number[] {
  const wins = state.winners
    .filter((w) => w.prizeIdx < NORMAL)
    .map((w) => ({ playerId: w.playerId, bid: w.bid ?? 0, price: w.price ?? 1 }));
  return closestWinners(wins, 2);
}

function onSpace(): void {
  if (state.phase !== 'wheel') return;
  const w = state.wheel;
  if (w.step === 'aim') void spin(meterPower());
  else if (w.step === 'decide') mutate(() => (w.step = 'aim'));
}

/** The best of the wheel picks whether to bid first or second in the final. */
function chooseOrder(bestGoesFirst: boolean): void {
  if (state.phase !== 'round' || state.round.step !== 'order') return;
  mutate(() => {
    if (!bestGoesFirst) state.round.playerIds.reverse();
    state.round.step = 'bids';
  });
}

// ------------------------------------------------------------------ views

/** An on-screen button; `key` is the keyboard shortcut shown next to the label. */
function btn(label: string, action: string, key = '', cls = ''): string {
  // The corner tools are the only buttons reached with Tab: everything else has its key, and
  // keeping them out of the way leaves the typing in the name and bid field.
  const reach = cls === 'tool' ? `data-key="${action}"` : 'tabindex="-1"';
  return `<button class="btn ${cls}" data-action="${action}" ${reach}>${label}${key ? `<kbd>${key}</kbd>` : ''}</button>`;
}

const actions = (...buttons: string[]): string => `<div class="actions">${buttons.join('')}</div>`;

const newGameLabel = (): string => (armedNew ? T.newGameConfirm : T.newGame);

/** Where we are in the show. */
function trail(current: number): string {
  const labels = STEPS;
  return `<ol class="trail">${labels
    .map((label, i) => `<li class="${i < current ? 'done' : i === current ? 'now' : ''}">${label}</li>`)
    .join('')}</ol>`;
}

/** A line of the title, outlined while Personalizar edits it (and shown empty, so its place is clear). */
function titleLine(cls: 'edition' | 'occasion', text: string, line?: string): string {
  const editing = line === cls;
  if (!text && !editing) return '';
  return `<div class="${cls}${editing ? ' editing' : ''}${text ? '' : ' empty'}">${text ? esc(text) : '&nbsp;'}</div>`;
}

const SLIDERS =
  '<svg class="icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h8M15 5h2M3 10h2M9 10h8M3 15h10M17 15h0" /><circle cx="13" cy="5" r="2" /><circle cx="7" cy="10" r="2" /><circle cx="15" cy="15" r="2" /></svg>';

function titleView(line?: 'edition' | 'occasion'): string {
  const logo = logoSrc
    ? `<img class="logo-img" src="${logoSrc}" alt="${esc(T.titleAlt)}" />`
    : `<h1 class="logo"><span>${T.titleTop}</span> ${T.titleMain}</h1>`;
  const personalise = btn(`${SLIDERS}${T.setup.open}`, 'setup', 'P', 'ghost');
  return `
    <div class="title-screen">
      ${logo}
      ${titleLine('edition', SETTINGS.edition, line)}
      ${titleLine('occasion', SETTINGS.occasion, line)}
      ${
        pendingSave
          ? actions(btn(T.resume, 'advance', 'Enter'), btn(newGameLabel(), 'newgame', 'N', 'ghost'), personalise)
          : actions(btn(T.start, 'advance', 'Enter'), personalise)
      }
      ${wasWelcomed() ? '' : `<p class="hint">${T.setup.hint}</p>`}
      ${credit()}
      <p class="version">v${__APP_VERSION__}${offline ? ` · ${T.offline[offline.status]}` : ''}</p>
      ${offline?.update ? `<p class="update">${T.offline.update} ${btn(T.offline.updateNow, 'update', 'U', 'tool')}</p>` : ''}
    </div>`;
}

/** The name in the credit that links to its author's site, in a new tab so the show keeps running. */
const AUTHOR = { name: 'Luís Costa', url: 'https://luiscosta.dev' };

/** The RH+ credit at the foot of the title and end screens; `showCredit` in config.ts turns it off. */
const credit = (): string =>
  SETTINGS.showCredit
    ? `<p class="credit">${T.credit.replace(AUTHOR.name, `<a href="${AUTHOR.url}" target="_blank" rel="noopener">${AUTHOR.name}</a>`)}</p>`
    : '';

function roundView(): string {
  const r = state.round;
  const isFinal = state.roundIdx === FINAL;
  const prize = SETTINGS.prizes[state.roundIdx];
  const price = PRICES[state.roundIdx];
  const done = r.step === 'result';
  const won = done && r.winnerId !== null;

  let buttons = '';
  if (r.step === 'names' && (isFinal || r.playerIds.length === PER_ROUND)) {
    buttons = actions(btn(T.presentPrize, 'advance', 'Enter'));
  } else if (r.step === 'showcase') {
    buttons = actions(btn(isFinal ? T.continue : T.openBids, 'advance', 'Enter'));
  } else if (r.step === 'order') {
    buttons = actions(btn(T.bidFirst, 'order1', '1'), btn(T.bidSecond, 'order2', '2'));
  } else if (r.step === 'bids' && r.bids.length === r.playerIds.length) {
    buttons = actions(btn(T.revealPrice, 'advance', 'Enter'));
  } else if (done) {
    const lastRound = state.roundIdx === NORMAL - 1;
    const next = !won ? T.bidAgain
      : isFinal || (lastRound && !RULES.final) ? T.seeWinners
      : lastRound ? (RULES.wheel ? T.toTheWheel : T.toTheFinalGo)
      : T.nextPrize;
    buttons = actions(btn(next, 'advance', 'Enter'));
  }

  let centre = '';
  if (r.step === 'names') {
    const lastId = r.playerIds.at(-1);
    let callout: string;
    if (isFinal) {
      callout = `<small>${T.inTheFinal}</small><b>${r.playerIds.map(name).join(` <i>${T.and}</i> `)}</b>`;
      // Without the wheel, say how the two were chosen (when there was a choice to make).
      if (!RULES.wheel && NORMAL > 2) callout += `<small class="why">${T.closestFinalists}</small>`;
    } else if (lastId === undefined) {
      callout = `<small>${T.firstContestant}</small><b>…</b>`;
    } else {
      callout = `<b data-key="who-${lastId}">${name(lastId)}</b><small>${T.comeOnDown}</small>`;
    }
    centre = `<div class="callout">${callout}${buttons}</div>`;
  }

  let side = '';
  if (r.step === 'order') {
    side = `<div class="board"><small>${RULES.wheel ? T.bestOfWheel : T.closestToPrice}</small><b>${name(r.playerIds[0])}</b>
      <small>${T.firstOrSecond}</small></div>`;
  } else if (r.step === 'showcase' || r.step === 'bids') {
    side = `<div class="board"><small>${T.howMuch}</small><div class="price">?</div></div>`;
  } else if (r.step === 'reveal') {
    side = `<div class="board"><small>${T.priceIs}</small><div class="price" id="price-value">?</div></div>`;
  } else if (won) {
    side = `<div class="board win"><small>${T.price}</small><div class="price landed">${T.money(price)}</div>
      <small>${T.won}</small><b>${name(r.winnerId!)}</b></div>`;
  } else if (done) {
    side = `<div class="board bad"><b>${T.allOver}</b><small>${T.allOverNote}</small></div>`;
  }
  if (r.step !== 'names') side += buttons;

  const slots = isFinal ? r.playerIds.length : PER_ROUND;
  const pods = Array.from({ length: slots }, (_, i) => {
    const id = r.playerIds[i];
    const bid = r.bids[i];
    let cls = id === undefined ? 'empty' : '';
    let tag = '';
    if (r.step === 'bids' && i === r.bids.length) cls = 'active';
    if (done && bid !== undefined) {
      if (id === r.winnerId) [cls, tag] = ['winner', T.podWon];
      else if (r.winnerId === null || bid > price) [cls, tag] = ['over', T.podOver];
      else cls = 'lost';
      // A seat at the wheel outranks the bad news.
      if (won && !isFinal && id !== r.winnerId && state.wheelIds.includes(id)) [cls, tag] = ['seat', T.podSeat];
    }
    return `<div class="pod ${cls}" style="--i:${i}">
      <div class="pod-name">${id === undefined ? '?' : name(id)}</div>
      <div class="pod-bid" data-key="bid-${bid ?? 'none'}">${bid === undefined ? '—' : T.money(bid)}</div>
      ${tag ? `<div class="pod-tag">${tag}</div>` : ''}
    </div>`;
  }).join('');

  return `
    ${trail(isFinal ? STEPS.length - 1 : state.roundIdx)}
    <header>
      <div class="banner">${isFinal ? T.final : T.prizeNumber(state.roundIdx + 1)}</div>
      ${r.step === 'names' ? '' : `<div class="prize-name">${esc(prize.name)}</div>`}
    </header>
    ${centre}
    ${won ? `<div class="shout">${T.shout}</div>` : ''}
    <div class="side">${side}</div>
    <div class="pods">${pods}</div>`;
}

function wheelView(): string {
  const w = state.wheel;
  const currentId = w.order[w.idx];
  const turn = w.step === 'aim' || w.step === 'spinning' || w.step === 'decide' || w.step === 'turnEnd';
  const { sorted } = rankWheel(wheelEntries());
  const ids = w.step === 'ranking' ? sorted : state.wheelIds;

  const rows = ids.map((id, i) => {
    const spins = w.spins[id] ?? [];
    const total = sum(spins);
    const cls = [
      turn && id === currentId ? 'current' : '',
      total > 100 ? 'bust' : '',
      w.finalists.includes(id) ? 'finalist' : '',
    ].join(' ');
    const tb = (w.tb[id] ?? []).map((v) => `<span class="tb">+${v}</span>`).join('');
    const score = !spins.length ? '—' : total > 100 ? T.bustScore : String(total);
    return `<div class="row ${cls}" data-key="row-${id}" data-flip="row-${id}" style="--i:${i}">
      <span class="row-name">${name(id)}</span>
      <span class="row-spins">${spins.join(' + ')}${tb}</span>
      <span class="row-score">${score}</span>
    </div>`;
  }).join('');

  let panel = '';
  if (w.step === 'intro') {
    panel = `<div class="turn"><small>${T.twoSeats}</small>
      <p>${T.wheelIntro[SETTINGS.wheelEntrants]}<br />${T.wheelRules}</p>
      ${actions(btn(T.startWheel, 'advance', 'Enter'))}</div>`;
  } else if (w.step === 'tbIntro') {
    panel = `<div class="turn"><small>${T.tie}</small><b>${w.order.map(name).join(' · ')}</b>
      <p>${T.tieRules}</p>
      ${actions(btn(T.startTiebreak, 'advance', 'Enter'))}</div>`;
  } else if (w.step === 'ranking') {
    panel = `<div class="turn win"><small>${T.toTheFinal}</small><b>${w.finalists.map(name).join(` <i>${T.and}</i> `)}</b>
      ${actions(btn(T.finalGo, 'advance', 'Enter'))}</div>`;
  } else {
    const spins = w.spins[currentId] ?? [];
    const total = (w.tiebreak ? (w.tb[currentId] ?? []).at(-1) : sum(spins)) ?? 0;
    const last = w.idx + 1 === w.order.length;
    // Before the first spin lands there is no score yet, which isn't the same as a zero.
    const score = total || '—';
    let cls = '';
    let msg = '';
    let buttons = '';
    if (w.step === 'aim') {
      msg = spins.length && !w.tiebreak ? T.secondSpin : T.aim;
      buttons = `<div class="meter"><div id="meter-fill"></div></div>${actions(btn(T.spin, 'space', T.keySpace))}`;
    } else if (w.step === 'spinning') {
      msg = T.spinning;
    } else if (w.step === 'decide') {
      msg = T.stayOrSpin;
      buttons = actions(btn(T.spinAgain, 'space', T.keySpace), btn(T.keep(total), 'advance', 'Enter', 'ghost'));
    } else {
      if (!w.tiebreak && total > 100) [cls, msg] = ['bust', T.bust];
      else if (!w.tiebreak && total === 100) [cls, msg] = ['win', T.hundred];
      else msg = T.keeps(total);
      buttons = actions(btn(last ? T.seeResult : T.nextContestant, 'advance', 'Enter'));
    }
    panel = `<div class="turn ${cls}" data-key="turn-${currentId}-${w.tiebreak}">
      <small>${w.tiebreak ? T.tiebreak : T.contestantOf(w.idx + 1, w.order.length)}</small>
      <b>${name(currentId)}</b>
      <div class="turn-total" data-key="total-${score}">${score}</div>
      <p>${msg}</p>
      ${buttons}
    </div>`;
  }

  return `
    ${trail(NORMAL)}
    <header><div class="banner">${w.tiebreak && w.step !== 'ranking' ? T.tiebreak : T.wheel}</div></header>
    <aside class="wheel-side">${panel}<div class="scores">${rows}</div></aside>`;
}

/** Personalizar's previews: the end screen's line, the show in order, a prize on the pedestal. */
function farewellPreview(): string {
  return `
    <div class="title-screen">
      <div class="logo small">${T.congrats}</div>
      <div class="edition editing${SETTINGS.farewell ? '' : ' empty'}">${SETTINGS.farewell ? esc(SETTINGS.farewell) : '&nbsp;'}</div>
      ${SETTINGS.edition ? `<div class="occasion">${esc(SETTINGS.edition)}</div>` : ''}
    </div>`;
}

function orderPreview(): string {
  const minutes = showMinutes(RULES, SETTINGS.prizes.length, PER_ROUND, SETTINGS.wheelEntrants);
  const steps = STEPS.map((label, i) => {
    const final = RULES.final && i === STEPS.length - 1;
    const wheel = RULES.wheel && i === STEPS.length - 2;
    return `<li class="${final ? 'final' : wheel ? 'wheel' : ''}" data-key="step-${i}">${label}</li>`;
  }).join('');
  return `
    <div class="order-preview">
      <small>${T.setup.rules.order}</small>
      <ol>${steps}</ol>
      <p>${T.setup.rules.length(minutes)}</p>
    </div>`;
}

function prizePreview(p: Extract<Preview, { kind: 'prize' }>): string {
  return `
    <header>
      <div class="banner">${esc(p.label)}</div>
      <div class="prize-name">${p.name ? esc(p.name) : '&nbsp;'}</div>
    </header>`;
}

function endView(): string {
  const rows = state.winners.map(
    (win) => `<div class="row finalist">
      <span class="row-name">${name(win.playerId)}</span>
      <span class="row-score">${esc(SETTINGS.prizes[win.prizeIdx].name)}</span>
    </div>`,
  ).join('');
  return `
    <div class="title-screen">
      <div class="logo small">${T.congrats}</div>
      <div class="scores end">${rows}</div>
      ${SETTINGS.farewell ? `<div class="edition">${esc(SETTINGS.farewell)}</div>` : ''}
      ${SETTINGS.edition ? `<div class="occasion">${esc(SETTINGS.edition)}</div>` : ''}
      ${credit()}
    </div>`;
}

const ICONS = {
  undo: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3 2.5 6.5 6 10M3 6.5h6.5a3.5 3.5 0 0 1 0 7H7" /></svg>',
  expand: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" /></svg>',
};

/** Small always-there controls in the corner: undo, new game, full screen. */
function toolbar(): string {
  const inGame = state.phase !== 'title';
  return [
    inGame && history.length ? btn(`${ICONS.undo}${T.undo}`, 'undo', 'Ctrl+Z', 'tool') : '',
    // While a name or a bid is being typed, letters belong to it.
    inGame ? btn(newGameLabel(), 'newgame', entryMode() ? '' : 'N', 'tool') : '',
    btn(`${ICONS.expand}${T.fullscreen}`, 'fullscreen', entryMode() ? '' : 'F', 'tool'),
  ].join('');
}

/** Elements are the same thing when their tag and key match; the key defaults to the first class. */
const identity = (node: Node): string =>
  node instanceof Element ? `${node.tagName}/${node.getAttribute('data-key') ?? node.classList[0] ?? ''}` : '#text';

/**
 * Updates the contents of `from` in place to match `to`. Elements that survive
 * keep their identity, so CSS transitions run between states; only new ones
 * play their entrance animation.
 */
function morph(from: Element, to: Element): void {
  const old = [...from.childNodes];
  let cursor: ChildNode | null = from.firstChild;
  for (const next of [...to.childNodes]) {
    const at = old.findIndex((node) => node && identity(node) === identity(next));
    if (at < 0) {
      from.insertBefore(next, cursor);
      continue;
    }
    const match = old[at];
    delete old[at];
    if (match instanceof Element && next instanceof Element) {
      for (const attr of [...match.attributes]) if (!next.hasAttribute(attr.name)) match.removeAttribute(attr.name);
      for (const attr of [...next.attributes]) if (match.getAttribute(attr.name) !== attr.value) match.setAttribute(attr.name, attr.value);
      morph(match, next);
    }
    if (match.nodeType === Node.TEXT_NODE && match.nodeValue !== next.nodeValue) match.nodeValue = next.nodeValue;
    if (match === cursor) cursor = cursor.nextSibling;
    else from.insertBefore(match, cursor);
  }
  old.forEach((node) => node?.remove());
}

function parse(html: string): HTMLElement {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  // Drop the whitespace between tags so it never counts as content.
  const walker = document.createTreeWalker(holder, NodeFilter.SHOW_TEXT);
  const blanks: Node[] = [];
  while (walker.nextNode()) if (!walker.currentNode.nodeValue!.trim()) blanks.push(walker.currentNode);
  blanks.forEach((node) => node.parentNode!.removeChild(node));
  return holder;
}

const previewing = (): Preview | null => (setup?.isOpen && preview ? preview : null);
const screenOf = (): string => {
  const p = previewing();
  if (p) return p.kind === 'title' ? 'title' : `preview-${p.kind}`;
  return state.phase === 'round' ? `round${state.roundIdx}` : state.phase;
};
const SWAP_MS = 220;
let shownScreen = '';
let swapTimer = 0;

/** Shows the current state. A change of screen fades the old one out first. */
function render(): void {
  if (swapTimer) return; // the swap in progress will paint the latest state
  if (shownScreen && screenOf() !== shownScreen) {
    document.body.classList.add('swapping');
    swapTimer = window.setTimeout(() => {
      swapTimer = 0;
      paint();
      document.body.classList.remove('swapping');
    }, SWAP_MS);
    return;
  }
  paint();
}

/**
 * The genérico belongs to the title screen only: it starts when the title
 * appears and fades out as soon as the show moves on.
 */
function playTheme(previous: string): void {
  if (shownScreen !== 'title') {
    sfx.stop('abertura', 1.5);
    return;
  }
  if (previous === 'title') return;
  void sfx.loaded.then(() => {
    if (shownScreen === 'title' && !sfx.isPlaying('abertura')) sfx.play('abertura');
  });
}

function paint(): void {
  const p = previewing();
  const next = parse(
    p?.kind === 'farewell' ? farewellPreview()
    : p?.kind === 'order' ? orderPreview()
    : p?.kind === 'prize' ? prizePreview(p)
    : state.phase === 'title' ? titleView(p?.kind === 'title' ? p.line : undefined)
    : state.phase === 'round' ? roundView()
    : state.phase === 'wheel' ? wheelView()
    : endView(),
  );
  if (screenOf() !== shownScreen) {
    // A new screen: everything is new and makes its entrance.
    ui.replaceChildren(...next.childNodes);
  } else {
    // Same screen: remember where the movable pieces are, update, then glide
    // each one from its old place to its new one.
    const before = new Map<string, DOMRect>();
    ui.querySelectorAll<HTMLElement>('[data-flip]').forEach((el) => before.set(el.dataset.flip!, el.getBoundingClientRect()));
    morph(ui, next);
    ui.querySelectorAll<HTMLElement>('[data-flip]').forEach((el) => {
      const was = before.get(el.dataset.flip!);
      const now = el.getBoundingClientRect();
      if (!was || (was.left === now.left && was.top === now.top)) return;
      el.animate(
        [{ transform: `translate(${was.left - now.left}px, ${was.top - now.top}px)` }, { transform: 'none' }],
        { duration: 600, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    });
  }
  const was = shownScreen;
  shownScreen = screenOf();
  playTheme(was);
  morph(tools, parse(toolbar()));
  const showingPrize = p ? p.kind === 'prize' : state.phase === 'round' && state.round.step !== 'names';
  document.body.classList.toggle('prize-on', showingPrize);

  const mode = entryMode();
  entryWrap.classList.toggle('open', mode !== null);
  if (mode) {
    const r = state.round;
    entryLabel.textContent =
      mode === 'name' ? T.contestantN(r.playerIds.length + 1) : T.bidOf(state.players[r.playerIds[r.bids.length]]);
    entry.inputMode = mode === 'bid' ? 'decimal' : 'text';
    entry.placeholder = mode === 'bid' ? T.bidPlaceholder : T.namePlaceholder;
    // Someone moving through the corner tools with Tab stays there.
    if (!tools.contains(document.activeElement)) entry.focus();
  } else {
    entry.blur();
  }
  say(p ? '' : spoken());
  if (refocusSetup && state.phase === 'title') {
    refocusSetup = false;
    ui.querySelector<HTMLElement>('[data-action="setup"]')?.focus();
  }

  if (p) {
    if (p.kind === 'prize') stage.present(p.prize);
    else stage.hide();
  } else if (state.phase === 'round' && state.round.step !== 'names') stage.showPrize(state.roundIdx);
  else if (state.phase === 'wheel') stage.showWheel();
  else stage.hide();
  if (!p) getReady();
}

/** Builds what comes next while nothing is moving, so it's there the moment it's shown. */
function getReady(): void {
  if (state.phase === 'title') stage.prepare(pendingSave?.roundIdx ?? 0);
  else if (state.phase === 'round' && state.round.step === 'names') {
    stage.prepare(state.roundIdx);
    if (RULES.wheel && state.roundIdx !== FINAL) stage.prepareWheel();
  } else if (state.phase === 'wheel' && state.wheel.step === 'intro') stage.prepare(FINAL);
}

// ---------------------------------------------------------- read out loud

/** What just happened, for screen readers: the screen says it with size, colour and movement. */
function spoken(): string {
  const who = (id: number) => state.players[id];
  const both = (ids: number[]) => ids.map(who).join(` ${T.and} `);
  if (state.phase === 'round') {
    const r = state.round;
    const isFinal = state.roundIdx === FINAL;
    switch (r.step) {
      case 'names': {
        if (isFinal) return `${T.inTheFinal}: ${both(r.playerIds)}`;
        const last = r.playerIds.at(-1);
        return last === undefined ? T.firstContestant : `${who(last)}, ${T.comeOnDown}`;
      }
      case 'showcase':
        return `${isFinal ? T.final : T.prizeNumber(state.roundIdx + 1)}: ${SETTINGS.prizes[state.roundIdx].name}. ${T.howMuch}`;
      case 'order':
        return `${who(r.playerIds[0])}: ${T.firstOrSecond}`;
      case 'bids':
        return r.bids.length ? `${who(r.playerIds[r.bids.length - 1])}: ${T.money(r.bids[r.bids.length - 1])}` : '';
      case 'reveal':
        return T.priceIs;
      case 'result':
        return r.winnerId === null
          ? `${T.allOver} ${T.allOverNote.replace(/<[^>]+>/g, ' ')}`
          : `${T.price}: ${T.money(PRICES[state.roundIdx])}. ${T.won}: ${who(r.winnerId)}.`;
    }
  }
  if (state.phase === 'wheel') {
    const w = state.wheel;
    if (w.step === 'intro') return T.twoSeats;
    if (w.step === 'tbIntro') return `${T.tie}: ${both(w.order)}`;
    if (w.step === 'ranking') return `${T.toTheFinal}: ${both(w.finalists)}`;
    const id = w.order[w.idx];
    const spins = w.spins[id] ?? [];
    const total = (w.tiebreak ? (w.tb[id] ?? []).at(-1) : sum(spins)) ?? 0;
    if (w.step === 'aim') return `${who(id)}. ${spins.length && !w.tiebreak ? T.secondSpin : T.aim}`;
    if (w.step === 'spinning') return T.spinning;
    if (w.step === 'decide') return `${who(id)}: ${total}. ${T.stayOrSpin}`;
    return `${who(id)}: ${total}. ${!w.tiebreak && total > 100 ? T.bust : !w.tiebreak && total === 100 ? T.hundred : ''}`;
  }
  if (state.phase === 'end') {
    return `${T.congrats} ${state.winners.map((win) => `${who(win.playerId)}: ${SETTINGS.prizes[win.prizeIdx].name}.`).join(' ')}`;
  }
  return '';
}

/** Announced once each time it changes; the strings may carry line breaks meant for the screen. */
function say(text: string): void {
  const plain = text.replace(/<[^>]+>/g, ' ').trim();
  if (live.textContent !== plain) live.textContent = plain;
}

// ------------------------------------------------------------------ input

let logoSrc = '';
const LOCAL_LOGOS = ['local/logo.png', 'local/logo.webp', 'local/logo.svg', 'local/logo.jpg'];

/**
 * Loads the title logo. With `cutout`, the near-white background connected to
 * the image's edges is made transparent (whites inside the artwork are kept)
 * and the empty margin is cropped away. Resolves to '' if the file is missing.
 */
function loadLogo(url: string, cutout: boolean): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve('');
    img.onload = () => {
      if (!cutout) return resolve(url);
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const image = ctx.getImageData(0, 0, w, h);
      const px = image.data;
      const isWhite = (i: number) => px[i * 4] > 232 && px[i * 4 + 1] > 232 && px[i * 4 + 2] > 232;
      const cleared = new Uint8Array(w * h);
      const queue: number[] = [];
      const visit = (i: number) => {
        if (!cleared[i] && isWhite(i)) {
          cleared[i] = 1;
          queue.push(i);
        }
      };
      for (let x = 0; x < w; x++) {
        visit(x);
        visit((h - 1) * w + x);
      }
      for (let y = 0; y < h; y++) {
        visit(y * w);
        visit(y * w + w - 1);
      }
      while (queue.length) {
        const i = queue.pop()!;
        const x = i % w;
        if (x > 0) visit(i - 1);
        if (x < w - 1) visit(i + 1);
        if (i >= w) visit(i - w);
        if (i < w * (h - 1)) visit(i + w);
      }
      let [x0, y0, x1, y1] = [w, h, 0, 0];
      for (let i = 0; i < w * h; i++) {
        if (cleared[i]) {
          px[i * 4 + 3] = 0;
          continue;
        }
        const x = i % w;
        const y = (i - x) / w;
        // Soften the outline where it meets the removed background.
        if ((x > 0 && cleared[i - 1]) || (x < w - 1 && cleared[i + 1]) || (y > 0 && cleared[i - w]) || (y < h - 1 && cleared[i + w])) {
          px[i * 4 + 3] = 150;
        }
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      if (x1 < x0) return resolve(url);
      ctx.putImageData(image, 0, 0);
      const out = document.createElement('canvas');
      out.width = x1 - x0 + 1;
      out.height = y1 - y0 + 1;
      out.getContext('2d')!.drawImage(canvas, -x0, -y0);
      resolve(out.toDataURL('image/png'));
    };
    img.src = url;
  });
}

let armedNew = false;
let armTimer = 0;

/** Wiping the game needs two clicks, so a slip of the mouse cannot end the show. */
function requestNewGame(): void {
  if (!armedNew) {
    armedNew = true;
    armTimer = window.setTimeout(() => {
      armedNew = false;
      if (!busy()) render();
    }, 3500);
    render();
    return;
  }
  clearTimeout(armTimer);
  armedNew = false;
  state = freshState();
  pendingSave = null;
  history.length = 0;
  localStorage.removeItem(SAVE_KEY);
  render();
}

/** Every button and every shortcut goes through here. */
function act(action: string): void {
  sfx.unlock();
  if (action === 'fullscreen') {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen();
    return;
  }
  if (busy()) return;
  if (action === 'update') {
    if (state.phase === 'title' && offline?.update) offline.apply();
    return;
  }
  if (action === 'setup') {
    if (state.phase === 'title') setup?.open();
    return;
  }
  if (action === 'undo') undo();
  else if (action === 'newgame') requestNewGame();
  else if (action === 'submit') submitEntry();
  else if (action === 'advance') advance();
  else if (action === 'space') onSpace();
  else if (action === 'order1') chooseOrder(true);
  else if (action === 'order2') chooseOrder(false);
}

document.addEventListener('click', (e) => {
  const button = (e.target as Element).closest<HTMLElement>('[data-action]');
  if (button) act(button.dataset.action!);
});
// Any click wakes the audio, so a click on the title screen starts the genérico.
document.addEventListener('pointerdown', () => sfx.unlock());
// Buttons never take focus, so typing keeps going to the name/bid field.
document.addEventListener('mousedown', (e) => {
  // Personalizar is an ordinary form: its buttons and fields keep normal focus.
  if ((e.target as Element).closest('button') && !(e.target as Element).closest('.panel, .p-peek-back')) e.preventDefault();
});

window.addEventListener('keydown', (e) => {
  // While Personalizar is open, keys belong to it.
  if (setup?.isOpen) return;
  // Enter on a focused link opens the link; it doesn't also advance the show.
  if (e.key === 'Enter' && e.target instanceof HTMLAnchorElement) return;
  sfx.unlock();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    act('undo');
    return;
  }
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  // Tab moves between the field and the corner tools, and a tool is pressed like any button.
  if (e.key === 'Tab' || e.key === 'Shift') return;
  if ((e.key === 'Enter' || e.key === ' ') && tools.contains(document.activeElement)) return;

  if (entryMode()) {
    if (e.key === 'Enter') act('submit');
    else entry.focus();
    return;
  }
  if (e.key === 'Enter') act('advance');
  else if (e.key === ' ') {
    e.preventDefault();
    act('space');
  } else if (e.key === '1' || e.key === '2') {
    // Keep the digit out of the bid field that opens next.
    e.preventDefault();
    act(e.key === '1' ? 'order1' : 'order2');
  } else if (e.key.toLowerCase() === 'n' && (state.phase !== 'title' || pendingSave)) {
    act('newgame');
  } else if (e.key.toLowerCase() === 'f') {
    act('fullscreen');
  } else if (e.key.toLowerCase() === 'p' && state.phase === 'title') {
    act('setup');
  } else if (e.key.toLowerCase() === 'u' && state.phase === 'title') {
    act('update');
  }
});

function meterLoop(): void {
  const fill = document.getElementById('meter-fill');
  if (fill) fill.style.width = `${meterPower() * 100}%`;
  requestAnimationFrame(meterLoop);
}

async function boot(): Promise<void> {
  // Screen readers and the browser's own tools read the page in the game's language.
  document.documentElement.lang = SETTINGS.language;
  // The wheel and the bottle label draw text on canvases, so the font must be ready.
  await document.fonts.load('64px Bungee').catch(() => undefined);
  stage = new Stage(document.getElementById('stage') as HTMLCanvasElement);
  // A logo dropped into public/local/ wins over the one in config.ts; with neither, the lettering shows.
  // It's looked for before the sounds load, so the title screen doesn't wait behind them.
  for (const file of [...LOCAL_LOGOS, SETTINGS.logoImage].filter(Boolean)) {
    logoSrc = await loadLogo(`${import.meta.env.BASE_URL}${file}`, SETTINGS.logoCutout);
    if (logoSrc) break;
  }
  render();
  // Load the sounds now; they stay silent until the first click or key press.
  sfx.unlock();
  meterLoop();
  setup = new Setup({
    apply(next) {
      applySettings(next);
      followLanguage();
      derive();
      document.documentElement.lang = SETTINGS.language;
      // A game in progress carries on only if its rules and prizes are unchanged.
      pendingSave = loadSave();
      render();
    },
    preview(next) {
      preview = next;
      render();
    },
    closed() {
      preview = null;
      refocusSetup = true;
      render();
    },
    test() {
      sfx.unlock();
      sfx.play('vitoria');
      confetti.burst(180);
    },
    game: savedGame,
  });
  offline = startOffline(() => {
    if (state.phase === 'title') render();
  });
  if (import.meta.env.DEV) Object.assign(window, { game: { stage, sfx, getState: () => state } });
}

void boot();
