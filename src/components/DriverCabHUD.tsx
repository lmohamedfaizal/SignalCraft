import React from 'react';
import { RailEngine } from '../simulation/railEngine';
import { ATOMode } from '../types/railway';
import { sound } from '../services/soundEffects';

interface DriverCabHUDProps {
  engine: RailEngine;
  onRefresh: () => void;
}

export const DriverCabHUD: React.FC<DriverCabHUDProps> = ({ engine, onRefresh }) => {
  const train = engine.state.trains[0];

  if (!train) {
    return (
      <div className="w-full h-full bg-[#0a0e17] flex items-center justify-center text-slate-500 font-mono">
        No train currently linked to cab telemetry.
      </div>
    );
  }

  const speed = Math.round(train.speedKmh);
  const atpLimit = train.atpEnforcedSpeedKmh;
  const isOverspeed = speed > atpLimit;
  const distance = train.atpTargetDistanceMeters;

  const handleModeChange = (mode: ATOMode) => {
    engine.setATOMode(mode);
    onRefresh();
  };

  const handleThrottleChange = (val: number) => {
    engine.setTrainThrottle(val);
    onRefresh();
  };

  const handleWhistle = () => {
    sound.playTrainWhistle();
  };

  const handleBell = () => {
    sound.playBellChime();
  };

  const handleEmergencyBrake = () => {
    train.atpIntervention = true;
    train.speedKmh = 0;
    sound.playAtpWarning();
    engine.addLog(`CAB: Emergency brake plunger pulled on train ${train.code}!`, 'alert');
    onRefresh();
  };

  const handleResetBrake = () => {
    train.atpIntervention = false;
    train.speedKmh = 0;
    engine.addLog(`CAB: Emergency brake reset acknowledged on ${train.code}.`, 'info');
    onRefresh();
  };

  // Speedometer angle (-120deg to +120deg)
  const maxDialSpeed = 100;
  const speedRatio = Math.min(1, speed / maxDialSpeed);
  const needleAngle = -120 + speedRatio * 240;
  const atpRatio = Math.min(1, atpLimit / maxDialSpeed);
  const atpMarkerAngle = -120 + atpRatio * 240;

  return (
    <div className="w-full h-full bg-[#0d121c] text-slate-100 flex flex-col font-sans select-none overflow-y-auto">
      {/* Cockpit Top Bar */}
      <div className="border-b border-slate-800 bg-[#121926] px-6 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-emerald-500" />
          <span className="font-mono text-sm font-bold text-white tracking-wider">
            CAB DISPLAY UNIT (CDU) · ETCS / ATP ONBOARD
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-xs font-mono text-cyan-400 font-semibold">{train.code} ({train.name})</span>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono">
          <span className="text-slate-400">ATP STATE:</span>
          {train.atpIntervention ? (
            <span className="bg-rose-950/80 text-rose-400 border border-rose-600/60 px-2 py-0.5 rounded font-bold animate-pulse">
              EMERGENCY INTERVENTION
            </span>
          ) : (
            <span className="text-emerald-400 font-bold">SUPERVISED NOMINAL</span>
          )}
        </div>
      </div>

      {/* Main Cockpit Instrument Grid */}
      <div className="flex-1 p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Speedometer Dial & Limit Bars (5 cols) */}
        <div className="lg:col-span-5 bg-[#090d15] border border-slate-800 rounded-2xl p-6 flex flex-col items-center justify-center relative shadow-xl">
          <div className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-2">
            Speed Supervision & ATP Ceiling
          </div>

          {/* SVG Circular Speedometer */}
          <div className="relative w-64 h-64 flex items-center justify-center">
            <svg viewBox="0 0 200 200" className="w-full h-full transform -rotate-90">
              {/* Background Arc */}
              <circle
                cx="100"
                cy="100"
                r="78"
                fill="none"
                stroke="#1e293b"
                strokeWidth="12"
                strokeDasharray="360 490"
              />

              {/* ATP Authorized Speed Arc (Amber / Green) */}
              <circle
                cx="100"
                cy="100"
                r="78"
                fill="none"
                stroke={atpLimit <= 35 ? '#f59e0b' : '#10b981'}
                strokeWidth="12"
                strokeDasharray={`${atpRatio * 326} 490`}
                strokeLinecap="round"
                opacity="0.5"
              />

              {/* Actual Speed Arc */}
              <circle
                cx="100"
                cy="100"
                r="78"
                fill="none"
                stroke={isOverspeed ? '#ef4444' : '#38bdf8'}
                strokeWidth="12"
                strokeDasharray={`${speedRatio * 326} 490`}
                strokeLinecap="round"
              />
            </svg>

            {/* Dial Center Readout */}
            <div className="absolute flex flex-col items-center justify-center pointer-events-none">
              <span className={`text-4xl font-mono font-extrabold tracking-tight tabular-nums ${isOverspeed ? 'text-rose-400' : 'text-white'}`}>
                {speed}
              </span>
              <span className="text-xs font-mono text-slate-400 uppercase">km / h</span>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] font-mono text-amber-300">
                <span>LIMIT:</span>
                <span className="font-bold">{atpLimit}</span>
              </div>
            </div>
          </div>

          {/* Target Distance Indicator Bar */}
          <div className="w-full mt-4 space-y-1.5">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-400">Distance to Target / Stop:</span>
              <span className="text-cyan-300 font-bold tabular-nums">{distance} meters</span>
            </div>
            <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  distance < 80 ? 'bg-rose-500' : distance < 200 ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
                style={{ width: `${Math.min(100, (distance / 500) * 100)}%` }}
              />
            </div>
            <div className="text-[11px] font-mono text-slate-400 text-right truncate">
              {train.atpTargetReason}
            </div>
          </div>
        </div>

        {/* Center Column: Dynamic Parabolic Braking Curve (4 cols) */}
        <div className="lg:col-span-4 bg-[#090d15] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-xl">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
                ATP Dynamic Braking Curve
              </span>
              <span className="text-[10px] font-mono text-slate-500">v = √(2·a·d)</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Supervises safe braking to 0 km/h before the red signal or platform buffer.
            </p>
          </div>

          {/* SVG Parabolic Curve Graph */}
          <div className="w-full h-44 bg-[#05080f] rounded-xl border border-slate-800/80 p-3 relative flex items-center justify-center">
            <svg viewBox="0 0 240 120" className="w-full h-full">
              {/* Axes */}
              <line x1="20" y1="100" x2="230" y2="100" stroke="#334155" strokeWidth="1.5" />
              <line x1="20" y1="15" x2="20" y2="100" stroke="#334155" strokeWidth="1.5" />

              {/* Labels */}
              <text x="230" y="112" fill="#64748b" fontSize="8" textAnchor="end" fontFamily="JetBrains Mono">
                Distance (m)
              </text>
              <text x="24" y="22" fill="#64748b" fontSize="8" fontFamily="JetBrains Mono">
                Speed (km/h)
              </text>

              {/* Safe Permitted Curve (Parabola) */}
              <path
                d="M 20 100 Q 120 40 220 25"
                fill="none"
                stroke="#10b981"
                strokeWidth="2.5"
                strokeDasharray="3 3"
              />

              {/* Emergency Intervention Curve (Higher threshold) */}
              <path
                d="M 20 100 Q 100 25 220 18"
                fill="none"
                stroke="#ef4444"
                strokeWidth="1.5"
                opacity="0.7"
              />

              {/* Current Train Operating Point (Live Dot) */}
              {(() => {
                const graphX = 20 + Math.min(200, (distance / 500) * 200);
                const graphY = 100 - Math.min(80, (speed / 90) * 80);
                return (
                  <g transform={`translate(${graphX}, ${graphY})`}>
                    <circle cx="0" cy="0" r="5" fill="#38bdf8" />
                    <circle cx="0" cy="0" r="8" fill="none" stroke="#38bdf8" strokeWidth="1.5" opacity="0.6" />
                  </g>
                );
              })()}
            </svg>
          </div>

          <div className="text-[11px] font-mono text-slate-400 space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" /> Permitted Speed Curve
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-0.5 bg-rose-500 inline-block" /> Emergency Intervention Threshold
            </div>
          </div>
        </div>

        {/* Right Column: ATO Mode & Driving Levers (3 cols) */}
        <div className="lg:col-span-3 bg-[#090d15] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-xl space-y-4">
          <div>
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400 block mb-3">
              ATO Driving Mode
            </span>
            <div className="space-y-2">
              {(['MANUAL', 'ASSISTED', 'FULL_AUTO'] as ATOMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => handleModeChange(mode)}
                  className={`w-full text-left px-3.5 py-2 rounded-lg text-xs font-mono transition border ${
                    train.atoMode === mode
                      ? 'bg-emerald-600/25 border-emerald-500 text-emerald-300 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {mode === 'MANUAL' && '1. Manual Driver Control'}
                  {mode === 'ASSISTED' && '2. ATO Assisted Cruise'}
                  {mode === 'FULL_AUTO' && '3. ATO Full Automation'}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Throttle (active when Manual) */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-400">Driver Throttle:</span>
              <span className="text-white font-bold">{Math.round((train.speedKmh / train.maxDesignSpeedKmh) * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={train.speedKmh / train.maxDesignSpeedKmh}
              onChange={(e) => handleThrottleChange(parseFloat(e.target.value))}
              disabled={train.atoMode !== 'MANUAL'}
              className="w-full accent-emerald-500 cursor-pointer disabled:opacity-40"
            />
          </div>

          {/* Whistle & Bell Quick Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleWhistle}
              className="py-2 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-300 font-mono text-xs font-semibold transition"
            >
              Whistle
            </button>
            <button
              onClick={handleBell}
              className="py-2 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 font-mono text-xs font-semibold transition"
            >
              Station Bell
            </button>
          </div>

          {/* Emergency Plunger */}
          {train.atpIntervention ? (
            <button
              onClick={handleResetBrake}
              className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-mono text-xs font-bold uppercase transition"
            >
              Acknowledge & Reset Brake
            </button>
          ) : (
            <button
              onClick={handleEmergencyBrake}
              className="w-full py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-mono text-xs font-bold uppercase transition shadow-lg shadow-rose-950/40"
            >
              Emergency Brake (EB)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
