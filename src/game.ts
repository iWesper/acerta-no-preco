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

/** Index of the bid closest to the price without going over, or -1 if all are over. */
export function bidWinner(bids: number[], price: number): number {
  let best = -1;
  bids.forEach((b, i) => {
    if (b <= price && (best < 0 || b > bids[best])) best = i;
  });
  return best;
}

/** Who earns a seat at the wheel from a round. */
export type WheelRule = 'runnerUp' | 'losers' | 'everyone';

/**
 * Index of the second-best bid: the closest to the price without going over,
 * after the winner. If every other bid is over, the one that is least over.
 * -1 when there is nobody but the winner.
 */
export function runnerUp(bids: number[], price: number): number {
  const winner = bidWinner(bids, price);
  let best = -1;
  bids.forEach((b, i) => {
    if (i === winner) return;
    if (best < 0) return void (best = i);
    const cur = bids[best];
    const better = b <= price ? cur > price || b > cur : cur > price && b < cur;
    if (better) best = i;
  });
  return best;
}

/** Indices of the bidders who go on to the wheel after a round is won. */
export function wheelSeats(bids: number[], price: number, rule: WheelRule): number[] {
  const winner = bidWinner(bids, price);
  if (rule === 'everyone') return bids.map((_, i) => i);
  if (rule === 'losers') return bids.map((_, i) => i).filter((i) => i !== winner);
  const second = runnerUp(bids, price);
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
