import { buildDeck, getCardName, isNegativeModifier, shuffleCards } from './deck';
import { calculateScore, hasDuplicateBust, isFlip7, mustKeepHitting, wouldCardBust } from './scoring';
import type {
  ActionCard,
  Card,
  GameConfig,
  GameEvent,
  GameState,
  ModifierCard,
  NumberCard,
  Player,
  RoundSummaryRow,
} from './types';

function makeEvent(
  state: GameState,
  partial: Omit<GameEvent, 'id' | 'round'>
): GameState {
  const evt: GameEvent = {
    id: state.nextEventId,
    round: state.round,
    ...partial,
  };
  return {
    ...state,
    nextEventId: state.nextEventId + 1,
    events: [...state.events, evt],
  };
}

function getPlayer(state: GameState, id: string): Player {
  return state.players.find((p) => p.id === id)!;
}

function updatePlayer(
  state: GameState,
  id: string,
  updater: (p: Player) => Player
): GameState {
  return {
    ...state,
    players: state.players.map((p) => (p.id === id ? updater(p) : p)),
  };
}

function drawOneCard(state: GameState): { state: GameState; card: Card | null } {
  let s = state;
  if (s.deck.length === 0) {
    if (s.discardPile.length === 0) {
      return { state: s, card: null };
    }
    const shuffled = shuffleCards(s.discardPile, s.rngState);
    s = {
      ...s,
      deck: shuffled.cards,
      discardPile: [],
      rngState: shuffled.rngState,
      reshuffleCount: s.reshuffleCount + 1,
    };
    s = makeEvent(s, {
      type: 'reshuffle',
      messageZh: `牌庫抽乾！將 ${shuffled.cards.length} 張棄牌重新洗牌`,
      messageEn: `Deck empty! Reshuffled ${shuffled.cards.length} discards into a new deck`,
      tone: 'info',
    });
  }
  const [card, ...rest] = s.deck;
  return {
    state: { ...s, deck: rest },
    card,
  };
}

function setLastDrawn(
  state: GameState,
  playerId: string,
  card: Card,
  outcome: 'ok' | 'bust' | 'saved' | 'special' | 'flip7'
): GameState {
  const lastEventId = state.events.length > 0 ? state.events[state.events.length - 1].id : 0;
  return {
    ...state,
    lastDrawn: { eventId: lastEventId, playerId, card, outcome },
  };
}

/** Valid target players for an action card or negative modifier */
export function getValidTargetIds(
  state: GameState,
  actorId: string,
  card: ActionCard | ModifierCard
): string[] {
  const { edition, brutalMode } = state.config;

  if (card.category === 'modifier') {
    // Vengeance negative modifiers
    const targets = state.players.filter((p) => (brutalMode ? true : p.status !== 'busted'));
    return targets.map((p) => p.id);
  }

  if (card.kind === 'second_chance') {
    // Can only transfer to active player who doesn't have one (excluding actor)
    return state.players
      .filter((p) => p.id !== actorId && p.status === 'active' && !p.hasSecondChance)
      .map((p) => p.id);
  }

  if (edition === 'classic') {
    // Classic: only active players can be targeted (if last active player, self)
    return state.players.filter((p) => p.status === 'active').map((p) => p.id);
  }

  // Vengeance: any non-busted player can be targeted (including stayed!)
  return state.players.filter((p) => p.status !== 'busted').map((p) => p.id);
}

/** Get all stealable / discardable face-up cards across players */
function getCardTargetGroups(
  state: GameState,
  excludePlayerId?: string
): Array<{ playerId: string; cardIds: string[] }> {
  const groups: Array<{ playerId: string; cardIds: string[] }> = [];
  for (const p of state.players) {
    if (p.status === 'busted') continue;
    if (excludePlayerId && p.id === excludePlayerId) continue;
    const ids = [...p.numberCards.map((c) => c.id), ...p.modifierCards.map((c) => c.id)];
    if (ids.length > 0) {
      groups.push({ playerId: p.id, cardIds: ids });
    }
  }
  return groups;
}

function getAllPlayerCards(p: Player): Array<NumberCard | ModifierCard> {
  return [...p.numberCards, ...p.modifierCards];
}

function removeCardFromPlayer(p: Player, cardId: string): { player: Player; card: NumberCard | ModifierCard | null } {
  const nIdx = p.numberCards.findIndex((c) => c.id === cardId);
  if (nIdx !== -1) {
    const card = p.numberCards[nIdx];
    return {
      player: { ...p, numberCards: p.numberCards.filter((c) => c.id !== cardId) },
      card,
    };
  }
  const mIdx = p.modifierCards.findIndex((c) => c.id === cardId);
  if (mIdx !== -1) {
    const card = p.modifierCards[mIdx];
    return {
      player: { ...p, modifierCards: p.modifierCards.filter((c) => c.id !== cardId) },
      card,
    };
  }
  return { player: p, card: null };
}

function addCardToPlayer(p: Player, card: NumberCard | ModifierCard): Player {
  if (card.category === 'number') {
    return { ...p, numberCards: [...p.numberCards, card] };
  }
  return { ...p, modifierCards: [...p.modifierCards, card] };
}

function buildInitialDealOrder(playerCount: number, dealerIndex: number): number[] {
  const order: number[] = [];
  for (let i = 1; i <= playerCount; i++) {
    order.push((dealerIndex + i) % playerCount);
  }
  return order;
}

