# SignalCraft — Cozy Rail Simulator & Engineering Academy

**SignalCraft** is an interactive 3D railway operations and engineering simulator built to make complex rail systems—**Computer-Based Interlocking (CBI)**, **Automatic Train Protection (ATP)**, **Automatic Train Operation (ATO)**, and **Automatic Train Supervision (ATS)**—easy and fun to explore for new joiners, students, and curious minds alike.

Originally created as a visual, hands-on way to explain real-world railway signalling to a curious child, SignalCraft lets anyone throw switches, lock safe routes, supervise passenger displays, and drive a train from a 3D cockpit.

---

## Features

### 1. 3D Scenic Valley View (`1`)
- Built with **Three.js** with dynamic time-of-day lighting (`DAY`, `SUNSET`, `NIGHT`, `DAWN`).
- **Deck Viaduct Bridges**: Stone masonry abutments, river piers with cutwaters, steel plate girders underneath the deck, derailment check rails, and low open safety railings so tracks and wheelsets remain clearly visible.
- **High-Contrast Dark Trackwork**: Weathered gunmetal steel rails, dark charcoal ballast, and creosote-treated timber sleepers across both the main line and the passing siding loop (`BLK-04S`).
- **Animated Train Consist**: Rotating spoked driving wheels and reciprocating side rods synchronized to train speed, plus billowing steam particles.
- **Interactive Field Equipment**: Click directly on 3D signals (`SIG-01`–`SIG-04`, `SIG-11R`) and point machines (`SW-101`, `SW-102`) or their camera-facing status labels to toggle aspects and throw switches.
- **Camera Presets**: `Free Orbit`, `Chase Cam`, `Cab Pull`, and `Station`.

### 2. Automatic Train Supervision (ATS) View (`2`)
- Dispatcher-style control console overlooking the **Valley Line** schematic.
- **Fail-Safe Interlocking**: Lock routes (`R1-MAIN`, `R2-SIDING`), toggle **Automatic Route Setting (ARS)**, observe live block occupancy, and trigger emergency all-stop.
- **Passenger Display System**: Live station departure/status information synced with train position and dwell state.
- **Event & Interlocking Log**: Real-time log of relay clicks, route locks, switch throws, ATP warnings, and station dwell events.

### 3. Interactive 3D Driver's Cabin (`3`)
- Realistic wrap-around driver desk featuring:
  - **Physical Rotary Mode Selector Knob**: Click directly on the 3D knob (or press `M` inside the cabin / use the desk dock) to switch between **`MANUAL`**, **`ASSISTED`**, and **`FULL_AUTO`**.
  - **Physical Dual-Lever Unit**: Contoured emerald **Motoring (Traction)** lever (`N`, `P1`–`P4`) and red **Air Brake** lever (`REL`, `B1`–`B3`, `EMG`) with mechanical trigger latch and notched quadrant plates.
  - **Emergency Brake Mushroom Plunger** and **Overhead Horn Pull**.
  - **Live ETCS-Style DMI Screen**: Speedometer arc, ATP ceiling speed hook, target distance, current notch, and mode indicator rendered dynamically onto a 3D canvas texture.
  - **Secondary Diagnostics & Telemetry Screen**: Main reservoir / brake pipe pressures, tractive effort, current block, and passenger count.
  - **Analog Dial Gauges**, moving windshield wiper, cab lighting toggle, and scrolling trackside scenery outside the windshield.

### 4. Railway Academy & Guided Scenarios
- **6 Interactive Academy Modules**:
  1. `MOD-01` — Track Circuits & Fail-Safe Signaling
  2. `MOD-02` — Switch Points & Point Machines
  3. `MOD-03` — Computer-Based Interlocking (CBI)
  4. `MOD-04` — Automatic Train Protection (ATP)
  5. `MOD-05` — Automatic Train Operation (ATO)
  6. `MOD-06` — Centralized Traffic Supervision (ATS / CTC)
- **4 Guided Learning Scenarios**:
  1. `SCENARIO-01` — First Departure: Interlocking Basics
  2. `SCENARIO-02` — The Mountain Passing Loop: Single-Track Safety
  3. `SCENARIO-03` — ATP Braking Curve & Emergency Intervention
  4. `SCENARIO-04` — ATS Supervision & Headway Management

### 5. Procedural Web Audio
All sound effects are synthesized procedurally via the **Web Audio API** in `src/services/soundEffects.ts`—no external audio asset files required:
- Train whistle & station bell chimes
- Switch point motor & steel lock clack
- Fail-safe relay click
- Rotary knob click, lever notch detent, and pneumatic air brake hiss
- ATP warning alarm, wheel chuffs, and scenario completion fanfare

