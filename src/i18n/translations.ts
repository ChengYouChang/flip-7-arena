import type { AIPersonality, Locale } from '../engine/types';

export interface Translations {
  appSubtitle: string;
  editionClassic: string;
  editionClassicSub: string;
  editionVengeance: string;
  editionVengeanceSub: string;
  brutalMode: string;
  brutalModeDesc: string;
  modeVsAI: string;
  modePassAndPlay: string;
  targetScore: string;
  players: string;
  playerCol: string;
  statusCol: string;
  formulaCol: string;
  totalCol: string;
  yourName: string;
  startGame: string;
  resumeNote: string;
  round: string;
  deck: string;
  discard: string;
  reshuffles: string;
  dealer: string;
  hit: string;
  stay: string;
  mustHitZero: string;
  waitingTurn: string;
  dealing: string;
  forcedFlipLabel: string;
  oddsCoach: string;
  scoreboard: string;
  rules: string;
  menu: string;
  bustRisk: string;
  safeDraw: string;
  evDelta: string;
  recommendHit: string;
  recommendStay: string;
  shieldActive: string;
  toFlip7: string;
  statusActive: string;
  statusStayed: string;
  statusFrozen: string;
  statusBusted: string;
  statusFlip7: string;
  nextRound: string;
  roundSummaryTitle: string;
  tiebreakerBanner: string;
  victoryTitle: string;
  playAgain: string;
  backToLobby: string;
  awardsTitle: string;
  progressionTitle: string;
  logTitle: string;
  promptTargetTitle: string;
  promptCardTitle: string;
  promptSwapTitle: string;
  promptBrutalFlip7: string;
  takePlus15: string;
  attackMinus15: string;
  swapSelectFirst: string;
  swapSelectSecond: string;
  cancelSelection: string;
  confirmSwap: string;
  allTimeStats: string;
  gamesPlayed: string;
  wins: string;
  totalFlip7s: string;
  bestRound: string;
  passDeviceTitle: string;
  passDeviceBtn: string;
  personalityLabel: Record<AIPersonality, string>;
  cardCountsTitle: string;
  remainingPoolNote: string;
  reshufflePoolNote: string;
  modifierPool: string;
  actionPool: string;
}

const zhTW: Translations = {
  appSubtitle: '經典翻牌風險賭桌 · 官方規則完整還原',
  editionClassic: '經典版 Classic',
  editionClassicSub: '94 張 · 數字 0–12 · 凍結 / 連翻三張 / 第二次機會',
  editionVengeance: '復仇版 With a Vengeance',
  editionVengeanceSub: '108 張 · 數字 0–13 · 竊取 / 交換 / 棄牌 / 負分懲罰',
  brutalMode: '殘暴模式 Brutal Mode',
  brutalModeDesc: '回合分數可為負數，且 Flip 7 可改為重擊對手 −15 分',
  modeVsAI: '單人對戰智慧 AI',
  modePassAndPlay: '同機多人 Pass & Play',
  targetScore: '勝利目標分數',
  players: '玩家人數',
  playerCol: '玩家',
  statusCol: '狀態',
  formulaCol: '計分算式',
  totalCol: '總分',
  yourName: '你的暱稱',
  startGame: '開始對局',
  resumeNote: '支援鍵盤快捷鍵：空白鍵 / H 抽牌、S 停牌',
  round: '回合',
  deck: '牌庫',
  discard: '棄牌堆',
  reshuffles: '重洗',
  dealer: '莊家',
  hit: '抽牌 HIT',
  stay: '停牌 STAY',
  mustHitZero: '持有「歸零 0」，必須繼續抽牌',
  waitingTurn: '等待對方決策…',
  dealing: '莊家發牌中…',
  forcedFlipLabel: '強制連翻',
  oddsCoach: '算牌教練',
  scoreboard: '計分表',
  rules: '規則',
  menu: '主選單',
  bustRisk: '爆牌率',
  safeDraw: '安全率',
  evDelta: '期望值',
  recommendHit: '建議抽牌',
  recommendStay: '建議停牌',
  shieldActive: '護盾保護中',
  toFlip7: '距 Flip 7',
  statusActive: '進行中',
  statusStayed: '已停牌',
  statusFrozen: '已凍結',
  statusBusted: '已爆牌',
  statusFlip7: 'FLIP 7!',
  nextRound: '開始下一回合',
  roundSummaryTitle: '回合結算',
  tiebreakerBanner: '最高分平手！依官方規則進行延長加賽',
  victoryTitle: '對局冠軍',
  playAgain: '再戰一局',
  backToLobby: '返回大廳',
  awardsTitle: '本局榮譽獎項',
  progressionTitle: '分數走勢圖',
  logTitle: '對局紀錄',
  promptTargetTitle: '選擇目標玩家',
  promptCardTitle: '選擇一張牌',
  promptSwapTitle: '交換場上兩張牌',
  promptBrutalFlip7: '殘暴 Flip 7！選擇獎勵方式',
  takePlus15: '自己獲得 +15 分',
  attackMinus15: '讓對手本回合 −15 分',
  swapSelectFirst: '請先點選第一位玩家的牌',
  swapSelectSecond: '再點選另一位玩家的牌進行交換',
  cancelSelection: '重選第一張',
  confirmSwap: '確認交換',
  allTimeStats: '累積戰績',
  gamesPlayed: '總場次',
  wins: '勝場',
  totalFlip7s: 'Flip 7 次數',
  bestRound: '單回合最高',
  passDeviceTitle: '請將裝置交給下一位玩家',
  passDeviceBtn: '我準備好了，繼續',
  personalityLabel: {
    cautious: '謹慎派',
    balanced: '均衡型',
    shark: '算牌鯊魚',
    daredevil: '狂熱賭徒',
  },
  cardCountsTitle: '剩餘數字牌分佈（公開資訊推算）',
  remainingPoolNote: '不含其他玩家暗蓋牌；僅依棄牌堆與桌面明牌精算',
  reshufflePoolNote: '牌庫已空！下次抽牌將把棄牌堆重新洗牌',
  modifierPool: '剩餘修正牌',
  actionPool: '剩餘行動牌',
};

