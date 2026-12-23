import type { CSSProperties } from 'react';
import { getCardName } from '../engine/deck';
import { calculateScore } from '../engine/scoring';
import type { Edition, Locale, Player } from '../engine/types';
import type { Translations } from '../i18n/translations';
import { PlayingCard } from './PlayingCard';

interface PlayerSeatProps {
  player: Player;
  edition: Edition;
  brutalMode: boolean;
  targetScore: number;
  isDealer: boolean;
  isCurrent: boolean;
  isTargetable: boolean;
  selectableCardIds?: Set<string>;
  selectedCardId?: string | null;
  onSelectPlayer?: () => void;
  onSelectCard?: (cardId: string) => void;
  t: Translations;
  locale: Locale;
}

export function PlayerSeat({
  player,
  edition,
  brutalMode,
  targetScore,
  isDealer,
  isCurrent,
  isTargetable,
  selectableCardIds,
  selectedCardId,
  onSelectPlayer,
  onSelectCard,
  t,
  locale,
}: PlayerSeatProps) {
  const breakdown = calculateScore(player, edition, {
    brutalMode,
    forceCalculate: player.status !== 'busted',
  });
  const pct = Math.min(100, Math.max(0, (player.totalScore / targetScore) * 100));

  const statusText: Record<Player['status'], string> = {
    active: t.statusActive,
    stayed: t.statusStayed,
    frozen: t.statusFrozen,
    busted: t.statusBusted,
    flip7: t.statusFlip7,
  };

  const cls = [
    'seat',
    `status-${player.status}`,
    isCurrent ? 'is-current' : '',
    isTargetable ? 'is-targetable' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article
      className={cls}
      style={{ '--seat-accent': player.accent } as CSSProperties}
      onClick={isTargetable ? onSelectPlayer : undefined}
      role={isTargetable ? 'button' : undefined}
      tabIndex={isTargetable ? 0 : undefined}
      onKeyDown={
        isTargetable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectPlayer?.();
              }
            }
          : undefined
      }
    >
      <div className="seat-head">
        <div className="seat-identity">
          <div className="seat-avatar" aria-hidden="true">
            {player.avatar}
          </div>
          <div className="seat-name-wrap">
            <div className="seat-name">
              <span>{player.name}</span>
              {isDealer && (
                <span className="dealer-chip" title={t.dealer}>
                  D
                </span>
              )}
            </div>
            <div className="seat-sub">
              <span className={`status-tag ${player.status}`}>{statusText[player.status]}</span>
              {player.isAI && player.personality && (
                <span>{t.personalityLabel[player.personality]}</span>
              )}
            </div>
          </div>
        </div>
        <div className="seat-scores">
          <div className="seat-total">{player.totalScore}</div>
          <div className="seat-round-pts">
            {player.status === 'busted'
              ? 'BUST'
              : breakdown.finalScore >= 0
                ? `+${breakdown.finalScore}`
                : breakdown.finalScore}
          </div>
        </div>
      </div>

      <div className="seat-progress" aria-label={`${player.totalScore} / ${targetScore}`}>
        <div className="seat-progress-fill" style={{ width: `${pct}%` }} />
      </div>

      <div className="seat-cards-rail">
        {player.numberCards.map((c) => {
          const canPick = Boolean(selectableCardIds?.has(c.id));
          return (
            <PlayingCard
              key={c.id}
              card={c}
              size="sm"
              busted={player.status === 'busted'}
              frozen={player.status === 'frozen'}
              selectable={canPick}
              selected={selectedCardId === c.id}
              title={getCardName(c, locale)}
              onClick={
                canPick
                  ? () => {
                      onSelectCard?.(c.id);
                    }
                  : undefined
              }
            />
          );
        })}
        {player.modifierCards.map((m) => {
          const canPick = Boolean(selectableCardIds?.has(m.id));
          return (
            <PlayingCard
              key={m.id}
              card={m}
              size="sm"
              busted={player.status === 'busted'}
              frozen={player.status === 'frozen'}
              selectable={canPick}
              selected={selectedCardId === m.id}
              title={getCardName(m, locale)}
              onClick={
                canPick
                  ? () => {
                      onSelectCard?.(m.id);
                    }
                  : undefined
              }
            />
          );
        })}
        {player.secondChanceCard && (
          <PlayingCard
            key={player.secondChanceCard.id}
            card={player.secondChanceCard}
            size="sm"
            title={getCardName(player.secondChanceCard, locale)}
          />
        )}
        {player.numberCards.length === 0 &&
          player.modifierCards.length === 0 &&
          !player.secondChanceCard && <span className="seat-empty-note">—</span>}
      </div>
    </article>
  );
}
