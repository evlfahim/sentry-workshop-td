import type { Vec2, Size } from './types';

// ─── Path utilities ───────────────────────────────────────────────────────────

/**
 * A path is a sequence of waypoints. This module provides helpers to:
 *  - Determine which grid cells the path passes through
 *  - Check if a grid cell is on the path
 *  - Get the direction vector between consecutive waypoints
 *  - Get the total path length
 *  - Interpolate position along the path at a given distance
 */

/**
 * Compute all grid cells that the path passes through (including waypoints).
 * Uses a simple line-drawing approach: for each segment, mark all cells
 * the line touches using a DDA-style traversal.
 */
export function getCellsOnPath(
  waypoints: Vec2[],
  cellSize: number,
  gridSize: Size,
): Set<string> {
  const cells = new Set<string>();

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const cellsA = { x: Math.floor(a.x / cellSize), y: Math.floor(a.y / cellSize) };
    const cellsB = { x: Math.floor(b.x / cellSize), y: Math.floor(b.y / cellSize) };

    // DDA line traversal
    const dx = cellsB.x - cellsA.x;
    const dy = cellsB.y - cellsA.y;
    const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);

    for (let s = 0; s <= steps; s++) {
      const t = steps === 0 ? 0 : s / steps;
      const cx = Math.floor(cellsA.x + dx * t);
      const cy = Math.floor(cellsA.y + dy * t);
      if (cx >= 0 && cx < gridSize.width && cy >= 0 && cy < gridSize.height) {
        cells.add(`${cx},${cy}`);
      }
    }
  }

  return cells;
}

/**
 * Check if a grid cell is on the path.
 */
export function isCellOnPath(
  cellX: number,
  cellY: number,
  waypoints: Vec2[],
  cellSize: number,
  gridSize: Size,
): boolean {
  const key = `${cellX},${cellY}`;
  return getCellsOnPath(waypoints, cellSize, gridSize).has(key);
}

/**
 * Get the direction vector from one waypoint to the next.
 * Returns null if at the last waypoint.
 */
export function getWaypointDirection(
  waypoints: Vec2[],
  index: number,
): Vec2 | null {
  if (index < 0 || index >= waypoints.length - 1) return null;
  const a = waypoints[index];
  const b = waypoints[index + 1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len === 0) return null;
  return { x: dx / len, y: dy / len };
}

/**
 * Get the angle (in radians) from one waypoint to the next.
 */
export function getWaypointAngle(
  waypoints: Vec2[],
  index: number,
): number | null {
  const dir = getWaypointDirection(waypoints, index);
  if (!dir) return null;
  return Math.atan2(dir.y, dir.x);
}

/**
 * Compute the total length of the path (sum of segment lengths).
 */
export function getPathLength(waypoints: Vec2[]): number {
  let total = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const dx = waypoints[i + 1].x - waypoints[i].x;
    const dy = waypoints[i + 1].y - waypoints[i].y;
    total += Math.sqrt(dx * dx + dy * dy);
  }
  return total;
}

/**
 * Get the position along the path at a given distance from the start.
 * Returns null if distance is beyond the path length.
 */
export function getPositionAtDistance(
  waypoints: Vec2[],
  distance: number,
): Vec2 | null {
  let remaining = distance;

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.sqrt(dx * dx + dy * dy);

    if (remaining <= segLen) {
      const t = segLen === 0 ? 0 : remaining / segLen;
      return {
        x: a.x + dx * t,
        y: a.y + dy * t,
      };
    }
    remaining -= segLen;
  }

  return null;
}

/**
 * Get the nearest waypoint index and progress for a given position.
 * Returns { index, progress } where progress is 0-1 along the segment.
 */
export function getNearestWaypointProgress(
  waypoints: Vec2[],
  x: number,
  y: number,
): { index: number; progress: number } {
  let bestDist = Infinity;
  let bestIndex = 0;
  let bestProgress = 0;

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.sqrt(dx * dx + dy * dy);

    if (segLen === 0) {
      const dist = Math.sqrt((x - a.x) ** 2 + (y - a.y) ** 2);
      if (dist < bestDist) {
        bestDist = dist;
        bestIndex = i;
        bestProgress = 0;
      }
      continue;
    }

    // Project point onto segment
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (segLen * segLen)));
    const projX = a.x + dx * t;
    const projY = a.y + dy * t;
    const dist = Math.sqrt((x - projX) ** 2 + (y - projY) ** 2);

    if (dist < bestDist) {
      bestDist = dist;
      bestIndex = i;
      bestProgress = t;
    }
  }

  return { index: bestIndex, progress: bestProgress };
}

/**
 * Check if a grid cell is a valid tower placement location.
 * A cell is valid if it's within bounds, not on the path, and not occupied.
 */
export function isValidPlacement(
  cellX: number,
  cellY: number,
  waypoints: Vec2[],
  cellSize: number,
  gridSize: Size,
  occupiedCells: Set<string>,
): boolean {
  if (cellX < 0 || cellX >= gridSize.width || cellY < 0 || cellY >= gridSize.height) {
    return false;
  }
  if (isCellOnPath(cellX, cellY, waypoints, cellSize, gridSize)) {
    return false;
  }
  if (occupiedCells.has(`${cellX},${cellY}`)) {
    return false;
  }
  return true;
}

/**
 * Build a set of occupied grid cells from a list of towers.
 */
export function getOccupiedCells(towers: { gridX: number; gridY: number }[]): Set<string> {
  const cells = new Set<string>();
  for (const tower of towers) {
    cells.add(`${tower.gridX},${tower.gridY}`);
  }
  return cells;
}