export function createGame(config: GameConfig): GameState {
  const seed = config.seed ?? ((Date.now() ^ (Math.random() * 0xffffffff)) | 0);
  const rawDeck = buildDeck(config.edition);
  const { cards: deck, rngState } = shuffleCards(rawDeck, seed);

  const players: Player[] = config.players.map((p, idx) => ({
    id: `p-${idx}`,
    name: p.name,
    avatar: p.avatar,
    accent: p.accent,
    isAI: p.isAI,
    personality: p.personality,
    numberCards: [],
    modifierCards: [],
    hasSecondChance: false,
    secondChanceCard: null,
    status: 'active',
    totalScore: 0,
    roundScores: [],
    stats: {
      hits: 0,
      busts: 0,
      flip7s: 0,
      freezesGiven: 0,
      freezesReceived: 0,
      secondChancesSaved: 0,
      biggestRound: 0,
      stealsOrSwaps: 0,
    },
  }));

  const dealerIndex = 0;
  let state: GameState = {
    config,
    phase: 'initial_deal',
    round: 1,
    dealerIndex,
    currentPlayerIndex: (dealerIndex + 1) % players.length,
    initialDealOrder: buildInitialDealOrder(players.length, dealerIndex),
    initialDealCursor: 0,
    deck,
    discardPile: [],
    players,
    pendingQueue: [],
    forcedFlip: null,
    activePrompt: null,
    resumePhase: 'initial_deal',
    resumePlayerIndex: (dealerIndex + 1) % players.length,
    pendingBrutalAdjustments: {},
    events: [],
    nextEventId: 1,
    roundSummary: null,
    winnerIds: [],
    reshuffleCount: 0,
    rngState,
    lastDrawn: null,
    turnCounter: 0,
  };

  state = makeEvent(state, {
    type: 'round_start',
    messageZh: `第 1 回合開始！莊家：${players[dealerIndex].name}`,
    messageEn: `Round 1 begins! Dealer: ${players[dealerIndex].name}`,
    tone: 'gold',
  });

  return state;
}

export function startNextRound(state: GameState): GameState {
  if (state.phase !== 'round_summary') return state;

  // Move all face-up cards from every player to discardPile (DO NOT reshuffle!)
  const recycled: Card[] = [];
  const resetPlayers = state.players.map((p) => {
    recycled.push(...p.numberCards, ...p.modifierCards);
    if (p.secondChanceCard) recycled.push(p.secondChanceCard);
    return {
      ...p,
      numberCards: [],
      modifierCards: [],
      hasSecondChance: false,
      secondChanceCard: null,
      status: 'active' as const,
    };
  });

  const nextDealer = (state.dealerIndex + 1) % state.players.length;
  const nextRound = state.round + 1;
  const firstPlayer = (nextDealer + 1) % state.players.length;

  let s: GameState = {
    ...state,
    phase: 'initial_deal',
    round: nextRound,
    dealerIndex: nextDealer,
    currentPlayerIndex: firstPlayer,
    initialDealOrder: buildInitialDealOrder(state.players.length, nextDealer),
    initialDealCursor: 0,
    discardPile: [...state.discardPile, ...recycled],
    players: resetPlayers,
    pendingQueue: [],
    forcedFlip: null,
    activePrompt: null,
    resumePhase: 'initial_deal',
    resumePlayerIndex: firstPlayer,
    pendingBrutalAdjustments: {},
    roundSummary: null,
    lastDrawn: null,
    turnCounter: state.turnCounter + 1,
  };

  s = makeEvent(s, {
    type: 'round_start',
    messageZh: `第 ${nextRound} 回合開始！莊家：${resetPlayers[nextDealer].name}`,
    messageEn: `Round ${nextRound} begins! Dealer: ${resetPlayers[nextDealer].name}`,
    tone: 'gold',
  });

  return s;
}

function findNextActivePlayerIndex(players: Player[], fromIndex: number): number | null {
  const n = players.length;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (fromIndex + offset) % n;
    if (players[idx].status === 'active') return idx;
  }
  return null;
}

/** Finalize round scores and transition to round_summary or game_over */
export function finalizeRound(state: GameState): GameState {
  const { edition, brutalMode, targetScore } = state.config;
  const rows: RoundSummaryRow[] = [];

  const updatedPlayers = state.players.map((p) => {
    const penaltyDelta = state.pendingBrutalAdjustments[p.id] ?? 0;
    const usedAsAttack =
      brutalMode &&
      p.status === 'flip7' &&
      Object.values(state.pendingBrutalAdjustments).some((v) => v < 0);

    const breakdown = calculateScore(p, edition, {
      brutalMode,
      brutalFlip7UsedAsAttack: usedAsAttack,
      brutalPenaltyDelta: penaltyDelta,
    });

    const newTotal = p.totalScore + breakdown.finalScore;
    rows.push({
      playerId: p.id,
      name: p.name,
      status: p.status,
      breakdown,
      newTotal,
      delta: breakdown.finalScore,
    });

    return {
      ...p,
      totalScore: newTotal,
      roundScores: [...p.roundScores, breakdown.finalScore],
      stats: {
        ...p.stats,
        biggestRound: Math.max(p.stats.biggestRound, breakdown.finalScore),
      },
    };
  });

  // Check end-of-game condition (official FAQ: >= target, highest wins; tie = play another round!)
  const maxScore = Math.max(...updatedPlayers.map((p) => p.totalScore));
  let winners: string[] = [];
  if (maxScore >= targetScore) {
    const leaders = updatedPlayers.filter((p) => p.totalScore === maxScore);
    if (leaders.length === 1) {
      winners = [leaders[0].id];
    }
  }

  let s: GameState = {
    ...state,
    players: updatedPlayers,
    phase: winners.length > 0 ? 'game_over' : 'round_summary',
    roundSummary: rows,
    winnerIds: winners,
    pendingQueue: [],
    forcedFlip: null,
    activePrompt: null,
  };

  s = makeEvent(s, {
    type: 'round_end',
    messageZh: `第 ${state.round} 回合結算完畢`,
    messageEn: `Round ${state.round} scoring complete`,
    tone: 'gold',
  });

  if (winners.length > 0) {
    const winner = updatedPlayers.find((p) => p.id === winners[0])!;
    s = makeEvent(s, {
      type: 'game_end',
      playerId: winner.id,
      messageZh: `🎉 ${winner.name} 以 ${winner.totalScore} 分奪得冠軍！`,
      messageEn: `🎉 ${winner.name} wins the game with ${winner.totalScore} points!`,
      tone: 'gold',
    });
  } else if (maxScore >= targetScore) {
    s = makeEvent(s, {
      type: 'round_end',
      messageZh: `最高分平手（${maxScore} 分），依官方規則進入延長加賽！`,
      messageEn: `Tied at ${maxScore} points! Official tiebreaker: playing another round!`,
      tone: 'warn',
    });
  }

  return s;
}

