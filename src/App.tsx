/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { TitleScreen } from './components/TitleScreen';
import { ScenicView3D } from './components/ScenicView3D';
import { ATSView } from './components/ATSView';
import { TrainCabin3D } from './components/TrainCabin3D';
import { PerimeterHUD } from './components/PerimeterHUD';
import { AcademyModal } from './components/AcademyModal';
import { ScenarioDrawer } from './components/ScenarioDrawer';
import { RailEngine } from './simulation/railEngine';
import { SCENARIOS, createValleyNetwork } from './simulation/networkData';
import { RailScenario, TimeOfDay, ViewMode } from './types/railway';
import { sound } from './services/soundEffects';

type GameState = 'TITLE' | 'PLAYING';

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE');
  const [viewMode, setViewMode] = useState<ViewMode>('SCENIC_3D');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('DAY');
  const [isAcademyOpen, setIsAcademyOpen] = useState<boolean>(false);
  const [isScenariosOpen, setIsScenariosOpen] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isVictoryModalOpen, setIsVictoryModalOpen] = useState<boolean>(false);

  // Active Scenario tracking
  const [activeScenario, setActiveScenario] = useState<RailScenario>(SCENARIOS[0]);
  
  // Single instance of the rail simulation engine
  const engineRef = useRef<RailEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new RailEngine(createValleyNetwork());
  }
  const engine = engineRef.current;

  // React state tick for UI telemetry sync (isolated from 60fps canvas)
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      // Periodic check for scenario objective completion
      checkScenarioObjectives();
      setTick((t) => t + 1);
    }, 250);
    return () => clearInterval(interval);
  }, [activeScenario]);

  // Objective verification against live simulation state
  const checkScenarioObjectives = () => {
    if (!engine || isVictoryModalOpen) return;

    let anyUpdated = false;
    const train = engine.state.trains[0];
    const sw101 = engine.state.switches.find((s) => s.id === 'SW-101');
    const sw102 = engine.state.switches.find((s) => s.id === 'SW-102');
    const sig01 = engine.state.signals.find((s) => s.id === 'SIG-01');
    const sig03 = engine.state.signals.find((s) => s.id === 'SIG-03');

    if (activeScenario.id === 'SCENARIO-01') {
      // Obj 1: SW-101 Normal
      if (!activeScenario.objectives[0].isComplete && sw101?.state === 'NORMAL') {
        activeScenario.objectives[0].isComplete = true;
        anyUpdated = true;
      }
      // Obj 2: Clear S1
      if (!activeScenario.objectives[1].isComplete && (sig01?.aspect === 'GREEN' || sig01?.aspect === 'YELLOW')) {
        activeScenario.objectives[1].isComplete = true;
        anyUpdated = true;
      }
      // Obj 3: Depart Meadowdale
      if (!activeScenario.objectives[2].isComplete && train && train.speedKmh > 12) {
        activeScenario.objectives[2].isComplete = true;
        anyUpdated = true;
      }
      // Obj 4: Berth safely at Riverdale Platform
      if (
        !activeScenario.objectives[3].isComplete &&
        train &&
        train.currentBlockId === 'BLK-06' &&
        train.speedKmh <= 2
      ) {
        activeScenario.objectives[3].isComplete = true;
        anyUpdated = true;
      }
    } else if (activeScenario.id === 'SCENARIO-02') {
      // Obj 1: Switch SW-101 to REVERSE
      if (!activeScenario.objectives[0].isComplete && sw101?.state === 'REVERSE') {
        activeScenario.objectives[0].isComplete = true;
        anyUpdated = true;
      }
      // Obj 2: Hold Siding exit signal S3 at RED
      if (!activeScenario.objectives[1].isComplete && sig03?.aspect === 'RED') {
        activeScenario.objectives[1].isComplete = true;
        anyUpdated = true;
      }
      // Obj 3: Clear Main line block
      if (!activeScenario.objectives[2].isComplete && train && train.currentBlockId === 'BLK-04S') {
        activeScenario.objectives[2].isComplete = true;
        anyUpdated = true;
      }
      // Obj 4: Align SW-102 & clear S3
      if (!activeScenario.objectives[3].isComplete && sig03?.aspect === 'GREEN') {
        activeScenario.objectives[3].isComplete = true;
        anyUpdated = true;
      }
    } else if (activeScenario.id === 'SCENARIO-03') {
      // Cab view visited
      if (!activeScenario.objectives[0].isComplete && viewMode === 'CABIN_3D') {
        activeScenario.objectives[0].isComplete = true;
        anyUpdated = true;
      }
      // Attempt manual acceleration
      if (!activeScenario.objectives[1].isComplete && train && train.atoMode === 'MANUAL' && train.speedKmh > 20) {
        activeScenario.objectives[1].isComplete = true;
        anyUpdated = true;
      }
      // Witness ATP emergency intervention
      if (!activeScenario.objectives[2].isComplete && train && train.atpIntervention) {
        activeScenario.objectives[2].isComplete = true;
        anyUpdated = true;
      }
      // Acknowledge & clear
      if (activeScenario.objectives[2].isComplete && !activeScenario.objectives[3].isComplete && !train?.atpIntervention) {
        activeScenario.objectives[3].isComplete = true;
        anyUpdated = true;
      }
    } else if (activeScenario.id === 'SCENARIO-04') {
      if (!activeScenario.objectives[0].isComplete && viewMode === 'ATS_VIEW') {
        activeScenario.objectives[0].isComplete = true;
        anyUpdated = true;
      }
      if (!activeScenario.objectives[1].isComplete && engine.state.arsEnabled) {
        activeScenario.objectives[1].isComplete = true;
        anyUpdated = true;
      }
      if (!activeScenario.objectives[2].isComplete && train && train.speedKmh > 25) {
        activeScenario.objectives[2].isComplete = true;
        anyUpdated = true;
      }
      if (!activeScenario.objectives[3].isComplete && engine.state.passengersServed >= 30) {
        activeScenario.objectives[3].isComplete = true;
        anyUpdated = true;
      }
    }

    if (anyUpdated) {
      sound.playRelayClick(true);
      // Check if all objectives complete!
      const allDone = activeScenario.objectives.every((o) => o.isComplete);
      if (allDone) {
        sound.playVictoryFanfare();
        setIsVictoryModalOpen(true);
      }
    }
  };

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;

      if (e.code === 'Digit1') {
        setViewMode('SCENIC_3D');
      } else if (e.code === 'Digit2') {
        setViewMode('ATS_VIEW');
      } else if (e.code === 'Digit3') {
        setViewMode('CABIN_3D');
      } else if (e.code === 'Space') {
        if (gameState === 'PLAYING') {
          engine.state.isPaused = !engine.state.isPaused;
          setTick((t) => t + 1);
        }
      } else if (e.key === 'm' || e.key === 'M') {
        const nextMuted = sound.toggleMute();
        setIsMuted(nextMuted);
      } else if (e.key === 'r' || e.key === 'R') {
        restartCurrentScenario();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, engine]);

  const restartCurrentScenario = () => {
    // Re-initialize network
    const fresh = createValleyNetwork();
    engine.state.blocks = fresh.blocks;
    engine.state.switches = fresh.switches;
    engine.state.signals = fresh.signals;
    engine.state.stations = fresh.stations;
    engine.state.trains = fresh.trains;
    engine.state.activeRoutes = [];
    engine.recalculateSignals();

    // Reset objectives
    activeScenario.objectives.forEach((o) => (o.isComplete = false));
    setIsVictoryModalOpen(false);
    engine.addLog(`Scenario "${activeScenario.title}" reset to starting conditions.`, 'info');
    sound.playTrainWhistle();
    setTick((t) => t + 1);
  };

  const handleSelectScenario = (sc: RailScenario) => {
    setActiveScenario(sc);
    restartCurrentScenario();
  };

  const handleCycleTimeOfDay = () => {
    const order: TimeOfDay[] = ['DAY', 'SUNSET', 'NIGHT', 'DAWN'];
    const idx = order.indexOf(timeOfDay);
    setTimeOfDay(order[(idx + 1) % order.length]);
  };

  const handleCycleSpeed = () => {
    const speeds = [1, 2, 5];
    const current = engine.state.timeMultiplier;
    const next = speeds[(speeds.indexOf(current) + 1) % speeds.length];
    engine.state.timeMultiplier = next;
    setTick((t) => t + 1);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-stone-950 font-sans text-stone-100">
      {/* 1. Title Screen State */}
      {gameState === 'TITLE' && (
        <TitleScreen
          onStartGame={() => {
            setGameState('PLAYING');
            sound.playBellChime();
          }}
          onOpenAcademy={() => setIsAcademyOpen(true)}
          onOpenScenarios={() => setIsScenariosOpen(true)}
        />
      )}

      {/* 2. Active Simulation State */}
      {gameState === 'PLAYING' && (
        <div className="relative w-full h-full">
          {/* Main View Area */}
          <div className="w-full h-full">
            {viewMode === 'SCENIC_3D' && (
              <ScenicView3D
                engine={engine}
                timeOfDay={timeOfDay}
                onSelectTrain={() => setViewMode('CABIN_3D')}
                onSelectSwitch={() => setTick((t) => t + 1)}
                onSelectSignal={() => setTick((t) => t + 1)}
              />
            )}

            {viewMode === 'ATS_VIEW' && (
              <ATSView
                engine={engine}
                onRefresh={() => setTick((t) => t + 1)}
              />
            )}

            {viewMode === 'CABIN_3D' && (
              <TrainCabin3D
                engine={engine}
                onRefresh={() => setTick((t) => t + 1)}
              />
            )}
          </div>

          {/* Low-Occlusion Perimeter HUD Overlay */}
          <PerimeterHUD
            engine={engine}
            activeScenario={activeScenario}
            viewMode={viewMode}
            onSetViewMode={setViewMode}
            timeOfDay={timeOfDay}
            onCycleTimeOfDay={handleCycleTimeOfDay}
            onOpenAcademy={() => setIsAcademyOpen(true)}
            onOpenScenarios={() => setIsScenariosOpen(true)}
            onTogglePause={() => {
              engine.state.isPaused = !engine.state.isPaused;
              setTick((t) => t + 1);
            }}
            onCycleSpeed={handleCycleSpeed}
            isMuted={isMuted}
            onToggleMute={() => {
              const nextMuted = sound.toggleMute();
              setIsMuted(nextMuted);
            }}
          />
        </div>
      )}

      {/* 3. Victory / Mission Complete Modal */}
      {isVictoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-[#0e1726] border border-emerald-500/60 rounded-3xl p-8 shadow-2xl text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-400 text-emerald-400 mx-auto flex items-center justify-center text-3xl font-bold">
              ✓
            </div>

            <div className="space-y-2">
              <span className="font-mono text-xs text-emerald-400 uppercase tracking-widest font-semibold">
                Mission Accomplished · Interlocking Verified
              </span>
              <h2 className="text-2xl font-bold text-white font-sans">
                {activeScenario.title}
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed max-w-md mx-auto">
                {activeScenario.explanation.paragraphs[0]}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-800/60 text-left space-y-2">
              <div className="text-[11px] font-mono text-emerald-300 font-bold uppercase">
                {activeScenario.explanation.title}
              </div>
              <p className="text-xs text-emerald-100/80 leading-relaxed font-sans">
                {activeScenario.explanation.paragraphs[1]}
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={restartCurrentScenario}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-semibold transition"
              >
                Replay Mission
              </button>
              <button
                onClick={() => {
                  setIsVictoryModalOpen(false);
                  setIsScenariosOpen(true);
                }}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-lg shadow-emerald-950/50"
              >
                Next Scenario →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Interactive Academy Modal */}
      <AcademyModal
        isOpen={isAcademyOpen}
        onClose={() => setIsAcademyOpen(false)}
        onJumpToScenario={(scId) => {
          const sc = SCENARIOS.find((s) => s.id === scId);
          if (sc) {
            handleSelectScenario(sc);
            setGameState('PLAYING');
          }
        }}
      />

      {/* 5. Guided Scenarios Drawer */}
      <ScenarioDrawer
        isOpen={isScenariosOpen}
        onClose={() => setIsScenariosOpen(false)}
        currentScenarioId={activeScenario.id}
        onSelectScenario={(sc) => {
          handleSelectScenario(sc);
          setGameState('PLAYING');
        }}
      />
    </div>
  );
}