---

## Valley Line Topology

| Element | IDs | Details |
| :--- | :--- | :--- |
| **Track Blocks** | `BLK-01`, `BLK-02`, `BLK-03`, `BLK-04M`, `BLK-04S`, `BLK-05`, `BLK-06`, `BLK-07` | Single-line corridor with main line (`BLK-04M`, 80 km/h) and passing siding (`BLK-04S`, 35 km/h) |
| **Switch Points** | `SW-101` (Meadow Diverge), `SW-102` (Siding Merge) | Electrically interlocked between `NORMAL` (main) and `REVERSE` (siding) |
| **Signals** | `SIG-01` (S1), `SIG-02` (S2, auto), `SIG-03` (S3), `SIG-04` (S4), `SIG-11R` (opposing) | 3-aspect color-light signals (`RED`, `YELLOW`, `GREEN`) |
| **Stations** | `STN-01` (Meadowdale), `STN-02` (Riverdale) | Platforms with passenger boarding and automated dwell cycle |
| **Default Train** | `TR-101` (`VALLEY-101` · *Meadow Express*) | Max design speed 80 km/h, starts at Meadowdale Platform 1 |

---

## Controls & Shortcuts

### Global Shortcuts
| Key | Action |
| :--- | :--- |
| `1` | Switch to **3D Scenic Valley View** |
| `2` | Switch to **ATS Control Room View** |
| `3` | Switch to **3D Driver Cabin View** |
| `Space` | Start simulation (from Title Screen) / Pause or Resume |
| `M` | Toggle audio mute (global) / Cycle ATO mode (in 3D Cabin) |
| `R` | Reset current scenario |

> **Note:** On the `3D Driver Cabin View`, pressing `M` cycles the **ATO/ATP Mode Knob** in addition to triggering the global mute listener in `App.tsx`. If you'd like to contribute, separating those shortcuts is a great starter PR!

### 3D Scenic View Mouse Controls
- **Left-drag**: Orbit camera
- **Right-drag**: Pan camera target
- **Scroll wheel**: Zoom in / out
- **Click train**: Sound whistle and jump into 3D Cabin
- **Click signal / point machine (or label)**: Toggle signal or throw switch

### 3D Driver Cabin Controls
| Key / Interaction | Action |
| :--- | :--- |
| `W` / `ArrowUp` | Increase motoring (throttle) notch (`N` → `P4`) |
| `S` / `ArrowDown` | Decrease motoring (throttle) notch |
| `X` | Step air brake up (`REL` → `B1` → `B2` → `B3`) |
| `Z` | Release air brake one notch |
| `M` | Cycle mode selector knob (`MANUAL` → `ASSISTED` → `FULL_AUTO`) |
| `H` | Sound train horn |
| `B` | Ring bell chime |
| **Mouse drag** | Look around the cabin |
| **Click 3D controls** | Directly interact with the rotary mode knob, motoring lever, brake lever, emergency brake plunger, and horn |

---

## Tech Stack

- **UI & Framework**: React 19, TypeScript, Vite 8
- **3D Rendering**: Three.js (`RoomEnvironment`, PBR materials, raycasting, dynamic `CanvasTexture` displays)
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`)
- **Icons & Motion**: `lucide-react`, `motion`
- **Audio**: Native Web Audio API (procedural synthesis)

---

## Project Structure

```text
.
├── index.html                        # App entry HTML and metadata
├── metadata.json                     # AI Studio app metadata
├── package.json                      # Scripts and dependencies
├── tsconfig.json                     # TypeScript configuration
├── vite.config.ts                    # Vite configuration
├── .env.example                      # Optional environment variable template
└── src/
    ├── main.tsx                      # React root mount
    ├── App.tsx                       # Top-level state, view switching, shortcuts, scenario checks
    ├── index.css                     # Global Tailwind v4 import
    ├── assets/images/                # Hero imagery for title screen
    ├── types/
    │   └── railway.ts                # Core domain types (Signal, SwitchPoint, TrackBlock, Train, etc.)
    ├── simulation/
    │   ├── networkData.ts            # Valley Line topology, 4 scenarios, and 6 academy modules
    │   └── railEngine.ts             # Headless simulation engine (CBI, ATP, ATO, ARS, physics)
    ├── services/
    │   └── soundEffects.ts           # Procedural Web Audio synthesizer
    └── components/
        ├── TitleScreen.tsx           # Landing screen with hero lockup and quick navigation
        ├── ScenicView3D.tsx          # Interactive 3D valley, deck viaduct bridges, tracks, train & labels
        ├── TrainCabin3D.tsx          # Interactive 3D driver cab, rotary knob, levers & DMI displays
        ├── ATSView.tsx               # Automatic Train Supervision desk & interlocking panel
        ├── PassengerDisplaySystem.tsx# Live station passenger information display board
        ├── PerimeterHUD.tsx          # Low-occlusion HUD overlay (view tabs, speed, clock, objectives)
        ├── AcademyModal.tsx          # Interactive 6-module Railway Academy modal
        ├── ScenarioDrawer.tsx        # Guided scenario selector drawer
        ├── CTCSupervisionBoard.tsx   # Legacy/alternate CTC board component
        ├── DriverCabHUD.tsx          # Legacy/alternate cab HUD component
        └── ScenicCanvas.tsx          # Legacy/alternate 2D scenic canvas component
