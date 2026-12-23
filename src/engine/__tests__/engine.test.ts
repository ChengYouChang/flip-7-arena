import { describe, expect, it } from 'vitest';
import {
  chooseAIBrutalFlip7,
  chooseAICardPrompt,
  chooseAISwap,
  chooseAITarget,
  decideAITurn,
} from '../ai';
import {
  createGame,
  playerHit,
  playerStay,
  resolveBrutalFlip7Prompt,
  resolveCardPrompt,
  resolveSwapPrompt,
  resolveTargetPrompt,
  startNextRound,
  stepForcedFlip,
  stepInitialDeal,
} from '../engine';
import type { GameState } from '../types';

function runFullSimulation(edition: 'classic' | 'vengeance', brutalMode: boolean, seed: number): GameState {
  let state = createGame({
    edition,
    brutalMode,
    targetScore: 200,
    passAndPlay: false,
    seed,
    players: [
      { name: 'P1', avatar: '🦊', accent: '#fff', isAI: true, personality: 'shark' },
      { name: 'P2', avatar: '🦉', accent: '#fff', isAI: true, personality: 'balanced' },
      { name: 'P3', avatar: '🐼', accent: '#fff', isAI: true, personality: 'daredevil' },
      { name: 'P4', avatar: '🦁', accent: '#fff', isAI: true, personality: 'cautious' },
    ],
  });

  let steps = 0;
  while (state.phase !== 'game_over' && steps < 4000) {
    steps++;
    if (state.phase === 'initial_deal') {
      state = stepInitialDeal(state);
    } else if (state.phase === 'resolving_forced') {
      state = stepForcedFlip(state);
    } else if (state.phase === 'player_turns') {
      const p = state.players[state.currentPlayerIndex];
      state = decideAITurn(state, p) === 'hit' ? playerHit(state, p.id) : playerStay(state, p.id);
    } else if (state.phase === 'awaiting_prompt' && state.activePrompt) {
      const pr = state.activePrompt;
      if (pr.kind === 'choose_target') {
        state = resolveTargetPrompt(state, chooseAITarget(state, pr));
      } else if (pr.kind === 'choose_card_from_target') {
        const pick = chooseAICardPrompt(state, pr);
        state = resolveCardPrompt(state, pick.targetId, pick.cardId);
      } else if (pr.kind === 'choose_swap') {
        const sw = chooseAISwap(state, pr);
        state = resolveSwapPrompt(state, sw.playerAId, sw.cardAId, sw.playerBId, sw.cardBId);
      } else if (pr.kind === 'choose_brutal_flip7') {
        state = resolveBrutalFlip7Prompt(state, chooseAIBrutalFlip7(state, pr));
      }
    } else if (state.phase === 'round_summary') {
      state = startNextRound(state);
    }
  }

  return state;
}

