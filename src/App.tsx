import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Globe,
  Home,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { sound } from './audio/sound';
import { Confetti } from './components/Confetti';
import { DeckZone } from './components/DeckZone';
import { HeroArea } from './components/HeroArea';
import { LobbyScreen } from './components/LobbyScreen';
import { OddsDrawer } from './components/OddsDrawer';
import { PlayerSeat } from './components/PlayerSeat';
import { RulesModal } from './components/RulesModal';
import { ScoreDrawer } from './components/ScoreDrawer';
import { RoundSummaryModal, VictoryModal } from './components/VictoryModal';
import {
  chooseAIBrutalFlip7,
  chooseAICardPrompt,
  chooseAISwap,
  chooseAITarget,
  decideAITurn,
} from './engine/ai';
import {
  createGame,
  playerHit,
  playerStay,
  resolveBrutalFlip7Prompt,
  resolveCardPrompt,
  resolveSwapPrompt,
  resolveTargetPrompt,
  startNextRound,
  stepForcedFlip,
  stepInitialDeal,
} from './engine/engine';
import { computeOdds } from './engine/probability';
import type { Edition, GameConfig, GameState, Locale } from './engine/types';
import { getTranslations } from './i18n/translations';
import { loadCareerStats, recordGameStats } from './storage/stats';

