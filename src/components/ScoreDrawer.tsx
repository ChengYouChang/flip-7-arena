import { X } from 'lucide-react';
import type { GameState, Locale } from '../engine/types';
import type { Translations } from '../i18n/translations';

interface ScoreChartProps {
  state: GameState;
}

export function ScoreChart({ state }: ScoreChartProps) {
  const maxRounds = Math.max(1, ...state.players.map((p) => p.roundScores.length));
  const allTotals = [state.config.targetScore];
  for (const p of state.players) {
    let sum = 0;
    for (const r of p.roundScores) {
      sum += r;
      allTotals.push(sum);
    }
  }
  const yMax = Math.max(state.config.targetScore, ...allTotals, 50);
  const yMin = Math.min(0, ...allTotals);
  const span = Math.max(1, yMax - yMin);

  const w = 420;
  const h = 150;
  const padX = 28;
  const padY = 14;

  const toX = (r: number) => padX + (r / maxRounds) * (w - padX * 2);
  const toY = (v: number) => h - padY - ((v - yMin) / span) * (h - padY * 2);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      {/* Target line */}
      <line
        x1={padX}
        y1={toY(state.config.targetScore)}
        x2={w - padX}
        y2={toY(state.config.targetScore)}
        stroke="rgba(240,203,114,0.45)"
        strokeDasharray="4 4"
      />
      <text
        x={w - padX}
        y={toY(state.config.targetScore) - 4}
        textAnchor="end"
        fill="rgba(240,203,114,0.8)"
        fontSize="9"
        fontFamily="JetBrains Mono, monospace"
      >
        {state.config.targetScore}
      </text>

      {/* Zero line */}
      <line
        x1={padX}
        y1={toY(0)}
        x2={w - padX}
        y2={toY(0)}
        stroke="rgba(246,239,226,0.2)"
      />

      {state.players.map((p) => {
        let sum = 0;
        const pts: string[] = [`${toX(0)},${toY(0)}`];
        p.roundScores.forEach((delta, idx) => {
          sum += delta;
          pts.push(`${toX(idx + 1)},${toY(sum)}`);
        });
        return (
          <g key={p.id}>
            <polyline
              fill="none"
              stroke={p.accent}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={pts.join(' ')}
            />
            {p.roundScores.length > 0 && (
              <circle
                cx={toX(p.roundScores.length)}
                cy={toY(p.totalScore)}
                r="3.6"
                fill={p.accent}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

interface ScoreDrawerProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  t: Translations;
  locale: Locale;
}

export function ScoreDrawer({ open, onClose, state, t, locale }: ScoreDrawerProps) {
  if (!open) return null;

  const roundsPlayed = Math.max(0, ...state.players.map((p) => p.roundScores.length));
  const recentEvents = [...state.events].reverse().slice(0, 40);

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label={t.scoreboard}>
        <div className="modal-header">
          <h2>{t.scoreboard}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="rule-section" style={{ overflowX: 'auto' }}>
            <table className="score-table">
              <thead>
                <tr>
                  <th>{t.playerCol}</th>
                  {Array.from({ length: roundsPlayed }, (_, i) => (
                    <th key={i} className="num">
                      R{i + 1}
                    </th>
                  ))}
                  <th className="num">Σ</th>
                </tr>
              </thead>
              <tbody>
                {[...state.players]
                  .sort((a, b) => b.totalScore - a.totalScore)
                  .map((p) => (
                    <tr key={p.id}>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            background: p.accent,
                            marginRight: 6,
                          }}
                        />
                        {p.name}
                      </td>
                      {Array.from({ length: roundsPlayed }, (_, i) => (
                        <td key={i} className="num" style={{ color: 'var(--cream-muted)' }}>
                          {p.roundScores[i] ?? '—'}
                        </td>
                      ))}
                      <td className="num" style={{ color: 'var(--brass-bright)', fontWeight: 700 }}>
                        {p.totalScore}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="rule-section">
            <h3>{t.progressionTitle}</h3>
            <ScoreChart state={state} />
          </div>

          <div className="rule-section">
            <h3>{t.logTitle}</h3>
            <div className="log-list">
              {recentEvents.map((e) => (
                <div key={e.id} className={`log-item tone-${e.tone}`}>
                  <span style={{ opacity: 0.55, marginRight: 6, fontFamily: 'var(--font-mono)' }}>
                    R{e.round}
                  </span>
                  {locale === 'zh-TW' ? e.messageZh : e.messageEn}
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
