# DARKPATH – Beyond The Light

A neon arcade maze game built with **React + TypeScript + Vite + HTML5 Canvas**. Navigate 100 deterministic procedural mazes using a circular flashlight, memory-based fog of war, collectible coins, 7 neon perks, permanent upgrades, and progressive chapter hazards.

## Features
- **100 Playable Levels across 10 Chapters** with deterministic seeded maze generation and guaranteed solvability.
- **Dynamic Lighting & Fog of War**: Pitch-black unexplored areas, smooth circular flashlight, and faint cyan memory glow for previously explored corridors.
- **7 Collectible Perks**: Flash Burst, Energy Boost, Pulse Scanner, Ghost Light, Coin Magnet, Aegis Shield, and Time Freeze.
- **4 Permanent Upgrades**: Flashlight Core (100u → 250u), Thruster Drive, Coin Collector, and Capacitor Cell.
- **Desktop & Mobile Ready**: WASD / Arrow keys + Escape pause on desktop; responsive virtual thumbstick and `touch-action: none` viewport on mobile portrait and landscape.
- **Procedural Web Audio**: Ambient futuristic synth pad and synthesized SFX with independent volume controls.
- **Local Save System**: Automatic `localStorage` persistence for progress, seeds, coins, upgrades, settings, and active run state.

## Installation & Running Locally

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

The static build output is generated in `dist/`.

## Customizing the Intro Voice-Over
By default, the one-time 30-second opening story uses the browser's Web Speech API (`speechSynthesis`) as a zero-dependency narration fallback alongside procedural Web Audio piano/pad music.

To use a pre-recorded AI voice-over file instead:
1. Place your ~30-second narration audio file at `public/intro/narration.mp3` (or `public/intro/narration.wav`).
2. `IntroAudioController` automatically detects and plays `/intro/narration.mp3` (or `.wav`) when present.

