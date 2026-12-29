import React, { useEffect } from 'react';
import { sound } from '../services/soundEffects';

interface TitleScreenProps {
  onStartGame: () => void;
  onOpenAcademy: () => void;
  onOpenScenarios: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartGame,
  onOpenAcademy,
  onOpenScenarios,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        sound.playTrainWhistle();
        onStartGame();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStartGame]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-stone-950 flex flex-col justify-between p-8 md:p-12 select-none font-sans">
      {/* Background Hero Image with Measured Contrast Scrim */}
      <div className="absolute inset-0 pointer-events-none">
        <img
          src="/src/assets/images/hero_cozy_rail_1792769080651.jpg"
          alt="Cozy Railway Valley"
          className="w-full h-full object-cover object-center scale-105 animate-pulse duration-[8000ms]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/60 to-stone-950/30" />
      </div>

      {/* Top Brand Tagline */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-mono tracking-wider text-emerald-400 uppercase">
          <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
          <span>Computer-Based Interlocking · ATC · ATS Supervision</span>
        </div>

        <button
          onClick={onOpenAcademy}
          className="text-xs font-mono text-stone-300 hover:text-white bg-stone-900/80 hover:bg-stone-800 px-3.5 py-1.5 rounded-xl border border-stone-700/60 transition shadow-lg"
        >
          🎓 New Joiner Curriculum
        </button>
      </div>

      {/* Center Hero Lockup over 30-40% Negative Space */}
      <div className="relative z-10 max-w-2xl my-auto space-y-6">
        {/* Bespoke inline SVG Title Lockup */}
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 p-0.5 shadow-2xl flex items-center justify-center">
            <svg viewBox="0 0 48 48" className="w-10 h-10 text-white fill-current">
              {/* Locomotive Icon */}
              <path d="M8 32h32v4H8zM12 14h18v14H12zM34 20h4v8h-4zM10 36a4 4 0 1 1 8 0 4 4 0 0 1-8 0zm20 0a4 4 0 1 1 8 0 4 4 0 0 1-8 0zM16 10h6v4h-6z" />
            </svg>
          </div>
          <div>
            <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white drop-shadow-md">
              SignalCraft
            </h1>
            <p className="text-sm font-medium text-emerald-300/90 tracking-wide">
              Cozy Rail Simulator & Engineering Academy
            </p>
          </div>
        </div>

        <p className="text-sm md:text-base text-stone-200/90 leading-relaxed max-w-xl font-normal drop-shadow">
          Step into the train dispatcher’s chair. Align point machines, clear interlocking routes,
          supervise continuous ATP braking curves, and guide passenger trains through picturesque valleys.
        </p>

        {/* Primary Action Buttons */}
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <button
            onClick={() => {
              sound.playTrainWhistle();
              onStartGame();
            }}
            className="px-7 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-sm tracking-wide transition shadow-xl shadow-emerald-950/60 active:scale-95 flex items-center gap-2"
          >
            <span>Start Simulation</span>
            <span className="font-mono text-xs opacity-75 font-normal">(Space / Enter)</span>
          </button>

          <button
            onClick={onOpenAcademy}
            className="px-5 py-3.5 rounded-2xl bg-stone-900/80 hover:bg-stone-800 text-stone-200 border border-stone-700/80 font-semibold text-sm transition shadow-lg active:scale-95"
          >
            Railway Academy (6 Modules)
          </button>

          <button
            onClick={onOpenScenarios}
            className="px-5 py-3.5 rounded-2xl bg-stone-900/80 hover:bg-stone-800 text-stone-200 border border-stone-700/80 font-semibold text-sm transition shadow-lg active:scale-95"
          >
            Guided Scenarios
          </button>
        </div>
      </div>

      {/* Flat Control Hint Line */}
      <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pt-6 border-t border-stone-800/80 text-xs font-mono text-stone-400">
        <div>
          Click 3D Switches & Signals · 1 3D Scenic · 2 ATS View · 3 3D Cabin · Space Pause · M Mute
        </div>
        <div className="text-stone-500 text-[11px]">
          Compliant with Fail-Safe Signaling & ETCS Level 2 Standards
        </div>
      </div>
    </div>
  );
};
