import { getCardName } from '../engine/deck';
import type { GameEvent, GameState, Locale, PendingPrompt } from '../engine/types';
import type { Translations } from '../i18n/translations';
import { PlayingCard } from './PlayingCard';

interface DeckZoneProps {
  state: GameState;
  lastEvent: GameEvent | null;
  activeHumanPrompt: PendingPrompt | null;
  swapFirst: { playerId: string; cardId: string } | null;
  swapSecond: { playerId: string; cardId: string } | null;
  onChooseTarget: (targetId: string) => void;
  onChooseBrutal: (choice: { mode: 'self' } | { mode: 'attack'; targetId: string }) => void;
  onResetSwap: () => void;
  onConfirmSwap: () => void;
  t: Translations;
  locale: Locale;
}

export function DeckZone({
  state,
  lastEvent,
  activeHumanPrompt,
  swapFirst,
  swapSecond,
  onChooseTarget,
  onChooseBrutal,
  onResetSwap,
  onConfirmSwap,
  t,
  locale,
}: DeckZoneProps) {
  const deckCount = state.deck.length;
  const topDiscard =
    state.discardPile.length > 0 ? state.discardPile[state.discardPile.length - 1] : null;
  const stackLayers = Math.min(4, Math.max(0, Math.ceil(deckCount / 22)));

  const message = lastEvent
    ? locale === 'zh-TW'
      ? lastEvent.messageZh
      : lastEvent.messageEn
    : t.dealing;

  return (
    <div className="center-felt">
      <div className="pile-block">
        <div className="deck-stack" aria-label={`${t.deck}: ${deckCount}`}>
          {Array.from({ length: stackLayers }, (_, idx) => (
            <div
              key={idx}
              className="deck-layer"
              style={{ transform: `translate(${(stackLayers - idx) * 2}px, ${(stackLayers - idx) * 2}px)` }}
            />
          ))}
          <div className="deck-top">
            <span className="deck-top-num">{deckCount}</span>
            <span className="deck-top-sub">FLIP 7</span>
          </div>
        </div>
        <span className="pile-label">
          {t.deck} ({deckCount})
        </span>
      </div>

      <div className="center-feed">
        {state.forcedFlip && (
          <div className="forced-pill">
            ⚡ {t.forcedFlipLabel}: {state.forcedFlip.total - state.forcedFlip.remaining}/
            {state.forcedFlip.total} —{' '}
            {state.players.find((p) => p.id === state.forcedFlip!.targetPlayerId)?.name}
          </div>
        )}

        <div
          key={lastEvent?.id ?? 'init'}
          className={`event-ribbon tone-${lastEvent?.tone ?? 'neutral'}`}
        >
          {message}
        </div>

        {activeHumanPrompt?.kind === 'choose_target' && (
          <div className="prompt-banner">
            <div className="prompt-title">
              {getCardName(activeHumanPrompt.card, locale)} — {t.promptTargetTitle}
            </div>
            <div className="prompt-btn-row">
              {activeHumanPrompt.validTargetIds.map((tid) => {
                const p = state.players.find((pl) => pl.id === tid)!;
                return (
                  <button
                    key={tid}
                    type="button"
                    className="prompt-target-btn"
                    onClick={() => onChooseTarget(tid)}
                  >
                    {p.avatar} {p.name} ({p.totalScore})
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeHumanPrompt?.kind === 'choose_card_from_target' && (
          <div className="prompt-banner">
            <div className="prompt-title">
              {getCardName(activeHumanPrompt.card, locale)} — {t.promptCardTitle}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--cream-muted)' }}>
              {locale === 'zh-TW'
                ? '請直接點擊桌上發亮框線的卡牌'
                : 'Click any highlighted card directly on the table'}
            </div>
          </div>
        )}

        {activeHumanPrompt?.kind === 'choose_swap' && (
          <div className="prompt-banner">
            <div className="prompt-title">{t.promptSwapTitle}</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--cream-muted)' }}>
              {!swapFirst ? t.swapSelectFirst : t.swapSelectSecond}
            </div>
            <div className="prompt-btn-row">
              {swapFirst && (
                <button type="button" className="prompt-target-btn" onClick={onResetSwap}>
                  {t.cancelSelection}
                </button>
              )}
              {swapFirst && swapSecond && (
                <button type="button" className="prompt-target-btn" onClick={onConfirmSwap}>
                  {t.confirmSwap}
                </button>
              )}
            </div>
          </div>
        )}

        {activeHumanPrompt?.kind === 'choose_brutal_flip7' && (
          <div className="prompt-banner">
            <div className="prompt-title">{t.promptBrutalFlip7}</div>
            <div className="prompt-btn-row">
              <button
                type="button"
                className="prompt-target-btn"
                onClick={() => onChooseBrutal({ mode: 'self' })}
              >
                {t.takePlus15}
              </button>
              {activeHumanPrompt.validTargetIds.map((tid) => {
                const p = state.players.find((pl) => pl.id === tid)!;
                return (
                  <button
                    key={tid}
                    type="button"
                    className="prompt-target-btn"
                    onClick={() => onChooseBrutal({ mode: 'attack', targetId: tid })}
                  >
                    ☠️ {p.name} −15
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="pile-block">
        <div className="discard-slot">
          {topDiscard ? (
            <PlayingCard card={topDiscard} size="lg" title={getCardName(topDiscard, locale)} />
          ) : (
            <span style={{ fontSize: '0.72rem', color: 'var(--cream-subtle)' }}>—</span>
          )}
        </div>
        <span className="pile-label">
          {t.discard} ({state.discardPile.length})
        </span>
      </div>
    </div>
  );
}
