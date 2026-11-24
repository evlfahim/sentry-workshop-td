import { create } from 'zustand';
import type { GameState, Tower, Enemy, Projectile, Particle, LevelDefinition } from './types';
import { processSpawning, checkWaveAdvance, updateEnemyMovement } from './WaveSpawner';

// ─── Helpers ───────────────────────────────────────────────────────────────────

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function getTowerRange(tower: Tower, level: LevelDefinition): number {
  const towerType = level.towerTypes.find((t) => t.id === tower.typeId);
  if (!towerType) return 0;
  return towerType.range * (1 + (tower.level - 1) * 0.1);
}

function getTowerDamage(tower: Tower, level: LevelDefinition): number {
  const towerType = level.towerTypes.find((t) => t.id === tower.typeId);
  if (!towerType) return 0;
  return towerType.damage * (1 + (tower.level - 1) * 0.2);
}

function getTowerFireRate(tower: Tower, level: LevelDefinition): number {
  const towerType = level.towerTypes.find((t) => t.id === tower.typeId);
  if (!towerType) return 0;
  return towerType.fireRate * (1 + (tower.level - 1) * 0.15);
}

// ─── Systems (pure functions) ─────────────────────────────────────────────────

/** Towers find targets and fire projectiles */
function updateTowers(
  towers: Tower[],
  enemies: Enemy[],
  level: LevelDefinition,
  dt: number,
): { towers: Tower[]; projectiles: Projectile[] } {
  const newProjectiles: Projectile[] = [];
  const updatedTowers = towers.map((tower) => {
    let cooldown = tower.fireCooldown - dt;
    let targetId = tower.targetId;

    if (cooldown <= 0) {
      const range = getTowerRange(tower, level);
      let bestTarget: Enemy | null = null;
      let bestDist = Infinity;

      for (const enemy of enemies) {
        if (!enemy.alive || enemy.reachedEnd) continue;
        const dist = distance({ x: tower.x, y: tower.y }, { x: enemy.x, y: enemy.y });
        if (dist <= range && dist < bestDist) {
          bestDist = dist;
          bestTarget = enemy;
        }
      }

      if (bestTarget) {
        targetId = bestTarget.id;
        cooldown = 1 / getTowerFireRate(tower, level);
        const towerType = level.towerTypes.find((t) => t.id === tower.typeId);
        if (towerType) {
          newProjectiles.push({
            id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            towerId: tower.id,
            x: tower.x,
            y: tower.y,
            targetId: bestTarget.id,
            speed: towerType.projectileSpeed,
            damage: getTowerDamage(tower, level),
            color: towerType.projectileColor,
            radius: 3,
            alive: true,
            specialEffect: towerType.specialEffect,
            pierce: towerType.specialEffect === 'piercing' ? 3 : 0,
            hitIds: new Set<string>(),
          });
        }
      } else {
        targetId = null;
      }
    }

    return { ...tower, fireCooldown: cooldown, targetId };
  });

  return { towers: updatedTowers, projectiles: newProjectiles };
}

/** Move projectiles and resolve collisions */
function updateProjectiles(
  projectiles: Projectile[],
  enemies: Enemy[],
  dt: number,
): { projectiles: Projectile[]; damageEvents: { enemyId: string; damage: number }[] } {
  const damageEvents: { enemyId: string; damage: number }[] = [];
  const aliveProjectiles: Projectile[] = [];

  for (const proj of projectiles) {
    if (!proj.alive) continue;

    const target = enemies.find((e) => e.id === proj.targetId);
    if (!target || !target.alive || target.reachedEnd) {
      // No valid target — projectile dissipates
      continue;
    }

    const dx = target.x - proj.x;
    const dy = target.y - proj.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < target.radius + proj.radius) {
      // Collision — apply damage
      let dmg = proj.damage;
      damageEvents.push({ enemyId: target.id, damage: dmg });

      if (proj.pierce > 0 && !proj.hitIds.has(target.id)) {
        proj.hitIds.add(target.id);
        // Continue to next enemy
        continue;
      }
      // Projectile destroyed
      continue;
    }

    // Move toward target
    const moveAmount = (proj.speed * dt) / Math.max(dist, 1);
    aliveProjectiles.push({
      ...proj,
      x: proj.x + dx * moveAmount,
      y: proj.y + dy * moveAmount,
    });
  }

  return { projectiles: aliveProjectiles, damageEvents };
}

/** Update particles */
function updateParticles(particles: Particle[], dt: number): Particle[] {
  return particles
    .map((p) => {
      if (!p.alive) return p;
      const life = p.life - dt;
      if (life <= 0) return { ...p, alive: false };
      return {
        ...p,
        x: p.x + p.vx * dt,
        y: p.y + p.vy * dt,
        life,
      };
    })
    .filter((p) => p.alive);
}

