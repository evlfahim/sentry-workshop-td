import type { WaveDefinition, EnemyType, Vec2 } from './types';

// ─── Performance metrics tracked by the wave manager ─────────────────────────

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

export function createPerformanceMetrics(): WavePerformanceMetrics {
  return {
    totalKills: 0,
    totalGoldEarned: 0,
    totalGoldSpent: 0,
    livesLost: 0,
    totalDamageDealt: 0,
    waveCompletionTime: 0,
    waveStartTime: 0,
    currentWaveIndex: 0,
    enemiesSpawnedThisWave: 0,
    enemiesKilledThisWave: 0,
  };
}

// ─── Adaptive difficulty parameters ──────────────────────────────────────────

interface DifficultyParams {
  spawnRateMultiplier: number; // 0.5 = half speed, 2.0 = double speed
  countMultiplier: number; // 0.5 = half enemies, 2.0 = double enemies
  introduceFast: boolean;
  introduceArmored: boolean;
  introduceFlying: boolean;
  introduceBoss: boolean;
  bossSpawnChance: number; // 0-1 chance per spawn group
  maxWaveEnemies: number; // cap on total enemies per wave
}

/**
 * Compute adaptive difficulty parameters based on player performance.
 *
 * Performance factors:
 *  - Lives remaining (more lives = easier, fewer lives = harder)
 *  - Kill rate (more kills = harder, fewer kills = easier)
 *  - Wave completion time (faster = harder, slower = easier)
 *  - Gold efficiency (gold earned vs gold spent ratio)
 */
export function computeDifficultyParams(
  metrics: WavePerformanceMetrics,
  totalWaves: number,
  currentWaveIndex: number,
  startingLives: number,
): DifficultyParams {
  const waveProgress = currentWaveIndex / Math.max(totalWaves, 1); // 0-1

  // ── Base difficulty scales with wave index ──
  const baseSpawnRate = 1 + waveProgress * 1.5; // 1.0 → 2.5
  const baseCount = 1 + waveProgress * 2.0; // 1.0 → 3.0

  // ── Performance adjustments ──
  // Lives ratio: 1.0 = full lives, 0.0 = no lives (used as a difficulty dampener)
  const livesRatio = Math.max(0, 1 - metrics.livesLost / Math.max(startingLives, 1));

  // Kill efficiency: kills per wave (higher = player is doing well)
  const avgKillsPerWave =
    metrics.totalKills / Math.max(metrics.currentWaveIndex, 1);
  const killEfficiency = Math.min(avgKillsPerWave / 10, 2); // 0-2 scale

  // Wave completion time: shorter = player is faster (harder)
  const timeFactor = Math.max(0.3, Math.min(2, metrics.waveCompletionTime / 30));

  // Gold efficiency: ratio of earned to spent (balanced = 1.0)
  const goldEfficiency =
    metrics.totalGoldSpent > 0
      ? metrics.totalGoldEarned / metrics.totalGoldSpent
      : 1;

  // ── Combine factors ──
  // If player is doing very well (high kills, fast, balanced gold), increase difficulty
  // If player is struggling (low lives, slow, poor gold efficiency), decrease slightly
  const performanceModifier =
    (killEfficiency * 0.35 + (2 - timeFactor) * 0.25 + goldEfficiency * 0.2 + livesRatio * 0.2) / 2;

  const spawnRateMultiplier = Math.max(
    0.4,
    Math.min(3, baseSpawnRate * (0.7 + performanceModifier * 0.6)),
  );
  const countMultiplier = Math.max(
    0.5,
    Math.min(3, baseCount * (0.6 + performanceModifier * 0.7)),
  );

  // ── Enemy variant introduction thresholds ──
  const introduceFast = currentWaveIndex >= 1; // Wave 2+
  const introduceArmored = currentWaveIndex >= 2; // Wave 3+
  const introduceFlying = currentWaveIndex >= 4; // Wave 5+
  const introduceBoss = currentWaveIndex >= 7; // Wave 8+
  const bossSpawnChance = currentWaveIndex >= 7
    ? Math.min(0.3, 0.1 + (currentWaveIndex - 7) * 0.05)
    : 0;

  return {
    spawnRateMultiplier,
    countMultiplier,
    introduceFast,
    introduceArmored,
    introduceFlying,
    introduceBoss,
    bossSpawnChance,
    maxWaveEnemies: 50 + Math.floor(waveProgress * 100),
  };
}

// ─── Wave generation ─────────────────────────────────────────────────────────

interface WaveGenerationOptions {
  enemyTypes: EnemyType[];
  difficulty: DifficultyParams;
  waveIndex: number;
  totalWaves: number;
  level: {
    waves: WaveDefinition[];
    enemyTypes: EnemyType[];
    spawnPoint: Vec2;
  };
  useSmartWaves: boolean;
}

/**
 * Generate a smart wave definition for a given wave index.
 * If useSmartWaves is false, returns the static wave from the level.
 */
