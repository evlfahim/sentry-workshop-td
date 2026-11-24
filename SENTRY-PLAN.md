# Sentry Workshop TD

> A performant browser tower defense game with 10 levels, adaptive enemy AI, persistent saves, and a modular upgrade system, leveraging React for UI and Canvas 2D for the game loop.

Task: Browser tower defense game with 10 levels, upgradeable towers, waves that get smarter, and save games #game #web

## Why it is better than what exists
- mateogalic112/tower-defense lacks robust save persistence and adaptive enemy logic
- rickylai248/Bloons-Tower-Defense uses Python/Pygame which is not native web and lacks performance optimization for browsers
- project-trio/td focuses on complex 3D/multiplayer at the expense of core gameplay polish and accessibility

## Features
- 10 handcrafted levels with unique paths and objectives
- Upgradeable towers with damage, range, speed, and special effect trees
- Smart wave system with flanking, armor types, and adaptive difficulty scaling
- Save/Load system with LocalStorage and JSON export/import
- React + Canvas 2D hybrid architecture for smooth 60FPS gameplay
- Responsive UI with Tailwind CSS for menus and upgrades
- Data-driven level and tower configuration
- Particle effects and visual feedback for combat

## Stack
React 18, TypeScript, Vite, Canvas 2D, Zustand, Tailwind CSS, LocalStorage API

## Steps
- [x] 1. Run `npm create vite@latest sentry-td -- --template react-ts`, install dependencies, configure Tailwind CSS, and verify dev server starts with `npm run dev`
- [x] 2. Create the game engine core with a `GameLoop` hook managing `requestAnimationFrame`, delta time, and state updates
- [x] 3. Define TypeScript interfaces for `Tower`, `Enemy`, `Projectile`, and `Level`, and implement a basic Canvas renderer
- [x] 4. Implement a pathfinding system using waypoint arrays and render level paths, base, and spawn points
- [x] 5. Build the tower placement UI allowing players to select and place towers on valid grid cells with cost validation
- [x] 6. Add enemy spawning logic with wave data structures and movement interpolation along paths
- [x] 7. Implement the combat system: tower targeting, projectile creation, collision detection, and damage application
- [x] 8. Create the upgrade system UI and logic, allowing players to spend currency to enhance tower stats and unlock abilities
- [x] 9. Develop the smart wave manager that introduces enemy variants (fast, armored, flying) and adjusts spawn rates based on player performance
- [x] 10. Add the save game module using `localStorage` for auto-saves and manual save/load buttons with JSON serialization
- [x] 11. Polish the game with particle effects, screen shake, sound placeholders, and responsive UI scaling
- [x] 12. Write the `README.md` with installation instructions, gameplay guide, and a section on how to extract the game engine as a standalone plugin
- [x] 13. Fix: `npm install` — succeeds
- [x] 14. Fix: `npx tsc --noEmit` — passes (exit code 0)
- [x] 15. Fix: `npm run build` — succeeds (270KB JS, 19KB CSS)
