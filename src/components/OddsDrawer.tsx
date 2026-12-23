import { X } from 'lucide-react';
import { getCardName } from '../engine/deck';
import type { OddsReport } from '../engine/probability';
import type { Locale } from '../engine/types';
import type { Translations } from '../i18n/translations';

interface OddsDrawerProps {
  open: boolean;
  onClose: () => void;
  odds: OddsReport | null;
  playerName: string;
  t: Translations;
  locale: Locale;
}

export function OddsDrawer({ open, onClose, odds, playerName, t, locale }: OddsDrawerProps) {
  if (!open) return null;

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label={t.oddsCoach}>
        <div className="modal-header">
          <h2>{t.oddsCoach} — {playerName}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {!odds ? (
            <p style={{ color: 'var(--cream-muted)' }}>—</p>
          ) : (
            <>
              <div className="stats-strip" style={{ paddingTop: 0, borderTop: 'none' }}>
                <div className="stat-tile">
                  <div className="stat-tile-num" style={{ color: odds.effectiveBustProb > 0.3 ? 'var(--danger)' : 'var(--good)' }}>
                    {(odds.effectiveBustProb * 100).toFixed(1)}%
                  </div>
                  <div className="stat-tile-lbl">{t.bustRisk}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-tile-num">{(odds.safeProb * 100).toFixed(1)}%</div>
                  <div className="stat-tile-lbl">{t.safeDraw}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-tile-num" style={{ color: odds.evDelta >= 0 ? 'var(--good)' : 'var(--warn)' }}>
                    {odds.evDelta >= 0 ? '+' : ''}
                    {odds.evDelta.toFixed(1)}
                  </div>
                  <div className="stat-tile-lbl">{t.evDelta}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-tile-num">{odds.remainingCards}</div>
                  <div className="stat-tile-lbl">{t.deck}</div>
                </div>
              </div>

              <div className="rule-section">
                <h3>{t.cardCountsTitle}</h3>
                <p style={{ marginBottom: 10, fontSize: '0.78rem' }}>
                  {odds.usingReshuffledPool ? t.reshufflePoolNote : t.remainingPoolNote}
                </p>
                <div className="odds-hist">
                  {odds.distribution.map((d) => {
                    const pct = d.totalInDeck > 0 ? (d.remaining / d.totalInDeck) * 100 : 0;
                    return (
                      <div
                        key={d.value}
                        className={`hist-bar-cell ${d.isDanger ? 'is-danger' : ''}`}
                        title={`#${d.value}: ${d.remaining}/${d.totalInDeck}`}
                      >
                        <span style={{ fontWeight: 700, color: d.isDanger ? '#ff9f95' : 'var(--cream)' }}>
                          {d.value}
                        </span>
                        <div className="hist-bar-track">
                          <div className="hist-bar-fill" style={{ height: `${pct}%` }} />
                        </div>
                        <span style={{ color: 'var(--cream-muted)' }}>
                          {d.remaining}/{d.totalInDeck}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rule-section">
                <h3>{t.modifierPool} ({odds.modifierCount})</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {odds.remainingModifiers.length === 0 ? (
                    <span style={{ color: 'var(--cream-subtle)', fontSize: '0.82rem' }}>—</span>
                  ) : (
                    odds.remainingModifiers.map((m) => (
                      <span key={m.label} className="meta-chip brass">
                        {m.label} ×{m.count}
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div className="rule-section">
                <h3>{t.actionPool} ({odds.actionCount})</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {odds.remainingActions.length === 0 ? (
                    <span style={{ color: 'var(--cream-subtle)', fontSize: '0.82rem' }}>—</span>
                  ) : (
                    odds.remainingActions.map((a) => (
                      <span key={a.kind} className="meta-chip">
                        {getCardName({ id: a.kind, category: 'action', kind: a.kind as never }, locale)} ×{a.count}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
