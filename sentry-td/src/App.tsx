import { useGameLoop } from './engine/GameLoop';
import { useEngineStore } from './engine/store';

function App() {
  const running = useEngineStore((s) => s.gameState.running);
  const setRunning = (r: boolean) =>
    useEngineStore.setState({ gameState: { ...useEngineStore.getState().gameState, running: r } });

  // Start the game loop
  useGameLoop(running);

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center gap-4">
      <h1 className="text-4xl font-bold">Sentry TD</h1>
      <p className="text-lg text-gray-300">Tower Defense Game</p>
      <div className="flex gap-4">
        <button
          className="px-6 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg font-semibold transition-colors"
          onClick={() => setRunning(true)}
        >
          Start Game
        </button>
        <button
          className="px-6 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg font-semibold transition-colors"
          onClick={() => setRunning(false)}
        >
          Pause
        </button>
      </div>
      <div className="mt-4 text-sm text-gray-400">
        Game Loop: {running ? 'running' : 'paused'}
      </div>
    </div>
  );
}

export default App;
