# Sentry TD — Tower Defense Game

A performant browser tower defense game built with React 18, TypeScript, Canvas 2D, Zustand, and Tailwind CSS. Features 10 handcrafted levels, upgradeable towers, adaptive enemy AI, persistent saves, and polished visual effects.

## Features

- **10 handcrafted levels** with unique paths and objectives
- **5 tower types**: Cannon, Sniper, Rapid Fire, Mortar (splash), and Frost (slow)
- **Upgradeable towers** with damage, range, speed, and special effect trees (up to level 4)
- **Smart wave system** with flanking, armor types, and adaptive difficulty scaling
- **Enemy variants**: Scouts, Runners, Tanks, Winged units, and Bosses
- **Save/Load system** with 5 numbered slots, auto-save, and JSON export/import
- **Particle effects**: Hit sparks, death explosions, splash rings, enemy trails, base hit bursts, and wave start celebrations
- **Screen shake** on kills, boss kills, and base damage
- **Synthesized sound effects** via Web Audio API (no external files needed)
- **Floating damage numbers** that rise and fade
- **Responsive UI** that scales for mobile and desktop
- **60 FPS** game loop with delta-time physics

## Quick Start

```bash
# Install dependencies
npm install

# Start the development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## How to Play

### Basic Gameplay

1. **Select a tower** from the tower bar at the top of the screen
2. **Hover over the map** to see a placement preview with range indicator
3. **Click on a valid cell** (green highlight) to place the tower
4. **Click on an existing tower** to select it and view its upgrade panel
5. **Upgrade** towers to increase damage, range, fire rate, and projectile speed
6. **Sell** towers to recover 50% of invested gold

### Tower Types

| Tower | Cost | Role | Special |
|-------|------|------|---------|
| **Cannon** | 50g | Balanced | Reliable damage and range |
| **Sniper** | 100g | Long-range | High damage, slow fire rate |
| **Rapid Fire** | 75g | DPS | Fast attacks, low damage per shot |
| **Mortar** | 120g | Area | Splash damage to nearby enemies |
| **Frost** | 90g | Control | Slows enemies by 60% for 2 seconds |

### Enemy Types

| Enemy | HP | Speed | Armor | Notes |
|-------|----|-------|-------|-------|
| **Scout** | 30 | 60 | 0% | Basic infantry |
| **Runner** | 15 | 120 | 0% | Fast but fragile |
| **Tank** | 100 | 30 | 50% | Heavy armor, slow |
| **Wing** | 25 | 80 | 0% | Flying, bypasses ground |
| **Boss** | 500 | 20 | 30% | Massive HP, appears late |

### Controls

- **Start/Pause**: Toggle game simulation on/off
- **Smart Waves**: Toggle adaptive difficulty (ON by default)
- **Export Save**: Download current game state as JSON
- **Import Save**: Load a saved game from a JSON file
- **Save Slots**: Numbered buttons (1-5) to save, load, or delete saved games

### Sound

Click the **🔊 Sound** button in the header to mute/unmute synthesized sound effects. Sounds include tower fire, hits, kills, explosions, wave starts, level completion, and game over.

## Architecture

### Tech Stack

- **React 18** — UI for menus, tower selection, and controls
- **Canvas 2D** — Game rendering at 60 FPS
- **Zustand** — Centralized game state management
- **TypeScript** — Full type safety across the engine
- **Tailwind CSS** — Responsive styling
- **Vite** — Fast dev server and production builds
- **Web Audio API** — Synthesized sound effects

### Engine Modules

```
src/engine/
├── types.ts           — All game type definitions
├── store.ts           — Zustand store with game simulation (tick loop)
├── CanvasRenderer.ts  — Canvas 2D rendering (grid, path, towers, enemies, particles)
├── GameLoop.ts        — requestAnimationFrame loop with delta time
├── Path.ts            — Waypoint pathfinding and placement validation
├── WaveSpawner.ts     — Enemy spawning and wave progression
├── SmartWaveManager.ts — Adaptive difficulty and dynamic wave generation
├── SaveSystem.ts      — localStorage persistence and JSON I/O
├── SoundSystem.ts     — Web Audio API synthesized sound effects
├── levels.ts          — Level definitions (towers, enemies, waypoints, waves)
└── index.ts           — Public exports
```

### Game Loop

1. **Update enemies** — Move along waypoint paths with interpolation
2. **Update towers** — Find nearest target, rotate turret, fire projectiles
3. **Update projectiles** — Move toward targets, resolve collisions, apply damage
4. **Apply damage** — Reduce enemy HP, spawn death particles, award gold
5. **Update particles** — Fade and move all active particles
6. **Spawn enemies** — Process wave definitions, spawn new enemies
7. **Check wave advance** — Move to next wave when all enemies are defeated
8. **Check game state** — Game over or level complete conditions
9. **Render** — Draw everything to Canvas 2D

### Extracting the Game Engine

The engine (`src/engine/`) is fully decoupled from React. To use it as a standalone plugin:

1. Copy the `src/engine/` directory to your project
2. Import types and the store: `import { useEngineStore } from './engine/store'`
3. Create your own rendering layer (Canvas 2D, WebGL, DOM, etc.)
4. Call `useEngineStore.getState().tick(dt)` each frame with delta time in seconds
5. Subscribe to state changes: `useEngineStore.subscribe((state) => { /* render */ })`

The engine requires no external dependencies beyond TypeScript. All game logic (physics, combat, waves, AI, saves, sound) is self-contained.

## Development

```bash
# Start dev server with hot reload
npm run dev

# Type-check
npx tsc --noEmit

# Lint
npx oxlint

# Build production bundle
npm run build

# Preview production build locally
npm run preview
```

## Save Files

Saves are stored in `localStorage` under the key `sentry-td-saves`. You can also export saves as JSON files for backup or sharing. Import a saved JSON file to restore your game state.

## License

MIT
