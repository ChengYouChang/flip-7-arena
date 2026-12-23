import type { CSSProperties } from 'react';
import { getCardLabel } from '../engine/deck';
import type { Card } from '../engine/types';

interface PlayingCardProps {
  card: Card;
  size?: 'sm' | 'md' | 'lg';
  selectable?: boolean;
  selected?: boolean;
  busted?: boolean;
  frozen?: boolean;
  onClick?: () => void;
  title?: string;
}

function getCardColorVar(card: Card): string {
  if (card.category === 'number') {
    const v = Math.min(13, Math.max(0, card.value));
    return `var(--card-${v})`;
  }
  if (card.category === 'modifier') {
    if (card.kind === 'plus') return 'var(--card-mod-plus)';
    if (card.kind === 'times2') return 'var(--card-mod-x2)';
    if (card.kind === 'minus') return 'var(--card-mod-minus)';
    return 'var(--card-mod-div2)';
  }
  switch (card.kind) {
    case 'freeze':
      return 'var(--card-act-freeze)';
    case 'flip_three':
    case 'flip_four':
      return 'var(--card-act-flip)';
    case 'second_chance':
      return 'var(--card-act-shield)';
    case 'just_one_more':
      return 'var(--card-act-jom)';
    case 'swap':
      return 'var(--card-act-swap)';
    case 'steal':
      return 'var(--card-act-steal)';
    case 'discard':
      return 'var(--card-act-discard)';
  }
}

function getActionGlyph(card: Card): string {
  if (card.category !== 'action') return '';
  switch (card.kind) {
    case 'freeze':
      return '❄';
    case 'flip_three':
      return '⚡3';
    case 'flip_four':
      return '⚡4';
    case 'second_chance':
      return '🛡';
    case 'just_one_more':
      return '+1';
    case 'swap':
      return '⇄';
    case 'steal':
      return '🫳';
    case 'discard':
      return '✕';
  }
}

export function PlayingCard({
  card,
  size = 'md',
  selectable = false,
  selected = false,
  busted = false,
  frozen = false,
  onClick,
  title,
}: PlayingCardProps) {
  const label = getCardLabel(card);
  const bg = getCardColorVar(card);

  const cls = [
    'f7-card',
    `size-${size}`,
    card.category === 'modifier' ? 'is-modifier' : '',
    card.category === 'action' ? 'is-action' : '',
    card.category === 'number' && card.special === 'lucky_13' ? 'is-special-lucky' : '',
    card.category === 'number' && card.special === 'unlucky_7' ? 'is-special-unlucky' : '',
    card.category === 'number' && card.special === 'zero_curse' ? 'is-special-zero' : '',
    selectable ? 'is-selectable' : '',
    selected ? 'is-selected' : '',
    busted ? 'is-busted' : '',
    frozen ? 'is-frozen' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const style = { '--c-bg': bg } as CSSProperties;

  const isNumber = card.category === 'number';
  const isMod = card.category === 'modifier';
  const isZero = isNumber && card.value === 0;
  const copiesHint =
    size === 'lg' && isNumber && !card.special ? (isZero ? '×1' : `×${card.value}`) : null;

  return (
    <div
      className={cls}
      style={style}
      title={title}
      role={selectable ? 'button' : undefined}
      tabIndex={selectable ? 0 : undefined}
      onClick={selectable ? onClick : undefined}
      onKeyDown={
        selectable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
    >
      <div className="f7-card-inner">
        {size !== 'sm' && <span className="f7-card-corner">{isNumber ? card.value : label}</span>}
        <div className="f7-card-center">
          {isNumber || isMod ? (
            <span className="f7-card-num">{label}</span>
          ) : (
            <>
              <span style={{ fontSize: size === 'lg' ? '1.55rem' : size === 'md' ? '1.15rem' : '0.85rem' }}>
                {getActionGlyph(card)}
              </span>
              {size !== 'sm' && <span className="f7-card-action-text">{label}</span>}
            </>
          )}
          {copiesHint && <span className="f7-card-copies">{copiesHint}</span>}
        </div>
        {size !== 'sm' && (
          <span className="f7-card-corner bottom">{isNumber ? card.value : label}</span>
        )}
      </div>
    </div>
  );
}