export function generateWave(
  opts: WaveGenerationOptions,
): WaveDefinition {
  if (!opts.useSmartWaves || opts.waveIndex >= opts.level.waves.length) {
    return opts.level.waves[opts.waveIndex];
  }

  const { difficulty, waveIndex, totalWaves } = opts;

  // ── Build spawn groups based on wave index and difficulty ──
  const spawnGroups: { typeId: string; count: number; interval: number }[] = [];

  // Base wave composition scales with wave index
  const waveIntensity = (waveIndex + 1) / totalWaves; // 0-1

  // ── Wave composition template ──
  // Each wave has 2-4 spawn groups with different enemy mixes

  // Group 1: Always has basic enemies (the foundation)
  const basicCount = Math.max(
    3,
    Math.floor((5 + waveIndex * 3) * difficulty.countMultiplier),
  );
  spawnGroups.push({
    typeId: 'basic',
    count: Math.min(basicCount, difficulty.maxWaveEnemies),
    interval: Math.max(0.2, 1.0 - waveIntensity * 0.5) / difficulty.spawnRateMultiplier,
  });

  // Group 2: Fast enemies (introduced at wave 2)
  if (difficulty.introduceFast) {
    const fastCount = Math.max(
      2,
      Math.floor((3 + waveIndex * 2) * difficulty.countMultiplier * 0.7),
    );
    spawnGroups.push({
      typeId: 'fast',
      count: Math.min(fastCount, difficulty.maxWaveEnemies - spawnGroups.reduce((s, g) => s + g.count, 0)),
      interval: Math.max(0.15, 0.6 - waveIntensity * 0.2) / difficulty.spawnRateMultiplier,
    });
  }

  // Group 3: Armored enemies (introduced at wave 3)
  if (difficulty.introduceArmored) {
    const armoredCount = Math.max(
      1,
      Math.floor((2 + waveIndex * 1.5) * difficulty.countMultiplier * 0.5),
    );
    spawnGroups.push({
      typeId: 'armored',
      count: Math.min(armoredCount, difficulty.maxWaveEnemies - spawnGroups.reduce((s, g) => s + g.count, 0)),
      interval: Math.max(0.4, 1.5 - waveIntensity * 0.4) / difficulty.spawnRateMultiplier,
    });
  }

  // Group 4: Flying enemies (introduced at wave 5)
  if (difficulty.introduceFlying) {
    const flyingCount = Math.max(
      1,
      Math.floor((2 + waveIndex * 1.2) * difficulty.countMultiplier * 0.4),
    );
    spawnGroups.push({
      typeId: 'flying',
      count: Math.min(flyingCount, difficulty.maxWaveEnemies - spawnGroups.reduce((s, g) => s + g.count, 0)),
      interval: Math.max(0.2, 0.8 - waveIntensity * 0.25) / difficulty.spawnRateMultiplier,
    });
  }

  // Group 5: Boss (introduced at wave 8, only in final wave)
  if (difficulty.introduceBoss && waveIndex >= totalWaves - 1) {
    spawnGroups.push({
      typeId: 'boss',
      count: 1,
      interval: 3,
    });
  }

  // Boss spawn chance for non-final waves with boss unlocked
  if (difficulty.introduceBoss && difficulty.bossSpawnChance > 0 && Math.random() < difficulty.bossSpawnChance) {
    // Insert boss in a random position (not first)
    const insertIdx = Math.min(
      spawnGroups.length - 1,
      Math.max(1, Math.floor(spawnGroups.length * 0.6)),
    );
    spawnGroups.splice(insertIdx, 0, {
      typeId: 'boss',
      count: 1,
      interval: 4,
    });
  }

  // Cap total enemies in wave
  const totalEnemies = spawnGroups.reduce((s, g) => s + g.count, 0);
  if (totalEnemies > difficulty.maxWaveEnemies) {
    // Reduce counts proportionally
    const ratio = difficulty.maxWaveEnemies / totalEnemies;
    for (const group of spawnGroups) {
      group.count = Math.max(1, Math.floor(group.count * ratio));
    }
  }

  return {
    enemies: spawnGroups,
    spawnInterval: Math.max(0.3, 1.0 - waveIntensity * 0.5) / difficulty.spawnRateMultiplier,
  };
}

/**
 * Generate all waves for a level dynamically.
 * Returns an array of WaveDefinition that can replace the static waves.
 */
export function generateAllWaves(
  enemyTypes: EnemyType[],
  staticWaves: WaveDefinition[],
  metrics: WavePerformanceMetrics,
  totalWaves: number,
  startingLives: number,
  useSmartWaves: boolean = true,
): WaveDefinition[] {
  if (!useSmartWaves || staticWaves.length === 0) {
    return staticWaves;
  }

  const waves: WaveDefinition[] = [];

  for (let i = 0; i < totalWaves; i++) {
    const difficulty = computeDifficultyParams(metrics, totalWaves, i, startingLives);
    const wave = generateWave({
      enemyTypes,
      difficulty,
      waveIndex: i,
      totalWaves,
      level: { waves: staticWaves, enemyTypes, spawnPoint: { x: 0, y: 0 } },
      useSmartWaves,
    });
    waves.push(wave);
  }

  return waves;
}

/**
 * Update performance metrics based on game events.
 */
export function updateMetrics(
  metrics: WavePerformanceMetrics,
  event: {
    type: 'kill' | 'goldEarned' | 'goldSpent' | 'livesLost' | 'damage' | 'waveStart' | 'waveComplete';
    value?: number;
  },
): WavePerformanceMetrics {
  const updated = { ...metrics };

  switch (event.type) {
    case 'kill':
      updated.totalKills += event.value ?? 1;
      updated.enemiesKilledThisWave += event.value ?? 1;
      break;
    case 'goldEarned':
      updated.totalGoldEarned += event.value ?? 0;
      break;
    case 'goldSpent':
      updated.totalGoldSpent += event.value ?? 0;
      break;
    case 'livesLost':
      updated.livesLost += event.value ?? 1;
      break;
    case 'damage':
      updated.totalDamageDealt += event.value ?? 0;
      break;
    case 'waveStart':
      updated.waveStartTime = Date.now();
      updated.enemiesSpawnedThisWave = 0;
      updated.enemiesKilledThisWave = 0;
      break;
    case 'waveComplete':
      updated.waveCompletionTime = (Date.now() - updated.waveStartTime) / 1000;
      updated.currentWaveIndex++;
      break;
  }

  return updated;
}
