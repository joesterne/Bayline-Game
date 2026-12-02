# Bayline: San Francisco

An open-world third-person 3D San Francisco life simulator built with **React**, **TypeScript**, **Three.js**, **Tailwind CSS**, and procedural **Web Audio**. Climb the engineering ladder by day, infiltrate tech campuses for proprietary trade secrets by night, move the BayMarket stock exchange, outrun SFPD tactical patrols, and grow a real estate and vehicle empire across San Francisco's waterfront and hills.

---

## Core Gameplay & Features

### 1. Open-World San Francisco (`src/game/sfMap.ts`, `src/game/models.ts`)
- **Seven Districts**: Explore the **Financial District**, **SoMa Tech Corridor**, **The Embarcadero**, **Mission District**, **Nob Hill**, **Pacific Heights**, and **Marina & Waterfront**—connected by multi-lane avenues (`Van Ness Ave`, `Montgomery St`, `Market Blvd`, `The Embarcadero`, `Bay St`, `California St`, `Mission St`, `Howard St`, `Brannan St`).
- **Landmarks & Terrain**: Features procedural SF hills rising toward Nob Hill and Pacific Heights, Bayfront seawalls, the Golden Gate Bridge silhouette, Transamerica Spire, Ferry Building, and four major tech campuses:
  - **AetherAI Tower** (`AETH`) — Financial District (Security Tier 3)
  - **Quantis Cloud HQ** (`QNTS`) — The Embarcadero (Security Tier 2)
  - **Helios Bio Labs** (`HLIO`) — SoMa Waterfront (Security Tier 2)
  - **Bayline Robotics** (`BAYX`) — SoMa Tech Corridor (Security Tier 1)
- **Procedural Traffic (`src/game/traffic.ts`)**: Autonomous vehicles cruise right-hand lanes on main roads, obey intersection turns and braking clearances, and react to slick road weather modifiers.

### 2. BayPhone Terminal (`src/components/BayPhoneModal.tsx`)
Open the **BayPhone** anytime (`Tab`) to manage every facet of life and business in San Francisco across seven live apps:
- **Daily Missions (`src/game/missions.ts`)**: Three randomized daily objectives per in-game day (`Courier` district deliveries, `Recon` campus scouting, `Corporate` work shifts, `Espionage` thefts, `Market` trades, and `Security` takedowns) with radar tracking, cash payouts, and **Street Reputation** tiers.
- **News Feed (`src/game/news.ts`)**: Live wire covering corporate espionage breaches, whistleblower leaks, black-market intel auctions, and major stock market swings. Headlines dynamically shift **NPC attitudes**, expand or relax **corporate guard vigilance**, and apply live surge or discount multipliers (`0.80x` – `1.40x`) across city stores.
- **Tech Careers (`src/game/economy.ts`)**: Join any of the four SF tech giants, work on-site (`E` at campus) or remote sprints, earn XP, and advance from *Junior Software Engineer* up to *VP of Engineering* (`4.5x` pay multiplier).
- **BayMarket Stocks**: Real-time sparkline quotes for `AETH`, `QNTS`, `HLIO`, `BAYX`, and `SFRE`. Buy dips triggered by leaking stolen corporate secrets or swing large positions to move citywide market sentiment.
- **Bay Realty**: Acquire SF properties (*Tenderloin Micro-Studio*, *Mission Valencia Loft*, *Marina Bayfront Townhouse*, *Pacific Heights Estate*) for passive per-minute rental income and safe-house healing + wanted heat clearance.
- **SF Motors**: Purchase and summon vehicles (*Bay Commuter EV*, *Bullitt 390 Fastback*, *Presidio Armored SUV*, *Embarcadero Apex GT*) directly to your street.
- **Armory & Supply**: Unlock tactical gear (*Arc Stun Taser*, *9mm Bayline Compact*, *SoMa Tactical Carbine*, *EMP Pulse Disruptor*) plus ammo and consumables (*Mission Cold Brew*, *Super Mission Burrito*, *Trauma Field Kit*, *Ballistic Kevlar Vest*).