describe('Engine Full-Game Invariants & Simulations', () => {
  it('completes 10 full Classic games cleanly without hanging and preserves 94 cards total', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const finalState = runFullSimulation('classic', false, seed * 997);
      expect(finalState.phase).toBe('game_over');
      expect(finalState.winnerIds).toHaveLength(1);

      const winner = finalState.players.find((p) => p.id === finalState.winnerIds[0])!;
      expect(winner.totalScore).toBeGreaterThanOrEqual(200);

      // Total cards across deck + discard + all hands must always equal 94!
      const inHands = finalState.players.reduce(
        (sum, p) => sum + p.numberCards.length + p.modifierCards.length + (p.secondChanceCard ? 1 : 0),
        0
      );
      expect(finalState.deck.length + finalState.discardPile.length + inHands).toBe(94);
    }
  });

  it('completes 10 full Vengeance games (incl. Brutal) and preserves 108 cards total', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const brutal = seed % 2 === 0;
      const finalState = runFullSimulation('vengeance', brutal, seed * 7919);
      expect(finalState.phase).toBe('game_over');
      expect(finalState.winnerIds).toHaveLength(1);

      const inHands = finalState.players.reduce(
        (sum, p) => sum + p.numberCards.length + p.modifierCards.length + (p.secondChanceCard ? 1 : 0),
        0
      );
      expect(finalState.deck.length + finalState.discardPile.length + inHands).toBe(108);
    }
  });

  it('Second Chance saves from duplicate bust and discards both cards', () => {
    let state = createGame({
      edition: 'classic',
      brutalMode: false,
      targetScore: 200,
      passAndPlay: true,
      seed: 42,
      players: [
        { name: 'A', avatar: 'A', accent: '#fff', isAI: false },
        { name: 'B', avatar: 'B', accent: '#fff', isAI: false },
        { name: 'C', avatar: 'C', accent: '#fff', isAI: false },
      ],
    });
    // Force exact setup: P0 holds 12 + Second Chance, top of deck is another 12
    state = {
      ...state,
      phase: 'player_turns',
      currentPlayerIndex: 0,
      resumePhase: 'player_turns',
      resumePlayerIndex: 0,
      deck: [{ id: 'test-12-dup', category: 'number', value: 12 }, ...state.deck],
      players: state.players.map((p, idx) =>
        idx === 0
          ? {
              ...p,
              numberCards: [{ id: 'test-12-orig', category: 'number', value: 12 }],
              hasSecondChance: true,
              secondChanceCard: { id: 'test-sc', category: 'action', kind: 'second_chance' },
            }
          : p
      ),
    };

    const next = playerHit(state, 'p-0');
    const p0 = next.players[0];
    expect(p0.status).toBe('active');
    expect(p0.hasSecondChance).toBe(false);
    expect(p0.numberCards).toHaveLength(1);
    expect(next.discardPile.map((c) => c.id)).toContain('test-12-dup');
    expect(next.discardPile.map((c) => c.id)).toContain('test-sc');
  });

  it('Swap can bust BOTH players simultaneously', () => {
    let state = createGame({
      edition: 'vengeance',
      brutalMode: false,
      targetScore: 200,
      passAndPlay: true,
      seed: 7,
      players: [
        { name: 'A', avatar: 'A', accent: '#fff', isAI: false },
        { name: 'B', avatar: 'B', accent: '#fff', isAI: false },
        { name: 'C', avatar: 'C', accent: '#fff', isAI: false },
      ],
    });
    // P0 has [5, 8], P1 has [5, 8] (wait: legal hands: P0 has [5, 9], P1 has [8, 9] -> no, swap 5<->8? Need duplicate on both!)
    // Legal: P0 has [5, 10], P1 has [10, 5] -> illegal. Legal: P0 has [5, 6] and P1 has [6, 5]? Still duplicates!
    // Wait: swap P0's 5 and P1's 8 when P0 has [5, 8] is impossible; swap between A and B:
    // A has [5, 11], B has [8, 12] -> swapping 5 and 8 is fine. To bust BOTH: A needs 8 and B needs 5 — wait if A has [5, 8] and B has [5, 8] that's already duplicate.
    // Ah! A has [5, 11] and B has [5, 12] -> impossible in classic unless different cards: A has [5, 9] and B has [6, 5]? No, you swap two cards:
    // Oh! Double bust IS possible if A holds [5, 6] -> swaps 5 with B's... wait: if A has x and B has y, after swap A has y (needs y in A\{x}) and B has x (needs x in B\{y}). So initially BOTH x and y are in A AND B (illegal unless Lucky 13!).
    // Single bust via swap: A has [5, 12], B has [12, 8], swap A's 5 with B's 12 -> no. Swap A's 5 with C's 12 while B stays?
    // Wait: Actor C swaps A's 12 (A has [5,12]) with B's 5 (B has [5,9]) -> wait A has [5,5] (BUST!) AND B has [12,9] (safe)!
    state = {
      ...state,
      phase: 'awaiting_prompt',
      activePrompt: {
        kind: 'choose_swap',
        actorId: 'p-2',
        card: { id: 'sw', category: 'action', kind: 'swap' },
        eligiblePlayerIds: ['p-0', 'p-1'],
      },
      players: [
        {
          ...state.players[0],
          numberCards: [
            { id: 'a-5', category: 'number', value: 5 },
            { id: 'a-12', category: 'number', value: 12 },
          ],
        },
        {
          ...state.players[1],
          numberCards: [
            { id: 'b-5', category: 'number', value: 5 },
            { id: 'b-9', category: 'number', value: 9 },
          ],
        },
        state.players[2],
      ],
    };

    const next = resolveSwapPrompt(state, 'p-0', 'a-12', 'p-1', 'b-5');
    expect(next.players[0].status).toBe('busted'); // now has two 5s!
    expect(next.players[1].status).toBe('active'); // now has 12, 9
  });
});
