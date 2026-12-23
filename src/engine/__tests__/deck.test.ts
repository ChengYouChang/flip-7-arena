import { describe, expect, it } from 'vitest';
import { buildClassicDeck, buildVengeanceDeck, shuffleCards } from '../deck';

describe('Classic Flip 7 Deck (94 cards)', () => {
  it('has exactly 94 unique cards matching official counts', () => {
    const deck = buildClassicDeck();
    expect(deck).toHaveLength(94);
    expect(new Set(deck.map((c) => c.id)).size).toBe(94);

    const nums = deck.filter((c) => c.category === 'number');
    expect(nums).toHaveLength(79);
    expect(nums.filter((c) => c.value === 0)).toHaveLength(1);
    for (let v = 1; v <= 12; v++) {
      expect(nums.filter((c) => c.value === v)).toHaveLength(v);
    }

    const mods = deck.filter((c) => c.category === 'modifier');
    expect(mods).toHaveLength(6);
    expect(mods.filter((c) => c.kind === 'times2')).toHaveLength(1);
    expect(mods.filter((c) => c.kind === 'plus').map((c) => c.value).sort((a, b) => a - b)).toEqual([
      2, 4, 6, 8, 10,
    ]);

    const acts = deck.filter((c) => c.category === 'action');
    expect(acts).toHaveLength(9);
    expect(acts.filter((c) => c.kind === 'freeze')).toHaveLength(3);
    expect(acts.filter((c) => c.kind === 'flip_three')).toHaveLength(3);
    expect(acts.filter((c) => c.kind === 'second_chance')).toHaveLength(3);
  });

  it('shuffles deterministically with the same seed', () => {
    const deck = buildClassicDeck();
    const a = shuffleCards(deck, 12345);
    const b = shuffleCards(deck, 12345);
    expect(a.cards.map((c) => c.id)).toEqual(b.cards.map((c) => c.id));
  });
});

describe('Flip 7: With a Vengeance Deck (108 cards)', () => {
  it('has exactly 108 unique cards matching official counts', () => {
    const deck = buildVengeanceDeck();
    expect(deck).toHaveLength(108);
    expect(new Set(deck.map((c) => c.id)).size).toBe(108);

    const nums = deck.filter((c) => c.category === 'number');
    expect(nums).toHaveLength(92);
    expect(nums.filter((c) => c.value === 0 && c.special === 'zero_curse')).toHaveLength(1);
    expect(nums.filter((c) => c.value === 7)).toHaveLength(7);
    expect(nums.filter((c) => c.value === 7 && c.special === 'unlucky_7')).toHaveLength(1);
    expect(nums.filter((c) => c.value === 13)).toHaveLength(13);
    expect(nums.filter((c) => c.value === 13 && c.special === 'lucky_13')).toHaveLength(1);

    const mods = deck.filter((c) => c.category === 'modifier');
    expect(mods).toHaveLength(6);
    expect(mods.filter((c) => c.kind === 'div2')).toHaveLength(1);
    expect(mods.filter((c) => c.kind === 'minus').map((c) => c.value).sort((a, b) => a - b)).toEqual([
      -10, -8, -6, -4, -2,
    ]);

    const acts = deck.filter((c) => c.category === 'action');
    expect(acts).toHaveLength(10);
    for (const kind of ['just_one_more', 'flip_four', 'swap', 'steal', 'discard'] as const) {
      expect(acts.filter((c) => c.kind === kind)).toHaveLength(2);
    }
  });
});
