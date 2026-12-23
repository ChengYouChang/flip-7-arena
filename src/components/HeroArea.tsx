import { Hand, Play, Shield, Sparkles } from 'lucide-react';
import { getCardName } from '../engine/deck';
import type { OddsReport } from '../engine/probability';
import { calculateScore, mustKeepHitting } from '../engine/scoring';
import type { Edition, Locale, Player } from '../engine/types';
import type { Translations } from '../i18n/translations';
import { PlayingCard } from './PlayingCard';

interface HeroAreaProps {
  player: Player;
  edition: Edition;
  brutalMode: boolean;
  targetScore: number;
  isDealer: boolean;
  isMyTurn: boolean;
  isAwaitingDecision: boolean;
  showOdds: boolean;
  odds: OddsReport | null;
  selectableCardIds?: Set<string>;
  selectedCardId?: string | null;
  onSelectCard?: (cardId: string) => void;
  onHit: () => void;
  onStay: () => void;
  turnHint: string;
  t: Translations;
  locale: Locale;
}

export function HeroArea({
  player,
  edition,
  brutalMode,
  targetScore,
  isDealer,
  isMyTurn,
  isAwaitingDecision,
  showOdds,
  odds,
  selectableCardIds,
  selectedCardId,
  onSelectCard,
  onHit,
  onStay,
  turnHint,
  t,
  locale,
}: HeroAreaProps) {
  const breakdown = calculateScore(player, edition, {
    brutalMode,
    forceCalculate: player.status !== 'busted',
  });
  const forcedZero = mustKeepHitting(player, edition);
  const canStay = isMyTurn && !forcedZero && player.numberCards.length + player.modifierCards.length > 0;

  const bustPct = odds ? odds.effectiveBustProb * 100 : 0;
  const riskClass = bustPct < 18 ? 'risk-low' : bustPct < 36 ? 'risk-mid' : 'risk-high';

  const statusText: Record<Player['status'], string> = {
    active: t.statusActive,
    stayed: t.statusStayed,
    frozen: t.statusFrozen,
    busted: t.statusBusted,
    flip7: t.statusFlip7,
  };

  return (
    <section
      className={[
        'hero-zone',
        `status-${player.status}`,
        isMyTurn ? 'is-my-turn' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="hero-top-row">
        <div className="hero-profile">
          <div className="hero-avatar" aria-hidden="true">
            {player.avatar}
          </div>
          <div>
            <div className="hero-name">
              <span>{player.name}</span>
              {isDealer && (
                <span className="dealer-chip" title={t.dealer}>
                  D
                </span>
              )}
              <span className={`status-tag ${player.status}`}>{statusText[player.status]}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
              <span className="hero-formula">{breakdown.formula}</span>
              <span className="flip7-slots" title={`${player.numberCards.length} / 7`}>
                {Array.from({ length: 7 }, (_, i) => (
                  <span
                    key={i}
                    className={`flip7-slot-dot ${i < player.numberCards.length ? 'filled' : ''}`}
                  />
                ))}
              </span>
              {player.hasSecondChance && (
                <span className="status-tag active">
                  <Shield size={11} /> {t.shieldActive}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="hero-score-block">
          <div className="score-stat">
            <div className="score-stat-label">{t.round}</div>
            <div className="score-stat-val">
              {player.status === 'busted'
                ? '0'
                : breakdown.finalScore >= 0
                  ? `+${breakdown.finalScore}`
                  : breakdown.finalScore}
            </div>
          </div>
          <div className="score-stat">
            <div className="score-stat-label">
              {player.totalScore} / {targetScore}
            </div>
            <div className="score-stat-val gold">{player.totalScore}</div>
          </div>
        </div>
      </div>

      <div className="hero-cards-area">
        <div className="hero-card-row">
          {player.numberCards.map((c) => {
            const canPick = Boolean(selectableCardIds?.has(c.id));
            return (
              <PlayingCard
                key={c.id}
                card={c}
                size="lg"
                busted={player.status === 'busted'}
                frozen={player.status === 'frozen'}
                selectable={canPick}
                selected={selectedCardId === c.id}
                title={getCardName(c, locale)}
                onClick={canPick ? () => onSelectCard?.(c.id) : undefined}
              />
            );
          })}
          {player.numberCards.length === 0 && (
            <span className="seat-empty-note">{t.dealing}</span>
          )}
        </div>

        {(player.modifierCards.length > 0 || player.secondChanceCard) && (
          <div className="hero-modifiers-shelf">
            {player.modifierCards.map((m) => {
              const canPick = Boolean(selectableCardIds?.has(m.id));
              return (
                <PlayingCard
                  key={m.id}
                  card={m}
                  size="md"
                  busted={player.status === 'busted'}
                  frozen={player.status === 'frozen'}
                  selectable={canPick}
                  selected={selectedCardId === m.id}
                  title={getCardName(m, locale)}
                  onClick={canPick ? () => onSelectCard?.(m.id) : undefined}
                />
              );
            })}
            {player.secondChanceCard && (
              <PlayingCard
                card={player.secondChanceCard}
                size="md"
                title={getCardName(player.secondChanceCard, locale)}
              />
            )}
          </div>
        )}
      </div>

      <div className="action-dock">
        {showOdds && odds && player.status === 'active' ? (
          <div className="odds-inline">
            <span className={`odds-metric ${riskClass}`}>
              <span>{t.bustRisk}</span>
              <strong>{bustPct.toFixed(1)}%</strong>
            </span>
            <span className="odds-metric">
              <span>{t.evDelta}</span>
              <strong style={{ color: odds.evDelta >= 0 ? 'var(--good)' : 'var(--warn)' }}>
                {odds.evDelta >= 0 ? '+' : ''}
                {odds.evDelta.toFixed(1)}
              </strong>
            </span>
            <span className="odds-metric">
              <span>{t.toFlip7}</span>
              <strong>{odds.cardsToFlip7}</strong>
            </span>
            <span className={`odds-rec ${odds.recommendation}`}>
              <Sparkles size={11} style={{ verticalAlign: '-1px', marginRight: 3 }} />
              {odds.recommendation === 'hit' ? t.recommendHit : t.recommendStay}
            </span>
          </div>
        ) : (
          <div className="turn-status-note">
            {isMyTurn && forcedZero ? t.mustHitZero : turnHint}
          </div>
        )}

        <div className="action-buttons">
          <button
            id="btn-hit"
            type="button"
            className="btn-game btn-hit"
            disabled={!isMyTurn || isAwaitingDecision}
            onClick={onHit}
          >
            <Play size={17} fill="currentColor" />
            {t.hit}
          </button>
          <button
            id="btn-stay"
            type="button"
            className="btn-game btn-stay"
            disabled={!canStay || isAwaitingDecision}
            onClick={onStay}
          >
            <Hand size={17} />
            {t.stay}
          </button>
        </div>
      </div>
    </section>
  );
}
