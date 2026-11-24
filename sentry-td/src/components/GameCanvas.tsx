import { useRef, useEffect, useCallback } from 'react';
import { useEngineStore } from '../engine/store';
import { CanvasRenderer } from '../engine/CanvasRenderer';
import { LEVELS } from '../engine/levels';

interface GameCanvasProps {
  _onStartLevel?: (levelIndex: number) => void;
}

export function GameCanvas({ _onStartLevel }: GameCanvasProps) {
  void _onStartLevel;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<CanvasRenderer | null>(null);
  const selectedTowerIdRef = useRef<string | null>(null);
  const hoveredCellRef = useRef<{ x: number; y: number } | null>(null);

  // Read all state from the store (these will trigger re-renders when changed)
  const gameState = useEngineStore((s) => s.gameState);
  const level = useEngineStore((s) => s.level);
  const towers = useEngineStore((s) => s.towers);
  const enemies = useEngineStore((s) => s.enemies);
  const projectiles = useEngineStore((s) => s.projectiles);
  const particles = useEngineStore((s) => s.particles);
  const currentWave = useEngineStore((s) => s.currentWave);
  const canvasWidth = useEngineStore((s) => s.canvasWidth);
  const canvasHeight = useEngineStore((s) => s.canvasHeight);

  // Set current wave in game state for HUD display
  useEffect(() => {
    useEngineStore.setState({ currentWave });
  }, [currentWave]);

  // Initialize renderer once
  useEffect(() => {
    if (canvasRef.current && level) {
      rendererRef.current = new CanvasRenderer({ canvas: canvasRef.current, level });
    }
  }, [level]);

  // Start level handler
  const handleStartLevel = useCallback(
    (levelIndex: number) => {
      const lvl = LEVELS[levelIndex];
      if (!lvl) return;
      useEngineStore.setState({ level: lvl });
      useEngineStore.setState({
        gameState: {
          phase: 'playing',
          level: lvl.id,
          gold: lvl.startingGold,
          lives: lvl.startingLives,
          score: 0,
          speed: 1,
          running: true,
          deltaTime: 0,
          gameTime: 0,
        },
        towers: [],
        enemies: [],
        projectiles: [],
        particles: [],
        currentWave: 0,
        waveProgress: 0,
        currentSpawnIndex: 0,
        currentSpawnCount: 0,
        spawnTimer: 0,
        waveActive: true,
      });
      // Start first wave
      const firstWave = lvl.waves[0];
      if (firstWave) {
        useEngineStore.setState({
          spawnTimer: firstWave.enemies[0]?.interval ?? 1,
        });
      }
    },
    [],
  );

  // Auto-start first level on mount
  useEffect(() => {
    handleStartLevel(0);
  }, [handleStartLevel]);

  // Mouse move handler for hover detection
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!canvasRef.current || !level) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const scaleX = canvasRef.current.width / rect.width;
      const scaleY = canvasRef.current.height / rect.height;
      const mx = (e.clientX - rect.left) * scaleX;
      const my = (e.clientY - rect.top) * scaleY;
      const { cellSize, gridSize } = level;
      const gx = Math.floor(mx / cellSize);
      const gy = Math.floor(my / cellSize);
      if (gx >= 0 && gx < gridSize.width && gy >= 0 && gy < gridSize.height) {
        hoveredCellRef.current = { x: gx, y: gy };
      } else {
        hoveredCellRef.current = null;
      }
    },
    [level],
  );

  // Click handler for tower placement / selection
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!canvasRef.current || !level) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const scaleX = canvasRef.current.width / rect.width;
      const scaleY = canvasRef.current.height / rect.height;
      const mx = (e.clientX - rect.left) * scaleX;
      const my = (e.clientY - rect.top) * scaleY;
      const { cellSize, gridSize } = level;
      const gx = Math.floor(mx / cellSize);
      const gy = Math.floor(my / cellSize);

      if (gx >= 0 && gx < gridSize.width && gy >= 0 && gy < gridSize.height) {
        // Check if clicking on an existing tower
        const clickedTower = towers.find(
          (t) => t.gridX === gx && t.gridY === gy,
        );
        if (clickedTower) {
          selectedTowerIdRef.current =
            selectedTowerIdRef.current === clickedTower.id ? null : clickedTower.id;
          return;
        }
        // Otherwise, try to place a tower (simplified — just select for now)
        selectedTowerIdRef.current = null;
      }
    },
    [level, towers],
  );

  // Render loop using requestAnimationFrame
  useEffect(() => {
    let rafId: number;

    const render = () => {
      if (!rendererRef.current || !canvasRef.current) {
        rafId = requestAnimationFrame(render);
        return;
      }

      rendererRef.current.render({
        canvas: canvasRef.current,
        level: level!,
        gameState,
        towers,
        enemies,
        projectiles,
        particles,
        selectedTowerId: selectedTowerIdRef.current,
        hoveredCell: hoveredCellRef.current,
      });

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [level, gameState, towers, enemies, projectiles, particles]);

  // If no level loaded yet, show a loading state
  if (!level) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900 text-white">
        <p className="text-xl">Loading game...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 p-4">
      {/* Level selector */}
      <div className="flex gap-2">
        {LEVELS.map((lvl, i) => (
          <button
            key={lvl.id}
            className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
              gameState.phase === 'playing'
                ? 'bg-purple-600 hover:bg-purple-700'
                : 'bg-gray-700 hover:bg-gray-600'
            }`}
            onClick={() => handleStartLevel(i)}
          >
            Level {lvl.id}: {lvl.name}
          </button>
        ))}
      </div>

      {/* Canvas */}
      <canvas
        ref={canvasRef}
        className="border border-gray-700 rounded-lg cursor-crosshair"
        style={{ width: canvasWidth, height: canvasHeight }}
        onMouseMove={handleMouseMove}
        onClick={handleClick}
      />

      {/* Controls */}
      <div className="flex gap-4">
        <button
          className="px-6 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg font-semibold transition-colors"
          onClick={() =>
            useEngineStore.setState({
              gameState: {
                ...useEngineStore.getState().gameState,
                running: true,
              },
            })
          }
        >
          Start
        </button>
        <button
          className="px-6 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg font-semibold transition-colors"
          onClick={() =>
            useEngineStore.setState({
              gameState: {
                ...useEngineStore.getState().gameState,
                running: false,
              },
            })
          }
        >
          Pause
        </button>
        <button
          className="px-6 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-semibold transition-colors"
          onClick={() => {
            const save = useEngineStore.getState().saveGame();
            const json = JSON.stringify(save, (_k, v) =>
              v instanceof Set ? [...v] : v,
            );
            const blob = new Blob([json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `sentry-td-level-${gameState.level}.json`;
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          Save Game
        </button>
      </div>

      {/* Info */}
      <div className="text-sm text-gray-400">
        Phase: {gameState.phase} | Running: {gameState.running ? 'yes' : 'no'} |
        Wave: {currentWave + 1}/{level.waves.length}
      </div>
    </div>
  );
}
