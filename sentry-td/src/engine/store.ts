import { create } from 'zustand';
import type {
  GameState,
  Tower,
  Enemy,
  Projectile,
  Particle,
  LevelDefinition,
  DamageNumber,
  EnemyType,
  WavePerformanceMetrics,
} from './types';
import { processSpawning, checkWaveAdvance, updateEnemyMovement } from './WaveSpawner';
import {
  createPerformanceMetrics,
  updateMetrics,
} from './SmartWaveManager';
import {
  saveToSlot,
  loadFromSlot,
  deleteSlot,
  saveAutoSave,
} from './SaveSystem';
import { playSound } from './SoundSystem';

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

function getProjectileSpeed(tower: Tower, level: LevelDefinition): number {
  const towerType = level.towerTypes.find((t) => t.id === tower.typeId);
  if (!towerType) return 300;
  return towerType.projectileSpeed * (1 + (tower.level - 1) * 0.05);
}

// ─── Particle helpers ──────────────────────────────────────────────────────────

function spawnHitParticles(
  x: number,
  y: number,
  color: string,
  count: number,
): Particle[] {
  const particles: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 80;
    particles.push({
      id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.3 + Math.random() * 0.3,
      maxLife: 0.3 + Math.random() * 0.3,
      color,
      size: 2 + Math.random() * 3,
      alive: true,
    });
  }
  // Add a few sparkle particles (smaller, faster, white)
  for (let i = 0; i < Math.floor(count / 2); i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 60;
    particles.push({
      id: `ps-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.15 + Math.random() * 0.15,
      maxLife: 0.15 + Math.random() * 0.15,
      color: '#ffffff',
      size: 1 + Math.random() * 1.5,
      alive: true,
    });
  }
  return particles;
}

function spawnDeathParticles(
  x: number,
  y: number,
  color: string,
  radius: number,
): Particle[] {
  const particles: Particle[] = [];
  const count = 12 + Math.floor(radius);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 120;
    particles.push({
      id: `pd-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.4 + Math.random() * 0.5,
      maxLife: 0.4 + Math.random() * 0.5,
      color,
      size: 2 + Math.random() * 4,
      alive: true,
    });
  }
  // Add a flash particle
  particles.push({
    id: `pf-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    x,
    y,
    vx: 0,
    vy: 0,
    life: 0.15,
    maxLife: 0.15,
    color: '#ffffff',
    size: radius * 3,
    alive: true,
  });
  return particles;
}

function spawnSplashParticles(
  x: number,
  y: number,
  radius: number,
): Particle[] {
  const particles: Particle[] = [];
  const count = 20;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * radius;
    particles.push({
      id: `ps-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist,
      vx: Math.cos(angle) * 20,
      vy: Math.sin(angle) * 20,
      life: 0.2 + Math.random() * 0.3,
      maxLife: 0.2 + Math.random() * 0.3,
      color: '#f97316',
      size: 3 + Math.random() * 4,
      alive: true,
    });
  }
  // Add a flash ring
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    particles.push({
      id: `pr-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      x: x + Math.cos(angle) * radius * 0.5,
      y: y + Math.sin(angle) * radius * 0.5,
      vx: Math.cos(angle) * 80,
      vy: Math.sin(angle) * 80,
      life: 0.25,
      maxLife: 0.25,
      color: '#fbbf24',
      size: 4,
      alive: true,
    });
  }
  return particles;
}

/** Spawn trail particles behind a moving enemy */
function spawnTrailParticles(
  x: number,
  y: number,
  color: string,
): Particle[] {
  return [{
    id: `pt-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    x: x + (Math.random() - 0.5) * 6,
    y: y + (Math.random() - 0.5) * 6,
    vx: (Math.random() - 0.5) * 10,
    vy: (Math.random() - 0.5) * 10,
    life: 0.2,
    maxLife: 0.2,
    color,
    size: 2 + Math.random() * 2,
    alive: true,
  }];
}