/** Check if Flip 7 occurred for `playerId` and either open brutal choice or end round */
function triggerFlip7(state: GameState, playerId: string): GameState {
  let s = updatePlayer(state, playerId, (p) => ({
    ...p,
    status: 'flip7',
    stats: { ...p.stats, flip7s: p.stats.flip7s + 1 },
  }));
  const player = getPlayer(s, playerId);
  s = makeEvent(s, {
    type: 'flip7',
    playerId,
    messageZh: `🔥 FLIP 7！${player.name} 集齊 7 張不同數字牌，立即結束本回合！`,
    messageEn: `🔥 FLIP 7! ${player.name} collected 7 unique number cards — round over!`,
    tone: 'gold',
  });
  s = { ...s, pendingQueue: [], forcedFlip: null, activePrompt: null };

  if (s.config.brutalMode && s.config.edition === 'vengeance') {
    const opponents = s.players.filter((p) => p.id !== playerId).map((p) => p.id);
    if (opponents.length > 0) {
      return {
        ...s,
        phase: 'awaiting_prompt',
        activePrompt: {
          kind: 'choose_brutal_flip7',
          actorId: playerId,
          validTargetIds: opponents,
        },
      };
    }
  }
  return finalizeRound(s);
}

/** Advance flow after a turn, initial deal card, forced flip, or action prompt completes */
function advanceFlow(state: GameState): GameState {
  // 1. Check if someone already hit Flip 7
  const f7 = state.players.find((p) => p.status === 'flip7');
  if (f7) return finalizeRound(state);

  // 2. If there are queued actions left in global pendingQueue, resolve the next one
  if (state.pendingQueue.length > 0) {
    const [nextAction, ...rest] = state.pendingQueue;
    return beginActionResolution(
      { ...state, pendingQueue: rest },
      nextAction.sourcePlayerId,
      nextAction.card
    );
  }

  // 3. If inside a forced flip (Flip 3 / Flip 4 / Just One More) that still has cards remaining
  if (state.forcedFlip && state.forcedFlip.remaining > 0) {
    return {
      ...state,
      phase: 'resolving_forced',
      activePrompt: null,
    };
  }

  // 4. If forced flip just ended (remaining === 0) and has queuedActions
  if (state.forcedFlip) {
    const ff = state.forcedFlip;
    if (ff.queuedActions.length > 0) {
      const target = getPlayer(state, ff.targetPlayerId);
      const isBusted = target.status === 'busted';
      // Classic allows resolving actions drawn during Flip Three even if busted; Vengeance cancels if busted
      if (state.config.edition === 'vengeance' && isBusted) {
        // Discard un-resolved queued cards
        const discarded = ff.queuedActions.map((q) => q.card);
        const s: GameState = {
          ...state,
          discardPile: [...state.discardPile, ...discarded],
          forcedFlip: null,
        };
        return finishForcedFlipResume(s, ff);
      }
      const nextQueue = [...ff.queuedActions];
      const s: GameState = {
        ...state,
        pendingQueue: [...nextQueue, ...state.pendingQueue],
        forcedFlip: { ...ff, queuedActions: [] },
      };
      return advanceFlow(s);
    }
    // No queued actions left — handle forceStayAfter (Just One More) and resume!
    return finishForcedFlipResume({ ...state, forcedFlip: null }, ff);
  }

  // 5. Resume normal phase (initial_deal or player_turns)
  if (state.resumePhase === 'initial_deal' && state.initialDealCursor < state.initialDealOrder.length) {
    return {
      ...state,
      phase: 'initial_deal',
      activePrompt: null,
    };
  }

  // Otherwise enter or continue player_turns
  const nextActive = findNextActivePlayerIndex(state.players, state.resumePlayerIndex);
  if (nextActive === null) {
    return finalizeRound(state);
  }

  // If we just transitioned out of initial_deal, start at first active player after dealer
  if (state.resumePhase === 'initial_deal') {
    const startIdx = findNextActivePlayerIndex(state.players, state.dealerIndex);
    if (startIdx === null) return finalizeRound(state);
    return {
      ...state,
      phase: 'player_turns',
      resumePhase: 'player_turns',
      currentPlayerIndex: startIdx,
      resumePlayerIndex: startIdx,
      activePrompt: null,
      turnCounter: state.turnCounter + 1,
    };
  }

  return {
    ...state,
    phase: 'player_turns',
    currentPlayerIndex: nextActive,
    resumePlayerIndex: nextActive,
    activePrompt: null,
    turnCounter: state.turnCounter + 1,
  };
}

function finishForcedFlipResume(
  state: GameState,
  ff: NonNullable<GameState['forcedFlip']>
): GameState {
  let s = state;
  if (ff.forceStayAfter) {
    const target = getPlayer(s, ff.targetPlayerId);
    if (target.status === 'active') {
      s = updatePlayer(s, target.id, (p) => ({ ...p, status: 'stayed' }));
      s = makeEvent(s, {
        type: 'stay',
        playerId: target.id,
        messageZh: `${target.name} 受「再抽一張」效果強制停牌`,
        messageEn: `${target.name} must stay after Just One More`,
        tone: 'info',
      });
    }
  }
  return advanceFlow({
    ...s,
    resumePhase: ff.resumePhase,
    resumePlayerIndex: ff.resumePlayerIndex,
    turnCounter: s.turnCounter + 1,
  });
}

