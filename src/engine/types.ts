export type Edition = 'classic' | 'vengeance';
export type Locale = 'zh-TW' | 'en';
export type AIPersonality = 'cautious' | 'balanced' | 'shark' | 'daredevil';

export type NumberSpecial = 'zero_curse' | 'unlucky_7' | 'lucky_13';

export type ModifierKind = 'plus' | 'times2' | 'minus' | 'div2';

export type ActionKind =
  | 'freeze'
  | 'flip_three'
  | 'second_chance'
  | 'just_one_more'
  | 'flip_four'
  | 'swap'
  | 'steal'
  | 'discard';

export interface NumberCard {
  id: string;
  category: 'number';
  value: number;
  special?: NumberSpecial;
}

export interface ModifierCard {
  id: string;
  category: 'modifier';
  kind: ModifierKind;
  value: number; // +2..+10 for 'plus', 2 for 'times2', -2..-10 for 'minus', 2 for 'div2'
}

export interface ActionCard {
  id: string;
  category: 'action';
  kind: ActionKind;
}

export type Card = NumberCard | ModifierCard | ActionCard;

export type PlayerStatus = 'active' | 'stayed' | 'frozen' | 'busted' | 'flip7';

export interface Player {
  id: string;
  name: string;
  avatar: string;
  accent: string;
  isAI: boolean;
  personality?: AIPersonality;
  numberCards: NumberCard[];
  modifierCards: ModifierCard[];
  hasSecondChance: boolean;
  secondChanceCard: ActionCard | null;
  status: PlayerStatus;
  totalScore: number;
  roundScores: number[];
  // Per-game telemetry for end-of-match awards
  stats: {
    hits: number;
    busts: number;
    flip7s: number;
    freezesGiven: number;
    freezesReceived: number;
    secondChancesSaved: number;
    biggestRound: number;
    stealsOrSwaps: number;
  };
}

export interface GameConfig {
  edition: Edition;
  brutalMode: boolean; // Vengeance only
  targetScore: number;
  passAndPlay: boolean;
  players: Array<{
    name: string;
    avatar: string;
    accent: string;
    isAI: boolean;
    personality?: AIPersonality;
  }>;
  seed?: number;
}

export interface ScoreBreakdown {
  numberSum: number;
  zeroCurseApplied: boolean;
  multiplierLabel: string | null;
  afterMultiplier: number;
  modifierDelta: number;
  flip7Bonus: number;
  flip7PenaltyApplied: boolean;
  rawTotal: number;
  finalScore: number;
  formula: string;
}

export interface GameEvent {
  id: number;
  round: number;
  type:
    | 'round_start'
    | 'deal'
    | 'hit'
    | 'stay'
    | 'bust'
    | 'second_chance_gain'
    | 'second_chance_transfer'
    | 'second_chance_save'
    | 'second_chance_discard'
    | 'freeze'
    | 'flip_three'
    | 'flip_four'
    | 'just_one_more'
    | 'swap'
    | 'steal'
    | 'discard'
    | 'modifier_play'
    | 'unlucky_7'
    | 'flip7'
    | 'flip7_attack'
    | 'reshuffle'
    | 'round_end'
    | 'game_end';
  playerId?: string;
  targetId?: string;
  card?: Card;
  extraCard?: Card;
  value?: number;
  messageZh: string;
  messageEn: string;
  tone: 'neutral' | 'good' | 'warn' | 'danger' | 'ice' | 'gold' | 'info';
}

export interface QueuedAction {
  sourcePlayerId: string;
  card: ActionCard | ModifierCard; // Vengeance negative modifiers can be queued during Flip Four
  fromForcedFlip?: boolean;
}

export interface ForcedFlipState {
  targetPlayerId: string;
  remaining: number;
  total: number;
  triggerKind: 'flip_three' | 'flip_four' | 'just_one_more';
  forceStayAfter?: boolean;
  queuedActions: QueuedAction[];
  /** Return control to this phase after the forced flip & queued actions finish */
  resumePhase: 'initial_deal' | 'player_turns';
  resumePlayerIndex: number;
}

export type PendingPrompt =
  | {
      kind: 'choose_target';
      actorId: string;
      card: ActionCard | ModifierCard;
      validTargetIds: string[];
      reason: 'action' | 'second_chance_overflow' | 'negative_modifier';
    }
  | {
      kind: 'choose_card_from_target';
      actorId: string;
      card: ActionCard; // 'steal' | 'discard'
      targets: Array<{ playerId: string; cardIds: string[] }>;
    }
  | {
      kind: 'choose_swap';
      actorId: string;
      card: ActionCard; // 'swap'
      eligiblePlayerIds: string[];
    }
  | {
      kind: 'choose_brutal_flip7';
      actorId: string;
      validTargetIds: string[];
    };

export type GamePhase =
  | 'initial_deal'
  | 'player_turns'
  | 'resolving_forced'
  | 'awaiting_prompt'
  | 'round_summary'
  | 'game_over';

export interface RoundSummaryRow {
  playerId: string;
  name: string;
  status: PlayerStatus;
  breakdown: ScoreBreakdown;
  newTotal: number;
  delta: number;
}

export interface GameState {
  config: GameConfig;
  phase: GamePhase;
  round: number;
  dealerIndex: number;
  currentPlayerIndex: number;
  initialDealOrder: number[];
  initialDealCursor: number;
  deck: Card[];
  discardPile: Card[];
  players: Player[];
  pendingQueue: QueuedAction[];
  forcedFlip: ForcedFlipState | null;
  activePrompt: PendingPrompt | null;
  /** Remember where to resume once prompts/forced flips finish */
  resumePhase: 'initial_deal' | 'player_turns';
  resumePlayerIndex: number;
  /** In Vengeance, a player who already stayed might resolve an action forced on them */
  stayAfterCurrentTurn?: boolean;
  /** Track brutal -15 adjustments during current round end */
  pendingBrutalAdjustments: Record<string, number>;
  events: GameEvent[];
  nextEventId: number;
  roundSummary: RoundSummaryRow[] | null;
  winnerIds: string[];
  reshuffleCount: number;
  /** Deterministic PRNG state (mulberry32 seed) */
  rngState: number;
  /** Card just revealed for spotlight animation */
  lastDrawn: {
    eventId: number;
    playerId: string;
    card: Card;
    outcome: 'ok' | 'bust' | 'saved' | 'special' | 'flip7';
  } | null;
  /** Number of consecutive flips so UI can animate smoothly */
  turnCounter: number;
}
