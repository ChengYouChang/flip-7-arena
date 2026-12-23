import { computeOdds } from './probability';
import { calculateScore, mustKeepHitting, wouldCardBust } from './scoring';
import type { AIPersonality, GameState, PendingPrompt, Player } from './types';

function liveScore(state: GameState, player: Player): number {
  return calculateScore(player, state.config.edition, {
    brutalMode: state.config.brutalMode,
    forceCalculate: true,
  }).finalScore;
}

/** Decide whether an AI player should Hit or Stay */
export function decideAITurn(state: GameState, player: Player): 'hit' | 'stay' {
  if (mustKeepHitting(player, state.config.edition)) return 'hit';
  if (player.numberCards.length === 0) return 'hit';
  if (player.hasSecondChance) return 'hit';

  const odds = computeOdds(state, player);
  const personality: AIPersonality = player.personality ?? 'balanced';
  const score = odds.currentScore;
  const maxOtherTotal = Math.max(
    0,
    ...state.players.filter((p) => p.id !== player.id).map((p) => p.totalScore)
  );
  const projectedTotal = player.totalScore + score;
  const trailingBadly = maxOtherTotal - projectedTotal >= 55 && maxOtherTotal >= state.config.targetScore * 0.65;

  // Closing out a winning score calmly (unless trailing)
  if (projectedTotal >= state.config.targetScore && projectedTotal > maxOtherTotal + 15) {
    if (odds.rawBustProb > 0.14) return 'stay';
  }

  // Going for Flip 7 glory when close!
  if (odds.cardsToFlip7 === 1 && odds.rawBustProb < (personality === 'cautious' ? 0.35 : 0.52)) {
    return 'hit';
  }

  switch (personality) {
    case 'cautious':
      return odds.rawBustProb <= 0.16 && score < 28 ? 'hit' : 'stay';
    case 'balanced':
      if (trailingBadly) return odds.evDelta > -3.5 ? 'hit' : 'stay';
      return odds.rawBustProb <= 0.28 || (odds.evDelta > 1.2 && odds.rawBustProb <= 0.38) ? 'hit' : 'stay';
    case 'shark':
      if (trailingBadly) return odds.evDelta > -2.5 ? 'hit' : 'stay';
      return odds.evDelta > 0.2 ? 'hit' : 'stay';
    case 'daredevil':
      return odds.rawBustProb <= 0.44 || odds.cardsToFlip7 <= 2 ? 'hit' : 'stay';
  }
}

/** Choose best target for a Freeze, Flip 3/4, Just One More, Second Chance overflow, or negative modifier */
export function chooseAITarget(
  state: GameState,
  prompt: Extract<PendingPrompt, { kind: 'choose_target' }>
): string {
  const { actorId, validTargetIds, card } = prompt;
  const opponents = validTargetIds.filter((id) => id !== actorId);

  const scorePlayer = (id: string) => {
    const p = state.players.find((pl) => pl.id === id)!;
    return {
      player: p,
      round: liveScore(state, p),
      total: p.totalScore,
      cards: p.numberCards.length,
    };
  };

  if (card.category === 'action' && card.kind === 'second_chance') {
    // Give shield to lowest-scoring active opponent (least threatening!)
    const sorted = validTargetIds.map(scorePlayer).sort((a, b) => a.total - b.total);
    return sorted[0].player.id;
  }

  if (card.category === 'action' && card.kind === 'freeze') {
    const actor = scorePlayer(actorId);
    // If actor is very close to winning or has a massive hand with high bust risk, self-freeze can be smart!
    if (actor.total + actor.round >= state.config.targetScore && opponents.length === 0) return actorId;
    if (actor.round >= 42 && actor.cards >= 5 && !actor.player.hasSecondChance && Math.random() < 0.35) {
      return actorId;
    }
    if (opponents.length > 0) {
      // Freeze the most dangerous opponent (many cards chasing Flip 7, OR lowest hand to lock them low)
      const threat = opponents
        .map(scorePlayer)
        .sort((a, b) => {
          const aScore = (a.cards >= 5 ? 100 : 0) + a.total * 0.6 - a.round * 0.3;
          const bScore = (b.cards >= 5 ? 100 : 0) + b.total * 0.6 - b.round * 0.3;
          return bScore - aScore;
        });
      return threat[0].player.id;
    }
    return actorId;
  }

  // Flip Three / Flip Four / Just One More / Negative modifiers: hit leading opponent with big hand!
  if (opponents.length > 0) {
    const sorted = opponents
      .map(scorePlayer)
      .sort((a, b) => b.round * 1.4 + b.cards * 8 + b.total * 0.5 - (a.round * 1.4 + a.cards * 8 + a.total * 0.5));
    return sorted[0].player.id;
  }

  return validTargetIds[0];
}

