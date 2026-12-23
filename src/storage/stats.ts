export interface CareerStats {
  gamesPlayed: number;
  wins: number;
  totalFlip7s: number;
  bestRound: number;
  totalBusts: number;
}

const STATS_KEY = 'flip7-arena:stats:v1';

const DEFAULT_STATS: CareerStats = {
  gamesPlayed: 0,
  wins: 0,
  totalFlip7s: 0,
  bestRound: 0,
  totalBusts: 0,
};

export function loadCareerStats(): CareerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(raw) as Partial<CareerStats>;
    return {
      gamesPlayed: Number(parsed.gamesPlayed ?? 0),
      wins: Number(parsed.wins ?? 0),
      totalFlip7s: Number(parsed.totalFlip7s ?? 0),
      bestRound: Number(parsed.bestRound ?? 0),
      totalBusts: Number(parsed.totalBusts ?? 0),
    };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function recordGameStats(input: {
  won: boolean;
  flip7s: number;
  biggestRound: number;
  busts: number;
}): CareerStats {
  const prev = loadCareerStats();
  const next: CareerStats = {
    gamesPlayed: prev.gamesPlayed + 1,
    wins: prev.wins + (input.won ? 1 : 0),
    totalFlip7s: prev.totalFlip7s + input.flip7s,
    bestRound: Math.max(prev.bestRound, input.biggestRound),
    totalBusts: prev.totalBusts + input.busts,
  };
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}
