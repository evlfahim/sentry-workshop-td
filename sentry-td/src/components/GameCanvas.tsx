import { useRef, useEffect, useCallback, useState } from 'react';
import { useEngineStore } from '../engine/store';
import { CanvasRenderer } from '../engine/CanvasRenderer';
import { LEVELS } from '../engine/levels';
import { isValidPlacement, getOccupiedCells } from '../engine/Path';
import { generateAllWaves } from '../engine/SmartWaveManager';
import {
  listSaves,
  getSlotMetadata,
  downloadSave,
  readSaveFromFile,
} from '../engine/SaveSystem';
import { playSound } from '../engine/SoundSystem';

interface GameCanvasProps {
  _onStartLevel?: (levelIndex: number) => void;
}

export function GameCanvas({ _onStartLevel }: GameCanvasProps) {
  void _onStartLevel;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<CanvasRenderer | null>(null);
  const hoveredCellRef = useRef<{ x: number; y: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Read all state from the store (these will trigger re-renders when changed)
  const gameState = useEngineStore((s) => s.gameState);
  const level = useEngineStore((s) => s.level);
  const towers = useEngineStore((s) => s.towers);
  const enemies = useEngineStore((s) => s.enemies);
  const projectiles = useEngineStore((s) => s.projectiles);
  const particles = useEngineStore((s) => s.particles);
  const damageNumbers = useEngineStore((s) => s.damageNumbers);
  const currentWave = useEngineStore((s) => s.currentWave);
  const _canvasWidth = useEngineStore((s) => s.canvasWidth);
  const _canvasHeight = useEngineStore((s) => s.canvasHeight);
  void _canvasWidth;
  void _canvasHeight;
  const selectedTowerTypeId = useEngineStore((s) => s.selectedTowerTypeId);
  const selectedTowerId = useEngineStore((s) => s.selectedTowerId);
  const shakeIntensity = useEngineStore((s) => s.shakeIntensity);
  const useSmartWaves = useEngineStore((s) => s.useSmartWaves);
  const performanceMetrics = useEngineStore((s) => s.performanceMetrics);
  const setUseSmartWaves = useEngineStore((s) => s.setUseSmartWaves);
  const setSelectedTowerTypeId = useEngineStore((s) => s.setSelectedTowerTypeId);
  const setSelectedTowerId = useEngineStore((s) => s.setSelectedTowerId);
  const upgradeTower = useEngineStore((s) => s.upgradeTower);
  const sellTower = useEngineStore((s) => s.sellTower);
  const saveToSlot = useEngineStore((s) => s.saveToSlot);
  const loadFromSlot = useEngineStore((s) => s.loadFromSlot);
  const deleteSlot = useEngineStore((s) => s.deleteSlot);
  const autoSave = useEngineStore((s) => s.autoSave);

  // Save slot metadata for UI display
  const [saveSlots, setSaveSlots] = useState<number[]>([]);
  const [saveMessage, setSaveMessage] = useState<string>('');

  // Refresh save slot list periodically
  useEffect(() => {
    const refresh = () => setSaveSlots(listSaves());
    refresh();
    const interval = setInterval(refresh, 2000);
    return () => clearInterval(interval);
  }, []);

  // Auto-save when game state changes significantly
  useEffect(() => {
    if (gameState.phase === 'playing' && gameState.running) {
      autoSave();
    }
  }, [gameState.level, gameState.gold, gameState.lives, gameState.score]);

  // Show brief save message
  const flashMessage = useCallback((msg: string) => {
    setSaveMessage(msg);
    setTimeout(() => setSaveMessage(''), 2000);
  }, []);

  // Initialize renderer once
  useEffect(() => {
    if (canvasRef.current) {
      rendererRef.current = new CanvasRenderer({ canvas: canvasRef.current });
    }
  }, []);

  // Start level handler
  const handleStartLevel = useCallback(
    (levelIndex: number) => {
      const lvl = LEVELS[levelIndex];
      if (!lvl) return;

      // Generate dynamic waves based on initial metrics
      const dynamicWaves = generateAllWaves(
        lvl.enemyTypes,
        lvl.waves,
        useEngineStore.getState().performanceMetrics,
        lvl.waves.length,
        lvl.startingLives,
        true,
      );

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
        damageNumbers: [],
        currentWave: 0,
        waveProgress: 0,
        currentSpawnIndex: 0,
        currentSpawnCount: 0,
        spawnTimer: 0,
        waveActive: true,
        selectedTowerTypeId: null,
        selectedTowerId: null,
        dynamicWaves,
        useSmartWaves: true,
      });
      // Start first wave
      const firstWave = dynamicWaves[0];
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

  // Click handler for tower placement / selection / upgrade panel
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!canvasRef.current || !level) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const scaleX = canvasRef.current.width / rect.width;
      const scaleY = canvasRef.current.height / rect.height;
      const mx = (e.clientX - rect.left) * scaleX;
      const my = (e.clientY - rect.top) * scaleY;

      // Check if we clicked on the upgrade panel buttons
      const renderer = rendererRef.current;
      if (renderer && selectedTowerId) {
        const upgradeBtn = (renderer as any)._upgradeBtnBounds;
        const sellBtn = (renderer as any)._sellBtnBounds;

        if (upgradeBtn && mx >= upgradeBtn.x && mx <= upgradeBtn.x + upgradeBtn.w && my >= upgradeBtn.y && my <= upgradeBtn.y + upgradeBtn.h) {
          upgradeTower(selectedTowerId);
          playSound('upgrade');
          return;
        }

        if (sellBtn && mx >= sellBtn.x && mx <= sellBtn.x + sellBtn.w && my >= sellBtn.y && my <= sellBtn.y + sellBtn.h) {
          sellTower(selectedTowerId);
          playSound('sell');
          return;
        }
      }

      // Otherwise, check canvas grid coordinates
      const { cellSize, gridSize, waypoints: _waypoints } = level;
      const gx = Math.floor(mx / cellSize);
      const gy = Math.floor(my / cellSize);

      if (gx >= 0 && gx < gridSize.width && gy >= 0 && gy < gridSize.height) {
        // Check if clicking on an existing tower
        const clickedTower = towers.find(
          (t) => t.gridX === gx && t.gridY === gy,
        );
        if (clickedTower) {
          setSelectedTowerId(
            selectedTowerId === clickedTower.id ? null : clickedTower.id,
          );
          return;
        }

        // Try to place a tower if a tower type is selected
        if (selectedTowerTypeId) {
          const occupiedCells = getOccupiedCells(towers);
          if (isValidPlacement(gx, gy, _waypoints, cellSize, gridSize, occupiedCells)) {
            const towerType = level.towerTypes.find((t) => t.id === selectedTowerTypeId);
            if (towerType) {
              const state = useEngineStore.getState();
              if (state.gameState.gold >= towerType.cost) {
                const newTower = {
                  id: `tower-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
                  typeId: towerType.id,
                  level: 1,
                  x: gx * cellSize + cellSize / 2,
                  y: gy * cellSize + cellSize / 2,
                  gridX: gx,
                  gridY: gy,
                  angle: 0,
                  fireCooldown: 0,
                  targetId: null,
                  totalDamageDealt: 0,
                  kills: 0,
                };
                useEngineStore.setState({
                  towers: [...state.towers, newTower],
                  gameState: {
                    ...state.gameState,
                    gold: state.gameState.gold - towerType.cost,
                  },
                  performanceMetrics: {
                    ...state.performanceMetrics,
                    totalGoldSpent: state.performanceMetrics.totalGoldSpent + towerType.cost,
                  },
                });
                playSound('place');
              } else {
                playSound('error');
              }
            }
          } else {
            playSound('error');
          }
        } else {
          setSelectedTowerId(null);
        }
      }
    },
    [level, towers, selectedTowerTypeId, selectedTowerId, upgradeTower, sellTower, setSelectedTowerId],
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
        damageNumbers,
        selectedTowerId,
        hoveredCell: hoveredCellRef.current,
        selectedTowerTypeId,
        shakeIntensity,
        currentWave,
      });

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [level, gameState, towers, enemies, projectiles, particles, damageNumbers, selectedTowerId, selectedTowerTypeId, shakeIntensity, currentWave]);

  // ── Save / Load handlers ──────────────────────────────────────────────────

  const handleExportSave = useCallback(() => {
    const save = useEngineStore.getState().saveGame();
    downloadSave(save, `sentry-td-level-${gameState.level}.json`);
    flashMessage('Save exported as JSON');
  }, [gameState.level, flashMessage]);

  const handleImportSave = useCallback(async () => {
    if (!fileInputRef.current) return;
    fileInputRef.current.click();
  }, []);

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const save = await readSaveFromFile(file);
    if (save) {
      useEngineStore.getState().loadGame(save);
      flashMessage('Save loaded successfully');
    } else {
      flashMessage('Failed to load save file');
    }
    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [flashMessage]);

  const handleSlotSave = useCallback((slot: number) => {
    const ok = saveToSlot(slot);
    if (ok) {
      playSound('save');
    } else {
      playSound('error');
    }
    flashMessage(ok ? `Game saved to slot ${slot}` : `Failed to save to slot ${slot}`);
  }, [saveToSlot, flashMessage]);

  const handleSlotLoad = useCallback((slot: number) => {
    const ok = loadFromSlot(slot);
    if (ok) {
      playSound('place');
    } else {
      playSound('error');
    }
    flashMessage(ok ? `Game loaded from slot ${slot}` : `No save in slot ${slot}`);
  }, [loadFromSlot, flashMessage]);

  const handleSlotDelete = useCallback((slot: number) => {
    const ok = deleteSlot(slot);
    if (ok) {
      playSound('sell');
    } else {
      playSound('error');
    }
    flashMessage(ok ? `Slot ${slot} cleared` : `Failed to clear slot ${slot}`);
  }, [deleteSlot, flashMessage]);

  // ── Render ────────────────────────────────────────────────────────────────

  // If no level loaded yet, show a loading state
  if (!level) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-900 text-white">
        <p className="text-xl">Loading game...</p>
      </div>
    );
  }

  // Responsive canvas sizing
  const maxCanvasWidth = Math.min(800, typeof window !== 'undefined' ? window.innerWidth - 32 : 800);
  const canvasScale = maxCanvasWidth / (level.gridSize.width * level.cellSize);
  const displayWidth = Math.floor(level.gridSize.width * level.cellSize * Math.min(canvasScale, 1));
  const displayHeight = Math.floor(level.gridSize.height * level.cellSize * Math.min(canvasScale, 1));

  return (
    <div className="flex flex-col items-center gap-2 sm:gap-4 p-2 sm:p-4 w-full">
      {/* Level selector */}
      <div className="flex gap-1 sm:gap-2 flex-wrap justify-center">
        {LEVELS.map((lvl, i) => (
          <button
            key={lvl.id}
            className={`px-2 sm:px-4 py-1 sm:py-2 rounded-lg font-semibold text-xs sm:text-sm transition-colors ${
              gameState.phase === 'playing'
                ? 'bg-purple-600 hover:bg-purple-700'
                : 'bg-gray-700 hover:bg-gray-600'
            }`}
            onClick={() => handleStartLevel(i)}
          >
            L{lvl.id}
          </button>
        ))}
      </div>

      {/* Tower selection bar */}
      <div className="flex gap-2 sm:gap-3 flex-wrap justify-center max-w-3xl w-full">
        {level.towerTypes.map((towerType) => {
          const canAfford = gameState.gold >= towerType.cost;
          const isSelected = selectedTowerTypeId === towerType.id;
          return (
            <button
              key={towerType.id}
              className={`relative px-2 sm:px-4 py-2 sm:py-3 rounded-xl font-semibold text-xs sm:text-sm transition-all border-2 min-w-[120px] sm:min-w-[160px] ${
                isSelected
                  ? 'border-white bg-gray-700 shadow-lg shadow-white/10 scale-105'
                  : canAfford
                    ? 'border-gray-600 hover:border-gray-400 bg-gray-800 hover:bg-gray-750'
                    : 'border-gray-800 bg-gray-900 opacity-50 cursor-not-allowed'
              }`}
              onClick={() => {
                setSelectedTowerTypeId(
                  selectedTowerTypeId === towerType.id ? null : towerType.id,
                );
                setSelectedTowerId(null);
              }}
              disabled={!canAfford}
            >
              <div className="flex items-center gap-1 sm:gap-2 mb-1">
                <div
                  className="w-3 h-3 sm:w-4 sm:h-4 rounded-full shadow-md"
                  style={{ backgroundColor: towerType.color }}
                />
                <span className="text-white font-bold">{towerType.name}</span>
              </div>
              <div className="text-[10px] sm:text-xs text-gray-400 mb-1 hidden sm:block">{towerType.description}</div>
              <div className="flex items-center justify-between text-[10px] sm:text-xs">
                <span className="text-yellow-400 font-bold">{towerType.cost}g</span>
                <div className="flex gap-1 sm:gap-2 text-gray-500">
                  <span title="Damage">⚔{towerType.damage}</span>
                  <span title="Range">◎{towerType.range}</span>
                  <span title="Fire Rate">✦{towerType.fireRate}/s</span>
                </div>
              </div>
              {towerType.specialEffect && (
                <div className="absolute top-0.5 right-0.5 sm:top-1 sm:right-1 text-[8px] sm:text-[10px] px-0.5 sm:px-1 py-0.5 rounded bg-purple-900/80 text-purple-300 font-bold uppercase">
                  {towerType.specialEffect}
                </div>
              )}
              {!canAfford && (
                <div className="absolute inset-0 rounded-xl bg-black/40 flex items-center justify-center">
                  <span className="text-[10px] sm:text-xs text-red-400 font-bold">Need {towerType.cost - gameState.gold}g</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Placement hint */}
      <div className="text-[10px] sm:text-xs text-gray-500 max-w-lg text-center">
        {selectedTowerTypeId
          ? 'Hover over the map to preview placement. Click to place the tower.'
          : 'Select a tower above, then click on the map to place it.'}
      </div>

      {/* Canvas */}
      <canvas
        ref={canvasRef}
        className="border border-gray-700 rounded-lg cursor-crosshair w-full max-w-full"
        style={{ width: displayWidth, height: displayHeight, imageRendering: 'auto' }}
        onMouseMove={handleMouseMove}
        onClick={handleClick}
      />

      {/* Controls */}
      <div className="flex flex-wrap gap-2 sm:gap-3 justify-center items-center">
        <button
          className="px-4 sm:px-6 py-1.5 sm:py-2 bg-purple-600 hover:bg-purple-700 rounded-lg font-semibold text-sm transition-colors"
          onClick={() => {
            playSound('place');
            useEngineStore.setState({
              gameState: {
                ...useEngineStore.getState().gameState,
                running: true,
              },
            });
          }}
        >
          Start
        </button>
        <button
          className="px-4 sm:px-6 py-1.5 sm:py-2 bg-gray-700 hover:bg-gray-600 rounded-lg font-semibold text-sm transition-colors"
          onClick={() => {
            playSound('sell');
            useEngineStore.setState({
              gameState: {
                ...useEngineStore.getState().gameState,
                running: false,
              },
            });
          }}
        >
          Pause
        </button>
        <button
          className={`px-4 sm:px-6 py-1.5 sm:py-2 rounded-lg font-semibold text-sm transition-colors ${
            useSmartWaves
              ? 'bg-emerald-600 hover:bg-emerald-700'
              : 'bg-gray-600 hover:bg-gray-500'
          }`}
          onClick={() => {
            const newVal = !useSmartWaves;
            setUseSmartWaves(newVal);
            if (level) {
              const dynamicWaves = generateAllWaves(
                level.enemyTypes,
                level.waves,
                useEngineStore.getState().performanceMetrics,
                level.waves.length,
                level.startingLives,
                newVal,
              );
              useEngineStore.setState({ dynamicWaves });
            }
          }}
        >
          {useSmartWaves ? 'Smart Waves: ON' : 'Smart Waves: OFF'}
        </button>

        {/* Save / Load buttons */}
        <button
          className="px-3 sm:px-4 py-1.5 sm:py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-semibold text-sm transition-colors"
          onClick={handleExportSave}
        >
          Export
        </button>
        <button
          className="px-3 sm:px-4 py-1.5 sm:py-2 bg-indigo-600 hover:bg-indigo-700 rounded-lg font-semibold text-sm transition-colors"
          onClick={handleImportSave}
        >
          Import
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleFileChange}
        />

        {/* Save slots */}
        <div className="flex gap-1 sm:gap-2 items-center">
          <span className="text-[10px] sm:text-xs text-gray-400 font-semibold">Slots:</span>
          {[1, 2, 3, 4, 5].map((slot) => {
            const hasSave = saveSlots.includes(slot);
            const meta = hasSave ? getSlotMetadata(slot) : null;
            return (
              <div key={slot} className="flex flex-col items-center">
                <div className="flex gap-0.5">
                  <button
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded text-[10px] sm:text-xs font-bold transition-colors ${
                      hasSave
                        ? 'bg-amber-600 hover:bg-amber-700 text-white'
                        : 'bg-gray-700 hover:bg-gray-600 text-gray-400'
                    }`}
                    onClick={() => handleSlotSave(slot)}
                    title={`Save to slot ${slot}`}
                  >
                    {slot}
                  </button>
                  {hasSave && (
                    <>
                      <button
                        className="w-6 h-6 sm:w-7 sm:h-7 rounded text-[10px] sm:text-xs font-bold bg-green-600 hover:bg-green-700 text-white transition-colors"
                        onClick={() => handleSlotLoad(slot)}
                        title={`Load from slot ${slot}`}
                      >
                        ↑
                      </button>
                      <button
                        className="w-6 h-6 sm:w-7 sm:h-7 rounded text-[10px] sm:text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors"
                        onClick={() => handleSlotDelete(slot)}
                        title={`Delete slot ${slot}`}
                      >
                        ×
                      </button>
                    </>
                  )}
                </div>
                {hasSave && meta && (
                  <span className="text-[8px] sm:text-[9px] text-gray-500 mt-0.5">
                    Lvl {meta.level}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Save message flash */}
      {saveMessage && (
        <div className="px-3 sm:px-4 py-1 rounded bg-gray-800 border border-gray-600 text-xs sm:text-sm text-gray-200 animate-pulse">
          {saveMessage}
        </div>
      )}

      {/* Adaptive difficulty info */}
      {useSmartWaves && level && (
        <div className="text-[10px] sm:text-xs text-gray-500 max-w-lg text-center">
          Adaptive difficulty active — waves adjust based on your performance.
          Kills: {performanceMetrics.totalKills} | Gold earned: {performanceMetrics.totalGoldEarned}
          | Gold spent: {performanceMetrics.totalGoldSpent} | Lives lost: {performanceMetrics.livesLost}
        </div>
      )}

      {/* Info */}
      <div className="text-[10px] sm:text-sm text-gray-400">
        Phase: {gameState.phase} | Running: {gameState.running ? 'yes' : 'no'} |
        Wave: {currentWave + 1}/{level.waves.length}
      </div>
    </div>
  );
}
