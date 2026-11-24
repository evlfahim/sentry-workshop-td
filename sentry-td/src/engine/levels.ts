import type { LevelDefinition, TowerType, EnemyType } from './types';

// ─── Tower Definitions ────────────────────────────────────────────────────────

export const TOWER_TYPES: TowerType[] = [
  {
    id: 'cannon',
    name: 'Cannon',
    description: 'Basic tower with moderate damage and range.',
    cost: 50,
    damage: 10,
    range: 100,
    fireRate: 1,
    color: '#6b7280',
    projectileColor: '#f59e0b',
    projectileSpeed: 300,
    upgradeCosts: [30, 60, 120],
    maxLevel: 4,
  },
  {
    id: 'sniper',
    name: 'Sniper',
    description: 'Long-range tower with high damage but slow fire rate.',
    cost: 100,
    damage: 30,
    range: 200,
    fireRate: 0.4,
    color: '#3b82f6',
    projectileColor: '#60a5fa',
    projectileSpeed: 500,
    upgradeCosts: [50, 100, 200],
    maxLevel: 4,
  },
  {
    id: 'rapid',
    name: 'Rapid Fire',
    description: 'Fast-firing tower with low damage per shot.',
    cost: 75,
    damage: 4,
    range: 80,
    fireRate: 4,
    color: '#10b981',
    projectileColor: '#34d399',
    projectileSpeed: 400,
    upgradeCosts: [40, 80, 160],
    maxLevel: 4,
  },
  {
    id: 'splash',
    name: 'Mortar',
    description: 'Fires explosive shells that damage enemies in an area.',
    cost: 120,
    damage: 20,
    range: 120,
    fireRate: 0.5,
    color: '#ef4444',
    projectileColor: '#f87171',
    projectileSpeed: 200,
    specialEffect: 'splash',
    upgradeCosts: [60, 120, 240],
    maxLevel: 4,
  },
  {
    id: 'slow',
    name: 'Frost',
    description: 'Slows down enemies within range.',
    cost: 90,
    damage: 5,
    range: 90,
    fireRate: 1.5,
    color: '#06b6d4',
    projectileColor: '#22d3ee',
    projectileSpeed: 350,
    specialEffect: 'slow',
    upgradeCosts: [45, 90, 180],
    maxLevel: 4,
  },
];

// ─── Enemy Definitions ────────────────────────────────────────────────────────

export const ENEMY_TYPES: EnemyType[] = [
  {
    id: 'basic',
    name: 'Scout',
    hp: 30,
    speed: 60,
    armor: 0,
    reward: 5,
    color: '#ef4444',
    radius: 8,
    flying: false,
  },
  {
    id: 'fast',
    name: 'Runner',
    hp: 15,
    speed: 120,
    armor: 0,
    reward: 8,
    color: '#f59e0b',
    radius: 6,
    flying: false,
  },
  {
    id: 'armored',
    name: 'Tank',
    hp: 100,
    speed: 30,
    armor: 0.5,
    reward: 15,
    color: '#6b7280',
    radius: 12,
    flying: false,
  },
  {
    id: 'flying',
    name: 'Wing',
    hp: 25,
    speed: 80,
    armor: 0,
    reward: 10,
    color: '#a78bfa',
    radius: 7,
    flying: true,
  },
  {
    id: 'boss',
    name: 'Boss',
    hp: 500,
    speed: 20,
    armor: 0.3,
    reward: 50,
    color: '#dc2626',
    radius: 16,
    flying: false,
  },
];

// ─── Level Definitions ────────────────────────────────────────────────────────

function makeWaypointsPath(points: [number, number][]): import('./types').Vec2[] {
  return points.map(([x, y]) => ({ x, y }));
}

function makeWave(
  enemyGroups: { typeId: string; count: number; interval: number }[],
  spawnInterval: number,
): import('./types').WaveDefinition {
  return { enemies: enemyGroups, spawnInterval };
}

export const LEVEL_1: LevelDefinition = {
  id: 1,
  name: 'First Contact',
  description: 'A simple path through open terrain. Place your first towers.',
  gridSize: { width: 20, height: 15 },
  cellSize: 40,
  spawnPoint: { x: 0, y: 300 },
  endPoint: { x: 800, y: 300 },
  waypoints: makeWaypointsPath([
    [0, 300],
    [200, 300],
    [200, 100],
    [500, 100],
    [500, 500],
    [800, 500],
  ]),
  waves: [
    makeWave([{ typeId: 'basic', count: 5, interval: 1 }], 1),
    makeWave(
      [
        { typeId: 'basic', count: 5, interval: 1 },
        { typeId: 'fast', count: 3, interval: 0.6 },
      ],
      1,
    ),
    makeWave(
      [
        { typeId: 'basic', count: 8, interval: 0.8 },
        { typeId: 'fast', count: 5, interval: 0.5 },
      ],
      0.8,
    ),
    makeWave(
      [
        { typeId: 'fast', count: 8, interval: 0.4 },
        { typeId: 'armored', count: 2, interval: 2 },
      ],
      0.6,
    ),
    makeWave(
      [
        { typeId: 'basic', count: 10, interval: 0.5 },
        { typeId: 'armored', count: 4, interval: 1.5 },
        { typeId: 'fast', count: 5, interval: 0.4 },
      ],
      0.5,
    ),
  ],
  startingGold: 200,
  startingLives: 20,
  towerTypes: TOWER_TYPES,
  enemyTypes: ENEMY_TYPES,
};

export const LEVEL_2: LevelDefinition = {
  id: 2,
  name: 'Crossroads',
  description: 'A winding path with more enemies. Upgrade wisely.',
  gridSize: { width: 20, height: 15 },
  cellSize: 40,
  spawnPoint: { x: 0, y: 100 },
  endPoint: { x: 800, y: 500 },
  waypoints: makeWaypointsPath([
    [0, 100],
    [150, 100],
    [150, 400],
    [400, 400],
    [400, 200],
    [650, 200],
    [650, 500],
    [800, 500],
  ]),
  waves: [
    makeWave(
      [
        { typeId: 'basic', count: 6, interval: 0.8 },
        { typeId: 'fast', count: 4, interval: 0.5 },
      ],
      0.8,
    ),
    makeWave(
      [
        { typeId: 'armored', count: 3, interval: 1.5 },
        { typeId: 'basic', count: 8, interval: 0.6 },
      ],
      0.7,
    ),
    makeWave(
      [
        { typeId: 'fast', count: 10, interval: 0.3 },
        { typeId: 'armored', count: 4, interval: 1.2 },
      ],
      0.5,
    ),
    makeWave(
      [
        { typeId: 'basic', count: 10, interval: 0.4 },
        { typeId: 'flying', count: 5, interval: 0.8 },
        { typeId: 'armored', count: 3, interval: 1.5 },
      ],
      0.5,
    ),
    makeWave(
      [
        { typeId: 'fast', count: 12, interval: 0.3 },
        { typeId: 'armored', count: 6, interval: 1 },
        { typeId: 'flying', count: 4, interval: 0.7 },
      ],
      0.4,
    ),
  ],
  startingGold: 250,
  startingLives: 20,
  towerTypes: TOWER_TYPES,
  enemyTypes: ENEMY_TYPES,
};

export const LEVELS: LevelDefinition[] = [LEVEL_1, LEVEL_2];
