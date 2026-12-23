import { describe, expect, it } from 'vitest';
import { calculateScore, hasDuplicateBust, isFlip7, wouldCardBust } from '../scoring';
import type { NumberCard } from '../types';

const num = (v: number, special?: NumberCard['special']): NumberCard => ({
  id: `n-${v}-${special ?? 'std'}-${Math.random()}`,
  category: 'number',
  value: v,
  special,
});

describe('Official Flip 7 Classic Scoring', () => {
  it('scores worked example: numbers 12,9,7,3,0 with x2 and +4 = 66', () => {
    const res = calculateScore(
      {
        numberCards: [num(12), num(9), num(7), num(3), num(0)],
        modifierCards: [
          { id: 'x2', category: 'modifier', kind: 'times2', value: 2 },
          { id: '+4', category: 'modifier', kind: 'plus', value: 4 },
        ],
        status: 'stayed',
      },
      'classic'
    );
    expect(res.numberSum).toBe(31);
    expect(res.afterMultiplier).toBe(62);
    expect(res.finalScore).toBe(66);
  });

  it('scores Flip 7 bonus AFTER x2 (never doubled!)', () => {
    const res = calculateScore(
      {
        numberCards: [num(1), num(2), num(3), num(4), num(5), num(6), num(0)],
        modifierCards: [{ id: 'x2', category: 'modifier', kind: 'times2', value: 2 }],
        status: 'flip7',
      },
      'classic'
    );
    expect(isFlip7([num(1), num(2), num(3), num(4), num(5), num(6), num(0)])).toBe(true);
    expect(res.numberSum).toBe(21);
    expect(res.afterMultiplier).toBe(42);
    expect(res.flip7Bonus).toBe(15);
    expect(res.finalScore).toBe(57);
  });

  it('scores 0 on bust even with +10 modifier', () => {
    const res = calculateScore(
      {
        numberCards: [num(11), num(11), num(6)],
        modifierCards: [{ id: '+10', category: 'modifier', kind: 'plus', value: 10 }],
        status: 'busted',
      },
      'classic'
    );
    expect(res.finalScore).toBe(0);
  });
});

describe('Official Vengeance Scoring & Specials', () => {
  it('applies ÷2 rounded down, then subtracts penalties, clamped to >= 0', () => {
    const res = calculateScore(
      {
        numberCards: [num(11), num(4)], // 15 -> floor(7.5)=7 -> 7 - 10 = -3 -> 0
        modifierCards: [
          { id: 'd2', category: 'modifier', kind: 'div2', value: 2 },
          { id: 'm10', category: 'modifier', kind: 'minus', value: -10 },
        ],
        status: 'stayed',
      },
      'vengeance'
    );
    expect(res.afterMultiplier).toBe(7);
    expect(res.finalScore).toBe(0);
  });

  it('allows negative round scores in Brutal Mode', () => {
    const res = calculateScore(
      {
        numberCards: [num(4)],
        modifierCards: [{ id: 'm10', category: 'modifier', kind: 'minus', value: -10 }],
        status: 'stayed',
      },
      'vengeance',
      { brutalMode: true }
    );
    expect(res.finalScore).toBe(-6);
  });

  it('The Zero makes score 0 unless player Flips 7', () => {
    const cursed = calculateScore(
      {
        numberCards: [num(0, 'zero_curse'), num(12), num(10)],
        modifierCards: [],
        status: 'frozen',
      },
      'vengeance'
    );
    expect(cursed.zeroCurseApplied).toBe(true);
    expect(cursed.finalScore).toBe(0);

    const redeemed = calculateScore(
      {
        numberCards: [num(0, 'zero_curse'), num(1), num(2), num(3), num(4), num(5), num(6)],
        modifierCards: [],
        status: 'flip7',
      },
      'vengeance'
    );
    expect(redeemed.zeroCurseApplied).toBe(false);
    expect(redeemed.finalScore).toBe(21 + 15);
  });

  it('Lucky 13 allows two 13s, third busts; Unlucky 7 never busts on draw', () => {
    const lucky = num(13, 'lucky_13');
    const reg13a = num(13);
    const reg13b = num(13);
    expect(wouldCardBust([reg13a], lucky)).toBe(false);
    expect(wouldCardBust([lucky], reg13a)).toBe(false);
    expect(wouldCardBust([lucky, reg13a], reg13b)).toBe(true);
    expect(hasDuplicateBust([lucky, reg13a])).toBe(false);
    expect(hasDuplicateBust([lucky, reg13a, reg13b])).toBe(true);

    expect(wouldCardBust([num(7)], num(7, 'unlucky_7'))).toBe(false);
  });
});
