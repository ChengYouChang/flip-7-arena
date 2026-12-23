# Flip 7 Arena

A faithful, tactile web adaptation of **Flip 7** (Classic 94-card deck) and **Flip 7: With a Vengeance** (108-card deck, including optional Brutal Mode), built with React 19, TypeScript, Vite, Vanilla CSS, and procedural Web Audio.

> 繁體中文 / English 雙語支援 · 完整官方規則狀態機 · 即時算牌教練 · 智慧機率 AI · 同機多人 Pass & Play

## Features

- **100% Authentic Rule Engines**
  - **Classic Edition (94 cards)**: `0` (×1), `1`–`12` (`v` copies each), modifiers (`+2`..`+10`, `×2`), actions (`Freeze` ×3, `Flip Three` ×3, `Second Chance` ×3).
  - **With a Vengeance (108 cards)**: `The Zero (0!)`, `1`–`13` including `Unlucky 7` & `Lucky 13`, penalty modifiers (`−2`..`−10`, `÷2`), actions (`Just One More`, `Flip Four`, `Swap`, `Steal`, `Discard` ×2 each), plus **Brutal Mode**.
  - Exact official fixed-order scoring, cross-round deck exhaustion & reshuffling, nested `Flip Three` / `Flip Four` action queuing, `Second Chance` overflow transfers, and official tiebreaker rounds.
- **Smart Probability AI (4 Personalities)**: *Cautious*, *Balanced*, *Card Shark (EV-based)*, and *Daredevil* with tactical Freeze / Flip Three / Steal / Swap / Discard targeting.
- **Live Card-Counting Coach (`Odds Coach`)**: Public-information-only deck histogram, next-draw bust probability (accounting for `Second Chance`), expected value (`EV`), and Hit/Stay recommendation.
- **Tactile Card-Parlor UI & Audio**: Emerald-baize felt texture, authentic Flip 7 color bands, 3D card-flip animations, canvas confetti celebrations, and Web Audio procedural foley (flip, marimba chime, frost freeze, shield save, bust thud, fanfare).
- **Modes & Persistence**: Solo vs AI (3–6 seats), Local Pass & Play, Target score presets (`100 / 200 / 300`), round-by-round scorecard, SVG score progression chart, match awards, and persistent career stats in `localStorage`.

## Controls

- `Space` or `H`: **Hit** (Draw a card)
- `S`: **Stay** (Bank points)
- `Esc`: Close open drawers or modals

## Local Development

```bash
npm install
npm run dev        # Start local Vite dev server
npm run typecheck  # Strict TypeScript check
npm run test       # Run Vitest unit & full-game simulation tests
npm run build      # Production build to dist/
```

## Architecture

```
src/
  engine/        # Pure immutable rules engine, deck builders, scoring, odds, AI
    __tests__/   # Vitest unit tests & 20 full-game card-conservation simulations
  audio/         # Web Audio API procedural sound effects synthesizer
  i18n/          # Traditional Chinese (zh-TW) & English (en) translations
  storage/       # localStorage career statistics persistence
  components/    # Cards, seats, center deck, hero dock, drawers, modals
  styles/        # Vanilla CSS tokens, emerald felt table, animations
```

## Deployment

Every push to `main` triggers `.github/workflows/ci-deploy.yml` to run typecheck, unit tests, production build, and publish to GitHub Pages (enable **Settings → Pages → Source: GitHub Actions** once in the repository settings).

## Disclaimer

Flip 7 is designed by Eric Olsen and published by The Op Games. This project is an independent, non-commercial fan-made web implementation built for development and engineering showcase purposes.