/**
 * Begin resolving an action card or negative modifier held by `actorId`.
 * May immediately execute (e.g. only 1 valid target, or no targets -> discard) or set `activePrompt`.
 */
function beginActionResolution(
  state: GameState,
  actorId: string,
  card: ActionCard | ModifierCard
): GameState {
  let s = state;
  const actor = getPlayer(s, actorId);

  // Vengeance Swap / Steal / Discard
  if (card.category === 'action' && card.kind === 'swap') {
    const eligible = s.players.filter((p) => p.status !== 'busted' && getAllPlayerCards(p).length > 0);
    if (eligible.length < 2) {
      s = { ...s, discardPile: [...s.discardPile, card] };
      s = makeEvent(s, {
        type: 'swap',
        playerId: actorId,
        card,
        messageZh: `場上可交換目標不足，「交換」棄置`,
        messageEn: `Not enough cards to target — Swap discarded`,
        tone: 'neutral',
      });
      return advanceFlow(s);
    }
    return {
      ...s,
      phase: 'awaiting_prompt',
      activePrompt: {
        kind: 'choose_swap',
        actorId,
        card,
        eligiblePlayerIds: eligible.map((p) => p.id),
      },
    };
  }

  if (card.category === 'action' && card.kind === 'steal') {
    const targets = getCardTargetGroups(s, actorId);
    if (targets.length === 0) {
      s = { ...s, discardPile: [...s.discardPile, card] };
      s = makeEvent(s, {
        type: 'steal',
        playerId: actorId,
        card,
        messageZh: `對手沒有可竊取的牌，「竊取」棄置`,
        messageEn: `No opponent cards to steal — Steal discarded`,
        tone: 'neutral',
      });
      return advanceFlow(s);
    }
    return {
      ...s,
      phase: 'awaiting_prompt',
      activePrompt: {
        kind: 'choose_card_from_target',
        actorId,
        card,
        targets,
      },
    };
  }

  if (card.category === 'action' && card.kind === 'discard') {
    const targets = getCardTargetGroups(s);
    if (targets.length === 0) {
      s = { ...s, discardPile: [...s.discardPile, card] };
      s = makeEvent(s, {
        type: 'discard',
        playerId: actorId,
        card,
        messageZh: `場上沒有可棄置的牌，「棄牌」棄置`,
        messageEn: `No cards on table — Discard card discarded`,
        tone: 'neutral',
      });
      return advanceFlow(s);
    }
    return {
      ...s,
      phase: 'awaiting_prompt',
      activePrompt: {
        kind: 'choose_card_from_target',
        actorId,
        card,
        targets,
      },
    };
  }

  // Target-based action or negative modifier
  const validTargets = getValidTargetIds(s, actorId, card);

  if (validTargets.length === 0) {
    s = { ...s, discardPile: [...s.discardPile, card] };
    if (card.category === 'action' && card.kind === 'second_chance') {
      s = makeEvent(s, {
        type: 'second_chance_discard',
        playerId: actorId,
        card,
        messageZh: `無其他無護盾的存活玩家，多餘的「第二次機會」已棄置`,
        messageEn: `No eligible player without Second Chance — extra card discarded`,
        tone: 'neutral',
      });
    }
    return advanceFlow(s);
  }

  // Only 1 valid target — auto-apply for snappy pacing!
  if (validTargets.length === 1) {
    return applyTargetedCard(s, actorId, validTargets[0], card);
  }

  const reason =
    card.category === 'modifier'
      ? 'negative_modifier'
      : card.kind === 'second_chance'
      ? 'second_chance_overflow'
      : 'action';

  // Mark actor as needing to pick
  s = {
    ...s,
    phase: 'awaiting_prompt',
    activePrompt: {
      kind: 'choose_target',
      actorId,
      card,
      validTargetIds: validTargets,
      reason,
    },
  };
  void actor;
  return s;
}