```

---

## Getting Started (Local Development)

### Prerequisites
- **Node.js** `>= 20` (LTS recommended)
- **npm** (or **Bun**, as a `bun.lock` is included)

### Setup

```bash
# 1. Clone the repository
git clone <your-repo-url>
cd <your-repo-folder>

# 2. Install dependencies
npm install

# 3. (Optional) Copy environment template
cp .env.example .env

# 4. Start the development server (runs on http://localhost:3000)
npm run dev
```

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server on port `3000` (`--host=0.0.0.0`) |
| `npm run build` | Production bundle output to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |
| `npm run clean` | Remove `dist/` and `server.js` |

### Environment Variables
The core simulator runs 100% client-side with zero API keys required. If you extend the project with server-side AI features, see `.env.example` for `GEMINI_API_KEY` and `APP_URL`. **Never commit real secrets or `.env` files.**

---

## How to Collaborate & Contribute

Contributions from railway enthusiasts, engineers, educators, designers, and developers are warmly welcome!

### Workflow
1. **Fork** this repository and create a feature branch:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. **Make your changes** following the codebase conventions:
   - Keep simulation logic inside `src/simulation/railEngine.ts` (decoupled from React render loops).
   - Keep Three.js assets and audio procedural where possible to avoid broken external URLs.
   - Use TypeScript types from `src/types/railway.ts`.
3. **Verify your build & types** before opening a PR:
   ```bash
   npm run lint
   npm run build
   ```
4. **Open a Pull Request** describing:
   - What railway concept, visual, or UX improvement you added.
   - Screenshots or a short screen recording for 3D/UI changes.
   - Any new keyboard shortcuts or scenario changes.

### Suggested Areas for Collaboration
- **Multi-Train Traffic & Headway**: Spawn an opposing train (`TR-102`) to showcase passing-loop meets and flank protection live.
- **More Scenarios & Academy Modules**: Add level crossings, switch detection failures (already modeled via `hasFailure` in `SwitchPoint`), or temporary speed restrictions (TSRs).
- **Keyboard Shortcut Separation**: Decouple the global `M` mute key from the cabin `M` mode-selector shortcut (e.g., move mute to `U` or `Shift+M`).
- **3D Visual Polish**: Add overhead catenary wires in the scenic valley, animated crossing gates, platform passengers, or tunnel portals.
- **Accessibility & Touch Support**: Improve touch gestures for tablets so younger learners can orbit and operate cabin levers on touchscreens.
- **Cleanup of Unused Legacy Components**: Review and consolidate or document `CTCSupervisionBoard.tsx`, `DriverCabHUD.tsx`, and `ScenicCanvas.tsx`.
- **Unit Tests for `RailEngine`**: Add Vitest tests covering interlocking locks, SPAD trips, ATP ceilings, and ARS route setting.

---

## Known Notes & Troubleshooting

- **Software WebGL Fallback**: Both 3D views detect software WebGL renderers (e.g., SwiftShader/llvmpipe) and automatically dial back shadows and pixel ratio to stay responsive.
- **Audio Not Playing**: Browsers block Web Audio until the first user gesture—click anywhere or press `Space` to start the simulation and unlock audio.
- **Do Not Commit Secrets**: `.gitignore` already excludes `.env*` while keeping `.env.example`.

---

## License

Source files use the `SPDX-License-Identifier: Apache-2.0` header. Please add a full `LICENSE` file in the repository root if you wish to formally publish under Apache 2.0 (or your chosen open-source license).

---

*Built with curiosity, railway engineering principles, and AI collaboration—for the next generation of builders asking "How does that work?"*
