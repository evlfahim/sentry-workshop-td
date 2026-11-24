# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] — 2026-01-01

### Added

- **2 handcrafted levels** with unique paths, waypoints, and wave compositions
- **5 tower types**: Cannon, Sniper, Rapid Fire, Mortar (splash), and Frost (slow)
- **Tower upgrade system** — 3 upgrade levels per tower improving damage, range, fire rate, and projectile speed
- **5 enemy variants**: Scouts, Runners, Tanks, Winged units, and Bosses
- **Smart wave manager** — adaptive difficulty that scales spawn rates and enemy counts based on player performance
- **Save / Load system** — 5 numbered localStorage slots, auto-save, and JSON file export/import
- **Particle effects** — hit sparks, death explosions, splash rings, enemy trails, base hit bursts, and wave start celebrations
- **Screen shake** on kills, boss kills, and base damage
- **Floating damage numbers** that rise and fade
- **Synthesized sound effects** via Web Audio API (14 distinct sounds, no external files)
- **Responsive UI** that scales for mobile and desktop
- **Data-driven level configuration** — levels, towers, and enemies defined as plain data objects
- **Modular engine** — fully decoupled from React, extractable as a standalone Zustand-based game simulation plugin

### Technical

- React 19 + TypeScript + Vite + Tailwind CSS + Zustand stack
- Canvas 2D rendering at 60 FPS with delta-time physics
- Zustand store for centralized game state management
- Web Audio API for synthesized sound (no external audio dependencies)
- TypeScript strict mode, oxlint, and Vite production build pipeline

[0.1.0]: https://github.com/<you>/sentry-td/releases/tag/v0.1.0
