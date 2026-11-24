import type {
  GameState,
  Tower,
  Enemy,
  Projectile,
  Particle,
  LevelDefinition,
  DamageNumber,
} from './types';
import { getCellsOnPath, getPathLength, isValidPlacement, getOccupiedCells } from './Path';

// ─── Constants ────────────────────────────────────────────────────────────────

const GRID_COLOR = 'rgba(255,255,255,0.06)';
const PATH_CELL_COLOR = 'rgba(30, 40, 60, 0.7)';
const PATH_CELL_BORDER = 'rgba(255,255,255,0.08)';
const PATH_LINE_COLOR = 'rgba(255,255,255,0.12)';
const PATH_WIDTH = 24;
const SPAWN_COLOR = '#22c55e';
const SPAWN_GLOW = 'rgba(34, 197, 94, 0.3)';
const END_COLOR = '#ef4444';
const END_GLOW = 'rgba(239, 68, 68, 0.3)';
const TOWER_RADIUS = 14;
const DIRECTION_ARROW_SIZE = 8;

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

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.5, -size * 0.5);
  ctx.lineTo(-size * 0.2, 0);
  ctx.lineTo(-size * 0.5, size * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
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
  damageNumbers: DamageNumber[];
  selectedTowerId: string | null;
  hoveredCell: { x: number; y: number } | null;
  selectedTowerTypeId: string | null;
  shakeIntensity: number;
  currentWave: number;
  onCellClick?: (gridX: number, gridY: number) => void;
}

export class CanvasRenderer {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;

