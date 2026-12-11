// Pure game rules. All money is in integer cents.

/** Order of the values around the wheel. */
export const WHEEL_VALUES = [
  5, 100, 15, 80, 35, 60, 20, 40, 75, 55, 95, 50, 85, 30, 65, 10, 45, 70, 25, 90,
];

/** Parses "12", "12,5", "12.50", "12,50 €" into cents. Null when invalid. */
export function parseBid(raw: string): number | null {
  const s = raw.replace(/[€\s]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const cents = Math.round(parseFloat(s) * 100);
  return cents > 0 ? cents : null;
}

export function formatEuro(cents: number): string {
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')} €`;
}

/**
 * How a round is won:
 *  - 'under':   the closest bid without going over; if everyone is over, they bid again
 *  - 'closest': the closest bid, over or under; at the same distance, the bid under wins
 */
export type BidRule = 'under' | 'closest';

/** Bid indices from best to worst under a rule. Equal bids keep their order. */
export function rankBids(bids: number[], price: number, rule: BidRule = 'under'): number[] {
  const distance = (b: number) => Math.abs(price - b);
  return bids
    .map((_, i) => i)
    .sort((x, y) => {
      const [a, b] = [bids[x], bids[y]];
      const [aUnder, bUnder] = [a <= price, b <= price];
      if (rule === 'under' && aUnder !== bUnder) return aUnder ? -1 : 1;
      return distance(a) - distance(b) || Number(bUnder) - Number(aUnder) || x - y;
    });
}

/** Index of the winning bid, or -1 when nobody wins (everyone over, under the 'under' rule). */
export function bidWinner(bids: number[], price: number, rule: BidRule = 'under'): number {
  const best = rankBids(bids, price, rule)[0];
  if (best === undefined) return -1;
  return rule === 'under' && bids[best] > price ? -1 : best;
}

/** Who earns a seat at the wheel from a round. */
export type WheelRule = 'runnerUp' | 'losers' | 'everyone';

/**
 * Index of the second-best bid, after the winner: under the 'under' rule, the
 * closest without going over, or if every other bid is over, the one that is
 * least over. -1 when there is nobody but the winner.
 */
export function runnerUp(bids: number[], price: number, rule: BidRule = 'under'): number {
  const winner = bidWinner(bids, price, rule);
  return rankBids(bids, price, rule).find((i) => i !== winner) ?? -1;
}

/** Indices of the bidders who go on to the wheel after a round is won. */
export function wheelSeats(bids: number[], price: number, rule: WheelRule, bidRule: BidRule = 'under'): number[] {
  const winner = bidWinner(bids, price, bidRule);
  if (rule === 'everyone') return bids.map((_, i) => i);
  if (rule === 'losers') return bids.map((_, i) => i).filter((i) => i !== winner);
  const second = runnerUp(bids, price, bidRule);
  return second < 0 ? [] : [second];
}

/** Sum of the spins; going over 100 is a bust and scores 0. */
export function wheelScore(spins: number[]): number {
  const total = spins.reduce((a, b) => a + b, 0);
  return total > 100 ? 0 : total;
}

/** Descending lexicographic comparison; missing entries count as 0. */
export function compareKeys(a: number[], b: number[]): number {
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const d = (b[i] ?? 0) - (a[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

export interface WheelEntry {
  id: number;
  /** [score, tiebreak spin 1, tiebreak spin 2, ...] */
  key: number[];
}

/**
 * Ranks wheel results. `tied` lists everyone in a tie that still has to be
 * broken to know who is 1st and who is 2nd (the `cut`).
 */
export function rankWheel(entries: WheelEntry[], cut = 2): { sorted: number[]; tied: number[] } {
  const s = [...entries].sort((x, y) => compareKeys(x.key, y.key));
  const tied: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const group = s.filter((e) => compareKeys(e.key, s[i].key) === 0);
    const first = s.indexOf(group[0]);
    if (group.length > 1 && first < cut) tied.push(s[i].id);
  }
  return { sorted: s.map((e) => e.id), tied };
}

export interface RoundWin {
  playerId: number;
  /** The winning bid and the real price, in cents. */
  bid: number;
  price: number;
}

/**
 * The finalists when there is no wheel: the round winners whose winning bid
 * came closest to its price, measured as a share of the price so cheap and
 * dear prizes count the same. At an equal share, the earlier round goes first.
 */
export function closestWinners(wins: RoundWin[], count = 2): number[] {
  const share = (w: RoundWin) => Math.abs(w.price - w.bid) / w.price;
  return wins
    .map((w, i) => ({ id: w.playerId, share: share(w), i }))
    .sort((a, b) => a.share - b.share || a.i - b.i)
    .slice(0, count)
    .map((w) => w.id);
}