/** Apply Freeze, Flip 3, Flip 4, Just One More, Second Chance overflow, or Negative Modifier */
function applyTargetedCard(
  state: GameState,
  actorId: string,
  targetId: string,
  card: ActionCard | ModifierCard
): GameState {
  let s = state;
  const actor = getPlayer(s, actorId);
  const target = getPlayer(s, targetId);

  if (card.category === 'modifier') {
    s = updatePlayer(s, targetId, (p) => ({
      ...p,
      modifierCards: [...p.modifierCards, card],
    }));
    const modName = getCardName(card, 'en');
    s = makeEvent(s, {
      type: 'modifier_play',
      playerId: actorId,
      targetId,
      card,
      messageZh: `${actor.name} 將 ${modName} 塞給了 ${target.name}！`,
      messageEn: `${actor.name} played ${modName} on ${target.name}!`,
      tone: 'danger',
    });
    return advanceFlow(s);
  }

  if (card.kind === 'second_chance') {
    s = updatePlayer(s, targetId, (p) => ({
      ...p,
      hasSecondChance: true,
      secondChanceCard: card,
    }));
    s = makeEvent(s, {
      type: 'second_chance_transfer',
      playerId: actorId,
      targetId,
      card,
      messageZh: `${actor.name} 將多餘的「第二次機會」交給 ${target.name}`,
      messageEn: `${actor.name} passed extra Second Chance to ${target.name}`,
      tone: 'good',
    });
    return advanceFlow(s);
  }

  if (card.kind === 'freeze') {
    s = { ...s, discardPile: [...s.discardPile, card] };
    s = updatePlayer(s, actorId, (p) => ({
      ...p,
      stats: { ...p.stats, freezesGiven: p.stats.freezesGiven + 1 },
    }));
    s = updatePlayer(s, targetId, (p) => ({
      ...p,
      status: 'frozen',
      stats: { ...p.stats, freezesReceived: p.stats.freezesReceived + 1 },
    }));
    const banked = calculateScore(getPlayer(s, targetId), s.config.edition, {
      brutalMode: s.config.brutalMode,
      forceCalculate: true,
    }).finalScore;
    s = makeEvent(s, {
      type: 'freeze',
      playerId: actorId,
      targetId,
      card,
      value: banked,
      messageZh:
        actorId === targetId
          ? `❄️ ${actor.name} 凍結自己，鎖定 ${banked} 分！`
          : `❄️ ${actor.name} 凍結了 ${target.name}，鎖定 ${banked} 分！`,
      messageEn:
        actorId === targetId
          ? `❄️ ${actor.name} froze themselves, banking ${banked} pts!`
          : `❄️ ${actor.name} froze ${target.name}, banking ${banked} pts!`,
      tone: 'ice',
    });
    return advanceFlow(s);
  }

  if (card.kind === 'flip_three' || card.kind === 'flip_four' || card.kind === 'just_one_more') {
    const count = card.kind === 'flip_three' ? 3 : card.kind === 'flip_four' ? 4 : 1;
    s = { ...s, discardPile: [...s.discardPile, card] };

    const msgMap = {
      flip_three: ['⚡', '對', '發動「連翻三張」！', 'used Flip Three on'],
      flip_four: ['⚡', '對', '發動「連翻四張」！', 'used Flip Four on'],
      just_one_more: ['🎯', '對', '發動「再抽一張並停牌」！', 'used Just One More on'],
    } as const;
    const [icon, prep, zhEnd, enVerb] = msgMap[card.kind];

    s = makeEvent(s, {
      type: card.kind,
      playerId: actorId,
      targetId,
      card,
      messageZh:
        actorId === targetId
          ? `${icon} ${actor.name} 必須對自己${zhEnd}`
          : `${icon} ${actor.name} ${prep} ${target.name} ${zhEnd}`,
      messageEn: `${icon} ${actor.name} ${enVerb} ${target.name}!`,
      tone: 'warn',
    });

    return {
      ...s,
      phase: 'resolving_forced',
      activePrompt: null,
      forcedFlip: {
        targetPlayerId: targetId,
        remaining: count,
        total: count,
        triggerKind: card.kind,
        forceStayAfter: card.kind === 'just_one_more',
        queuedActions: [],
        resumePhase: s.resumePhase,
        resumePlayerIndex: s.resumePlayerIndex,
      },
    };
  }

  return advanceFlow(s);
}

/**
 * Apply a freshly drawn card to `playerId`.
 * `inForcedFlip`: whether this card is part of Flip 3 / Flip 4 / Just One More.
 */
