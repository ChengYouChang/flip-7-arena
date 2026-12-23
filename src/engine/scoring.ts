import type { Edition, NumberCard, Player, ScoreBreakdown } from './types';

/**
 * Check if a player's number cards constitute a Flip 7.
 * Official rule: 7 unique number cards count (0 counts; Lucky 13 + regular 13 BOTH count as 2 separate cards toward Flip 7!).
 */
export function countFlip7Cards(numberCards: NumberCard[]): number {
  return numberCards.length;
}

export function isFlip7(numberCards: NumberCard[]): boolean {
  return numberCards.length >= 7;
}

/**
 * Check whether adding `incoming` to `existing` causes a duplicate bust.
 * Official Vengeance rules:
 * - Unlucky 7 never busts on arrival (it wipes other cards instead).
 * - Lucky 13 allows holding one regular 13 + Lucky 13 without busting; a 3rd 13 busts.
 */
export function wouldCardBust(existing: NumberCard[], incoming: NumberCard): boolean {
  if (incoming.special === 'unlucky_7') return false;

  const sameValue = existing.filter((c) => c.value === incoming.value);
  if (sameValue.length === 0) return false;

  if (incoming.value === 13) {
    const hasLucky = incoming.special === 'lucky_13' || existing.some((c) => c.special === 'lucky_13');
    if (hasLucky && sameValue.length === 1) {
      return false;
    }
  }
  return true;
}

/** Check if an entire line of number cards currently contains an illegal duplicate (e.g. after Swap/Steal). */
export function hasDuplicateBust(cards: NumberCard[]): boolean {
  const counts = new Map<number, number>();
  let hasLucky13 = false;
  for (const c of cards) {
    if (c.special === 'lucky_13') hasLucky13 = true;
    counts.set(c.value, (counts.get(c.value) ?? 0) + 1);
  }
  for (const [val, cnt] of counts.entries()) {
    if (val === 13 && hasLucky13 && cnt === 2) continue;
    if (cnt >= 2) return true;
  }
  return false;
}

/**
 * Calculate official round score breakdown in the exact rulebook order.
 *
 * Classic order:
 * 1. Sum number cards
 * 2. Double if ×2
 * 3. Add +2..+10 modifiers
 * 4. Add +15 if Flip 7
 *
 * Vengeance order:
 * 1. Sum number cards (if The Zero is present and NOT Flip 7, base becomes 0)
 * 2. Halve (floor) if ÷2
 * 3. Subtract -2..-10 modifiers (clamped to >= 0 unless brutalMode)
 * 4. Add +15 if Flip 7 (unless brutal Flip 7 chose to attack an opponent with -15)
 */
export function calculateScore(
  player: Pick<Player, 'numberCards' | 'modifierCards' | 'status'>,
  edition: Edition,
  options?: {
    brutalMode?: boolean;
    brutalFlip7UsedAsAttack?: boolean;
    brutalPenaltyDelta?: number; // e.g., -15 from another player's brutal Flip 7
    forceCalculate?: boolean; // Preview live hand even while active
  }
): ScoreBreakdown {
  const brutalMode = options?.brutalMode ?? false;
  const penaltyDelta = options?.brutalPenaltyDelta ?? 0;

  if (player.status === 'busted' && !options?.forceCalculate) {
    const finalScore = brutalMode ? penaltyDelta : 0;
    return {
      numberSum: 0,
      zeroCurseApplied: false,
      multiplierLabel: null,
      afterMultiplier: 0,
      modifierDelta: 0,
      flip7Bonus: 0,
      flip7PenaltyApplied: penaltyDelta !== 0,
      rawTotal: finalScore,
      finalScore,
      formula: penaltyDelta !== 0 ? `BUST (${penaltyDelta})` : 'BUST → 0',
    };
  }

  const numberSum = player.numberCards.reduce((acc, c) => acc + c.value, 0);
  const flipped7 = isFlip7(player.numberCards);
  const hasZeroCurse =
    edition === 'vengeance' && player.numberCards.some((c) => c.special === 'zero_curse') && !flipped7;

  let base = hasZeroCurse ? 0 : numberSum;
  let multiplierLabel: string | null = null;
  let afterMultiplier = base;

  const hasTimes2 = player.modifierCards.some((m) => m.kind === 'times2');
  const hasDiv2 = player.modifierCards.some((m) => m.kind === 'div2');

  if (edition === 'classic' && hasTimes2) {
    multiplierLabel = '×2';
    afterMultiplier = base * 2;
  } else if (edition === 'vengeance' && hasDiv2) {
    multiplierLabel = '÷2';
    afterMultiplier = Math.floor(base / 2);
  }

  const modifierDelta = player.modifierCards.reduce((acc, m) => {
    if (m.kind === 'plus' || m.kind === 'minus') return acc + m.value;
    return acc;
  }, 0);

  let subtotal = afterMultiplier + modifierDelta;
  if (edition === 'vengeance' && !brutalMode) {
    subtotal = Math.max(0, subtotal);
  }

  const flip7Bonus = flipped7 && !options?.brutalFlip7UsedAsAttack ? 15 : 0;
  let rawTotal = subtotal + flip7Bonus + penaltyDelta;
  let finalScore = edition === 'vengeance' && !brutalMode ? Math.max(0, rawTotal) : rawTotal;

  // Build readable formula string
  const parts: string[] = [];
  if (hasZeroCurse) {
    parts.push('0!');
  } else {
    parts.push(String(numberSum));
  }
  if (multiplierLabel) {
    parts[0] = `${parts[0]} ${multiplierLabel}`;
  }
  if (modifierDelta > 0) parts.push(`+ ${modifierDelta}`);
  if (modifierDelta < 0) parts.push(`− ${Math.abs(modifierDelta)}`);
  if (flip7Bonus > 0) parts.push(`+ 15 (F7)`);
  if (penaltyDelta < 0) parts.push(`− ${Math.abs(penaltyDelta)}`);
  const formula = `${parts.join(' ')} = ${finalScore}`;

  return {
    numberSum,
    zeroCurseApplied: hasZeroCurse,
    multiplierLabel,
    afterMultiplier,
    modifierDelta,
    flip7Bonus,
    flip7PenaltyApplied: penaltyDelta !== 0,
    rawTotal,
    finalScore,
    formula,
  };
}

/** Check if a player is holding The Zero in Vengeance (cannot voluntarily Stay). */
export function mustKeepHitting(player: Pick<Player, 'numberCards'>, edition: Edition): boolean {
  return edition === 'vengeance' && player.numberCards.some((c) => c.special === 'zero_curse');
}
