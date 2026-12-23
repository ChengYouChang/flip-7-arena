import { describe, expect, it } from 'vitest';
import { createGame } from '../engine';
import { computeOdds } from '../probability';

describe('Probability & Card Counting Engine', () => {
  it('computes exact remaining count & zero effective bust prob when holding Second Chance', () => {
    let state = createGame({
      edition: 'classic',
      brutalMode: false,
      targetScore: 200,
      passAndPlay: false,
      seed: 101,
      players: [
        { name: 'Hero', avatar: '🦊', accent: '#fff', isAI: false },
        { name: 'AI1', avatar: '🦉', accent: '#fff', isAI: true },
        { name: 'AI2', avatar: '🐼', accent: '#fff', isAI: true },
      ],
    });

    // Give Hero a 12 (11 remain in unseen deck) and no shield
    state = {
      ...state,
      players: state.players.map((p, i) =>
        i === 0
          ? {
              ...p,
              numberCards: [{ id: 'c-n-12-0', category: 'number', value: 12 }],
            }
          : p
      ),
    };

    const report = computeOdds(state, state.players[0]);
    expect(report.remainingCards).toBe(93);
    expect(report.bustCount).toBe(11);
    expect(report.rawBustProb).toBeCloseTo(11 / 93, 6);
    expect(report.effectiveBustProb).toBeCloseTo(11 / 93, 6);

    // Now add Second Chance shield
    state = {
      ...state,
      players: state.players.map((p, i) =>
        i === 0
          ? {
              ...p,
              hasSecondChance: true,
              secondChanceCard: { id: 'c-a-sc-0', category: 'action', kind: 'second_chance' },
            }
          : p
      ),
    };
    const shielded = computeOdds(state, state.players[0]);
    expect(shielded.remainingCards).toBe(92);
    expect(shielded.rawBustProb).toBeCloseTo(11 / 92, 6);
    expect(shielded.effectiveBustProb).toBe(0);
    expect(shielded.recommendation).toBe('hit');
  });
});