function resolveDrawnCard(
  state: GameState,
  playerId: string,
  card: Card,
  inForcedFlip: boolean
): GameState {
  let s = state;
  const player = getPlayer(s, playerId);

  if (card.category === 'number') {
    // Unlucky 7 in Vengeance: never busts, wipes all other number & modifier cards!
    if (card.special === 'unlucky_7') {
      const wiped = [...player.numberCards, ...player.modifierCards];
      s = {
        ...s,
        discardPile: [...s.discardPile, ...wiped],
      };
      s = updatePlayer(s, playerId, (p) => ({
        ...p,
        numberCards: [card],
        modifierCards: [],
      }));
      s = makeEvent(s, {
        type: 'unlucky_7',
        playerId,
        card,
        messageZh: `💥 厄運 7！${player.name} 棄置所有其他數字與修正牌，只留 7`,
        messageEn: `💥 Unlucky 7! ${player.name} discards all other cards and keeps only 7`,
        tone: 'danger',
      });
      s = setLastDrawn(s, playerId, card, 'special');
      return s;
    }

    // Duplicate check
    if (wouldCardBust(player.numberCards, card)) {
      if (player.hasSecondChance && player.secondChanceCard) {
        const sc = player.secondChanceCard;
        s = { ...s, discardPile: [...s.discardPile, card, sc] };
        s = updatePlayer(s, playerId, (p) => ({
          ...p,
          hasSecondChance: false,
          secondChanceCard: null,
          stats: { ...p.stats, secondChancesSaved: p.stats.secondChancesSaved + 1 },
        }));
        s = makeEvent(s, {
          type: 'second_chance_save',
          playerId,
          card,
          extraCard: sc,
          messageZh: `🛡️ 第二次機會啟動！${player.name} 棄置重複的 ${card.value} 逃過爆牌！`,
          messageEn: `🛡️ Second Chance saved ${player.name} from a duplicate ${card.value}!`,
          tone: 'good',
        });
        s = setLastDrawn(s, playerId, card, 'saved');
        return s;
      }

      // BUST!
      s = updatePlayer(s, playerId, (p) => ({
        ...p,
        numberCards: [...p.numberCards, card],
        status: 'busted',
        stats: { ...p.stats, busts: p.stats.busts + 1 },
      }));
      s = makeEvent(s, {
        type: 'bust',
        playerId,
        card,
        messageZh: `💣 爆牌！${player.name} 抽到重複的 ${card.value}，本回合 0 分`,
        messageEn: `💣 BUST! ${player.name} drew a duplicate ${card.value} — 0 pts this round`,
        tone: 'danger',
      });
      s = setLastDrawn(s, playerId, card, 'bust');
      return s;
    }

    // Safe number card!
    s = updatePlayer(s, playerId, (p) => ({
      ...p,
      numberCards: [...p.numberCards, card],
    }));
    const label = getCardName(card, 'en');
    s = makeEvent(s, {
      type: 'hit',
      playerId,
      card,
      messageZh: `${player.name} 翻出 ${getCardName(card, 'zh-TW')}`,
      messageEn: `${player.name} flipped ${label}`,
      tone: card.special === 'lucky_13' ? 'gold' : card.special === 'zero_curse' ? 'warn' : 'neutral',
    });
    const updated = getPlayer(s, playerId);
    if (isFlip7(updated.numberCards)) {
      s = setLastDrawn(s, playerId, card, 'flip7');
      return triggerFlip7(s, playerId);
    }
    s = setLastDrawn(s, playerId, card, 'ok');
    return s;
  }

  if (card.category === 'modifier') {
    if (isNegativeModifier(card)) {
      s = makeEvent(s, {
        type: 'hit',
        playerId,
        card,
        messageZh: `${player.name} 翻出負面修正 ${getCardName(card, 'zh-TW')}！`,
        messageEn: `${player.name} drew penalty modifier ${getCardName(card, 'en')}!`,
        tone: 'warn',
      });
      s = setLastDrawn(s, playerId, card, 'special');
      if (inForcedFlip && s.forcedFlip) {
        return {
          ...s,
          forcedFlip: {
            ...s.forcedFlip,
            queuedActions: [...s.forcedFlip.queuedActions, { sourcePlayerId: playerId, card, fromForcedFlip: true }],
          },
        };
      }
      return {
        ...s,
        pendingQueue: [{ sourcePlayerId: playerId, card }, ...s.pendingQueue],
      };
    }

    // Classic positive modifier (+2..+10, x2)
    s = updatePlayer(s, playerId, (p) => ({
      ...p,
      modifierCards: [...p.modifierCards, card],
    }));
    s = makeEvent(s, {
      type: 'modifier_play',
      playerId,
      card,
      messageZh: `✨ ${player.name} 獲得加分卡 ${getCardName(card, 'zh-TW')}！`,
      messageEn: `✨ ${player.name} gained modifier ${getCardName(card, 'en')}!`,
      tone: 'gold',
    });
    s = setLastDrawn(s, playerId, card, 'special');
    return s;
  }

  // Action card
  if (card.kind === 'second_chance') {
    if (!player.hasSecondChance) {
      s = updatePlayer(s, playerId, (p) => ({
        ...p,
        hasSecondChance: true,
        secondChanceCard: card,
      }));
      s = makeEvent(s, {
        type: 'second_chance_gain',
        playerId,
        card,
        messageZh: `🛡️ ${player.name} 獲得「第二次機會」護盾！`,
        messageEn: `${player.name} gained a Second Chance shield!`,
        tone: 'good',
      });
      s = setLastDrawn(s, playerId, card, 'special');
      return s;
    }
    // Overflow Second Chance: must pass to another active player without one
    s = makeEvent(s, {
      type: 'hit',
      playerId,
      card,
      messageZh: `${player.name} 已持有第二次機會，需將此卡轉交他人`,
      messageEn: `${player.name} already holds Second Chance — must transfer it`,
      tone: 'info',
    });
    s = setLastDrawn(s, playerId, card, 'special');
    if (inForcedFlip && s.forcedFlip) {
      return {
        ...s,
        forcedFlip: {
          ...s.forcedFlip,
          queuedActions: [...s.forcedFlip.queuedActions, { sourcePlayerId: playerId, card, fromForcedFlip: true }],
        },
      };
    }
    return {
      ...s,
      pendingQueue: [{ sourcePlayerId: playerId, card }, ...s.pendingQueue],
    };
  }

  // Other action cards (freeze, flip_three, flip_four, just_one_more, swap, steal, discard)
  s = makeEvent(s, {
    type: 'hit',
    playerId,
    card,
    messageZh: `🎴 ${player.name} 翻出行動卡「${getCardName(card, 'zh-TW')}」！`,
    messageEn: `🎴 ${player.name} flipped action card: ${getCardName(card, 'en')}!`,
    tone: 'warn',
  });
  s = setLastDrawn(s, playerId, card, 'special');

  if (inForcedFlip && s.forcedFlip) {
    return {
      ...s,
      forcedFlip: {
        ...s.forcedFlip,
        queuedActions: [...s.forcedFlip.queuedActions, { sourcePlayerId: playerId, card, fromForcedFlip: true }],
      },
    };
  }

  return {
    ...s,
    pendingQueue: [{ sourcePlayerId: playerId, card }, ...s.pendingQueue],
  };
}

/* ==================== PUBLIC REDUCER ACTIONS ==================== */

/** Deal 1 card during initial_deal phase */
export function stepInitialDeal(state: GameState): GameState {
  if (state.phase !== 'initial_deal') return state;

  while (state.initialDealCursor < state.initialDealOrder.length) {
    const pIdx = state.initialDealOrder[state.initialDealCursor];
    const nextCursor = state.initialDealCursor + 1;
    const player = state.players[pIdx];

    // If this player was frozen earlier during initial deal, skip giving them an opening card
    if (player.status !== 'active') {
      state = { ...state, initialDealCursor: nextCursor };
      continue;
    }

    const drawn = drawOneCard({
      ...state,
      initialDealCursor: nextCursor,
      currentPlayerIndex: pIdx,
      resumePhase: nextCursor < state.initialDealOrder.length ? 'initial_deal' : 'initial_deal',
      resumePlayerIndex: state.dealerIndex,
    });
    if (!drawn.card) return finalizeRound(drawn.state);

    const resolved = resolveDrawnCard(drawn.state, player.id, drawn.card, false);
    if (resolved.phase === 'round_summary' || resolved.phase === 'game_over' || resolved.phase === 'awaiting_prompt') {
      return resolved;
    }
    return advanceFlow(resolved);
  }

  // Done dealing everyone
  return advanceFlow({ ...state, resumePhase: 'initial_deal' });
}