/** Spawn particles when an enemy reaches the base (lives lost) */
function spawnBaseHitParticles(
  x: number,
  y: number,
): Particle[] {
  const particles: Particle[] = [];
  for (let i = 0; i < 30; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 150;
    particles.push({
      id: `pb-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.4 + Math.random() * 0.4,
      maxLife: 0.4 + Math.random() * 0.4,
      color: Math.random() > 0.5 ? '#ef4444' : '#fbbf24',
      size: 3 + Math.random() * 5,
      alive: true,
    });
  }
  return particles;
}

/** Spawn a burst of particles for wave start announcement */
function spawnWaveStartParticles(
  x: number,
  y: number,
  count: number,
): Particle[] {
  const particles: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 20 + Math.random() * 60;
    particles.push({
      id: `pw-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 0.5 + Math.random() * 0.5,
      color: ['#22c55e', '#34d399', '#4ade80', '#86efac'][Math.floor(Math.random() * 4)],
      size: 2 + Math.random() * 4,
      alive: true,
    });
  }
  return particles;
}

// ─── Systems (pure functions) ─────────────────────────────────────────────────

/** Towers find targets, rotate turrets, and fire projectiles */
function updateTowers(
  towers: Tower[],
  enemies: Enemy[],
  level: LevelDefinition,
  dt: number,
): { towers: Tower[]; projectiles: Projectile[]; sounds: string[] } {
  const newProjectiles: Projectile[] = [];
  const updatedTowers: Tower[] = [];
  const sounds: string[] = [];

  for (const tower of towers) {
    let cooldown = tower.fireCooldown - dt;
    let targetId = tower.targetId;
    let angle = tower.angle;

    if (cooldown <= 0) {
      const range = getTowerRange(tower, level);
      let bestTarget: Enemy | null = null;
      let bestDist = Infinity;

      for (const enemy of enemies) {
        if (!enemy.alive || enemy.reachedEnd) continue;
        const dist = distance(
          { x: tower.x, y: tower.y },
          { x: enemy.x, y: enemy.y },
        );
        if (dist <= range && dist < bestDist) {
          bestDist = dist;
          bestTarget = enemy;
        }
      }

      if (bestTarget) {
        targetId = bestTarget.id;
        // Rotate turret toward target
        angle = Math.atan2(
          bestTarget.y - tower.y,
          bestTarget.x - tower.x,
        );
        cooldown = 1 / getTowerFireRate(tower, level);

        const towerType = level.towerTypes.find(
          (t) => t.id === tower.typeId,
        );
        if (towerType) {
          const dmg = getTowerDamage(tower, level);
          const projSpeed = getProjectileSpeed(tower, level);
          const splashRadius =
            towerType.specialEffect === 'splash' ? 50 : 0;

          newProjectiles.push({
            id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            towerId: tower.id,
            x: tower.x,
            y: tower.y,
            targetId: bestTarget.id,
            speed: projSpeed,
            damage: dmg,
            color: towerType.projectileColor,
            radius: towerType.specialEffect === 'splash' ? 5 : 3,
            alive: true,
            specialEffect: towerType.specialEffect,
            pierce: towerType.specialEffect === 'piercing' ? 3 : 0,
            hitIds: new Set<string>(),
            splashRadius,
          });

          // Play sound based on tower type
          if (towerType.specialEffect === 'slow') {
            sounds.push('slow');
          } else if (towerType.specialEffect === 'piercing') {
            sounds.push('pierce');
          } else {
            sounds.push('shoot');
          }
        }
      } else {
        targetId = null;
      }
    }

    updatedTowers.push({
      ...tower,
      fireCooldown: cooldown,
      targetId,
      angle,
    });
  }

  return { towers: updatedTowers, projectiles: newProjectiles, sounds };
}