// ─── Store ────────────────────────────────────────────────────────────────────

interface EngineStore {
  // Game state
  gameState: GameState;
  setGameState: (partial: Partial<GameState>) => void;
  updateGameState: (updater: (prev: GameState) => Partial<GameState>) => void;

  // Level
  level: LevelDefinition | null;
  setLevel: (level: LevelDefinition | null) => void;

  // Entities
  towers: Tower[];
  setTowers: (towers: Tower[]) => void;
  enemies: Enemy[];
  setEnemies: (enemies: Enemy[]) => void;
  projectiles: Projectile[];
  setProjectiles: (projectiles: Projectile[]) => void;
  particles: Particle[];
  setParticles: (particles: Particle[]) => void;

  // Wave management
  currentWave: number;
  setCurrentWave: (wave: number) => void;
  waveProgress: number;
  setWaveProgress: (progress: number) => void;
  currentSpawnIndex: number;
  setCurrentSpawnIndex: (index: number) => void;
  currentSpawnCount: number;
  setCurrentSpawnCount: (count: number) => void;
  spawnTimer: number;
  setSpawnTimer: (timer: number) => void;
  waveActive: boolean;
  setWaveActive: (active: boolean) => void;

  // Canvas dimensions
  canvasWidth: number;
  canvasHeight: number;
  setCanvasSize: (width: number, height: number) => void;

  // Camera / viewport
  cameraX: number;
  cameraY: number;
  setCamera: (x: number, y: number) => void;

  // Screen shake
  shakeIntensity: number;
  setShake: (intensity: number) => void;

  // UI state
  selectedTowerTypeId: string | null;
  setSelectedTowerTypeId: (id: string | null) => void;

  // Save/Load
  saveGame: () => import('./types').SaveGame;
  loadGame: (save: import('./types').SaveGame) => void;

  // Tick — the main game loop entry point
  tick: (dt: number) => void;
}