/** Step 1 card of a Flip Three / Flip Four / Just One More forced sequence */
export function stepForcedFlip(state: GameState): GameState {
  if (state.phase !== 'resolving_forced' || !state.forcedFlip) return state;

  const ff = state.forcedFlip;
  const target = getPlayer(state, ff.targetPlayerId);

  // Stop early if already busted or Flip 7
  if (target.status === 'busted' || target.status === 'flip7') {
    return advanceFlow({ ...state, forcedFlip: { ...ff, remaining: 0 } });
  }

  const drawn = drawOneCard({
    ...state,
    currentPlayerIndex: state.players.findIndex((p) => p.id === ff.targetPlayerId),
    forcedFlip: { ...ff, remaining: ff.remaining - 1 },
  });
  if (!drawn.card) return finalizeRound(drawn.state);

  const resolved = resolveDrawnCard(drawn.state, target.id, drawn.card, true);
  if (resolved.phase === 'round_summary' || resolved.phase === 'game_over' || resolved.phase === 'awaiting_prompt') {
    return resolved;
  }

  // Check if target busted right now -> stop drawing remaining forced cards
  const afterTarget = getPlayer(resolved, target.id);
  if (afterTarget.status === 'busted' && resolved.forcedFlip) {
    return advanceFlow({ ...resolved, forcedFlip: { ...resolved.forcedFlip, remaining: 0 } });
  }

  return advanceFlow(resolved);
}

/** Current active player chooses HIT */
export function playerHit(state: GameState, playerId: string): GameState {
  if (state.phase !== 'player_turns') return state;
  const current = state.players[state.currentPlayerIndex];
  if (current.id !== playerId || current.status !== 'active') return state;

  let s = updatePlayer(state, playerId, (p) => ({
    ...p,
    stats: { ...p.stats, hits: p.stats.hits + 1 },
  }));

  const drawn = drawOneCard({
    ...s,
    resumePhase: 'player_turns',
    resumePlayerIndex: state.currentPlayerIndex,
  });
  if (!drawn.card) return finalizeRound(drawn.state);

  const resolved = resolveDrawnCard(drawn.state, playerId, drawn.card, false);
  if (resolved.phase === 'round_summary' || resolved.phase === 'game_over' || resolved.phase === 'awaiting_prompt') {
    return resolved;
  }
  return advanceFlow(resolved);
}

/** Current active player chooses STAY */
export function playerStay(state: GameState, playerId: string): GameState {
  if (state.phase !== 'player_turns') return state;
  const current = state.players[state.currentPlayerIndex];
  if (current.id !== playerId || current.status !== 'active') return state;
  if (mustKeepHitting(current, state.config.edition)) return state;

  let s = updatePlayer(state, playerId, (p) => ({ ...p, status: 'stayed' }));
  const banked = calculateScore(getPlayer(s, playerId), s.config.edition, {
    brutalMode: s.config.brutalMode,
    forceCalculate: true,
  }).finalScore;

  s = makeEvent(s, {
    type: 'stay',
    playerId,
    value: banked,
    messageZh: `${current.name} 選擇停牌，鎖定 ${banked} 分`,
    messageEn: `${current.name} stayed, banking ${banked} pts`,
    tone: 'info',
  });

  return advanceFlow({
    ...s,
    resumePhase: 'player_turns',
    resumePlayerIndex: state.currentPlayerIndex,
  });
}

/** Resolve a `choose_target` prompt */
export function resolveTargetPrompt(state: GameState, targetId: string): GameState {
  if (state.phase !== 'awaiting_prompt' || state.activePrompt?.kind !== 'choose_target') return state;
  const prompt = state.activePrompt;
  if (!prompt.validTargetIds.includes(targetId)) return state;

  return applyTargetedCard(
    { ...state, activePrompt: null },
    prompt.actorId,
    targetId,
    prompt.card
  );
}

/** Resolve a `choose_card_from_target` prompt (Steal / Discard) */
export function resolveCardPrompt(state: GameState, targetId: string, cardId: string): GameState {
  if (state.phase !== 'awaiting_prompt' || state.activePrompt?.kind !== 'choose_card_from_target') return state;
  const prompt = state.activePrompt;
  const group = prompt.targets.find((g) => g.playerId === targetId);
  if (!group || !group.cardIds.includes(cardId)) return state;

  const actor = getPlayer(state, prompt.actorId);
  const target = getPlayer(state, targetId);
  const { player: updatedTarget, card: taken } = removeCardFromPlayer(target, cardId);
  if (!taken) return state;

  let s: GameState = {
    ...state,
    activePrompt: null,
    discardPile: [...state.discardPile, prompt.card],
  };

  s = updatePlayer(s, targetId, () => updatedTarget);

  if (prompt.card.kind === 'discard') {
    s = { ...s, discardPile: [...s.discardPile, taken] };
    s = makeEvent(s, {
      type: 'discard',
      playerId: actor.id,
      targetId,
      card: taken,
      messageZh: `🗑️ ${actor.name} 強制 ${target.name} 棄置了 ${getCardName(taken, 'zh-TW')}！`,
      messageEn: `🗑️ ${actor.name} forced ${target.name} to discard ${getCardName(taken, 'en')}!`,
      tone: 'warn',
    });
    return advanceFlow(s);
  }

  // STEAL
  let updatedActor = addCardToPlayer(getPlayer(s, actor.id), taken);
  updatedActor = {
    ...updatedActor,
    stats: { ...updatedActor.stats, stealsOrSwaps: updatedActor.stats.stealsOrSwaps + 1 },
  };
  s = updatePlayer(s, actor.id, () => updatedActor);
  s = makeEvent(s, {
    type: 'steal',
    playerId: actor.id,
    targetId,
    card: taken,
    messageZh: `🫳 ${actor.name} 從 ${target.name} 竊取了 ${getCardName(taken, 'zh-TW')}！`,
    messageEn: `🫳 ${actor.name} stole ${getCardName(taken, 'en')} from ${target.name}!`,
    tone: 'warn',
  });

  // Check bust or Flip 7 on actor
  if (taken.category === 'number') {
    if (hasDuplicateBust(getPlayer(s, actor.id).numberCards)) {
      s = updatePlayer(s, actor.id, (p) => ({
        ...p,
        status: 'busted',
        stats: { ...p.stats, busts: p.stats.busts + 1 },
      }));
      s = makeEvent(s, {
        type: 'bust',
        playerId: actor.id,
        card: taken,
        messageZh: `💣 偷牌自爆！${actor.name} 因為重複的 ${taken.value} 爆牌！`,
        messageEn: `💣 Steal backfire! ${actor.name} busted on duplicate ${taken.value}!`,
        tone: 'danger',
      });
    } else if (isFlip7(getPlayer(s, actor.id).numberCards)) {
      return triggerFlip7(s, actor.id);
    }
  }

  return advanceFlow(s);
}