/** Move projectiles and resolve collisions */
function updateProjectiles(
  projectiles: Projectile[],
  enemies: Enemy[],
  dt: number,
  enemyTypes: EnemyType[] = [],
): {
  projectiles: Projectile[];
  damageEvents: { enemyId: string; damage: number }[];
  particles: Particle[];
} {
  const damageEvents: { enemyId: string; damage: number }[] = [];
  const newParticles: Particle[] = [];
  const aliveProjectiles: Projectile[] = [];

  for (const proj of projectiles) {
    if (!proj.alive) continue;

    const target = enemies.find((e) => e.id === proj.targetId);
    if (!target || !target.alive || target.reachedEnd) {
      // Target is dead — projectile dissipates
      newParticles.push(
        ...spawnHitParticles(proj.x, proj.y, '#888888', 2),
      );
      continue;
    }

    const dx = target.x - proj.x;
    const dy = target.y - proj.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < target.radius + proj.radius) {
      // ── Collision: apply damage ──
      const targetEnemyType = enemyTypes.find(
        (et) => et.id === target.typeId,
      );
      const armor = targetEnemyType?.armor ?? 0;
      let dmg = proj.damage * (1 - armor);
      if (dmg < 0.1) dmg = 0.1; // minimum damage

      damageEvents.push({ enemyId: target.id, damage: dmg });

      // Apply slow effect
      if (proj.specialEffect === 'slow') {
        target.slowed = 2;
        target.slowFactor = 0.4;
      }

      // Hit particles
      newParticles.push(
        ...spawnHitParticles(target.x, target.y, proj.color, 5),
      );

      // Splash damage
      if (proj.specialEffect === 'splash' && proj.splashRadius) {
        for (const enemy of enemies) {
          if (
            enemy.id === target.id ||
            !enemy.alive ||
            enemy.reachedEnd
          )
            continue;
          const splashDist = distance(
            { x: target.x, y: target.y },
            { x: enemy.x, y: enemy.y },
          );
          if (splashDist <= proj.splashRadius) {
            const splashEnemyType = enemyTypes.find(
              (et) => et.id === enemy.typeId,
            );
            const splashArmor = splashEnemyType?.armor ?? 0;
            const splashDmg =
              proj.damage * 0.5 * (1 - splashArmor);
            if (splashDmg >= 0.1) {
              damageEvents.push({
                enemyId: enemy.id,
                damage: splashDmg,
              });
            }
          }
        }
        // Splash visual
        newParticles.push(
          ...spawnSplashParticles(
            target.x,
            target.y,
            proj.splashRadius,
          ),
        );
      }

      // Piercing: continue to next enemy
      if (proj.pierce > 0 && !proj.hitIds.has(target.id)) {
        proj.hitIds.add(target.id);
        // Find next valid target
        let nextTarget: Enemy | null = null;
        let nextDist = Infinity;
        for (const enemy of enemies) {
          if (
            !enemy.alive ||
            enemy.reachedEnd ||
            proj.hitIds.has(enemy.id)
          )
            continue;
          const d = distance(
            { x: proj.x, y: proj.y },
            { x: enemy.x, y: enemy.y },
          );
          if (d < nextDist) {
            nextDist = d;
            nextTarget = enemy;
          }
        }
        if (nextTarget) {
          proj.targetId = nextTarget.id;
          aliveProjectiles.push(proj);
        }
        // If no more targets, projectile dissipates (particles already spawned)
        continue;
      }

      // Projectile destroyed after single target or no more pierce
      continue;
    }

    // ── Move toward target ──
    const moveAmount = (proj.speed * dt) / Math.max(dist, 1);
    aliveProjectiles.push({
      ...proj,
      x: proj.x + dx * moveAmount,
      y: proj.y + dy * moveAmount,
    });
  }

  return {
    projectiles: aliveProjectiles,
    damageEvents,
    particles: newParticles,
  };
}

