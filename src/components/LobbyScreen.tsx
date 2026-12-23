import { useState } from 'react';
import { BookOpen, Globe, Play, Users, Volume2, VolumeX } from 'lucide-react';
import type { AIPersonality, Edition, GameConfig, Locale } from '../engine/types';
import type { Translations } from '../i18n/translations';
import type { CareerStats } from '../storage/stats';
import { PlayingCard } from './PlayingCard';

const AVATARS = ['🦊', '🦉', '🐼', '🦁', '🐸', '🐙', '🐯', '🐻'];
const ACCENTS = ['#f0cb72', '#4bc986', '#69c8f2', '#f0a43c', '#e2584b', '#d1a3ff', '#7fe0c5', '#f2b880'];
const AI_NAMES_ZH = ['阿諾', '米拉', '凱撒', '露西', '尼克', '賽拉', '奧托'];
const AI_NAMES_EN = ['Nova', 'Atlas', 'Milo', 'Clara', 'Vex', 'Sora', 'Remy'];
const AI_PERSONALITIES: AIPersonality[] = ['shark', 'balanced', 'daredevil', 'cautious', 'shark', 'balanced', 'cautious'];

interface LobbyScreenProps {
  onStart: (config: GameConfig) => void;
  onOpenRules: (edition: Edition) => void;
  locale: Locale;
  onToggleLocale: () => void;
  muted: boolean;
  onToggleMute: () => void;
  stats: CareerStats;
  t: Translations;
}

