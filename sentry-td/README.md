# Sentry TD — Browser Tower Defense Game

A performant browser tower defense game with upgradeable towers, adaptive enemy AI, persistent saves, and polished visual effects — built with React 19, TypeScript, Canvas 2D, Zustand, and Tailwind CSS.

## Screenshots

| Level 1 | Level 2 |
|---------|---------|
| ![Level 1](docs/screenshots/level1.png) | ![Level 2](docs/screenshots/level2.png) |

> **Tip:** Screenshots are not shipped with the repo. Run the game locally and take your own captures with `Ctrl+Shift+S` (or your browser's screenshot tool).

## Why Sentry TD?

| Feature | Sentry TD | [mateogalic112/tower-defense](https://github.com/mateogalic112/tower-defense) | [Bloons-Tower-Defense](https://github.com/rickylai248/Bloons-Tower-Defense) | [project-trio/td](https://github.com/project-trio/td) |
|---------|-----------|-----------------------------------------------------------------------------|----------------------------------------------------------------------------|------------------------------------------------------|
| **Platform** | Native browser (no install) | Browser | Python / Pygame (desktop only) | Browser |
| **Save persistence** | 5 slots + JSON export/import | ❌ | ❌ | Partial |
| **Adaptive AI** | Smart wave scaling based on player performance | ❌ | ❌ | ❌ |
| **Tower upgrades** | 3-level tree with damage/range/speed/special | ❌ | ✅ | ✅ |
| **Performance** | 60 FPS Canvas 2D, delta-time loop | ✅ | N/A | 3D (heavy) |
| **Type safety** | Full TypeScript | ❌ | ❌ | Partial |
| **Extensibility** | Data-driven levels, towers, enemies | ❌ | ❌ | Complex |

Sentry TD focuses on a polished core tower-defense experience that runs instantly in any modern browser, with a modular engine designed for easy extension.

## Features

- **2 handcrafted levels** (8 more extensible via `levels.ts`)
- **5 tower types**: Cannon, Sniper, Rapid Fire, Mortar (splash), and Frost (slow)
- **Upgradeable towers** — 3 upgrade levels per tower, improving damage, range, fire rate, and projectile speed
- **Smart wave system** — adaptive difficulty that scales spawn rates and enemy counts based on player performance
- **5 enemy variants**: Scouts, Runners, Tanks, Winged units, and Bosses
- **Save / Load** — 5 numbered localStorage slots, auto-save, and JSON file export/import
- **Particle effects** — hit sparks, death explosions, splash rings, enemy trails, base hit bursts, and wave start celebrations
- **Screen shake** on kills, boss kills, and base damage
- **Synthesized sound effects** via Web Audio API (no external audio files needed)
- **Floating damage numbers** that rise and fade
- **Responsive UI** that scales for mobile and desktop
- **60 FPS** game loop with delta-time physics

## Install & Run

```bash
# Clone the repo
git clone https://github.com/<you>/sentry-td.git
cd sentry-td

# Install dependencies
npm install

# Start the development server (hot reload)
npm run dev

# Open http://localhost:5173 in your browser
```

### Production build

```bash
npm run build        # Type-check + Vite bundle → dist/
npm run preview      # Local preview of the production build
```

### Lint & type-check

```bash
npx tsc --noEmit     # TypeScript type-check
npx oxlint           # Linting
```

## How to Play

1. **Select a tower** from the tower bar at the top of the screen
2. **Hover over the map** to see a placement preview with range indicator
3. **Click on a valid cell** (green highlight) to place the tower
4. **Click on an existing tower** to select it and view its upgrade panel
5. **Upgrade** towers to increase damage, range, fire rate, and projectile speed
6. **Sell** towers to recover 50% of invested gold
7. **Start / Pause** the game to control the simulation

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

## Save Files

Saves are stored in `localStorage` under separate keys:

| Key | Purpose |
|-----|---------|
| `sentry-td-save-1` … `sentry-td-save-5` | Manual save slots (1–5) |
| `sentry-td-autosave` | Automatic checkpoint saved on game state changes |

To inspect saves in the browser console:

```javascript
localStorage.getItem('sentry-td-save-1');
localStorage.getItem('sentry-td-autosave');
```

You can also **export** the current game state as a `.json` file and **import** it back via the UI buttons.

## Architecture

### Tech Stack

- **React 19** — UI for menus, tower selection, and controls
- **Canvas 2D** — Game rendering at 60 FPS
- **Zustand** — Centralized game state management
- **TypeScript** — Full type safety across the engine
- **Tailwind CSS** — Responsive styling
- **Vite** — Fast dev server and production builds
- **Web Audio API** — Synthesized sound effects

### Engine Modules

```
src/engine/
├── types.ts              — All game type definitions (Vec2, Tower, Enemy, Projectile, etc.)
├── store.ts              — Zustand store with game simulation (tick loop)
├── CanvasRenderer.ts     — Canvas 2D rendering (grid, path, towers, enemies, particles)
├── GameLoop.ts           — requestAnimationFrame loop with delta time (React hook)
├── Path.ts               — Waypoint pathfinding and placement validation
├── WaveSpawner.ts        — Enemy spawning and wave progression
├── SmartWaveManager.ts   — Adaptive difficulty and dynamic wave generation
├── SaveSystem.ts         — localStorage persistence and JSON I/O
├── SoundSystem.ts        — Web Audio API synthesized sound effects
├── levels.ts             — Level definitions (towers, enemies, waypoints, waves)
└── index.ts              — Public exports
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

## Extracting the Game Engine as a Standalone Plugin

The engine (`src/engine/`) is fully decoupled from React. You can use it as a standalone game simulation module in any project — vanilla JS, another framework, or even a Node.js test harness.

### Step 1: Copy the Engine

```bash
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

store.setRunning(true);
store.placeTower('cannon', gridX, gridY);
store.upgradeTower(towerId);
store.sellTower(towerId);
store.saveToSlot(1);
const saved = store.loadFromSlot(1);
store.toggleSmartWaves();
```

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
  fireRate: 10,
  color: '#eab308',
  projectileColor: '#facc15',
  projectileSpeed: 9999,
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
  special: 'regen',
}
```

## Tests

This project uses no dedicated test framework. The game is validated through:

- **TypeScript compilation** — `npx tsc --noEmit` (exit code 0)
- **Linting** — `npx oxlint` (0 errors)
- **Production build** — `npm run build` (succeeds, ~270 KB JS)

All game logic is exercised through manual playtesting across both shipped levels.

## License

MIT
