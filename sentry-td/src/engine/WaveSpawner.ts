import type { Enemy, EnemyType, WaveDefinition, Vec2 } from './types';

// ─── Spawn state tracking ─────────────────────────────────────────────────────

export interface SpawnState {
  waveActive: boolean;
  currentWave: number;
  currentSpawnIndex: number;
  currentSpawnCount: number;
  spawnTimer: number;
}

/**
 * Create a fresh spawn state for a given wave.
 * If no wave is provided, the wave is inactive.
 */
export function createSpawnState(
  wave: WaveDefinition | undefined,
): SpawnState {
  return {
    waveActive: !!wave,
    currentWave: 0,
    currentSpawnIndex: 0,
    currentSpawnCount: 0,
    spawnTimer: wave?.enemies[0]?.interval ?? 1,
  };
}

// ─── Enemy spawning ───────────────────────────────────────────────────────────

/**
 * Spawn enemies from the current wave based on the spawn timer.
 * Returns updated enemies array and updated spawn state.
 */
export function processSpawning(
  enemies: Enemy[],
  spawnState: SpawnState,
  level: {
    waves: WaveDefinition[];
    enemyTypes: EnemyType[];
    spawnPoint: Vec2;
  },
  dt: number,
): { enemies: Enemy[]; spawnState: SpawnState; waveCompleted: boolean } {
  const { waves, enemyTypes, spawnPoint } = level;
  let newEnemies = [...enemies];
  let state = { ...spawnState };
  let waveCompleted = false;

  if (!state.waveActive) {
    return { enemies: newEnemies, spawnState: state, waveCompleted };
  }

  // Advance spawn timer
  state.spawnTimer -= dt;

  while (state.spawnTimer <= 0 && state.waveActive) {
    const wave = waves[state.currentWave];
    if (!wave) {
      // No more waves
      state.waveActive = false;
      waveCompleted = true;
      break;
    }

    const spawnGroup = wave.enemies[state.currentSpawnIndex];
    if (!spawnGroup) {
      // No more spawn groups in this wave
      state.waveActive = false;
      waveCompleted = true;
      break;
    }

    if (state.currentSpawnCount < spawnGroup.count) {
      // Spawn one enemy
      const enemyType = enemyTypes.find((et) => et.id === spawnGroup.typeId);
      if (enemyType) {
        const newEnemy: Enemy = {
          id: `enemy-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          typeId: spawnGroup.typeId,
          hp: enemyType.hp,
          maxHp: enemyType.hp,
          x: spawnPoint.x,
          y: spawnPoint.y,
          radius: enemyType.radius,
          waypointIndex: 0,
          waypointProgress: 0,
          speed: enemyType.speed,
          alive: true,
          reachedEnd: false,
          frozen: 0,
          slowed: 0,
          slowFactor: 1,
        };
        newEnemies.push(newEnemy);
        state.currentSpawnCount++;
      }
      // Reset timer for next spawn
      state.spawnTimer = spawnGroup.interval;
    } else {
      // Move to next spawn group
      state.currentSpawnIndex++;
      state.currentSpawnCount = 0;
      if (state.currentSpawnIndex < wave.enemies.length) {
        state.spawnTimer = wave.enemies[state.currentSpawnIndex].interval;
      } else {
        // All spawn groups exhausted — wave is done
        state.waveActive = false;
        waveCompleted = true;
      }
    }
  }

  return { enemies: newEnemies, spawnState: state, waveCompleted };
}

// ─── Wave management ──────────────────────────────────────────────────────────

/**
 * Check if the current wave should advance to the next one.
 * A wave advances when:
 *  - No enemies are currently active (alive and not reached end)
 *  - The wave is not active (all enemies spawned)
 *  - There is a next wave
 */
export function checkWaveAdvance(
  spawnState: SpawnState,
  enemies: Enemy[],
  totalWaves: number,
): SpawnState {
  if (spawnState.waveActive) return spawnState;

  // Wave is not active — check if all enemies are done
  const aliveEnemies = enemies.filter((e) => e.alive && !e.reachedEnd);
  if (aliveEnemies.length > 0) return spawnState;

  // All enemies done, advance to next wave
  if (spawnState.currentWave < totalWaves - 1) {
    const nextWaveIndex = spawnState.currentWave + 1;
    const nextWave = { currentWave: nextWaveIndex };
    return {
      ...nextWave,
      waveActive: true,
      currentSpawnIndex: 0,
      currentSpawnCount: 0,
      spawnTimer: 2, // 2 second pause between waves
    };
  }

  return spawnState;
}

// ─── Enemy movement interpolation ─────────────────────────────────────────────

/**
 * Move an enemy along its waypoint path for the given delta time.
 * Returns the updated enemy or null if it reached the end.
 */
export function moveEnemy(
  enemy: Enemy,
  waypoints: Vec2[],
  dt: number,
): { enemy: Enemy; reachedEnd: boolean } {
  if (!enemy.alive || enemy.reachedEnd) {
    return { enemy, reachedEnd: false };
  }

  let { x, y, waypointIndex, waypointProgress, hp, frozen, slowed, slowFactor } = enemy;

  // Handle status effects
  if (frozen > 0) {
    frozen -= dt;
    if (frozen < 0) frozen = 0;
    // Frozen enemies don't move
    return {
      enemy: { ...enemy, x, y, frozen, hp, waypointIndex, waypointProgress },
      reachedEnd: false,
    };
  }

  if (slowed > 0) {
    slowed -= dt;
    if (slowed < 0) slowed = 0;
  } else {
    slowFactor = 1;
  }

  const currentSpeed = enemy.speed * slowFactor;

  if (waypoints.length === 0) {
    return { enemy: { ...enemy, x, y, frozen, slowed, slowFactor, hp }, reachedEnd: false };
  }

  // If at the last waypoint, the enemy has reached the end
  if (waypointIndex >= waypoints.length - 1) {
    return { enemy: { ...enemy, x, y, reachedEnd: true, alive: false, frozen, slowed, slowFactor, hp }, reachedEnd: true };
  }

  const currentWP = waypoints[waypointIndex];
  const nextIdx = waypointIndex + 1;
  const nextWP = waypoints[nextIdx];

  const dx = nextWP.x - currentWP.x;
  const dy = nextWP.y - currentWP.y;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist === 0) {
    // Zero-length segment — skip to next
    return {
      enemy: {
        ...enemy,
        waypointIndex: nextIdx,
        waypointProgress: 0,
        x: nextWP.x,
        y: nextWP.y,
        frozen,
        slowed,
        slowFactor,
        hp,
      },
      reachedEnd: false,
    };
  }

  // Move along the current segment
  const moveAmount = (currentSpeed * dt) / dist;
  const newProgress = waypointProgress + moveAmount;

  if (newProgress >= 1) {
    // Reached the next waypoint — may need to continue to next segment
    const result = moveEnemy(
      {
        ...enemy,
        x: nextWP.x,
        y: nextWP.y,
        waypointIndex: nextIdx,
        waypointProgress: 0,
        frozen,
        slowed,
        slowFactor,
        hp,
      },
      waypoints,
      dt,
    );
    return result;
  }

  // Interpolate position along current segment
  const newX = currentWP.x + dx * newProgress;
  const newY = currentWP.y + dy * newProgress;

  return {
    enemy: {
      ...enemy,
      x: newX,
      y: newY,
      waypointProgress: newProgress,
      frozen,
      slowed,
      slowFactor,
      hp,
    },
    reachedEnd: false,
  };
}

/**
 * Move all enemies along their waypoint paths.
 * Returns updated enemies array and count of enemies that reached the end.
 */
export function updateEnemyMovement(
  enemies: Enemy[],
  waypoints: Vec2[],
  dt: number,
): { enemies: Enemy[]; reachedCount: number } {
  let reachedCount = 0;
  const updated: Enemy[] = [];

  for (const enemy of enemies) {
    if (!enemy.alive) {
      updated.push(enemy);
      continue;
    }

    const result = moveEnemy(enemy, waypoints, dt);
    if (result.reachedEnd) {
      reachedCount++;
    }
    updated.push(result.enemy);
  }

  return { enemies: updated, reachedCount };
}