/** Update particles */
function updateParticles(
  particles: Particle[],
  dt: number,
): Particle[] {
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
  damageNumbers: DamageNumber[];
  setDamageNumbers: (damageNumbers: DamageNumber[]) => void;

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

  // Smart wave manager
  performanceMetrics: WavePerformanceMetrics;
  setPerformanceMetrics: (metrics: WavePerformanceMetrics) => void;
  useSmartWaves: boolean;
  setUseSmartWaves: (use: boolean) => void;
  dynamicWaves: import('./types').WaveDefinition[];
  setDynamicWaves: (waves: import('./types').WaveDefinition[]) => void;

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
  selectedTowerId: string | null;
  setSelectedTowerId: (id: string | null) => void;

  // Save/Load
  saveGame: () => import('./types').SaveGame;
  loadGame: (save: import('./types').SaveGame) => void;
  saveToSlot: (slot: number) => boolean;
  loadFromSlot: (slot: number) => boolean;
  deleteSlot: (slot: number) => boolean;
  autoSave: () => boolean;

  // Tower upgrade / sell
  upgradeTower: (towerId: string) => void;
  sellTower: (towerId: string) => void;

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
  damageNumbers: [],
  setDamageNumbers: (damageNumbers) => set({ damageNumbers }),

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

  // Smart wave manager
  performanceMetrics: createPerformanceMetrics(),
  setPerformanceMetrics: (metrics) => set({ performanceMetrics: metrics }),
  useSmartWaves: true,
  setUseSmartWaves: (use) => set({ useSmartWaves: use }),
  dynamicWaves: [],
  setDynamicWaves: (waves) => set({ dynamicWaves: waves }),

  canvasWidth: 800,
  canvasHeight: 600,
  setCanvasSize: (width, height) =>
    set({ canvasWidth: width, canvasHeight: height }),

  cameraX: 0,
  cameraY: 0,
  setCamera: (x, y) => set({ cameraX: x, cameraY: y }),

  shakeIntensity: 0,
  setShake: (intensity) => set({ shakeIntensity: intensity }),

  selectedTowerTypeId: null,
  setSelectedTowerTypeId: (id) => set({ selectedTowerTypeId: id }),

  selectedTowerId: null,
  setSelectedTowerId: (id) => set({ selectedTowerId: id }),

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
      spawnTimer: s.spawnTimer,
      waveActive: s.waveActive,
      dynamicWaves: s.dynamicWaves,
      performanceMetrics: s.performanceMetrics,
      useSmartWaves: s.useSmartWaves,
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
      spawnTimer: save.spawnTimer ?? 0,
      waveActive: save.waveActive ?? false,
      dynamicWaves: save.dynamicWaves ?? [],
      performanceMetrics: save.performanceMetrics ?? createPerformanceMetrics(),
      useSmartWaves: save.useSmartWaves ?? true,
    });
  },

  saveToSlot: (slot) => {
    const save = get().saveGame();
    return saveToSlot(slot, save);
  },

  loadFromSlot: (slot) => {
    const save = loadFromSlot(slot);
    if (!save) return false;
    get().loadGame(save);
    return true;
  },

  deleteSlot: (slot) => deleteSlot(slot),

  autoSave: () => {
    const save = get().saveGame();
    return saveAutoSave(save);
  },

  // ── Tower upgrade / sell ───────────────────────────────────────────────

  upgradeTower: (towerId: string) => {
    const state = get();
    if (!state.level) return;

    const tower = state.towers.find((t) => t.id === towerId);
    if (!tower) return;

    const towerType = state.level.towerTypes.find((t) => t.id === tower.typeId);
    if (!towerType) return;

    // Check if max level
    if (tower.level >= towerType.maxLevel) return;

    // Get upgrade cost for current level (upgradeCosts is 0-indexed for level 1→2, 2→3, etc.)
    const upgradeCost = towerType.upgradeCosts[tower.level - 1];
    if (upgradeCost === undefined) return;

    // Check gold
    if (state.gameState.gold < upgradeCost) return;

    // Apply upgrade
    const upgradedTower = { ...tower, level: tower.level + 1 };
    set({
      towers: state.towers.map((t) => (t.id === towerId ? upgradedTower : t)),
      gameState: {
        ...state.gameState,
        gold: state.gameState.gold - upgradeCost,
      },
      performanceMetrics: {
        ...state.performanceMetrics,
        totalGoldSpent: state.performanceMetrics.totalGoldSpent + upgradeCost,
      },
    });
  },

  sellTower: (towerId: string) => {
    const state = get();
    if (!state.level) return;

    const tower = state.towers.find((t) => t.id === towerId);
    if (!tower) return;

    const towerType = state.level.towerTypes.find((t) => t.id === tower.typeId);
    if (!towerType) return;

    // Calculate refund: 50% of original cost + 50% of all upgrade costs spent
    let refund = Math.floor(towerType.cost * 0.5);
    for (let i = 0; i < tower.level - 1; i++) {
      const cost = towerType.upgradeCosts[i];
      if (cost !== undefined) {
        refund += Math.floor(cost * 0.5);
      }
    }

    set({
      towers: state.towers.filter((t) => t.id !== towerId),
      gameState: {
        ...state.gameState,
        gold: state.gameState.gold + refund,
      },
      selectedTowerId: null,
    });
  },

  // ── Main tick ──────────────────────────────────────────────────────────────
  tick: (dt) => {
    const state = get();
    if (!state.gameState.running || state.gameState.phase !== 'playing')
      return;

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

    // 2. Towers fire (finds targets, rotates turrets, creates projectiles)
    const { towers: firedTowers, projectiles: newProjectiles, sounds: towerSounds } =
      updateTowers(state.towers, movedEnemies, state.level, scaledDt);

    // Play tower sounds (throttled to avoid audio spam)
    if (towerSounds.length > 0) {
      // Only play every 3rd tower sound to avoid audio overload
      for (let i = 0; i < towerSounds.length; i += 3) {
        playSound(towerSounds[i]);
      }
    }

    // 3. Projectiles move & collide (handles armor, splash, slow, piercing)
    const {
      projectiles: finalProjectiles,
      damageEvents,
      particles: hitParticles,
    } = updateProjectiles(newProjectiles, movedEnemies, scaledDt, state.level?.enemyTypes ?? []);

    // 4. Apply damage to enemies (armor already applied in projectiles)
    let totalReward = 0;
    let kills = 0;
    const deathParticles: Particle[] = [];
    let shakeAmount = 0;
    const newDamageNumbers: DamageNumber[] = [];
    let baseHitParticles: Particle[] = [];

    const damagedEnemies = movedEnemies.map((enemy) => {
      const dmgEvent = damageEvents.find((e) => e.enemyId === enemy.id);
      if (!dmgEvent) return enemy;

      const newHp = enemy.hp - dmgEvent.damage;

      if (newHp <= 0) {
        kills++;
        const enemyType = state.level?.enemyTypes.find(
          (et) => et.id === enemy.typeId,
        );
        if (enemyType) {
          totalReward += enemyType.reward;
          // Death particles
          deathParticles.push(
            ...spawnDeathParticles(
              enemy.x,
              enemy.y,
              enemyType.color,
              enemy.radius,
            ),
          );
          // Screen shake on kill (stronger for bosses)
          const isBoss = enemyType.id === 'boss';
          shakeAmount = Math.min(shakeAmount + (isBoss ? 10 : 3), 15);
          // Damage number for kill
          newDamageNumbers.push({
            id: `dn-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            x: enemy.x,
            y: enemy.y - enemy.radius - 10,
            value: dmgEvent.damage,
            life: 1,
            maxLife: 1,
            color: isBoss ? '#dc2626' : '#fbbf24',
            alive: true,
          });
        }
        return { ...enemy, hp: 0, alive: false };
      }

      // Damage number for non-lethal hits
      newDamageNumbers.push({
        id: `dn-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        x: enemy.x + (Math.random() - 0.5) * 10,
        y: enemy.y - enemy.radius - 5,
        value: dmgEvent.damage,
        life: 0.7,
        maxLife: 0.7,
        color: '#ffffff',
        alive: true,
      });

      return { ...enemy, hp: newHp };
    });

    // Handle enemies reaching the base (lives lost)
    if (reachedCount > 0 && state.level) {
      const endPoint = state.level.waypoints[state.level.waypoints.length - 1];
      if (endPoint) {
        baseHitParticles = spawnBaseHitParticles(endPoint.x, endPoint.y);
        shakeAmount = Math.min(shakeAmount + reachedCount * 4, 15);
        playSound('baseHit');
      }
    }

    // 4b. Spawn trail particles for fast enemies (every few frames)
    const trailParticles: Particle[] = [];
    if (scaledDt > 0) {
      for (const enemy of damagedEnemies) {
        if (!enemy.alive) continue;
        const enemyType = state.level?.enemyTypes.find((et) => et.id === enemy.typeId);
        if (enemyType && enemyType.speed > 80 && Math.random() < 0.3) {
          trailParticles.push(
            ...spawnTrailParticles(enemy.x, enemy.y, enemyType.color),
          );
        }
      }
    }

    // 5. Update particles (hit + death + base hit + trail + existing) and damage numbers
    const allHitParticles = [...hitParticles, ...deathParticles, ...baseHitParticles, ...trailParticles];
    const updatedParticles = updateParticles(
      [...state.particles, ...allHitParticles],
      scaledDt,
    );

    // Update damage numbers (float upward and fade)
    const updatedDamageNumbers = newDamageNumbers
      .concat(state.damageNumbers)
      .map((dn) => {
        if (!dn.alive) return dn;
        const life = dn.life - scaledDt;
        if (life <= 0) return { ...dn, alive: false };
        return {
          ...dn,
          y: dn.y - 20 * scaledDt, // float upward
          life,
        };
      })
      .filter((dn) => dn.alive);

    // 6. Handle wave spawning (spawn enemies from wave definitions)
    // Use dynamic waves if smart wave manager is enabled
    const wavesToUse = state.useSmartWaves && state.dynamicWaves.length > 0
      ? state.dynamicWaves
      : (state.level?.waves ?? []);

    const spawnState = {
      waveActive: state.waveActive,
      currentWave: state.currentWave,
      currentSpawnIndex: state.currentSpawnIndex,
      currentSpawnCount: state.currentSpawnCount,
      spawnTimer: state.spawnTimer,
    };

    const {
      enemies: spawnedEnemies,
      spawnState: newSpawnState,
      waveCompleted,
    } = processSpawning(
      damagedEnemies,
      spawnState,
      {
        waves: wavesToUse,
        enemyTypes: state.level?.enemyTypes ?? [],
        spawnPoint: state.level?.spawnPoint ?? { x: 0, y: 0 },
      },
      scaledDt,
    );

    // 7. Check if wave should advance to next
    let finalSpawnState = newSpawnState;
    if (waveCompleted) {
      finalSpawnState = checkWaveAdvance(
        newSpawnState,
        spawnedEnemies,
        wavesToUse.length,
      );

      // Update performance metrics on wave completion
      const metrics = updateMetrics(state.performanceMetrics, {
        type: 'waveComplete',
      });
      set({ performanceMetrics: metrics });
    }

    // 7b. Play wave start sound and particles
    const waveJustStarted = !state.waveActive && finalSpawnState.waveActive;
    if (waveJustStarted) {
      playSound('waveStart');
      // Spawn celebration particles at spawn point
      if (state.level) {
        const spawnPt = state.level.spawnPoint;
        const waveParticles = spawnWaveStartParticles(spawnPt.x, spawnPt.y, 25);
        updatedParticles.push(...waveParticles);
      }
      const metrics = updateMetrics(state.performanceMetrics, {
        type: 'waveStart',
      });
      set({ performanceMetrics: metrics });
    }

    // 8. Apply gold / lives / score
    const newLives = state.gameState.lives - reachedCount;
    const newGold = state.gameState.gold + totalReward;
    const newScore = state.gameState.score + kills * 10;

    // Update performance metrics for kills, gold, damage, lives
    const metrics = updateMetrics(state.performanceMetrics, {
      type: 'kill',
      value: kills,
    });
    metrics.totalGoldEarned += totalReward;
    metrics.livesLost += reachedCount;
    metrics.totalDamageDealt += damageEvents.reduce((sum, e) => sum + e.damage, 0);
    set({ performanceMetrics: metrics });

    // 9. Check game over / level complete
    let newPhase: GameState['phase'] = state.gameState.phase;
    let newRunning: boolean = state.gameState.running;

    if (newLives <= 0) {
      newPhase = 'gameOver';
      newRunning = false;
      playSound('gameOver');
    } else if (
      state.level &&
      finalSpawnState.currentWave >= wavesToUse.length &&
      !finalSpawnState.waveActive
    ) {
      const aliveEnemies = spawnedEnemies.filter(
        (e) => e.alive && !e.reachedEnd,
      );
      if (aliveEnemies.length === 0) {
        newPhase = 'levelComplete';
        newRunning = false;
        playSound('levelComplete');
      }
    }

    // 10. Decay screen shake and update state
    const currentShake = state.shakeIntensity;
    const newShake = Math.max(0, currentShake + shakeAmount) * 0.85;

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
      damageNumbers: updatedDamageNumbers,
      currentWave: finalSpawnState.currentWave,
      currentSpawnIndex: finalSpawnState.currentSpawnIndex,
      currentSpawnCount: finalSpawnState.currentSpawnCount,
      spawnTimer: finalSpawnState.spawnTimer,
      waveActive: finalSpawnState.waveActive,
      shakeIntensity: newShake,
    });
  },
}));
