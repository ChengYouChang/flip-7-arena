import type { Card, Edition } from './types';

/** Deterministic mulberry32 PRNG returning [0, 1) and next seed */
export function nextRand(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, (state + 0x6d2b79f5) | 0];
}

export function shuffleCards<T>(items: T[], rngState: number): { cards: T[]; rngState: number } {
  const arr = [...items];
  let seed = rngState;
  for (let i = arr.length - 1; i > 0; i--) {
    const [r, nextSeed] = nextRand(seed);
    seed = nextSeed;
    const j = Math.floor(r * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return { cards: arr, rngState: seed };
}

/**
 * Official Classic Flip 7 deck (94 cards):
 * - Numbers (79): 0 (x1), 1 (x1), 2 (x2), ..., 12 (x12)
 * - Modifiers (6): +2, +4, +6, +8, +10, x2 (x1 each)
 * - Actions (9): Freeze (x3), Flip Three (x3), Second Chance (x3)
 */
export function buildClassicDeck(): Card[] {
  const deck: Card[] = [];

  deck.push({ id: 'c-n-0-0', category: 'number', value: 0 });
  for (let v = 1; v <= 12; v++) {
    for (let i = 0; i < v; i++) {
      deck.push({ id: `c-n-${v}-${i}`, category: 'number', value: v });
    }
  }

  for (const val of [2, 4, 6, 8, 10]) {
    deck.push({ id: `c-m-plus-${val}`, category: 'modifier', kind: 'plus', value: val });
  }
  deck.push({ id: 'c-m-x2', category: 'modifier', kind: 'times2', value: 2 });

  for (let i = 0; i < 3; i++) {
    deck.push({ id: `c-a-freeze-${i}`, category: 'action', kind: 'freeze' });
    deck.push({ id: `c-a-flip3-${i}`, category: 'action', kind: 'flip_three' });
    deck.push({ id: `c-a-sc-${i}`, category: 'action', kind: 'second_chance' });
  }

  return deck;
}

/**
 * Official Flip 7: With a Vengeance deck (108 cards):
 * - Numbers (92):
 *   - 0 (The Zero) x1
 *   - 1..6 (v copies each)
 *   - 7 x6 + Unlucky 7 x1
 *   - 8..12 (v copies each)
 *   - 13 x12 + Lucky 13 x1
 * - Modifiers (6): -2, -4, -6, -8, -10, ÷2 (x1 each)
 * - Actions (10): Just One More (x2), Flip Four (x2), Swap (x2), Steal (x2), Discard (x2)
 */
export function buildVengeanceDeck(): Card[] {
  const deck: Card[] = [];

  deck.push({ id: 'v-n-0-0', category: 'number', value: 0, special: 'zero_curse' });
  for (let v = 1; v <= 13; v++) {
    if (v === 7) {
      for (let i = 0; i < 6; i++) {
        deck.push({ id: `v-n-7-${i}`, category: 'number', value: 7 });
      }
      deck.push({ id: 'v-n-7-unlucky', category: 'number', value: 7, special: 'unlucky_7' });
    } else if (v === 13) {
      for (let i = 0; i < 12; i++) {
        deck.push({ id: `v-n-13-${i}`, category: 'number', value: 13 });
      }
      deck.push({ id: 'v-n-13-lucky', category: 'number', value: 13, special: 'lucky_13' });
    } else {
      for (let i = 0; i < v; i++) {
        deck.push({ id: `v-n-${v}-${i}`, category: 'number', value: v });
      }
    }
  }

  for (const val of [-2, -4, -6, -8, -10]) {
    deck.push({ id: `v-m-minus-${val}`, category: 'modifier', kind: 'minus', value: val });
  }
  deck.push({ id: 'v-m-div2', category: 'modifier', kind: 'div2', value: 2 });

  for (let i = 0; i < 2; i++) {
    deck.push({ id: `v-a-jom-${i}`, category: 'action', kind: 'just_one_more' });
    deck.push({ id: `v-a-flip4-${i}`, category: 'action', kind: 'flip_four' });
    deck.push({ id: `v-a-swap-${i}`, category: 'action', kind: 'swap' });
    deck.push({ id: `v-a-steal-${i}`, category: 'action', kind: 'steal' });
    deck.push({ id: `v-a-discard-${i}`, category: 'action', kind: 'discard' });
  }

  return deck;
}

export function buildDeck(edition: Edition): Card[] {
  return edition === 'classic' ? buildClassicDeck() : buildVengeanceDeck();
}

export function isNegativeModifier(card: Card): boolean {
  return card.category === 'modifier' && (card.kind === 'minus' || card.kind === 'div2');
}

export function getCardLabel(card: Card): string {
  if (card.category === 'number') {
    if (card.special === 'unlucky_7') return '7!';
    if (card.special === 'lucky_13') return '13★';
    if (card.special === 'zero_curse') return '0!';
    return String(card.value);
  }
  if (card.category === 'modifier') {
    if (card.kind === 'times2') return '×2';
    if (card.kind === 'div2') return '÷2';
    if (card.kind === 'plus') return `+${card.value}`;
    return `${card.value}`;
  }
  switch (card.kind) {
    case 'freeze':
      return 'FREEZE';
    case 'flip_three':
      return 'FLIP 3';
    case 'second_chance':
      return '2ND';
    case 'just_one_more':
      return '+1 STAY';
    case 'flip_four':
      return 'FLIP 4';
    case 'swap':
      return 'SWAP';
    case 'steal':
      return 'STEAL';
    case 'discard':
      return 'DISCARD';
  }
}

export function getCardName(card: Card, locale: 'zh-TW' | 'en'): string {
  if (card.category === 'number') {
    if (card.special === 'unlucky_7') return locale === 'zh-TW' ? '厄運 7' : 'Unlucky 7';
    if (card.special === 'lucky_13') return locale === 'zh-TW' ? '幸運 13' : 'Lucky 13';
    if (card.special === 'zero_curse') return locale === 'zh-TW' ? '歸零 0' : 'The Zero';
    return locale === 'zh-TW' ? `數字 ${card.value}` : `Number ${card.value}`;
  }
  if (card.category === 'modifier') {
    if (card.kind === 'times2') return '×2';
    if (card.kind === 'div2') return '÷2';
    return card.value > 0 ? `+${card.value}` : `${card.value}`;
  }
  const map: Record<string, [string, string]> = {
    freeze: ['凍結', 'Freeze'],
    flip_three: ['連翻三張', 'Flip Three'],
    second_chance: ['第二次機會', 'Second Chance'],
    just_one_more: ['再抽一張並停牌', 'Just One More'],
    flip_four: ['連翻四張', 'Flip Four'],
    swap: ['交換', 'Swap'],
    steal: ['竊取', 'Steal'],
    discard: ['棄牌', 'Discard'],
  };
  const [zh, en] = map[card.kind];
  return locale === 'zh-TW' ? zh : en;
}
