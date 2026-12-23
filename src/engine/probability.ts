import { buildDeck } from './deck';
import { calculateScore, wouldCardBust } from './scoring';
import type { Card, GameState, Player } from './types';

export interface ValueCount {
  value: number;
  totalInDeck: number;
  remaining: number;
  /** Would drawing this number bust the inspected player (ignoring Second Chance)? */
  isDanger: boolean;
  /** Is this number special-safe (e.g. Lucky 13 slot)? */
  isHeld: boolean;
}

export interface OddsReport {
  remainingCards: number;
  usingReshuffledPool: boolean;
  bustCount: number;
  safeNumberCount: number;
  modifierCount: number;
  actionCount: number;
  /** Raw chance the next draw is a duplicate number card */
  rawBustProb: number;
  /** Effective bust chance (0 if holding Second Chance!) */
  effectiveBustProb: number;
  safeProb: number;
  modifierProb: number;
  actionProb: number;
  currentScore: number;
  /** Expected round score change if hitting ONCE and then staying (ignoring future chaining) */
  evDelta: number;
  /** Expected round score if hitting once */
  evAfterHit: number;
  /** Whether EV math favors HIT or STAY */
  recommendation: 'hit' | 'stay';
  /** Number of cards still needed to achieve Flip 7 */
  cardsToFlip7: number;
  /** Remaining distribution for number cards 0..12/13 */
  distribution: ValueCount[];
  remainingModifiers: Array<{ label: string; count: number }>;
  remainingActions: Array<{ kind: string; count: number }>;
}

/**
 * Computes exact remaining card counts strictly from public knowledge:
 * Full deck minus all cards currently face-up in front of players and in the discard pile.
 * Never peeks at deck order!
 */
export function getRemainingPool(state: GameState): { pool: Card[]; usingReshuffledPool: boolean } {
  const full = buildDeck(state.config.edition);
  const seenIds = new Set<string>();

  for (const p of state.players) {
    for (const c of p.numberCards) seenIds.add(c.id);
    for (const c of p.modifierCards) seenIds.add(c.id);
    if (p.secondChanceCard) seenIds.add(p.secondChanceCard.id);
  }
  for (const c of state.discardPile) seenIds.add(c.id);

  const unseen = full.filter((c) => !seenIds.has(c.id));
  if (unseen.length > 0) {
    return { pool: unseen, usingReshuffledPool: false };
  }

  // Deck is empty and will immediately reshuffle discard pile on next draw
  return { pool: [...state.discardPile], usingReshuffledPool: true };
}

export function computeOdds(state: GameState, player: Player): OddsReport {
  const { edition, brutalMode } = state.config;
  const maxNumber = edition === 'classic' ? 12 : 13;
  const full = buildDeck(edition);
  const { pool, usingReshuffledPool } = getRemainingPool(state);

  const totalByVal = new Map<number, number>();
  for (const c of full) {
    if (c.category === 'number') {
      totalByVal.set(c.value, (totalByVal.get(c.value) ?? 0) + 1);
    }
  }

  const remByVal = new Map<number, number>();
  const modMap = new Map<string, number>();
  const actMap = new Map<string, number>();

  let bustCount = 0;
  let safeNumberCount = 0;
  let modifierCount = 0;
  let actionCount = 0;

  const currentScore = calculateScore(player, edition, {
    brutalMode,
    forceCalculate: true,
  }).finalScore;

  let expectedSum = 0;

  for (const c of pool) {
    if (c.category === 'number') {
      remByVal.set(c.value, (remByVal.get(c.value) ?? 0) + 1);
      const busts = wouldCardBust(player.numberCards, c);
      if (busts) {
        bustCount++;
        if (player.hasSecondChance) {
          // Second Chance absorbs the bust, keeping current score!
          expectedSum += currentScore;
        } else {
          // Bust scores 0
          expectedSum += 0;
        }
      } else {
        safeNumberCount++;
        if (c.special === 'unlucky_7') {
          expectedSum += 7;
        } else {
          const nextHand = {
            numberCards: [...player.numberCards, c],
            modifierCards: player.modifierCards,
            status: 'active' as const,
          };
          expectedSum += calculateScore(nextHand, edition, {
            brutalMode,
            forceCalculate: true,
          }).finalScore;
        }
      }
    } else if (c.category === 'modifier') {
      modifierCount++;
      const label =
        c.kind === 'times2' ? '×2' : c.kind === 'div2' ? '÷2' : c.value > 0 ? `+${c.value}` : `${c.value}`;
      modMap.set(label, (modMap.get(label) ?? 0) + 1);

      if (c.kind === 'plus' || c.kind === 'times2') {
        const nextHand = {
          numberCards: player.numberCards,
          modifierCards: [...player.modifierCards, c],
          status: 'active' as const,
        };
        expectedSum += calculateScore(nextHand, edition, {
          brutalMode,
          forceCalculate: true,
        }).finalScore;
      } else {
        // In Vengeance, negative modifiers can be dumped on opponents if others are active
        const otherTargets = state.players.filter((p) => p.id !== player.id && p.status !== 'busted');
        if (otherTargets.length > 0) {
          expectedSum += currentScore;
        } else {
          const nextHand = {
            numberCards: player.numberCards,
            modifierCards: [...player.modifierCards, c],
            status: 'active' as const,
          };
          expectedSum += calculateScore(nextHand, edition, {
            brutalMode,
            forceCalculate: true,
          }).finalScore;
        }
      }
    } else {
      actionCount++;
      actMap.set(c.kind, (actMap.get(c.kind) ?? 0) + 1);
      // Approximate action cards as neutral/slightly positive value
      if (c.kind === 'second_chance' && !player.hasSecondChance) {
        expectedSum += currentScore + 6;
      } else {
        expectedSum += currentScore;
      }
    }
  }

  const remainingCards = pool.length || 1;
  const rawBustProb = bustCount / remainingCards;
  const effectiveBustProb = player.hasSecondChance ? 0 : rawBustProb;
  const evAfterHit = expectedSum / remainingCards;
  const evDelta = evAfterHit - currentScore;

  const heldValues = new Set(player.numberCards.map((c) => c.value));
  const distribution: ValueCount[] = [];
  for (let v = 0; v <= maxNumber; v++) {
    const sampleCard = { id: 'sim', category: 'number' as const, value: v };
    const isDanger = wouldCardBust(player.numberCards, sampleCard);
    distribution.push({
      value: v,
      totalInDeck: totalByVal.get(v) ?? 0,
      remaining: remByVal.get(v) ?? 0,
      isDanger,
      isHeld: heldValues.has(v),
    });
  }

  const hasZeroCurse =
    edition === 'vengeance' && player.numberCards.some((c) => c.special === 'zero_curse');

  return {
    remainingCards: pool.length,
    usingReshuffledPool,
    bustCount,
    safeNumberCount,
    modifierCount,
    actionCount,
    rawBustProb,
    effectiveBustProb,
    safeProb: (safeNumberCount + modifierCount) / remainingCards,
    modifierProb: modifierCount / remainingCards,
    actionProb: actionCount / remainingCards,
    currentScore,
    evDelta,
    evAfterHit,
    recommendation:
      hasZeroCurse || player.numberCards.length === 0 || player.hasSecondChance || evDelta > 0
        ? 'hit'
        : 'stay',
    cardsToFlip7: Math.max(0, 7 - player.numberCards.length),
    distribution,
    remainingModifiers: Array.from(modMap.entries()).map(([label, count]) => ({ label, count })),
    remainingActions: Array.from(actMap.entries()).map(([kind, count]) => ({ kind, count })),
  };
}