export const useEngineStore = create<EngineStore>((set, get) => ({
  gameState: {
    phase: 'menu',
    level: 1,
    gold: 200,
    lives: 20,
    score: 0,
    speed: 1,
    running: false,
    deltaTime: 0,
    gameTime: 0,
  },

  setGameState: (partial) =>
    set((state) => ({ gameState: { ...state.gameState, ...partial } })),

  updateGameState: (updater) =>
    set((state) => {
      const changes = updater(state.gameState);
      return { gameState: { ...state.gameState, ...changes } };
    }),

  level: null,
  setLevel: (level) => set({ level }),

  towers: [],
  setTowers: (towers) => set({ towers }),
  enemies: [],
  setEnemies: (enemies) => set({ enemies }),
  projectiles: [],
  setProjectiles: (projectiles) => set({ projectiles }),
  particles: [],
  setParticles: (particles) => set({ particles }),

  currentWave: 0,
  setCurrentWave: (wave) => set({ currentWave: wave }),
  waveProgress: 0,
  setWaveProgress: (progress) => set({ waveProgress: progress }),
  currentSpawnIndex: 0,
  setCurrentSpawnIndex: (index) => set({ currentSpawnIndex: index }),
  currentSpawnCount: 0,
  setCurrentSpawnCount: (count) => set({ currentSpawnCount: count }),
  spawnTimer: 0,
  setSpawnTimer: (timer) => set({ spawnTimer: timer }),
  waveActive: false,
  setWaveActive: (active) => set({ waveActive: active }),

  canvasWidth: 800,
  canvasHeight: 600,
  setCanvasSize: (width, height) => set({ canvasWidth: width, canvasHeight: height }),

  cameraX: 0,
  cameraY: 0,
  setCamera: (x, y) => set({ cameraX: x, cameraY: y }),

  shakeIntensity: 0,
  setShake: (intensity) => set({ shakeIntensity: intensity }),

  selectedTowerTypeId: null,
  setSelectedTowerTypeId: (id) => set({ selectedTowerTypeId: id }),

  saveGame: () => {
    const s = get();
    return {
      version: 1,
      timestamp: Date.now(),
      gameState: s.gameState,
      towers: s.towers,
      enemies: s.enemies,
      projectiles: s.projectiles,
      particles: s.particles,
      currentWave: s.currentWave,
      waveProgress: s.waveProgress,
      currentSpawnIndex: s.currentSpawnIndex,
      currentSpawnCount: s.currentSpawnCount,
    };
  },

  loadGame: (save) => {
    set({
      gameState: save.gameState,
      towers: save.towers,
      enemies: save.enemies,
      projectiles: save.projectiles,
      particles: save.particles,
      currentWave: save.currentWave,
      waveProgress: save.waveProgress,
      currentSpawnIndex: save.currentSpawnIndex,
      currentSpawnCount: save.currentSpawnCount,
    });
  },

  // ── Main tick ──────────────────────────────────────────────────────────────
  tick: (dt) => {
    const state = get();
    if (!state.gameState.running || state.gameState.phase !== 'playing') return;

    const scaledDt = dt * state.gameState.speed;

    // Advance game time
    set((s) => ({
      gameState: {
        ...s.gameState,
        deltaTime: dt,
        gameTime: s.gameState.gameTime + scaledDt,
      },
    }));

    // Only run simulation if we have a level
    if (!state.level) return;

    // 1. Move enemies along waypoint paths (interpolation)
    const { enemies: movedEnemies, reachedCount } = updateEnemyMovement(
      state.enemies,
      state.level.waypoints,
      scaledDt,
    );

    // 2. Towers fire
    const { towers: firedTowers, projectiles: newProjectiles } = updateTowers(
      state.towers,
      movedEnemies,
      state.level,
      scaledDt,
    );

    // 3. Projectiles move & collide
    const { projectiles: finalProjectiles, damageEvents } = updateProjectiles(
      newProjectiles,
      movedEnemies,
      scaledDt,
    );

    // 4. Apply damage to enemies
    let totalReward = 0;
    let kills = 0;
    const damagedEnemies = movedEnemies.map((enemy) => {
      const dmgEvent = damageEvents.find((e) => e.enemyId === enemy.id);
      if (!dmgEvent) return enemy;

      const newHp = enemy.hp - dmgEvent.damage;
      if (newHp <= 0) {
        kills++;
        const enemyType = state.level?.enemyTypes.find((et) => et.id === enemy.typeId);
        if (enemyType) totalReward += enemyType.reward;
        return { ...enemy, hp: 0, alive: false };
      }
      return { ...enemy, hp: newHp };
    });

    // 5. Update particles
    const updatedParticles = updateParticles(state.particles, scaledDt);

    // 6. Handle wave spawning (spawn enemies from wave definitions)
    const spawnState = {
      waveActive: state.waveActive,
      currentWave: state.currentWave,
      currentSpawnIndex: state.currentSpawnIndex,
      currentSpawnCount: state.currentSpawnCount,
      spawnTimer: state.spawnTimer,
    };

    const { enemies: spawnedEnemies, spawnState: newSpawnState, waveCompleted } = processSpawning(
      damagedEnemies,
      spawnState,
      {
        waves: state.level.waves,
        enemyTypes: state.level.enemyTypes,
        spawnPoint: state.level.spawnPoint,
      },
      scaledDt,
    );

    // 7. Check if wave should advance to next
    let finalSpawnState = newSpawnState;
    if (waveCompleted) {
      finalSpawnState = checkWaveAdvance(newSpawnState, spawnedEnemies, state.level.waves.length);
    }

    // 8. Apply gold / lives / score
    const newLives = state.gameState.lives - reachedCount;
    const newGold = state.gameState.gold + totalReward;
    const newScore = state.gameState.score + kills * 10;

    // 9. Check game over / level complete
    let newPhase: GameState['phase'] = state.gameState.phase;
    let newRunning: boolean = state.gameState.running;

    if (newLives <= 0) {
      newPhase = 'gameOver';
      newRunning = false;
    } else if (
      state.level &&
      finalSpawnState.currentWave >= state.level.waves.length &&
      !finalSpawnState.waveActive
    ) {
      const aliveEnemies = spawnedEnemies.filter((e) => e.alive && !e.reachedEnd);
      if (aliveEnemies.length === 0) {
        newPhase = 'levelComplete';
        newRunning = false;
      }
    }

    // 10. Update state
    set({
      gameState: {
        phase: newPhase as GameState['phase'],
        running: newRunning,
        level: state.gameState.level,
        gold: newGold,
        lives: newLives,
        score: newScore,
        speed: state.gameState.speed,
        deltaTime: state.gameState.deltaTime,
        gameTime: state.gameState.gameTime,
      },
      enemies: spawnedEnemies,
      towers: firedTowers,
      projectiles: finalProjectiles,
      particles: updatedParticles,
      currentWave: finalSpawnState.currentWave,
      currentSpawnIndex: finalSpawnState.currentSpawnIndex,
      currentSpawnCount: finalSpawnState.currentSpawnCount,
      spawnTimer: finalSpawnState.spawnTimer,
      waveActive: finalSpawnState.waveActive,
    });
  },
}));
