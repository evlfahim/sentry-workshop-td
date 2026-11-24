import { useEffect, useRef, useCallback } from 'react';
import { useEngineStore } from './store';

/**
 * GameLoop — a React hook that drives the game engine via requestAnimationFrame.
 *
 * It:
 *  1. Records frame timestamps to compute delta time (seconds).
 *  2. Calls the engine store's `tick(dt)` each frame.
 *  3. Provides a `setRunning` helper to pause/resume.
 *  4. Cleans up the animation frame on unmount.
 *
 * @param running  — whether the game loop should be active.
 * @param maxDt    — cap delta time to prevent spiral-of-death on tab-switch (default 0.1s).
 */
export function useGameLoop(running: boolean, maxDt = 0.1) {
  const frameRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const runningRef = useRef(running);

  // Keep ref in sync so the callback always reads the latest value
  useEffect(() => {
    runningRef.current = running;
  }, [running]);

  // The tick callback — stored in a ref so the cleanup function can cancel it
  const tickRef = useRef<() => void>(function loop() {
    if (!runningRef.current) return;

    const now = performance.now();
    if (lastTimeRef.current === 0) {
      lastTimeRef.current = now;
      frameRef.current = requestAnimationFrame(tickRef.current!);
      return;
    }

    let dt = (now - lastTimeRef.current) / 1000; // seconds
    lastTimeRef.current = now;

    // Clamp delta time to prevent huge jumps (e.g. after tab switch)
    if (dt > maxDt) dt = maxDt;
    if (dt < 0) dt = 0;

    // Call the engine store tick
    useEngineStore.getState().tick(dt);

    frameRef.current = requestAnimationFrame(tickRef.current!);
  });

  useEffect(() => {
    if (running) {
      lastTimeRef.current = 0; // Reset on start
      frameRef.current = requestAnimationFrame(tickRef.current!);
    } else {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = 0;
      }
    }

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, [running]);

  // Expose a way to manually trigger a tick (useful for paused state rendering)
  const triggerTick = useCallback((dt: number) => {
    useEngineStore.getState().tick(dt);
  }, []);

  return { triggerTick };
}
