// Core game types shared across the engine

export interface Vec2 {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Game state that persists across frames
export interface GameState {
  // Game mode / phase
  phase: 'menu' | 'playing' | 'paused' | 'gameOver' | 'levelComplete';

  // Current level
  level: number;

  // Currency (gold)
  gold: number;

  // Lives
  lives: number;

  // Score
  score: number;

  // Game speed multiplier (1 = normal, 2 = double time)
  speed: number;

  // Whether the game is running (not paused)
  running: boolean;

  // Delta time from last frame (seconds)
  deltaTime: number;

  // Elapsed game time (seconds)
  gameTime: number;
}

// Tower definitions (data-driven)
export interface TowerType {
  id: string;
  name: string;
  description: string;
  cost: number;
  damage: number;
  range: number;
  fireRate: number; // attacks per second
  color: string;
  projectileColor: string;
  projectileSpeed: number;
  specialEffect?: string; // e.g., "slow", "splash", "piercing"
  upgradeCosts: number[]; // cost for each upgrade level
  maxLevel: number;
}

// A placed tower instance
export interface Tower {
  id: string;
  typeId: string;
  level: number;
  x: number;
  y: number;
  gridX: number;
  gridY: number;
  angle: number;
  fireCooldown: number;
  targetId: string | null;
  totalDamageDealt: number;
  kills: number;
}

// Enemy definitions
export interface EnemyType {
  id: string;
  name: string;
  hp: number;
  speed: number;
  armor: number; // damage reduction (0-1)
  reward: number;
  color: string;
  radius: number;
  flying: boolean; // can bypass ground obstacles
  special?: string;
}

// A spawned enemy instance
export interface Enemy {
  id: string;
  typeId: string;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  radius: number;
  waypointIndex: number;
  waypointProgress: number; // 0-1 progress between current and next waypoint
  speed: number;
  alive: boolean;
  reachedEnd: boolean;
  frozen: number; // remaining freeze duration (seconds)
  slowed: number; // remaining slow duration (seconds)
  slowFactor: number; // current speed multiplier when slowed
}

// Projectile fired by towers
export interface Projectile {
  id: string;
  towerId: string;
  x: number;
  y: number;
  targetId: string;
  speed: number;
  damage: number;
  color: string;
  radius: number;
  alive: boolean;
  specialEffect?: string;
  pierce: number; // how many enemies it can hit (0 = single target)
  hitIds: Set<string>; // enemies already hit by this projectile
  splashRadius?: number; // radius for splash damage
}

// Particle for visual effects
export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  alive: boolean;
}

// Floating damage number for visual feedback
export interface DamageNumber {
  id: string;
  x: number;
  y: number;
  value: number;
  life: number;
  maxLife: number;
  color: string;
  alive: boolean;
}

// Wave definition
export interface WaveDefinition {
  enemies: { typeId: string; count: number; interval: number }[];
  spawnInterval: number; // seconds between spawns
}

// Level definition
export interface LevelDefinition {
  id: number;
  name: string;
  description: string;
  gridSize: Size;
  cellSize: number;
  spawnPoint: Vec2;
  endPoint: Vec2;
  waypoints: Vec2[];
  waves: WaveDefinition[];
  startingGold: number;
  startingLives: number;
  towerTypes: TowerType[];
  enemyTypes: EnemyType[];
}

// Performance metrics for adaptive wave system
export interface WavePerformanceMetrics {
  totalKills: number;
  totalGoldEarned: number;
  totalGoldSpent: number;
  livesLost: number;
  totalDamageDealt: number;
  waveCompletionTime: number; // seconds to complete current wave
  waveStartTime: number; // when current wave started
  currentWaveIndex: number;
  enemiesSpawnedThisWave: number;
  enemiesKilledThisWave: number;
}

// Save game state
export interface SaveGame {
  version: number;
  timestamp: number;
  gameState: GameState;
  towers: Tower[];
  enemies: Enemy[];
  projectiles: Projectile[];
  particles: Particle[];
  currentWave: number;
  waveProgress: number;
  currentSpawnIndex: number;
  currentSpawnCount: number;
  spawnTimer?: number;
  waveActive?: boolean;
  dynamicWaves?: WaveDefinition[];
  performanceMetrics?: WavePerformanceMetrics;
  useSmartWaves?: boolean;
}

// Engine events (for React integration)
export interface EngineEvents {
  onStateChange?: (state: GameState) => void;
  onTowersChange?: (towers: Tower[]) => void;
  onEnemiesChange?: (enemies: Enemy[]) => void;
  onProjectilesChange?: (projectiles: Projectile[]) => void;
  onParticlesChange?: (particles: Particle[]) => void;
  onWaveStart?: (waveIndex: number) => void;
  onLevelComplete?: (level: number) => void;
  onGameOver?: (score: number) => void;
  onGoldChange?: (gold: number) => void;
  onLivesChange?: (lives: number) => void;
  onScoreChange?: (score: number) => void;
}