export function App() {
  const [locale, setLocale] = useState<Locale>('zh-TW');
  const [muted, setMuted] = useState(false);
  const [showOddsInline, setShowOddsInline] = useState(true);
  const [oddsDrawerOpen, setOddsDrawerOpen] = useState(false);
  const [scoreDrawerOpen, setScoreDrawerOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [rulesEdition, setRulesEdition] = useState<Edition>('classic');
  const [stats, setStats] = useState(() => loadCareerStats());

  const [game, setGame] = useState<GameState | null>(null);
  const [confettiKey, setConfettiKey] = useState<number | null>(null);
  const [confettiGrand, setConfettiGrand] = useState(false);

  // Local UI state for two-step Swap card selection
  const [swapFirst, setSwapFirst] = useState<{ playerId: string; cardId: string } | null>(null);
  const [swapSecond, setSwapSecond] = useState<{ playerId: string; cardId: string } | null>(null);

  const lastPlayedEventId = useRef(0);
  const recordedGameRef = useRef<number | null>(null);

  const t = useMemo(() => getTranslations(locale), [locale]);

  const toggleMute = () => {
    setMuted((prev) => {
      sound.setMuted(!prev);
      return !prev;
    });
  };

  const handleStartGame = useCallback((config: GameConfig) => {
    sound.playShuffle();
    lastPlayedEventId.current = 0;
    recordedGameRef.current = null;
    setSwapFirst(null);
    setSwapSecond(null);
    setRulesEdition(config.edition);
    setGame(createGame(config));
  }, []);

  const handleRematch = useCallback(() => {
    if (!game) return;
    handleStartGame({ ...game.config, seed: undefined });
  }, [game, handleStartGame]);

  // Reset swap picks whenever prompt changes
  useEffect(() => {
    if (game?.activePrompt?.kind !== 'choose_swap') {
      setSwapFirst(null);
      setSwapSecond(null);
    }
  }, [game?.activePrompt]);

  // Sound & confetti reactive trigger for newly appended game events
  useEffect(() => {
    if (!game || game.events.length === 0) return;
    const latest = game.events[game.events.length - 1];
    if (latest.id <= lastPlayedEventId.current) return;

    const newEvents = game.events.filter((e) => e.id > lastPlayedEventId.current);
    lastPlayedEventId.current = latest.id;

    for (const evt of newEvents) {
      switch (evt.type) {
        case 'hit':
          sound.playFlip();
          if (evt.card?.category === 'number') {
            sound.playNumber(evt.card.value);
          }
          break;
        case 'modifier_play':
          sound.playModifier(evt.card?.category === 'modifier' && (evt.card.kind === 'plus' || evt.card.kind === 'times2'));
          break;
        case 'stay':
          sound.playStay();
          break;
        case 'bust':
        case 'unlucky_7':
          sound.playBust();
          break;
        case 'freeze':
          sound.playFreeze();
          break;
        case 'second_chance_gain':
        case 'second_chance_save':
          sound.playSave();
          break;
        case 'flip_three':
        case 'flip_four':
        case 'just_one_more':
          sound.playForced();
          break;
        case 'reshuffle':
          sound.playShuffle();
          break;
        case 'flip7':
        case 'flip7_attack':
          sound.playFanfare(false);
          setConfettiGrand(false);
          setConfettiKey(evt.id);
          break;
        case 'game_end':
          sound.playFanfare(true);
          setConfettiGrand(true);
          setConfettiKey(evt.id);
          break;
        default:
          break;
      }
    }
  }, [game]);

  // Persist career stats once per completed solo game
  useEffect(() => {
    if (!game || game.phase !== 'game_over' || game.config.passAndPlay) return;
    const marker = game.nextEventId;
    if (recordedGameRef.current === marker) return;
    recordedGameRef.current = marker;

    const hero = game.players[0];
    const nextStats = recordGameStats({
      won: game.winnerIds.includes(hero.id),
      flip7s: hero.stats.flip7s,
      biggestRound: hero.stats.biggestRound,
      busts: hero.stats.busts,
    });
    setStats(nextStats);
  }, [game]);

  // Automated pacing loop for dealing, forced flips, and AI decisions
  useEffect(() => {
    if (!game) return;

    let timer: number | undefined;

    if (game.phase === 'initial_deal') {
      timer = window.setTimeout(() => {
        setGame((curr) => (curr && curr.phase === 'initial_deal' ? stepInitialDeal(curr) : curr));
      }, 360);
    } else if (game.phase === 'resolving_forced') {
      timer = window.setTimeout(() => {
        setGame((curr) => (curr && curr.phase === 'resolving_forced' ? stepForcedFlip(curr) : curr));
      }, 620);
    } else if (game.phase === 'player_turns') {
      const current = game.players[game.currentPlayerIndex];
      if (current?.isAI) {
        timer = window.setTimeout(() => {
          setGame((curr) => {
            if (!curr || curr.phase !== 'player_turns') return curr;
            const p = curr.players[curr.currentPlayerIndex];
            if (!p.isAI) return curr;
            const decision = decideAITurn(curr, p);
            return decision === 'hit' ? playerHit(curr, p.id) : playerStay(curr, p.id);
          });
        }, 560);
      }
    } else if (game.phase === 'awaiting_prompt' && game.activePrompt) {
      const actor = game.players.find((p) => p.id === game.activePrompt!.actorId);
      if (actor?.isAI) {
        timer = window.setTimeout(() => {
          setGame((curr) => {
            if (!curr || curr.phase !== 'awaiting_prompt' || !curr.activePrompt) return curr;
            const pr = curr.activePrompt;
            if (pr.kind === 'choose_target') {
              return resolveTargetPrompt(curr, chooseAITarget(curr, pr));
            }
            if (pr.kind === 'choose_card_from_target') {
              const pick = chooseAICardPrompt(curr, pr);
              return resolveCardPrompt(curr, pick.targetId, pick.cardId);
            }
            if (pr.kind === 'choose_swap') {
              const sw = chooseAISwap(curr, pr);
              return resolveSwapPrompt(curr, sw.playerAId, sw.cardAId, sw.playerBId, sw.cardBId);
            }
            if (pr.kind === 'choose_brutal_flip7') {
              return resolveBrutalFlip7Prompt(curr, chooseAIBrutalFlip7(curr, pr));
            }
            return curr;
          });
        }, 620);
      }
    }

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [game]);

  // Identify whose seat is currently displayed in the bottom Hero Zone
  const heroPlayer = useMemo(() => {
    if (!game) return null;
    if (game.config.passAndPlay) {
      if (game.phase === 'awaiting_prompt' && game.activePrompt) {
        return game.players.find((p) => p.id === game.activePrompt!.actorId) ?? game.players[0];
      }
      return game.players[game.currentPlayerIndex] ?? game.players[0];
    }
    return game.players[0];
  }, [game]);

  const opponents = useMemo(() => {
    if (!game || !heroPlayer) return [];
    return game.players.filter((p) => p.id !== heroPlayer.id);
  }, [game, heroPlayer]);

  const activeHumanPrompt = useMemo(() => {
    if (!game || game.phase !== 'awaiting_prompt' || !game.activePrompt) return null;
    const actor = game.players.find((p) => p.id === game.activePrompt!.actorId);
    if (!actor || actor.isAI) return null;
    return game.activePrompt;
  }, [game]);

  const isMyTurn = Boolean(
    game &&
      heroPlayer &&
      game.phase === 'player_turns' &&
      game.players[game.currentPlayerIndex]?.id === heroPlayer.id &&
      !heroPlayer.isAI
  );

  const odds = useMemo(() => {
    if (!game || !heroPlayer) return null;
    return computeOdds(game, heroPlayer);
  }, [game, heroPlayer]);

  const handleHit = useCallback(() => {
    if (!game || !heroPlayer || !isMyTurn) return;
    setGame((curr) => (curr ? playerHit(curr, heroPlayer.id) : curr));
  }, [game, heroPlayer, isMyTurn]);

  const handleStay = useCallback(() => {
    if (!game || !heroPlayer || !isMyTurn) return;
    setGame((curr) => (curr ? playerStay(curr, heroPlayer.id) : curr));
  }, [game, heroPlayer, isMyTurn]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        setOddsDrawerOpen(false);
        setScoreDrawerOpen(false);
        setRulesOpen(false);
        return;
      }
      if (!game || !isMyTurn || activeHumanPrompt) return;
      if (e.code === 'Space' || e.key.toLowerCase() === 'h') {
        e.preventDefault();
        handleHit();
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleStay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [game, isMyTurn, activeHumanPrompt, handleHit, handleStay]);

  // Compute selectable cards per player when resolving Steal / Discard / Swap
  const getSelectableCardIds = (playerId: string): Set<string> | undefined => {
    if (!activeHumanPrompt) return undefined;
    if (activeHumanPrompt.kind === 'choose_card_from_target') {
      const grp = activeHumanPrompt.targets.find((g) => g.playerId === playerId);
      return grp ? new Set(grp.cardIds) : undefined;
    }
    if (activeHumanPrompt.kind === 'choose_swap') {
      if (!activeHumanPrompt.eligiblePlayerIds.includes(playerId)) return undefined;
      if (swapFirst && swapFirst.playerId === playerId) return new Set([swapFirst.cardId]);
      const p = game?.players.find((pl) => pl.id === playerId);
      if (!p) return undefined;
      return new Set([...p.numberCards.map((c) => c.id), ...p.modifierCards.map((m) => m.id)]);
    }
    return undefined;
  };

  const handleCardSelect = (playerId: string, cardId: string) => {
    if (!activeHumanPrompt) return;
    if (activeHumanPrompt.kind === 'choose_card_from_target') {
      setGame((curr) => (curr ? resolveCardPrompt(curr, playerId, cardId) : curr));
      return;
    }
    if (activeHumanPrompt.kind === 'choose_swap') {
      if (!swapFirst) {
        setSwapFirst({ playerId, cardId });
        return;
      }
      if (swapFirst.playerId === playerId && swapFirst.cardId === cardId) {
        setSwapFirst(null);
        setSwapSecond(null);
        return;
      }
      if (swapFirst.playerId !== playerId) {
        setSwapSecond({ playerId, cardId });
      }
    }
  };

  const handleConfirmSwap = () => {
    if (!swapFirst || !swapSecond) return;
    setGame((curr) =>
      curr
        ? resolveSwapPrompt(curr, swapFirst.playerId, swapFirst.cardId, swapSecond.playerId, swapSecond.cardId)
        : curr
    );
    setSwapFirst(null);
    setSwapSecond(null);
  };

  const lastEvent = game && game.events.length > 0 ? game.events[game.events.length - 1] : null;

  const turnHint = !game
    ? ''
    : game.phase === 'initial_deal'
      ? t.dealing
      : game.phase === 'resolving_forced'
        ? t.forcedFlipLabel
        : isMyTurn
          ? locale === 'zh-TW'
            ? '輪到你！空白鍵抽牌 / S 停牌'
            : 'Your turn! Space to Hit / S to Stay'
          : t.waitingTurn;

  return (
    <div className="table-shell">
      <Confetti activeKey={confettiKey} grand={confettiGrand} />

      {!game ? (
        <LobbyScreen
          onStart={handleStartGame}
          onOpenRules={(ed) => {
            setRulesEdition(ed);
            setRulesOpen(true);
          }}
          locale={locale}
          onToggleLocale={() => setLocale((l) => (l === 'zh-TW' ? 'en' : 'zh-TW'))}
          muted={muted}
          onToggleMute={toggleMute}
          stats={stats}
          t={t}
        />
      ) : (
        <>
          <header className="topbar">
            <div className="brand-cluster">
              <div className="brand-mark">
                <span className="brand-mark-badge">7</span>
                <span>FLIP 7</span>
              </div>
              <div className="meta-chips">
                <span className={`meta-chip ${game.config.edition === 'vengeance' ? 'danger' : 'brass'}`}>
                  {game.config.edition === 'classic' ? 'CLASSIC' : game.config.brutalMode ? 'BRUTAL' : 'VENGEANCE'}
                </span>
                <span className="meta-chip">
                  {t.round} {game.round}
                </span>
                <span className="meta-chip brass">{game.config.targetScore} PTS</span>
                {game.reshuffleCount > 0 && (
                  <span className="meta-chip">
                    {t.reshuffles} ×{game.reshuffleCount}
                  </span>
                )}
              </div>
            </div>

            <div className="topbar-actions">
              <button
                id="btn-toggle-odds"
                type="button"
                className={`icon-btn ${showOddsInline || oddsDrawerOpen ? 'active' : ''}`}
                onClick={() => {
                  setShowOddsInline(true);
                  setOddsDrawerOpen((o) => !o);
                }}
                title={t.oddsCoach}
              >
                <Sparkles size={14} /> {t.oddsCoach}
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setScoreDrawerOpen(true)}
                title={t.scoreboard}
              >
                <BarChart3 size={14} /> {t.scoreboard}
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setRulesEdition(game.config.edition);
                  setRulesOpen(true);
                }}
                title={t.rules}
              >
                <BookOpen size={14} /> {t.rules}
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setLocale((l) => (l === 'zh-TW' ? 'en' : 'zh-TW'))}
                aria-label="Toggle language"
              >
                <Globe size={14} />
              </button>
              <button type="button" className="icon-btn" onClick={toggleMute} aria-label="Toggle audio">
                {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setGame(null)}
                title={t.menu}
              >
                <Home size={14} /> {t.menu}
              </button>
            </div>
          </header>

          <main className="arena-main">
            <section className="opponents-row" aria-label="Opponents">
              {opponents.map((opp) => {
                const oppIndex = game.players.findIndex((p) => p.id === opp.id);
                const isTargetable = Boolean(
                  activeHumanPrompt?.kind === 'choose_target' &&
                    activeHumanPrompt.validTargetIds.includes(opp.id)
                );
                const selectedForOpp =
                  swapFirst?.playerId === opp.id
                    ? swapFirst.cardId
                    : swapSecond?.playerId === opp.id
                      ? swapSecond.cardId
                      : null;

                return (
                  <PlayerSeat
                    key={opp.id}
                    player={opp}
                    edition={game.config.edition}
                    brutalMode={game.config.brutalMode}
                    targetScore={game.config.targetScore}
                    isDealer={game.dealerIndex === oppIndex}
                    isCurrent={
                      (game.phase === 'player_turns' || game.phase === 'resolving_forced') &&
                      game.currentPlayerIndex === oppIndex
                    }
                    isTargetable={isTargetable}
                    selectableCardIds={getSelectableCardIds(opp.id)}
                    selectedCardId={selectedForOpp}
                    onSelectPlayer={() => {
                      if (isTargetable) {
                        setGame((curr) => (curr ? resolveTargetPrompt(curr, opp.id) : curr));
                      }
                    }}
                    onSelectCard={(cardId) => handleCardSelect(opp.id, cardId)}
                    t={t}
                    locale={locale}
                  />
                );
              })}
            </section>

            <DeckZone
              state={game}
              lastEvent={lastEvent}
              activeHumanPrompt={activeHumanPrompt}
              swapFirst={swapFirst}
              swapSecond={swapSecond}
              onChooseTarget={(tid) =>
                setGame((curr) => (curr ? resolveTargetPrompt(curr, tid) : curr))
              }
              onChooseBrutal={(choice) =>
                setGame((curr) => (curr ? resolveBrutalFlip7Prompt(curr, choice) : curr))
              }
              onResetSwap={() => {
                setSwapFirst(null);
                setSwapSecond(null);
              }}
              onConfirmSwap={handleConfirmSwap}
              t={t}
              locale={locale}
            />

            {heroPlayer && (
              <HeroArea
                player={heroPlayer}
                edition={game.config.edition}
                brutalMode={game.config.brutalMode}
                targetScore={game.config.targetScore}
                isDealer={game.dealerIndex === game.players.findIndex((p) => p.id === heroPlayer.id)}
                isMyTurn={isMyTurn}
                isAwaitingDecision={Boolean(activeHumanPrompt)}
                showOdds={showOddsInline}
                odds={odds}
                selectableCardIds={getSelectableCardIds(heroPlayer.id)}
                selectedCardId={
                  swapFirst?.playerId === heroPlayer.id
                    ? swapFirst.cardId
                    : swapSecond?.playerId === heroPlayer.id
                      ? swapSecond.cardId
                      : null
                }
                onSelectCard={(cardId) => handleCardSelect(heroPlayer.id, cardId)}
                onHit={handleHit}
                onStay={handleStay}
                turnHint={turnHint}
                t={t}
                locale={locale}
              />
            )}
          </main>

          <OddsDrawer
            open={oddsDrawerOpen}
            onClose={() => setOddsDrawerOpen(false)}
            odds={odds}
            playerName={heroPlayer?.name ?? ''}
            t={t}
            locale={locale}
          />

          <ScoreDrawer
            open={scoreDrawerOpen}
            onClose={() => setScoreDrawerOpen(false)}
            state={game}
            t={t}
            locale={locale}
          />

          <RoundSummaryModal
            state={game}
            onNextRound={() => setGame((curr) => (curr ? startNextRound(curr) : curr))}
            t={t}
            locale={locale}
          />

          <VictoryModal
            state={game}
            onRematch={handleRematch}
            onBackToLobby={() => setGame(null)}
            t={t}
            locale={locale}
          />
        </>
      )}

      <RulesModal
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        edition={rulesEdition}
        t={t}
        locale={locale}
      />
    </div>
  );
}

export default App;