export function LobbyScreen({
  onStart,
  onOpenRules,
  locale,
  onToggleLocale,
  muted,
  onToggleMute,
  stats,
  t,
}: LobbyScreenProps) {
  const [edition, setEdition] = useState<Edition>('classic');
  const [brutalMode, setBrutalMode] = useState(false);
  const [passAndPlay, setPassAndPlay] = useState(false);
  const [playerCount, setPlayerCount] = useState(4);
  const [targetScore, setTargetScore] = useState(200);
  const [heroName, setHeroName] = useState(locale === 'zh-TW' ? '你' : 'You');

  const handleStart = () => {
    const aiPool = locale === 'zh-TW' ? AI_NAMES_ZH : AI_NAMES_EN;
    const players: GameConfig['players'] = [];

    if (passAndPlay) {
      for (let i = 0; i < playerCount; i++) {
        players.push({
          name: i === 0 ? heroName.trim() || (locale === 'zh-TW' ? '玩家 1' : 'Player 1') : locale === 'zh-TW' ? `玩家 ${i + 1}` : `Player ${i + 1}`,
          avatar: AVATARS[i % AVATARS.length],
          accent: ACCENTS[i % ACCENTS.length],
          isAI: false,
        });
      }
    } else {
      players.push({
        name: heroName.trim() || (locale === 'zh-TW' ? '你' : 'You'),
        avatar: AVATARS[0],
        accent: ACCENTS[0],
        isAI: false,
      });
      for (let i = 1; i < playerCount; i++) {
        players.push({
          name: aiPool[(i - 1) % aiPool.length],
          avatar: AVATARS[i % AVATARS.length],
          accent: ACCENTS[i % ACCENTS.length],
          isAI: true,
          personality: AI_PERSONALITIES[(i - 1) % AI_PERSONALITIES.length],
        });
      }
    }

    onStart({
      edition,
      brutalMode: edition === 'vengeance' && brutalMode,
      targetScore,
      passAndPlay,
      players,
    });
  };

  return (
    <div className="lobby-wrap">
      <div className="lobby-panel">
        <div className="lobby-hero">
          <div className="lobby-title-block">
            <h1>FLIP 7 ARENA</h1>
            <p>{t.appSubtitle}</p>
            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <button type="button" className="icon-btn" onClick={onToggleLocale}>
                <Globe size={14} /> {locale === 'zh-TW' ? 'English' : '繁體中文'}
              </button>
              <button type="button" className="icon-btn" onClick={onToggleMute}>
                {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                {muted ? 'Muted' : 'Audio'}
              </button>
              <button type="button" className="icon-btn" onClick={() => onOpenRules(edition)}>
                <BookOpen size={14} /> {t.rules}
              </button>
            </div>
          </div>

          <div className="lobby-fan" aria-hidden="true">
            <PlayingCard card={{ id: 'demo-7', category: 'number', value: 7 }} size="md" />
            <PlayingCard card={{ id: 'demo-x2', category: 'modifier', kind: 'times2', value: 2 }} size="md" />
            <PlayingCard card={{ id: 'demo-12', category: 'number', value: 12 }} size="md" />
            <PlayingCard
              card={
                edition === 'classic'
                  ? { id: 'demo-f', category: 'action', kind: 'freeze' }
                  : { id: 'demo-13', category: 'number', value: 13, special: 'lucky_13' }
              }
              size="md"
            />
          </div>
        </div>

        <div className="lobby-grid">
          <button
            type="button"
            className={`edition-card ${edition === 'classic' ? 'selected' : ''}`}
            onClick={() => setEdition('classic')}
          >
            <div className="edition-card-title">
              <span>{t.editionClassic}</span>
              <span className="meta-chip brass">94</span>
            </div>
            <div className="edition-card-sub">{t.editionClassicSub}</div>
          </button>

          <button
            type="button"
            className={`edition-card ${edition === 'vengeance' ? 'selected' : ''}`}
            onClick={() => setEdition('vengeance')}
          >
            <div className="edition-card-title">
              <span>{t.editionVengeance}</span>
              <span className="meta-chip danger">108</span>
            </div>
            <div className="edition-card-sub">{t.editionVengeanceSub}</div>
          </button>
        </div>

        {edition === 'vengeance' && (
          <label className="toggle-row">
            <div>
              <strong>☠️ {t.brutalMode}</strong>
              <small>{t.brutalModeDesc}</small>
            </div>
            <input
              type="checkbox"
              checked={brutalMode}
              onChange={(e) => setBrutalMode(e.target.checked)}
              style={{ width: 20, height: 20, accentColor: '#e2584b' }}
            />
          </label>
        )}

        <div className="lobby-controls">
          <div className="field-group">
            <span className="field-label">{t.yourName}</span>
            <input
              type="text"
              className="field-input"
              maxLength={16}
              value={heroName}
              onChange={(e) => setHeroName(e.target.value)}
            />
          </div>

          <div className="field-group">
            <span className="field-label">
              <Users size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
              {t.players}
            </span>
            <div className="segmented">
              {[3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={playerCount === n ? 'active' : ''}
                  onClick={() => setPlayerCount(n)}
                >
                  {n}P
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">{t.targetScore}</span>
            <div className="segmented">
              {[100, 200, 300].map((pts) => (
                <button
                  key={pts}
                  type="button"
                  className={targetScore === pts ? 'active' : ''}
                  onClick={() => setTargetScore(pts)}
                >
                  {pts}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={!passAndPlay ? 'active' : ''}
            onClick={() => setPassAndPlay(false)}
          >
            🤖 {t.modeVsAI}
          </button>
          <button
            type="button"
            className={passAndPlay ? 'active' : ''}
            onClick={() => setPassAndPlay(true)}
          >
            👥 {t.modePassAndPlay}
          </button>
        </div>

        <div className="lobby-footer">
          <span style={{ fontSize: '0.8rem', color: 'var(--cream-subtle)' }}>{t.resumeNote}</span>
          <button id="btn-start-game" type="button" className="btn-game btn-hit" onClick={handleStart}>
            <Play size={18} fill="currentColor" />
            {t.startGame}
          </button>
        </div>

        {stats.gamesPlayed > 0 && (
          <div className="stats-strip">
            <div className="stat-tile">
              <div className="stat-tile-num">{stats.gamesPlayed}</div>
              <div className="stat-tile-lbl">{t.gamesPlayed}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-tile-num">{stats.wins}</div>
              <div className="stat-tile-lbl">{t.wins}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-tile-num">{stats.totalFlip7s}</div>
              <div className="stat-tile-lbl">{t.totalFlip7s}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-tile-num">{stats.bestRound}</div>
              <div className="stat-tile-lbl">{t.bestRound}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