  constructor(opts: { canvas: HTMLCanvasElement }) {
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
      damageNumbers,
      selectedTowerId,
      hoveredCell,
      selectedTowerTypeId,
      shakeIntensity,
      currentWave,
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

    // ── Screen shake offset ──────────────────────────────────────────────
    let shakeX = 0;
    let shakeY = 0;
    if (shakeIntensity > 0.5) {
      shakeX = (Math.random() - 0.5) * shakeIntensity * 2;
      shakeY = (Math.random() - 0.5) * shakeIntensity * 2;
      ctx.save();
      ctx.translate(shakeX, shakeY);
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

    // ── Path cells ─────────────────────────────────────────────────────────
    if (waypoints.length > 1) {
      const pathCells = getCellsOnPath(waypoints, cellSize, gridSize);

      // Draw path cells
      for (const key of pathCells) {
        const [cx, cy] = key.split(',').map(Number);
        ctx.fillStyle = PATH_CELL_COLOR;
        ctx.fillRect(cx * cellSize, cy * cellSize, cellSize, cellSize);
        ctx.strokeStyle = PATH_CELL_BORDER;
        ctx.lineWidth = 0.5;
        ctx.strokeRect(
          cx * cellSize + 0.5,
          cy * cellSize + 0.5,
          cellSize - 1,
          cellSize - 1,
        );
      }

      // Draw path line (thick)
      ctx.strokeStyle = PATH_LINE_COLOR;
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
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(waypoints[0].x, waypoints[0].y);
      for (let i = 1; i < waypoints.length; i++) {
        ctx.lineTo(waypoints[i].x, waypoints[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // ── Direction arrows along the path ────────────────────────────────
      const totalLength = getPathLength(waypoints);
      const arrowSpacing = cellSize * 2; // arrow every 2 cells worth of path
      for (let dist = arrowSpacing; dist < totalLength; dist += arrowSpacing) {
        const pos = {
          x: waypoints[0].x,
          y: waypoints[0].y,
        };
        let remaining = dist;
        let angle: number | null = null;

        for (let i = 0; i < waypoints.length - 1; i++) {
          const a = waypoints[i];
          const b = waypoints[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const segLen = Math.sqrt(dx * dx + dy * dy);

          if (remaining <= segLen) {
            const t = segLen === 0 ? 0 : remaining / segLen;
            pos.x = a.x + dx * t;
            pos.y = a.y + dy * t;
            angle = Math.atan2(dy, dx);
            break;
          }
          remaining -= segLen;
        }

        if (angle !== null) {
          drawArrow(ctx, pos.x, pos.y, angle, DIRECTION_ARROW_SIZE, 'rgba(255,255,255,0.15)');
        }
      }
    }

    // ── Spawn marker ───────────────────────────────────────────────────────
    const spawn = waypoints[0];
    if (spawn) {
      // Glow
      ctx.fillStyle = SPAWN_GLOW;
      ctx.beginPath();
      ctx.arc(spawn.x, spawn.y, 20, 0, Math.PI * 2);
      ctx.fill();

      // Main circle
      ctx.fillStyle = SPAWN_COLOR;
      ctx.beginPath();
      ctx.arc(spawn.x, spawn.y, 14, 0, Math.PI * 2);
      ctx.fill();

      // Border
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(spawn.x, spawn.y, 14, 0, Math.PI * 2);
      ctx.stroke();

      // Label
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SPAWN', spawn.x, spawn.y);
    }

    // ── End marker (base) ──────────────────────────────────────────────────
    const end = waypoints[waypoints.length - 1];
    if (end) {
      // Glow
      ctx.fillStyle = END_GLOW;
      ctx.beginPath();
      ctx.arc(end.x, end.y, 22, 0, Math.PI * 2);
      ctx.fill();

      // Base structure (hexagon-like)
      ctx.fillStyle = END_COLOR;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const bx = end.x + Math.cos(angle) * 14;
        const by = end.y + Math.sin(angle) * 14;
        if (i === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      ctx.closePath();
      ctx.fill();

      // Border
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const bx = end.x + Math.cos(angle) * 14;
        const by = end.y + Math.sin(angle) * 14;
        if (i === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      ctx.closePath();
      ctx.stroke();

      // Label
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BASE', end.x, end.y);
    }

    // ── Hovered cell highlight & placement preview ─────────────────────────
    if (hoveredCell && level) {
      const hx = hoveredCell.x * cellSize;
      const hy = hoveredCell.y * cellSize;

      if (selectedTowerTypeId) {
        const towerType = level.towerTypes.find((t) => t.id === selectedTowerTypeId);
        const occupiedCells = getOccupiedCells(towers);
        const canAfford = gameState.gold >= (towerType?.cost ?? Infinity);
        const valid = towerType
          ? isValidPlacement(
              hoveredCell.x,
              hoveredCell.y,
              waypoints,
              cellSize,
              gridSize,
              occupiedCells,
            ) && canAfford
          : false;

        // Range preview circle
        if (valid && towerType) {
          const range = towerType.range;
          ctx.strokeStyle = 'rgba(34, 197, 94, 0.35)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(
            hx + cellSize / 2,
            hy + cellSize / 2,
            range,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = 'rgba(34, 197, 94, 0.06)';
          ctx.beginPath();
          ctx.arc(
            hx + cellSize / 2,
            hy + cellSize / 2,
            range,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }

        // Cell highlight
        if (valid) {
          ctx.fillStyle = 'rgba(34, 197, 94, 0.2)';
          ctx.fillRect(hx, hy, cellSize, cellSize);
          ctx.strokeStyle = 'rgba(34, 197, 94, 0.7)';
          ctx.lineWidth = 2;
          ctx.strokeRect(hx + 1, hy + 1, cellSize - 2, cellSize - 2);
        } else {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
          ctx.fillRect(hx, hy, cellSize, cellSize);
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.7)';
          ctx.lineWidth = 2;
          ctx.strokeRect(hx + 1, hy + 1, cellSize - 2, cellSize - 2);
        }

        // Ghost tower preview
        if (towerType) {
          const cx = hx + cellSize / 2;
          const cy = hy + cellSize / 2;
          ctx.globalAlpha = valid ? 0.6 : 0.3;
          ctx.fillStyle = towerType.color;
          ctx.beginPath();
          ctx.arc(cx, cy, TOWER_RADIUS, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.5)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, TOWER_RADIUS, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      } else {
        // Just a subtle highlight when no tower type is selected
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(hx, hy, cellSize, cellSize);
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1;
        ctx.strokeRect(hx + 0.5, hy + 0.5, cellSize - 1, cellSize - 1);
      }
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

    // ── Damage numbers ─────────────────────────────────────────────────────
    for (const dn of damageNumbers) {
      if (!dn.alive) continue;
      const alpha = dn.life / dn.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = dn.color;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`-${dn.value.toFixed(0)}`, dn.x, dn.y);
    }
    ctx.globalAlpha = 1;

    // ── UI Overlay (HUD) ───────────────────────────────────────────────────
    this.drawHUD(ctx, gameState, level, canvasW, canvasH, currentWave);

    // ── Phase overlays ─────────────────────────────────────────────────────
    this.drawPhaseOverlay(ctx, gameState, canvasW, canvasH);

    // ── Restore screen shake offset ──────────────────────────────────────
    if (shakeIntensity > 0.5) {
      ctx.restore();
    }
  }

  // ── HUD ──────────────────────────────────────────────────────────────────

  private drawHUD(
    ctx: CanvasRenderingContext2D,
    gameState: GameState,
    level: LevelDefinition,
    canvasW: number,
    _canvasH: number,
    currentWave: number,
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
      `Wave ${currentWave + 1}/${level.waves.length}`,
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