/** Choose card for Steal / Discard prompt */
export function chooseAICardPrompt(
  state: GameState,
  prompt: Extract<PendingPrompt, { kind: 'choose_card_from_target' }>
): { targetId: string; cardId: string } {
  const { actorId, card, targets } = prompt;
  const actor = state.players.find((p) => p.id === actorId)!;

  let best: { targetId: string; cardId: string; weight: number } | null = null;

  for (const group of targets) {
    const target = state.players.find((p) => p.id === group.playerId)!;
    for (const cardId of group.cardIds) {
      const c =
        target.numberCards.find((x) => x.id === cardId) ??
        target.modifierCards.find((x) => x.id === cardId);
      if (!c) continue;

      let weight = 0;
      if (card.kind === 'steal') {
        if (c.category === 'number') {
          if (wouldCardBust(actor.numberCards, c)) weight = -100;
          else weight = c.value + 4 + (c.special === 'lucky_13' ? 12 : 0) + (c.special === 'zero_curse' ? -30 : 0);
        } else {
          weight = c.value < 0 || c.kind === 'div2' ? -50 : c.value + 5;
        }
        weight += target.totalScore * 0.05;
      } else {
        // Discard: remove penalty from self, OR remove biggest positive card from leading opponent!
        if (target.id === actorId) {
          if (c.category === 'modifier' && (c.kind === 'minus' || c.kind === 'div2')) weight = 40;
          else if (c.category === 'number' && c.special === 'zero_curse') weight = 35;
          else weight = -40;
        } else {
          if (c.category === 'number') {
            weight = c.value + (c.special === 'lucky_13' ? 15 : 0) + (c.special === 'zero_curse' ? -25 : 0);
          } else {
            weight = c.kind === 'minus' || c.kind === 'div2' ? -30 : 12;
          }
          weight += target.totalScore * 0.08;
        }
      }

      if (!best || weight > best.weight) {
        best = { targetId: target.id, cardId, weight };
      }
    }
  }

  return best
    ? { targetId: best.targetId, cardId: best.cardId }
    : { targetId: targets[0].playerId, cardId: targets[0].cardIds[0] };
}

/** Choose swap pair for AI */
export function chooseAISwap(
  state: GameState,
  prompt: Extract<PendingPrompt, { kind: 'choose_swap' }>
): { playerAId: string; cardAId: string; playerBId: string; cardBId: string } {
  const { eligiblePlayerIds, actorId } = prompt;
  const actor = state.players.find((p) => p.id === actorId)!;

  // Prefer dumping a bad card (zero_curse or negative modifier or low card) for a leader's high card!
  const getCards = (pid: string) => {
    const p = state.players.find((pl) => pl.id === pid)!;
    return [...p.numberCards, ...p.modifierCards];
  };

  if (eligiblePlayerIds.includes(actorId)) {
    const myCards = getCards(actorId);
    const worstMine = [...myCards].sort((a, b) => {
      const va = a.category === 'modifier' ? a.value : a.special === 'zero_curse' ? -20 : a.value;
      const vb = b.category === 'modifier' ? b.value : b.special === 'zero_curse' ? -20 : b.value;
      return va - vb;
    })[0];

    const others = eligiblePlayerIds.filter((id) => id !== actorId);
    const bestOther = others
      .flatMap((oid) => getCards(oid).map((c) => ({ oid, c })))
      .filter(({ c }) => c.category !== 'number' || !wouldCardBust(actor.numberCards, c))
      .sort((a, b) => {
        const va = a.c.category === 'modifier' ? a.c.value : a.c.value;
        const vb = b.c.category === 'modifier' ? b.c.value : b.c.value;
        return vb - va;
      })[0];

    if (worstMine && bestOther) {
      return {
        playerAId: actorId,
        cardAId: worstMine.id,
        playerBId: bestOther.oid,
        cardBId: bestOther.c.id,
      };
    }
  }

  // Fallback: swap between first two eligible players
  const pA = eligiblePlayerIds[0];
  const pB = eligiblePlayerIds[1];
  return {
    playerAId: pA,
    cardAId: getCards(pA)[0].id,
    playerBId: pB,
    cardBId: getCards(pB)[0].id,
  };
}

/** Choose Brutal Mode Flip 7 option */
export function chooseAIBrutalFlip7(
  state: GameState,
  prompt: Extract<PendingPrompt, { kind: 'choose_brutal_flip7' }>
): { mode: 'self' } | { mode: 'attack'; targetId: string } {
  const leader = prompt.validTargetIds
    .map((id) => state.players.find((p) => p.id === id)!)
    .sort((a, b) => b.totalScore - a.totalScore)[0];

  if (leader && leader.totalScore >= state.config.targetScore - 40) {
    return { mode: 'attack', targetId: leader.id };
  }
  return { mode: 'self' };
}