/** Resolve a `choose_swap` prompt */
export function resolveSwapPrompt(
  state: GameState,
  playerAId: string,
  cardAId: string,
  playerBId: string,
  cardBId: string
): GameState {
  if (state.phase !== 'awaiting_prompt' || state.activePrompt?.kind !== 'choose_swap') return state;
  if (playerAId === playerBId) return state;

  const prompt = state.activePrompt;
  const actor = getPlayer(state, prompt.actorId);
  const pA = getPlayer(state, playerAId);
  const pB = getPlayer(state, playerBId);

  const remA = removeCardFromPlayer(pA, cardAId);
  const remB = removeCardFromPlayer(pB, cardBId);
  if (!remA.card || !remB.card) return state;

  const nextA = addCardToPlayer(remA.player, remB.card);
  const nextB = addCardToPlayer(remB.player, remA.card);

  let s: GameState = {
    ...state,
    activePrompt: null,
    discardPile: [...state.discardPile, prompt.card],
  };

  s = updatePlayer(s, playerAId, () => nextA);
  s = updatePlayer(s, playerBId, () => nextB);
  s = updatePlayer(s, actor.id, (p) => ({
    ...p,
    stats: { ...p.stats, stealsOrSwaps: p.stats.stealsOrSwaps + 1 },
  }));

  s = makeEvent(s, {
    type: 'swap',
    playerId: actor.id,
    targetId: playerBId,
    card: remA.card,
    extraCard: remB.card,
    messageZh: `🔄 ${actor.name} 交換了 ${pA.name} 的 ${getCardName(remA.card, 'zh-TW')} 與 ${pB.name} 的 ${getCardName(remB.card, 'zh-TW')}！`,
    messageEn: `🔄 ${actor.name} swapped ${pA.name}'s ${getCardName(remA.card, 'en')} with ${pB.name}'s ${getCardName(remB.card, 'en')}!`,
    tone: 'warn',
  });

  // Official FAQ: a Swap can bust one or EVEN BOTH players!
  for (const pid of [playerAId, playerBId]) {
    const p = getPlayer(s, pid);
    if (hasDuplicateBust(p.numberCards)) {
      s = updatePlayer(s, pid, (pl) => ({
        ...pl,
        status: 'busted',
        stats: { ...pl.stats, busts: pl.stats.busts + 1 },
      }));
      s = makeEvent(s, {
        type: 'bust',
        playerId: pid,
        messageZh: `💣 交換爆牌！${p.name} 出現重複數字直接爆牌！`,
        messageEn: `💣 Swap bust! ${p.name} now has duplicate numbers and busts!`,
        tone: 'danger',
      });
    }
  }

  return advanceFlow(s);
}

/** Resolve Brutal Mode Flip 7 choice: take +15 for self OR subtract 15 from an opponent */
export function resolveBrutalFlip7Prompt(
  state: GameState,
  choice: { mode: 'self' } | { mode: 'attack'; targetId: string }
): GameState {
  if (state.phase !== 'awaiting_prompt' || state.activePrompt?.kind !== 'choose_brutal_flip7') return state;
  const prompt = state.activePrompt;
  const actor = getPlayer(state, prompt.actorId);
  let s: GameState = { ...state, activePrompt: null };

  if (choice.mode === 'attack' && prompt.validTargetIds.includes(choice.targetId)) {
    const target = getPlayer(s, choice.targetId);
    s = {
      ...s,
      pendingBrutalAdjustments: {
        ...s.pendingBrutalAdjustments,
        [target.id]: (s.pendingBrutalAdjustments[target.id] ?? 0) - 15,
      },
    };
    s = makeEvent(s, {
      type: 'flip7_attack',
      playerId: actor.id,
      targetId: target.id,
      value: -15,
      messageZh: `☠️ 殘暴 Flip 7！${actor.name} 放棄 +15，改為讓 ${target.name} 本回合 −15 分！`,
      messageEn: `☠️ Brutal Flip 7! ${actor.name} gave ${target.name} −15 points instead of taking +15!`,
      tone: 'danger',
    });
  } else {
    s = makeEvent(s, {
      type: 'flip7',
      playerId: actor.id,
      value: 15,
      messageZh: `🔥 ${actor.name} 選擇保留 Flip 7 的 +15 獎勵！`,
      messageEn: `🔥 ${actor.name} kept the +15 Flip 7 bonus!`,
      tone: 'gold',
    });
  }

  return finalizeRound(s);
}
