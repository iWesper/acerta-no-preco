import { describe, expect, it } from 'vitest';
import { WHEEL_VALUES, bidWinner, closestWinners, formatEuro, parseBid, rankBids, rankWheel, runnerUp, wheelScore, wheelSeats } from './game';

describe('parseBid', () => {
  it('accepts comma, dot and euro sign', () => {
    expect(parseBid('12')).toBe(1200);
    expect(parseBid('12,5')).toBe(1250);
    expect(parseBid('12.50 €')).toBe(1250);
    expect(parseBid('19,99')).toBe(1999);
  });
  it('rejects junk and zero', () => {
    expect(parseBid('')).toBeNull();
    expect(parseBid('abc')).toBeNull();
    expect(parseBid('0')).toBeNull();
    expect(parseBid('1,234')).toBeNull();
  });
});

describe('formatEuro', () => {
  it('pads cents', () => {
    expect(formatEuro(1205)).toBe('12,05 €');
    expect(formatEuro(500)).toBe('5,00 €');
  });
});

describe('bidWinner', () => {
  it('picks the closest bid without going over', () => {
    expect(bidWinner([1000, 1400, 1600], 1499)).toBe(1);
  });
  it('an exact bid wins', () => {
    expect(bidWinner([1499, 1400], 1499)).toBe(0);
  });
  it('returns -1 when everyone is over', () => {
    expect(bidWinner([1500, 2000], 1499)).toBe(-1);
  });
});

describe('runnerUp', () => {
  it('is the next closest bid under the price', () => {
    expect(runnerUp([1000, 1400, 1200], 1499)).toBe(2);
  });
  it('prefers a bid under the price to one over it', () => {
    expect(runnerUp([500, 1400, 1600], 1499)).toBe(0);
  });
  it('falls back to the least over when the others are all over', () => {
    expect(runnerUp([2500, 1400, 1600], 1499)).toBe(2);
  });
  it('is -1 with a single bidder', () => {
    expect(runnerUp([1400], 1499)).toBe(-1);
  });
});

describe('wheelSeats', () => {
  const bids = [1000, 1400, 1600];
  it('runnerUp sends only the second best', () => {
    expect(wheelSeats(bids, 1499, 'runnerUp')).toEqual([0]);
  });
  it('losers sends everyone but the winner', () => {
    expect(wheelSeats(bids, 1499, 'losers')).toEqual([0, 2]);
  });
  it('everyone sends the winner too', () => {
    expect(wheelSeats(bids, 1499, 'everyone')).toEqual([0, 1, 2]);
  });
});

describe('wheel', () => {
  it('has the 20 values from 5 to 100', () => {
    expect([...WHEEL_VALUES].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 20 }, (_, i) => (i + 1) * 5),
    );
  });
  it('busts over 100', () => {
    expect(wheelScore([60, 40])).toBe(100);
    expect(wheelScore([60, 45])).toBe(0);
  });
  it('ranks without ties', () => {
    const r = rankWheel([
      { id: 0, key: [50] },
      { id: 1, key: [95] },
      { id: 2, key: [0] },
    ]);
    expect(r.sorted).toEqual([1, 0, 2]);
    expect(r.tied).toEqual([]);
  });
  it('flags ties that matter for the top two', () => {
    const r = rankWheel([
      { id: 0, key: [90] },
      { id: 1, key: [70] },
      { id: 2, key: [70] },
      { id: 3, key: [20] },
      { id: 4, key: [20] },
    ]);
    expect(r.tied.sort()).toEqual([1, 2]);
  });
  it('flags a tie for first place and resolves it with tiebreak spins', () => {
    const tie = rankWheel([
      { id: 0, key: [90] },
      { id: 1, key: [90] },
      { id: 2, key: [70] },
    ]);
    expect(tie.tied.sort()).toEqual([0, 1]);
    const done = rankWheel([
      { id: 0, key: [90, 30] },
      { id: 1, key: [90, 55] },
      { id: 2, key: [70] },
    ]);
    expect(done.sorted).toEqual([1, 0, 2]);
    expect(done.tied).toEqual([]);
  });
  it('ignores ties below the cut', () => {
    const r = rankWheel([
      { id: 0, key: [90] },
      { id: 1, key: [80] },
      { id: 2, key: [0] },
      { id: 3, key: [0] },
    ]);
    expect(r.tied).toEqual([]);
  });
});

describe('bid rules', () => {
  it('closest: the nearest bid wins even when over', () => {
    expect(bidWinner([1000, 1550, 1200], 1499, 'closest')).toBe(1);
  });
  it('closest: there is always a winner', () => {
    expect(bidWinner([1500, 2000], 1499, 'closest')).toBe(0);
  });
  it('closest: at the same distance, the bid under wins', () => {
    expect(bidWinner([1100, 900], 1000, 'closest')).toBe(1);
  });
  it('closest: the runner-up is the next nearest', () => {
    expect(runnerUp([1000, 1550, 1200], 1499, 'closest')).toBe(2);
  });
  it('rankBids orders every bid from best to worst', () => {
    expect(rankBids([1000, 1600, 1400, 2500], 1499)).toEqual([2, 0, 1, 3]);
    expect(rankBids([1000, 1600, 1400, 2500], 1499, 'closest')).toEqual([2, 1, 0, 3]);
  });
});

describe('closestWinners', () => {
  const wins = [
    { playerId: 0, bid: 900, price: 1000 }, // 10 % off
    { playerId: 1, bid: 4900, price: 5000 }, // 2 % off
    { playerId: 2, bid: 1900, price: 2000 }, // 5 % off
  ];
  it('picks the two winners closest to their price, as a share of it', () => {
    expect(closestWinners(wins)).toEqual([1, 2]);
  });
  it('an equal share goes to the earlier round', () => {
    expect(closestWinners([
      { playerId: 5, bid: 90, price: 100 },
      { playerId: 6, bid: 900, price: 1000 },
      { playerId: 7, bid: 450, price: 500 },
    ])).toEqual([5, 6]);
  });
  it('counts a bid over the price by how far over it is', () => {
    expect(closestWinners([{ playerId: 0, bid: 1100, price: 1000 }, { playerId: 1, bid: 950, price: 1000 }], 1)).toEqual([1]);
  });
});
