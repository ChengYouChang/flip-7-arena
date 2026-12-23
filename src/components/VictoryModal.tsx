import { Award, RotateCcw, Trophy } from 'lucide-react';
import type { GameState, Locale } from '../engine/types';
import type { Translations } from '../i18n/translations';
import { ScoreChart } from './ScoreDrawer';

interface RoundSummaryModalProps {
  state: GameState;
  onNextRound: () => void;
  t: Translations;
  locale: Locale;
}

export function RoundSummaryModal({ state, onNextRound, t }: RoundSummaryModalProps) {
  if (state.phase !== 'round_summary' || !state.roundSummary) return null;

  const maxScore = Math.max(...state.players.map((p) => p.totalScore));
  const isTiebreaker = maxScore >= state.config.targetScore && state.winnerIds.length === 0;
  const rows = [...state.roundSummary].sort((a, b) => b.newTotal - a.newTotal);

  const statusText = {
    active: t.statusActive,
    stayed: t.statusStayed,
    frozen: t.statusFrozen,
    busted: t.statusBusted,
    flip7: t.statusFlip7,
  };

  return (
    <div className="backdrop">
      <div className="modal-panel" role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2>
            {t.round} {state.round} — {t.roundSummaryTitle}
          </h2>
          <span className="meta-chip brass">
            {state.config.targetScore} PTS
          </span>
        </div>

        <div className="modal-body">
          {isTiebreaker && (
            <div className="event-ribbon tone-warn">
              ⚠️ {t.tiebreakerBanner}
            </div>
          )}

          <div className="rule-section" style={{ overflowX: 'auto' }}>
            <table className="score-table">
              <thead>
                <tr>
                  <th>{t.playerCol}</th>
                  <th>{t.statusCol}</th>
                  <th>{t.formulaCol}</th>
                  <th className="num">+/−</th>
                  <th className="num">{t.totalCol}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.playerId}>
                    <td style={{ fontWeight: 700 }}>{r.name}</td>
                    <td>
                      <span className={`status-tag ${r.status}`}>{statusText[r.status]}</span>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--cream-muted)' }}>
                      {r.breakdown.formula}
                    </td>
                    <td
                      className="num"
                      style={{
                        color: r.delta > 0 ? 'var(--good)' : r.delta < 0 ? 'var(--danger)' : 'var(--cream-subtle)',
                        fontWeight: 700,
                      }}
                    >
                      {r.delta > 0 ? `+${r.delta}` : r.delta}
                    </td>
                    <td className="num" style={{ color: 'var(--brass-bright)', fontWeight: 800 }}>
                      {r.newTotal}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="modal-footer">
          <button id="btn-next-round" type="button" className="btn-game btn-hit" onClick={onNextRound}>
            {t.nextRound}
          </button>
        </div>
      </div>
    </div>
  );
}

interface VictoryModalProps {
  state: GameState;
  onRematch: () => void;
  onBackToLobby: () => void;
  t: Translations;
  locale: Locale;
}

export function VictoryModal({ state, onRematch, onBackToLobby, t, locale }: VictoryModalProps) {
  if (state.phase !== 'game_over') return null;

  const ranked = [...state.players].sort((a, b) => b.totalScore - a.totalScore);
  const champion = ranked[0];
  const zh = locale === 'zh-TW';

  const bigRound = [...state.players].sort((a, b) => b.stats.biggestRound - a.stats.biggestRound)[0];
  const mostBusts = [...state.players].sort((a, b) => b.stats.busts - a.stats.busts)[0];
  const mostFlip7 = [...state.players].sort((a, b) => b.stats.flip7s - a.stats.flip7s)[0];
  const icePlayer = [...state.players].sort((a, b) => b.stats.freezesGiven - a.stats.freezesGiven)[0];

  const awards = [
    {
      title: zh ? '單回合之王' : 'Biggest Round',
      winner: `${bigRound.avatar} ${bigRound.name}`,
      detail: `${bigRound.stats.biggestRound} pts`,
    },
    ...(mostFlip7.stats.flip7s > 0
      ? [
          {
            title: zh ? 'Flip 7 大師' : 'Flip 7 Master',
            winner: `${mostFlip7.avatar} ${mostFlip7.name}`,
            detail: `${mostFlip7.stats.flip7s}× Flip 7`,
          },
        ]
      : []),
    {
      title: zh ? '最大膽賭徒' : 'Boldest Gambler',
      winner: `${mostBusts.avatar} ${mostBusts.name}`,
      detail: zh ? `爆牌 ${mostBusts.stats.busts} 次` : `${mostBusts.stats.busts} busts`,
    },
    ...(icePlayer.stats.freezesGiven > 0
      ? [
          {
            title: zh ? '急凍射手' : 'Ice Monarch',
            winner: `${icePlayer.avatar} ${icePlayer.name}`,
            detail: zh ? `凍結他人 ${icePlayer.stats.freezesGiven} 次` : `${icePlayer.stats.freezesGiven} freezes`,
          },
        ]
      : []),
  ];

  return (
    <div className="backdrop">
      <div className="modal-panel" role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2>
            <Trophy size={22} /> {t.victoryTitle}: {champion.avatar} {champion.name}
          </h2>
          <span className="meta-chip brass">{champion.totalScore} PTS</span>
        </div>

        <div className="modal-body">
          <div className="podium-row">
            {ranked.map((p, idx) => (
              <div key={p.id} className={`podium-item ${idx === 0 ? 'rank-1' : ''}`}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, width: 22 }}>
                    #{idx + 1}
                  </span>
                  <span style={{ fontSize: '1.2rem' }}>{p.avatar}</span>
                  <span style={{ fontWeight: 700 }}>{p.name}</span>
                </div>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 800, color: 'var(--brass-bright)' }}>
                  {p.totalScore}
                </span>
              </div>
            ))}
          </div>

          <div className="rule-section">
            <h3>
              <Award size={15} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              {t.awardsTitle}
            </h3>
            <div className="awards-grid">
              {awards.map((a) => (
                <div key={a.title} className="award-card">
                  <span className="award-title">{a.title}</span>
                  <span className="award-winner">{a.winner}</span>
                  <span className="award-detail">{a.detail}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rule-section">
            <h3>{t.progressionTitle}</h3>
            <ScoreChart state={state} />
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-game btn-stay" onClick={onBackToLobby}>
            {t.backToLobby}
          </button>
          <button type="button" className="btn-game btn-hit" onClick={onRematch}>
            <RotateCcw size={16} />
            {t.playAgain}
          </button>
        </div>
      </div>
    </div>
  );
}
