import { useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { toggleMute, setMasterVolume } from './engine/SoundSystem';

function App() {
  const [muted, setMuted] = useState(false);

  const handleMuteToggle = () => {
    const newMuted = toggleMute();
    setMuted(newMuted);
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col">
      {/* Header bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <h1 className="text-lg sm:text-xl font-bold bg-gradient-to-r from-purple-400 to-cyan-400 bg-clip-text text-transparent">
          Sentry TD
        </h1>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-400 hidden sm:inline">Sound:</span>
          <button
            className="px-3 py-1 rounded bg-gray-700 hover:bg-gray-600 text-xs font-semibold transition-colors"
            onClick={handleMuteToggle}
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? '🔇 Muted' : '🔊 Sound'}
          </button>
        </div>
      </div>

      {/* Game area */}
      <div className="flex-1 flex flex-col items-center overflow-auto">
        <GameCanvas _onStartLevel={() => {}} />
      </div>

      {/* Footer */}
      <div className="text-center text-[10px] text-gray-600 py-2">
        Sentry TD — Tower Defense • React + Canvas 2D • 60 FPS
      </div>
    </div>
  );
}

// Initialize master volume
setMasterVolume(0.5);

export default App;
