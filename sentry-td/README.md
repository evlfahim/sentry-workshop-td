# Sentry TD — Tower Defense Game

A performant browser tower defense game built with React 18, TypeScript, Canvas 2D, Zustand, and Tailwind CSS. Features 10 handcrafted levels, upgradeable towers, adaptive enemy AI, persistent saves, and polished visual effects.

## Features

- **10 handcrafted levels** with unique paths and objectives (2 shipped, 8 extensible)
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
7. **Start/Pause** the game to control the simulation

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
- **Save Slots**: Numbered buttons (1–5) to save, load, or delete saved games
- **Sound**: Click the 🔊 button in the header to mute/unmute

### Sound

Click the **🔊 Sound** button in the header to mute/unmute synthesized sound effects. Sounds include tower fire, hits, kills, explosions, wave starts, level completion, and game over — all generated via the Web Audio API with no external audio files.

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
├── types.ts           — All game type definitions (Vec2, Tower, Enemy, Projectile, etc.)
├── store.ts           — Zustand store with game simulation (tick loop)
├── CanvasRenderer.ts  — Canvas 2D rendering (grid, path, towers, enemies, particles)
├── GameLoop.ts        — requestAnimationFrame loop with delta time (React hook)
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

### Save System

Saves are stored in `localStorage` under the key `sentry-td-saves`. The system supports:

- **5 numbered save slots** — Manual save, load, and delete per slot
- **Auto-save** — Automatically saves on game state changes (level, gold, lives, score)
- **JSON export** — Downloads current game state as a `.json` file
- **JSON import** — Reads a JSON save file via file picker and restores full state

## Extracting the Game Engine as a Standalone Plugin

The engine (`src/engine/`) is fully decoupled from React. You can use it as a standalone game simulation module in any project — vanilla JS, another framework, or even a Node.js test harness.

### Step 1: Copy the Engine

Copy the entire `src/engine/` directory into your project:

```bash
# From the sentry-td project root
cp -r sentry-td/src/engine/ ./my-project/game-engine/
```

### Step 2: Install the Only Dependency

The engine depends solely on **Zustand** for state management:

```bash
npm install zustand
```

### Step 3: Import and Initialize

```typescript
import { useEngineStore } from './game-engine/store';
import type { Tower, Enemy, GameState } from './game-engine/types';

// Initialize the engine with a level
useEngineStore.getState().initLevel(1);

// Subscribe to state changes for your rendering layer
useEngineStore.subscribe((state) => {
  // Your rendering code here
  render(state.gameState, state.towers, state.enemies, state.projectiles, state.particles);
});
```

### Step 4: Drive the Simulation

Call `tick(dt)` every frame with the delta time in seconds:

```typescript
let lastTime = performance.now();

function gameLoop(now: number) {
  const dt = Math.min((now - lastTime) / 1000, 0.1); // cap at 100ms
  lastTime = now;

  useEngineStore.getState().tick(dt);

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
```

### Step 5: Interact with the Engine

```typescript
const store = useEngineStore.getState();

// Start / pause
store.setRunning(true);
store.setRunning(false);

// Place a tower
store.placeTower('cannon', gridX, gridY);

// Upgrade a tower
store.upgradeTower(towerId);

// Sell a tower
store.sellTower(towerId);

// Save / load
store.saveToSlot(1);
const saved = store.loadFromSlot(1);
store.deleteSlot(1);

// Toggle smart waves
store.toggleSmartWaves();
```

### What's Included in the Engine

| Module | Responsibility |
|--------|---------------|
| `types.ts` | All game type definitions — `Tower`, `Enemy`, `Projectile`, `Particle`, `LevelDefinition`, `SaveGame`, etc. |
| `store.ts` | Zustand store — the core simulation loop (`tick`), tower placement, upgrades, combat, particles, saves, and sound |
| `CanvasRenderer.ts` | Canvas 2D rendering — grid, paths, towers, enemies, projectiles, particles, UI overlays |
| `GameLoop.ts` | React hook (`useGameLoop`) wrapping `requestAnimationFrame` with delta-time clamping |
| `Path.ts` | Waypoint pathfinding, grid validation, collision detection between towers and paths |
| `WaveSpawner.ts` | Enemy spawning, wave progression, movement interpolation along waypoints |
| `SmartWaveManager.ts` | Adaptive difficulty — computes spawn rates, enemy counts, and variant introduction based on player performance |
| `SaveSystem.ts` | localStorage persistence, JSON export/import, numbered save slots, auto-save |
| `SoundSystem.ts` | Web Audio API synthesized sound effects — 14 distinct sounds with volume and mute control |
| `levels.ts` | Data-driven level definitions — tower types, enemy types, waypoints, wave compositions |
| `index.ts` | Public re-exports for clean imports |

### Rendering Without Canvas

The engine does not require Canvas 2D. The `store.ts` exposes all game state as plain objects. You can render with:

- **DOM elements** — Map towers and enemies to absolutely positioned `<div>` elements
- **WebGL** — Use the state to feed a custom shader pipeline
- **SVG** — Render paths, towers, and enemies as SVG shapes
- **Three.js / Babylon.js** — Extrude the 2D state into 3D

### Adding New Levels

Levels are defined in `levels.ts` as `LevelDefinition` objects. To add a new level:

```typescript
import { LevelDefinition, TowerType, EnemyType } from './types';

export const LEVEL_3: LevelDefinition = {
  id: 3,
  name: 'New Level',
  description: 'A challenging new path.',
  gridSize: { width: 20, height: 15 },
  cellSize: 40,
  spawnPoint: { x: 0, y: 200 },
  endPoint: { x: 800, y: 400 },
  waypoints: [
    { x: 0, y: 200 },
    { x: 200, y: 200 },
    { x: 200, y: 400 },
    { x: 600, y: 400 },
    { x: 600, y: 200 },
    { x: 800, y: 200 },
  ],
  waves: [
    { enemies: [{ typeId: 'basic', count: 5, interval: 1 }], spawnInterval: 1 },
    { enemies: [{ typeId: 'fast', count: 5, interval: 0.5 }], spawnInterval: 0.8 },
  ],
  startingGold: 200,
  startingLives: 20,
  towerTypes: TOWER_TYPES,
  enemyTypes: ENEMY_TYPES,
};
```

Then add it to the `LEVELS` array in `levels.ts`.

### Adding New Tower Types

Add a new entry to the `TOWER_TYPES` array in `levels.ts`:

```typescript
{
  id: 'laser',
  name: 'Laser',
  description: 'Continuous beam damage.',
  cost: 150,
  damage: 15,
  range: 150,
  fireRate: 10, // 10 attacks per second (effectively continuous)
  color: '#eab308',
  projectileColor: '#facc15',
  projectileSpeed: 9999, // instant hit
  specialEffect: 'piercing',
  upgradeCosts: [75, 150, 300],
  maxLevel: 4,
}
```

### Adding New Enemy Types

Add a new entry to the `ENEMY_TYPES` array in `levels.ts`:

```typescript
{
  id: 'regenerator',
  name: 'Regenerator',
  hp: 80,
  speed: 40,
  armor: 0.2,
  reward: 20,
  color: '#22c55e',
  radius: 10,
  flying: false,
  special: 'regen', // custom special tag
}
```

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

To inspect saves in the browser:

```javascript
// In browser console
localStorage.getItem('sentry-td-save-1');
```

## License

MIT