### 3. Corporate Espionage, Wanted Level & SFPD Pursuit (`src/game/wanted.ts`)
- Infiltrate campuses to exfiltrate classified prototypes, zero-days, and training weights (`Fence` for fast black-market cash or `Leak` to crash the company's stock).
- Crimes escalate a **0–5 Star Wanted Level** (*SFPD Advisory* -> *Active Pursuit* -> *Tactical Response* -> *Citywide APB* -> *SFPD Lockdown*), dispatching patrolling officers, SWAT units, and flashing SFPD Interceptor cruisers.
- Evade line-of-sight or rest at an owned Safe House to clear heat; at **Wanted 3+**, a custom GLSL post-processing danger vignette (`src/game/postProcessing.ts`) pulses and intensifies as police close in.

### 4. Combat Physics & Hit-Marker Feedback (`src/game/combatPhysics.ts`)
- **Five Combat Loadouts (`1`–`5`)**: Silent melee (`Street Combat`), non-lethal shock (`Arc Stun Taser`), sidearm (`9mm Bayline Compact`), rapid rifle (`SoMa Tactical Carbine`), and heavy blast (`EMP Pulse Disruptor`).
- **Physical Impulse & Knockdowns**: Every melee strike and gunshot applies weapon- and mass-scaled directional knockback, ballistic launch arcs, wall deflection, and poise damage—staggering heavy guards or knocking targets off their feet before surviving NPCs recover.
- **HUD Hit-Marker (`src/components/GameHud.tsx`)**: Center aim pip flashes crisp dynamic hit-markers (`hit`, orange `KNOCKDOWN`, and red `KO`) synced with hitstop and impact audio.

### 5. Weather, Context-Aware NPC Dialogue, Minimap & Procedural Audio
- **Dynamic Weather (`src/game/weather.ts`)**: Cycle `Clear`, `Foggy` (coastal fog lowering guard detection range), and `Rainy` (storm streaks, slick vehicle handling, hurrying pedestrians with umbrellas) via `V` or the HUD button.
- **Context-Aware NPC Dialogue (`src/game/dialogue.ts`)**: Press `T` near civilians or listen in during pursuits for lines driven by district, weather, Wanted Level, and the latest News Feed mood.
- **Interactive Bird's-Eye Minimap (`src/components/Minimap.tsx`, `src/game/minimap.ts`)**: Live canvas radar showing SF streets, Bay shoreline, POIs with distances, nearby guards/police/vehicles/missions, plus **Heading-Up / North-Up** (`HDG`/`NTH`) and **Zoom** (`+`/`−`) toggles.
- **100% Procedural Web Audio (`src/game/audio.ts`)**: Zero external audio assets—synthesizes weapon fire, hit impacts, dynamic weather ambience (city breeze, modulating fog wind gusts + distant bay foghorns, rainfall + rolling thunder), and LFO-modulated police sirens that ramp up and fade with pursuit intensity.

---

## Controls

| Action | Key / Input |
| :--- | :--- |
| Move / Drive | `W` `A` `S` `D` or Arrow Keys |
| Sprint | Hold `Shift` |
| Jump / Vehicle Handbrake | `Space` |
| Attack / Fire Weapon | `Left Click` or `J` |
| Switch Weapon | `1` – `5` (or HUD weapon bar) |
| Orbit Camera | Hold `Right Click` + Drag, or `Q` / `C` |
| Enter / Exit Vehicle | `F` |
| Campus Portal / Safe House Rest | `E` |
| Talk to Nearby NPC | `T` |
| Open Inventory & Stolen Secrets | `I` |
| Open BayPhone Terminal | `Tab` |
| Cycle Weather (`Clear` / `Foggy` / `Rainy`) | `V` |
| Mute / Unmute Audio | `M` |
| Pause / Resume | `Esc` or `P` |

---

## Tech Stack

- **UI & State**: React 19, TypeScript, Tailwind CSS v4
- **3D Engine & Shaders**: Three.js (`WebGLRenderer`, `EffectComposer`, `RenderPass`, custom GLSL `ShaderPass`, `OutputPass`), procedural Canvas textures (`src/game/textures.ts`)
- **Audio**: Native Web Audio API (`src/game/audio.ts`)
- **Build & Tooling**: Vite 8, `tsx`, Node built-in test runner (`node:test`)

---

## Getting Started

### Prerequisites
- Node.js 20+ and `npm`

### Installation & Development
```bash
# Install dependencies
npm install

# Start the development server on http://localhost:3000
npm run dev
```

Tip: Append `?autostart=1` (e.g. `http://localhost:3000/?autostart=1`) to skip the title screen and drop straight into Market Blvd.

### Build, Type-Check & Tests
```bash
# Type-check with TypeScript
npm run lint

# Build production bundle into dist/
npm run build

# Preview the production build
npm run preview

# Run all pure-logic unit tests (node:test via tsx)
npx tsx --test src/game/*.test.ts
```

---

## Project Structure

```text
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── App.tsx                       # Top-level game phase, overlay & economy wiring
    ├── main.tsx                      # React entry point
    ├── index.css                     # Tailwind CSS imports & HUD utility styles
    ├── components/
    │   ├── BayPhoneModal.tsx         # 7-tab smartphone terminal (Missions, News, Careers, Stocks, Realty, Motors, Armory)
    │   ├── CampusModal.tsx           # On-site tech shift & corporate espionage breach modal
    │   ├── GameHud.tsx               # Vitals, cash, weapon bar, dialogue banner, reticle & hit-marker
    │   ├── InventoryModal.tsx        # Bag, consumables, weapons & fence/leak stolen secrets
    │   ├── Minimap.tsx               # Bird's-eye district canvas minimap with HDG/NTH & zoom controls
    │   ├── StatusModals.tsx          # Pause & Game Over overlays
    │   ├── TitleScreen.tsx           # Asymmetric SF Bayfront title screen
    │   └── WantedLevelIndicator.tsx  # Dynamic 0–5 star SFPD pursuit HUD indicator
    └── game/
        ├── SanFranciscoEngine.ts     # Core Three.js loop, AI, vehicles, combat & rendering
        ├── audio.ts                  # Procedural Web Audio FX, sirens & weather ambience
        ├── combatPhysics.ts          # Knockback impulses, ballistic arcs, poise & recovery
        ├── dialogue.ts               # District, weather, wanted & news-reactive NPC dialogue
        ├── economy.ts                # Cash, careers, stocks, realty, vehicles & store pricing
        ├── minimap.ts                # Minimap projection, POI lookup & compass helpers
        ├── missions.ts               # Randomized daily objectives & reputation tiers
        ├── models.ts                 # Procedural articulated 3D rigs, vehicles & SF buildings
        ├── news.ts                   # Breaking news feed generator & citywide impact model
        ├── postProcessing.ts         # Wanted 3+ danger vignette & flicker post-processing
        ├── sfMap.ts                  # San Francisco terrain heightmap, districts, roads & buildings
        ├── textures.ts               # Procedural canvas textures (asphalt, facades, shadows)
        ├── traffic.ts                # Main-road lane routing & autonomous traffic fleet
        ├── types.ts                  # Shared TypeScript interfaces
        ├── wanted.ts                 # Wanted level heat math, dispatch tiers & siren/FX curves
        ├── weather.ts                # Weather transitions, lighting/gameplay modifiers & audio events
        └── *.test.ts                 # Deterministic node:test unit suites for pure game systems
```
