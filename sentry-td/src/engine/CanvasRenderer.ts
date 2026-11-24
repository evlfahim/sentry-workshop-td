import type {
  GameState,
  Tower,
  Enemy,
  Projectile,
  Particle,
  LevelDefinition,
} from './types';

// ─── Constants ────────────────────────────────────────────────────────────────

const GRID_COLOR = 'rgba(255,255,255,0.06)';
const PATH_COLOR = 'rgba(255,255,255,0.15)';
const PATH_WIDTH = 24;
const SPAWN_COLOR = '#22c55e';
const END_COLOR = '#ef4444';
const TOWER_RADIUS = 14;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

// ─── Renderer ─────────────────────────────────────────────────────────────────

export interface RendererOptions {
  canvas: HTMLCanvasElement;
  level: LevelDefinition;
  gameState: GameState;
  towers: Tower[];
  enemies: Enemy[];
  projectiles: Projectile[];
  particles: Particle[];
  selectedTowerId: string | null;
  hoveredCell: { x: number; y: number } | null;
  onCellClick?: (gridX: number, gridY: number) => void;
}

export class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;

  constructor(opts: RendererOptions) {
    this.canvas = opts.canvas;
    this.ctx = this.canvas.getContext('2d')!;
  }

  // ── Public render method ─────────────────────────────────────────────────

  render(opts: RendererOptions) {
    const {
      level,
      gameState,
      towers,
      enemies,
      projectiles,
      particles,
      selectedTowerId,
      hoveredCell,
    } = opts;

    const { ctx, canvas } = this;
    const { cellSize, gridSize, waypoints } = level;
    const canvasW = gridSize.width * cellSize;
    const canvasH = gridSize.height * cellSize;

    // Resize canvas if needed
    if (canvas.width !== canvasW || canvas.height !== canvasH) {
      canvas.width = canvasW;
      canvas.height = canvasH;
    }

    // ── Clear ──────────────────────────────────────────────────────────────
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, canvasW, canvasH);

    // ── Grid ───────────────────────────────────────────────────────────────
    ctx.strokeStyle = GRID_COLOR;
    ctx.lineWidth = 0.5;
    for (let gx = 0; gx <= gridSize.width; gx++) {
      ctx.beginPath();
      ctx.moveTo(gx * cellSize, 0);
      ctx.lineTo(gx * cellSize, canvasH);
      ctx.stroke();
    }
    for (let gy = 0; gy <= gridSize.height; gy++) {
      ctx.beginPath();
      ctx.moveTo(0, gy * cellSize);
      ctx.lineTo(canvasW, gy * cellSize);
      ctx.stroke();
    }

    // ── Path ───────────────────────────────────────────────────────────────
    if (waypoints.length > 1) {
      ctx.strokeStyle = PATH_COLOR;
      ctx.lineWidth = PATH_WIDTH;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(waypoints[0].x, waypoints[0].y);
      for (let i = 1; i < waypoints.length; i++) {
        ctx.lineTo(waypoints[i].x, waypoints[i].y);
      }
      ctx.stroke();

      // Dashed center line
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(waypoints[0].x, waypoints[0].y);
      for (let i = 1; i < waypoints.length; i++) {
        ctx.lineTo(waypoints[i].x, waypoints[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // ── Spawn & End markers ────────────────────────────────────────────────
    const spawn = waypoints[0];
    if (spawn) {
      ctx.fillStyle = SPAWN_COLOR;
      ctx.beginPath();
      ctx.arc(spawn.x, spawn.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', spawn.x, spawn.y);
    }

    const end = waypoints[waypoints.length - 1];
    if (end) {
      ctx.fillStyle = END_COLOR;
      ctx.beginPath();
      ctx.arc(end.x, end.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('E', end.x, end.y);
    }

    // ── Hovered cell highlight ─────────────────────────────────────────────
    if (hoveredCell && onCellClick) {
      const hx = hoveredCell.x * cellSize;
      const hy = hoveredCell.y * cellSize;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(hx, hy, cellSize, cellSize);
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1;
      ctx.strokeRect(hx + 0.5, hy + 0.5, cellSize - 1, cellSize - 1);
    }

    // ── Towers ─────────────────────────────────────────────────────────────
    for (const tower of towers) {
      const towerType = level.towerTypes.find((t) => t.id === tower.typeId);
      if (!towerType) continue;

      const tx = tower.x;
      const ty = tower.y;
      const isSelected = tower.id === selectedTowerId;

      // Range circle (only for selected tower)
      if (isSelected) {
        const range = towerType.range * (1 + (tower.level - 1) * 0.1);
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(tx, ty, range, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fill();
      }

      // Tower base
      ctx.fillStyle = towerType.color;
      ctx.beginPath();
      ctx.arc(tx, ty, TOWER_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      // Tower border
      ctx.strokeStyle = isSelected ? '#fff' : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = isSelected ? 2.5 : 1;
      ctx.beginPath();
      ctx.arc(tx, ty, TOWER_RADIUS, 0, Math.PI * 2);
      ctx.stroke();

      // Level indicator (small dots)
      for (let i = 0; i < tower.level; i++) {
        const angle = (i / Math.max(tower.level, 1)) * Math.PI * 2 - Math.PI / 2;
        const dotX = tx + Math.cos(angle) * (TOWER_RADIUS - 4);
        const dotY = ty + Math.sin(angle) * (TOWER_RADIUS - 4);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(dotX, dotY, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Turret direction indicator
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(
        tx + Math.cos(tower.angle) * (TOWER_RADIUS + 4),
        ty + Math.sin(tower.angle) * (TOWER_RADIUS + 4),
      );
      ctx.stroke();
    }

    // ── Enemies ────────────────────────────────────────────────────────────
    for (const enemy of enemies) {
      if (!enemy.alive) continue;

      const enemyType = level.enemyTypes.find((t) => t.id === enemy.typeId);
      if (!enemyType) continue;

      const ex = enemy.x;
      const ey = enemy.y;
      const r = enemy.radius;

      // Flying enemies drawn higher
      const drawY = enemyType.flying ? ey - 10 : ey;

      // Shadow for flying
      if (enemyType.flying) {
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath();
        ctx.ellipse(ex, ey + 2, r * 0.8, r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Body
      ctx.fillStyle = enemyType.color;
      ctx.beginPath();
      ctx.arc(ex, drawY, r, 0, Math.PI * 2);
      ctx.fill();

      // Border
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ex, drawY, r, 0, Math.PI * 2);
      ctx.stroke();

      // Status effect indicators
      if (enemy.frozen > 0) {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ex, drawY, r + 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (enemy.slowed > 0) {
        ctx.strokeStyle = '#a78bfa';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ex, drawY, r + 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // HP bar
      const barW = r * 2.5;
      const barH = 3;
      const barX = ex - barW / 2;
      const barY = drawY - r - 8;
      const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);

      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      drawRoundRect(ctx, barX - 1, barY - 1, barW + 2, barH + 2, 2);
      ctx.fill();

      ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.25 ? '#f59e0b' : '#ef4444';
      drawRoundRect(ctx, barX, barY, barW * hpRatio, barH, 1);
      ctx.fill();
    }

    // ── Projectiles ────────────────────────────────────────────────────────
    for (const proj of projectiles) {
      if (!proj.alive) continue;

      ctx.fillStyle = proj.color;
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
      ctx.fill();

      // Glow
      ctx.fillStyle = proj.color + '40';
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, proj.radius * 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // ── Particles ──────────────────────────────────────────────────────────
    for (const p of particles) {
      if (!p.alive) continue;
      const alpha = p.life / p.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // ── UI Overlay (HUD) ───────────────────────────────────────────────────
    this.drawHUD(ctx, gameState, level, canvasW, canvasH);

    // ── Phase overlays ─────────────────────────────────────────────────────
    this.drawPhaseOverlay(ctx, gameState, canvasW, canvasH);
  }

  // ── HUD ──────────────────────────────────────────────────────────────────

  private drawHUD(
    ctx: CanvasRenderingContext2D,
    gameState: GameState,
    level: LevelDefinition,
    canvasW: number,
    _canvasH: number,
  ) {
    const hudH = 32;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, canvasW, hudH);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px monospace';
    ctx.textBaseline = 'middle';

    const pad = 8;
    let x = pad;

    // Level name
    ctx.fillText(`Level ${gameState.level}: ${level.name}`, x, hudH / 2);
    x += ctx.measureText(`Level ${gameState.level}: ${level.name}`).width + 16;

    // Gold
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`Gold: ${gameState.gold}`, x, hudH / 2);
    x += ctx.measureText(`Gold: ${gameState.gold}`).width + 16;

    // Lives
    ctx.fillStyle = '#ef4444';
    ctx.fillText(`Lives: ${gameState.lives}`, x, hudH / 2);
    x += ctx.measureText(`Lives: ${gameState.lives}`).width + 16;

    // Score
    ctx.fillStyle = '#22d3ee';
    ctx.fillText(`Score: ${gameState.score}`, x, hudH / 2);
    x += ctx.measureText(`Score: ${gameState.score}`).width + 16;

    // Wave
    ctx.fillStyle = '#a3a3a3';
    ctx.fillText(
      `Wave ${gameState.currentWave + 1}/${level.waves.length}`,
      x,
      hudH / 2,
    );
  }

  // ── Phase overlays ───────────────────────────────────────────────────────

  private drawPhaseOverlay(
    ctx: CanvasRenderingContext2D,
    gameState: GameState,
    canvasW: number,
    canvasH: number,
  ) {
    if (gameState.phase === 'menu') {
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Sentry TD', canvasW / 2, canvasH / 2 - 20);
      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#a3a3a3';
      ctx.fillText('Click Start Game to begin', canvasW / 2, canvasH / 2 + 20);
    }

    if (gameState.phase === 'paused') {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED', canvasW / 2, canvasH / 2);
    }

    if (gameState.phase === 'gameOver') {
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GAME OVER', canvasW / 2, canvasH / 2 - 20);
      ctx.fillStyle = '#fff';
      ctx.font = '18px sans-serif';
      ctx.fillText(`Final Score: ${gameState.score}`, canvasW / 2, canvasH / 2 + 20);
    }

    if (gameState.phase === 'levelComplete') {
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LEVEL COMPLETE', canvasW / 2, canvasH / 2 - 20);
      ctx.fillStyle = '#fff';
      ctx.font = '18px sans-serif';
      ctx.fillText(`Score: ${gameState.score}`, canvasW / 2, canvasH / 2 + 20);
    }
  }
}
