import React from 'react';
import { RailEngine } from '../simulation/railEngine';
import { RailScenario, TimeOfDay, ViewMode } from '../types/railway';
import { sound } from '../services/soundEffects';

interface PerimeterHUDProps {
  engine: RailEngine;
  activeScenario: RailScenario;
  viewMode: ViewMode;
  onSetViewMode: (mode: ViewMode) => void;
  timeOfDay: TimeOfDay;
  onCycleTimeOfDay: () => void;
  onOpenAcademy: () => void;
  onOpenScenarios: () => void;
  onTogglePause: () => void;
  onCycleSpeed: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export const PerimeterHUD: React.FC<PerimeterHUDProps> = ({
  engine,
  activeScenario,
  viewMode,
  onSetViewMode,
  timeOfDay,
  onCycleTimeOfDay,
  onOpenAcademy,
  onOpenScenarios,
  onTogglePause,
  onCycleSpeed,
  isMuted,
  onToggleMute,
}) => {
  const train = engine.state.trains[0];

  // Format sim time
  const totalSeconds = engine.state.simTimeSeconds;
  const hours = Math.floor(totalSeconds / 3600) % 24;
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  const pad = (n: number) => n.toString().padStart(2, '0');
  const timeStr = `${pad(hours)}:${pad(mins)}:${pad(secs)}`;

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-4 font-sans select-none">
      {/* Top Bar Perimeter */}
      <div className="flex items-start justify-between gap-4">
        {/* Top Left: Active Scenario & Objective Tracker */}
        <div className="pointer-events-auto max-w-sm bg-stone-900/90 text-stone-100 rounded-2xl p-4 border border-stone-700/60 shadow-xl">
          <div className="flex items-center justify-between gap-3 mb-2">
            <span className="font-mono text-[10px] text-emerald-400 uppercase tracking-wider font-semibold">
              Mission: {activeScenario.title}
            </span>
            <button
              onClick={onOpenScenarios}
              className="text-[11px] text-stone-400 hover:text-white underline decoration-stone-600 transition"
            >
              Switch
            </button>
          </div>

          <div className="space-y-1.5">
            {activeScenario.objectives.map((obj, i) => (
              <div
                key={obj.id}
                className="flex items-start gap-2 text-xs leading-snug"
              >
                <span
                  className={`mt-0.5 w-3.5 h-3.5 rounded flex items-center justify-center text-[10px] shrink-0 font-mono ${
                    obj.isComplete
                      ? 'bg-emerald-500 text-stone-950 font-bold'
                      : 'border border-stone-600 text-stone-400'
                  }`}
                >
                  {obj.isComplete ? '✓' : i + 1}
                </span>
                <span className={obj.isComplete ? 'line-through text-stone-500' : 'text-stone-200'}>
                  {obj.text}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Center: Simulation Clock & Transport Controls */}
        <div className="pointer-events-auto flex items-center gap-3 bg-stone-900/90 text-stone-100 px-4 py-2 rounded-2xl border border-stone-700/60 shadow-xl font-mono text-xs">
          {/* Pause / Resume */}
          <button
            onClick={onTogglePause}
            className="w-7 h-7 rounded-lg bg-stone-800 hover:bg-stone-700 flex items-center justify-center text-stone-200 transition"
            title="Pause/Resume (Space)"
          >
            {engine.state.isPaused ? '▶' : '⏸'}
          </button>

          {/* Time string */}
          <div className="tabular-nums font-semibold tracking-wide text-amber-300">
            {timeStr}
          </div>

          <div className="w-[1px] h-4 bg-stone-700" />

          {/* Speed Multiplier */}
          <button
            onClick={onCycleSpeed}
            className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 text-[11px] transition"
            title="Cycle Speed (1x / 2x / 5x)"
          >
            {engine.state.timeMultiplier}x
          </button>

          <div className="w-[1px] h-4 bg-stone-700" />

          {/* Day / Sunset / Night atmosphere cycle */}
          <button
            onClick={onCycleTimeOfDay}
            className="text-[11px] text-stone-300 hover:text-white px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 transition"
            title="Cycle Lighting (Day / Sunset / Night / Dawn)"
          >
            {timeOfDay}
          </button>
        </div>

        {/* Top Right: View Switcher, Academy & Audio */}
        <div className="pointer-events-auto flex items-center gap-2 bg-stone-900/90 p-1.5 rounded-2xl border border-stone-700/60 shadow-xl">
          {/* View Modes Tabs */}
          <div className="flex items-center gap-1 bg-stone-950/60 p-1 rounded-xl">
            <button
              onClick={() => {
                onSetViewMode('SCENIC_3D');
                sound.playRelayClick(true);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'SCENIC_3D'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              3D Scenic
            </button>
            <button
              onClick={() => {
                onSetViewMode('ATS_VIEW');
                sound.playRelayClick(true);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'ATS_VIEW'
                  ? 'bg-cyan-600 text-white shadow-sm'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              ATS View
            </button>
            <button
              onClick={() => {
                onSetViewMode('CABIN_3D');
                sound.playRelayClick(true);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'CABIN_3D'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              3D Cabin
            </button>
          </div>

          {/* Academy Button */}
          <button
            onClick={onOpenAcademy}
            className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 text-xs font-semibold transition"
          >
            🎓 Academy
          </button>

          {/* Audio Mute Toggle */}
          <button
            onClick={onToggleMute}
            className="w-8 h-8 rounded-xl bg-stone-800 hover:bg-stone-700 flex items-center justify-center text-xs text-stone-300 transition"
            title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {isMuted ? '🔇' : '🔊'}
          </button>
        </div>
      </div>

      {/* Bottom Status Ticker (World-Matched & Low Occlusion) */}
      <div className="flex items-end justify-between gap-4">
        {/* Train Quick Telemetry Pill */}
        {train && (
          <div className="pointer-events-auto bg-stone-900/85 text-stone-200 px-4 py-2 rounded-2xl border border-stone-700/50 shadow-xl font-mono text-xs flex items-center gap-4">
            <span className="font-bold text-emerald-400">{train.code}</span>
            <span className="text-stone-600">·</span>
            <span className="tabular-nums">
              <span className="text-stone-400">Speed: </span>
              <strong className="text-white">{Math.round(train.speedKmh)}</strong> km/h
            </span>
            <span className="text-stone-600">·</span>
            <span className="tabular-nums">
              <span className="text-stone-400">ATP Limit: </span>
              <strong className="text-amber-300">{train.atpEnforcedSpeedKmh}</strong> km/h
            </span>
            <span className="text-stone-600">·</span>
            <span className="text-stone-400 text-[11px] truncate max-w-xs">{train.statusMessage}</span>
          </div>
        )}

        {/* Control Hints */}
        <div className="pointer-events-none text-stone-400/90 bg-stone-900/60 backdrop-blur-sm px-3 py-1 rounded-xl text-[11px] font-mono hidden md:block">
          Click 3D Switches · 1 3D Scenic · 2 ATS View · 3 3D Cabin · Space Pause · M Mute
        </div>
      </div>
    </div>
  );
};
