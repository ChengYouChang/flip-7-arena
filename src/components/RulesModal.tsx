import { BookOpen, X } from 'lucide-react';
import type { Edition, Locale } from '../engine/types';
import type { Translations } from '../i18n/translations';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
  edition: Edition;
  t: Translations;
  locale: Locale;
}

export function RulesModal({ open, onClose, edition, t, locale }: RulesModalProps) {
  if (!open) return null;
  const zh = locale === 'zh-TW';

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2>
            <BookOpen size={20} /> {t.rules} —{' '}
            {edition === 'classic' ? t.editionClassic : t.editionVengeance}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="rule-section">
            <h3>{zh ? '遊戲目標與勝負' : 'Objective & Winning'}</h3>
            <p>
              {zh
                ? '在「風險推演」中搶先達到 200 分！每回合結束時若有玩家達到 200 分以上即進入終局，最高分者獲勝；若最高分平手，依官方 FAQ 延長加賽直到分出勝負。牌庫跨回合不會重洗，直到抽乾才會重洗棄牌堆！'
                : 'Race to 200 points! The game ends after the round in which someone hits 200+. Highest score wins (official tiebreaker: play extra rounds until one leader stands alone). The deck does NOT reshuffle between rounds until it runs empty!'}
            </p>
          </div>

          <div className="rule-section">
            <h3>{zh ? '官方固定計分順序' : 'Official Scoring Order'}</h3>
            {edition === 'classic' ? (
              <div className="formula-box">
                {zh
                  ? '(數字牌總和 × 有無 ×2) + 加分牌(+2~+10) + (Flip 7 則 +15)'
                  : '(Sum of Numbers × [2 if ×2]) + Bonus Cards (+2..+10) + (15 if Flip 7)'}
              </div>
            ) : (
              <div className="formula-box">
                {zh
                  ? 'max(0, ⌊數字牌總和 ÷ 有無÷2⌋ − 罰分牌) + (Flip 7 則 +15)'
                  : 'max(0, floor(Sum of Numbers ÷ [2 if ÷2]) − Penalties) + (15 if Flip 7)'}
              </div>
            )}
            <p style={{ marginTop: 8 }}>
              {zh
                ? '若翻出重複數字牌立即爆牌（本回合 0 分）。湊滿 7 張不同數字牌（Flip 7）立即結束本回合並獲得 +15 獎勵（0 算數字牌，修正與行動牌不算）。'
                : 'Drawing a duplicate number busts you (0 points for the round). Collecting 7 unique number cards triggers Flip 7 — ending the round immediately for +15 bonus points (0 counts; modifiers and actions do not).'}
            </p>
          </div>

          {edition === 'classic' ? (
            <div className="rule-section">
              <h3>{zh ? '經典版牌組組成（共 94 張）' : 'Classic Deck Contents (94 Cards)'}</h3>
              <ul>
                <li>
                  {zh
                    ? '數字牌 79 張：0×1、1×1、2×2、3×3……一路到 12×12（數值越高越多張，爆牌風險越高）'
                    : '79 Number cards: one 0, one 1, two 2s, … up to twelve 12s'}
                </li>
                <li>
                  {zh
                    ? '分數修正牌 6 張：+2、+4、+6、+8、+10、×2 各 1 張（×2 僅加倍數字總和）'
                    : '6 Modifier cards: +2, +4, +6, +8, +10, and ×2 (doubles numbers only)'}
                </li>
                <li>
                  {zh
                    ? 'Freeze（凍結）×3：指定存活玩家立刻結算分數並退出本回合'
                    : 'Freeze ×3: Force an active player to bank their points and sit out the round'}
                </li>
                <li>
                  {zh
                    ? 'Flip Three（連翻三張）×3：強制指定玩家連抽 3 張牌；途中再翻出的行動牌等 3 張翻完（或爆牌）後再結算'
                    : 'Flip Three ×3: Force an active player to draw 3 cards in a row; extra actions resolve after'}
                </li>
                <li>
                  {zh
                    ? 'Second Chance（第二次機會）×3：抵銷一次重複數字爆牌（兩張一起棄置）；每人限持一張，重複獲得需轉交他人'
                    : 'Second Chance ×3: Cancels one duplicate bust; max 1 per player (extras pass to another active player)'}
                </li>
              </ul>
            </div>
          ) : (
            <div className="rule-section">
              <h3>{zh ? '復仇版牌組組成（共 108 張）' : 'With a Vengeance Deck Contents (108 Cards)'}</h3>
              <ul>
                <li>
                  {zh
                    ? '數字牌 92 張：0（歸零 0）×1、1~6、6 張普通 7 + 1 張厄運 7、8~12、12 張普通 13 + 1 張幸運 13'
                    : '92 Number cards: The Zero ×1, 1–6, six 7s + Unlucky 7, 8–12, twelve 13s + Lucky 13'}
                </li>
                <li>
                  {zh
                    ? '歸零 0：除非達成 Flip 7，否則本回合分數歸 0 且不能主動停牌；厄運 7：棄置其他所有牌只留 7；幸運 13：可同時持有兩張 13（第 3 張才會爆牌）'
                    : 'The Zero: score is 0 unless Flip 7 (cannot Stay); Unlucky 7: wipes your other cards; Lucky 13: allows holding two 13s (3rd busts)'}
                </li>
                <li>
                  {zh
                    ? '負分修正牌 6 張：−2、−4、−6、−8、−10、÷2 各 1 張，抽到立刻塞給任何未爆牌玩家（含已停牌玩家！）'
                    : '6 Negative Modifiers: −2 to −10 and ÷2, assigned immediately to any non-busted player (even stayed!)'}
                </li>
                <li>
                  {zh
                    ? '行動牌 10 張（各 2 張）：Just One More（強制抽一張並停牌）、Flip Four（連翻四張）、Swap（交換場上兩張牌，可能讓雙方爆牌）、Steal（竊取對手一張牌）、Discard（強制棄置一張牌）'
                    : '10 Action cards (2 each): Just One More, Flip Four, Swap (can bust both!), Steal, and Discard'}
                </li>
              </ul>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-game btn-hit" onClick={onClose}>
            {zh ? '了解了！' : 'Got it!'}
          </button>
        </div>
      </div>
    </div>
  );
}