const en: Translations = {
  appSubtitle: 'Press-Your-Luck Card Parlor · Faithful Official Rules',
  editionClassic: 'Classic Edition',
  editionClassicSub: '94 cards · Numbers 0–12 · Freeze / Flip 3 / Second Chance',
  editionVengeance: 'With a Vengeance',
  editionVengeanceSub: '108 cards · Numbers 0–13 · Steal / Swap / Discard / Penalties',
  brutalMode: 'Brutal Mode',
  brutalModeDesc: 'Round scores can go negative, and Flip 7 can hit a rival for −15',
  modeVsAI: 'Solo vs Smart AI',
  modePassAndPlay: 'Local Pass & Play',
  targetScore: 'Target Score',
  players: 'Players',
  playerCol: 'Player',
  statusCol: 'Status',
  formulaCol: 'Formula',
  totalCol: 'Total',
  yourName: 'Your Name',
  startGame: 'Deal & Play',
  resumeNote: 'Keyboard shortcuts: Space / H to Hit, S to Stay',
  round: 'Round',
  deck: 'Deck',
  discard: 'Discard',
  reshuffles: 'Reshuffles',
  dealer: 'DEALER',
  hit: 'HIT',
  stay: 'STAY',
  mustHitZero: 'Holding The Zero — must keep hitting!',
  waitingTurn: 'Opponent thinking…',
  dealing: 'Dealing opening cards…',
  forcedFlipLabel: 'FORCED FLIP',
  oddsCoach: 'Odds Coach',
  scoreboard: 'Scores',
  rules: 'Rules',
  menu: 'Lobby',
  bustRisk: 'Bust Risk',
  safeDraw: 'Safe Odds',
  evDelta: 'Hit EV',
  recommendHit: 'Lean HIT',
  recommendStay: 'Lean STAY',
  shieldActive: 'Shield Active',
  toFlip7: 'To Flip 7',
  statusActive: 'Active',
  statusStayed: 'Stayed',
  statusFrozen: 'Frozen',
  statusBusted: 'Busted',
  statusFlip7: 'FLIP 7!',
  nextRound: 'Next Round',
  roundSummaryTitle: 'Round Scoring',
  tiebreakerBanner: 'Tied at the top! Official tiebreaker round begins',
  victoryTitle: 'Champion',
  playAgain: 'Rematch',
  backToLobby: 'Back to Lobby',
  awardsTitle: 'Match Awards',
  progressionTitle: 'Score Progression',
  logTitle: 'Action Log',
  promptTargetTitle: 'Choose a Target Player',
  promptCardTitle: 'Choose a Card',
  promptSwapTitle: 'Swap Two Face-Up Cards',
  promptBrutalFlip7: 'Brutal Flip 7! Pick Your Reward',
  takePlus15: 'Keep +15 Points',
  attackMinus15: 'Give Rival −15 Points',
  swapSelectFirst: 'Select a card from the first player',
  swapSelectSecond: 'Now select a card from a different player',
  cancelSelection: 'Reset Pick',
  confirmSwap: 'Confirm Swap',
  allTimeStats: 'Career Stats',
  gamesPlayed: 'Games',
  wins: 'Wins',
  totalFlip7s: 'Flip 7s',
  bestRound: 'Best Round',
  passDeviceTitle: 'Pass device to the next player',
  passDeviceBtn: "I'm ready",
  personalityLabel: {
    cautious: 'Cautious',
    balanced: 'Balanced',
    shark: 'Card Shark',
    daredevil: 'Daredevil',
  },
  cardCountsTitle: 'Remaining Number Distribution (Public Info)',
  remainingPoolNote: 'Calculated strictly from face-up table cards & discard pile',
  reshufflePoolNote: 'Deck empty! Next draw reshuffles the discard pile',
  modifierPool: 'Modifiers Left',
  actionPool: 'Actions Left',
};

export function getTranslations(locale: Locale): Translations {
  return locale === 'zh-TW' ? zhTW : en;
}
