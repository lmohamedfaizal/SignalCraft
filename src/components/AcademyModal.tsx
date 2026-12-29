import React, { useState } from 'react';
import { TUTORIAL_MODULES } from '../simulation/networkData';
import { sound } from '../services/soundEffects';

interface AcademyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJumpToScenario?: (scenarioId: string) => void;
}

export const AcademyModal: React.FC<AcademyModalProps> = ({
  isOpen,
  onClose,
  onJumpToScenario,
}) => {
  const [selectedModuleIndex, setSelectedModuleIndex] = useState<number>(0);
  const [completedModules, setCompletedModules] = useState<Set<number>>(new Set([0]));
  
  // Interactive sandbox states inside academy
  const [isShunted, setIsShunted] = useState<boolean>(false);
  const [demoSwitchState, setDemoSwitchState] = useState<'NORMAL' | 'REVERSE'>('NORMAL');
  const [demoRouteLocked, setDemoRouteLocked] = useState<boolean>(false);
  const [demoSpeed, setDemoSpeed] = useState<number>(45);

  if (!isOpen) return null;

  const currentModule = TUTORIAL_MODULES[selectedModuleIndex];

  const handleCompleteCurrent = () => {
    sound.playVictoryFanfare();
    setCompletedModules((prev) => {
      const next = new Set(prev);
      next.add(selectedModuleIndex);
      return next;
    });
    if (selectedModuleIndex < TUTORIAL_MODULES.length - 1) {
      setSelectedModuleIndex(selectedModuleIndex + 1);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-4xl h-[88vh] bg-[#0c121e] border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 bg-[#121927] border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold text-sm">
              TC
            </div>
            <div>
              <h2 className="text-base font-bold text-white font-sans">
                Railway Engineering Academy
              </h2>
              <div className="text-xs text-slate-400 font-sans">
                Core signaling fundamentals for new joiners · Interlocking · ATC · ATS
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-xs font-mono text-emerald-400 font-medium">
              Progress: {completedModules.size} / {TUTORIAL_MODULES.length} Certified
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white px-3 py-1 rounded-lg text-sm bg-slate-800 hover:bg-slate-700 transition"
            >
              Close ✕
            </button>
          </div>
        </div>

        {/* Body Split: Sidebar Modules List (Left) + Interactive Content (Right) */}
        <div className="flex-1 flex overflow-hidden">
          {/* Module Selector Sidebar */}
          <div className="w-64 border-r border-slate-800 bg-[#090d16] p-3 space-y-1.5 overflow-y-auto shrink-0">
            {TUTORIAL_MODULES.map((mod, idx) => {
              const isSelected = idx === selectedModuleIndex;
              const isDone = completedModules.has(idx);

              return (
                <button
                  key={mod.id}
                  onClick={() => {
                    setSelectedModuleIndex(idx);
                    sound.playRelayClick(true);
                  }}
                  className={`w-full text-left p-3 rounded-xl transition text-xs font-sans flex flex-col gap-1 border ${
                    isSelected
                      ? 'bg-emerald-600/20 border-emerald-500/60 text-white'
                      : 'bg-transparent border-transparent hover:bg-slate-800/60 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-emerald-400 uppercase tracking-wider">
                      Module 0{mod.moduleNumber}
                    </span>
                    {isDone && (
                      <span className="text-[10px] text-emerald-400 font-mono">
                        ✓ Complete
                      </span>
                    )}
                  </div>
                  <div className="font-semibold text-slate-100 line-clamp-1">
                    {mod.title}
                  </div>
                </button>
              );
            })}

            <div className="pt-4 mt-4 border-t border-slate-800/80 px-2">
              <div className="text-[11px] text-slate-400 mb-2">Practice in Live Scenario:</div>
              <button
                onClick={() => {
                  onJumpToScenario?.('SCENARIO-01');
                  onClose();
                }}
                className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-emerald-300 font-medium transition text-left"
              >
                Launch First Departure →
              </button>
            </div>
          </div>

          {/* Lesson Content Area */}
          <div className="flex-1 p-6 overflow-y-auto space-y-6">
            {/* Title & Key Rule Banner */}
            <div>
              <div className="font-mono text-xs text-emerald-400 uppercase tracking-wider mb-1">
                Module {currentModule.moduleNumber} · {currentModule.conceptName}
              </div>
              <h3 className="text-xl font-bold text-white mb-1">{currentModule.title}</h3>
              <p className="text-sm text-slate-400">{currentModule.subtitle}</p>

              {/* Key Rule Box */}
              <div className="mt-4 p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-emerald-200 text-xs leading-relaxed font-mono">
                {currentModule.keyRule}
              </div>
            </div>

            {/* Interactive Sandbox Diagram for Current Module */}
            <div className="p-5 rounded-2xl bg-[#090d15] border border-slate-800">
              <div className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-3 flex items-center justify-between">
                <span>Interactive Concept Laboratory</span>
                <span className="text-emerald-400 text-[10px]">Live Simulation</span>
              </div>

              {/* Module 1 Sandbox: Fail-safe Track Circuit */}
              {selectedModuleIndex === 0 && (
                <div className="space-y-4">
                  <div className="w-full h-40 bg-[#05080f] rounded-xl border border-slate-800 p-4 relative flex items-center justify-center">
                    <svg viewBox="0 0 500 120" className="w-full h-full">
                      {/* Running Rails */}
                      <line x1="40" y1="35" x2="460" y2="35" stroke="#94a3b8" strokeWidth="4" />
                      <line x1="40" y1="85" x2="460" y2="85" stroke="#94a3b8" strokeWidth="4" />

                      {/* Power Battery (Left) */}
                      <rect x="50" y="45" width="24" height="30" fill="#3b82f6" rx="2" />
                      <text x="62" y="64" fill="#ffffff" fontSize="9" textAnchor="middle" fontFamily="JetBrains Mono">
                        BAT
                      </text>
                      <line x1="62" y1="35" x2="62" y2="45" stroke="#3b82f6" strokeWidth="2" />
                      <line x1="62" y1="75" x2="62" y2="85" stroke="#3b82f6" strokeWidth="2" />

                      {/* Track Relay (Right) */}
                      <rect x="410" y="45" width="30" height="30" fill={isShunted ? '#475569' : '#10b981'} rx="3" />
                      <text x="425" y="64" fill="#ffffff" fontSize="8" textAnchor="middle" fontFamily="JetBrains Mono">
                        {isShunted ? 'DROP' : 'PICK'}
                      </text>
                      <line x1="425" y1="35" x2="425" y2="45" stroke="#94a3b8" strokeWidth="2" />
                      <line x1="425" y1="75" x2="425" y2="85" stroke="#94a3b8" strokeWidth="2" />

                      {/* Shunt Train Wheelset if active */}
                      {isShunted ? (
                        <g transform="translate(240, 0)">
                          <rect x="-6" y="25" width="12" height="70" fill="#ef4444" rx="2" />
                          <circle cx="0" cy="35" r="8" fill="#ef4444" />
                          <circle cx="0" cy="85" r="8" fill="#ef4444" />
                          <text x="0" y="112" fill="#ef4444" fontSize="9" textAnchor="middle" fontFamily="JetBrains Mono">
                            TRAIN AXLE SHUNT (0Ω)
                          </text>
                        </g>
                      ) : (
                        <text x="250" y="65" fill="#10b981" fontSize="10" textAnchor="middle" fontFamily="JetBrains Mono">
                          CURRENT ENERGIZED (CLEAR)
                        </text>
                      )}
                    </svg>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="text-xs font-mono text-slate-300">
                      Signal Aspect:{' '}
                      <span className={`font-bold ${isShunted ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {isShunted ? 'RED (STOP - RELAY DROPPED)' : 'GREEN (PROCEED - RELAY ENERGIZED)'}
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        const next = !isShunted;
                        setIsShunted(next);
                        sound.playRelayClick(!next);
                      }}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-semibold transition"
                    >
                      {isShunted ? 'Remove Train Axle Shunt' : 'Drop Train Axle Shunt'}
                    </button>
                  </div>
                </div>
              )}

              {/* Module 2 Sandbox: Switches & Points */}
              {selectedModuleIndex === 1 && (
                <div className="space-y-4">
                  <div className="w-full h-40 bg-[#05080f] rounded-xl border border-slate-800 p-4 relative flex items-center justify-center">
                    <svg viewBox="0 0 500 120" className="w-full h-full">
                      {/* Straight Main Line */}
                      <line x1="50" y1="60" x2="450" y2="60" stroke="#94a3b8" strokeWidth="4" />
                      {/* Diverging Siding */}
                      <path d="M 220 60 Q 300 60 420 100" fill="none" stroke="#94a3b8" strokeWidth="4" />

                      {/* Movable Switch Blade */}
                      <line
                        x1="220"
                        y1="60"
                        x2="280"
                        y2={demoSwitchState === 'NORMAL' ? '60' : '75'}
                        stroke="#38bdf8"
                        strokeWidth="5"
                      />

                      {/* Point Machine */}
                      <rect x="230" y="15" width="40" height="25" fill="#d97706" rx="3" />
                      <text x="250" y="31" fill="#ffffff" fontSize="8" textAnchor="middle" fontFamily="JetBrains Mono">
                        MOTOR
                      </text>
                      <line x1="250" y1="40" x2="250" y2="60" stroke="#f59e0b" strokeWidth="2" strokeDasharray="2 2" />
                    </svg>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="text-xs font-mono text-slate-300">
                      Switch Point Position:{' '}
                      <span className="font-bold text-amber-400">{demoSwitchState}</span>
                    </div>

                    <button
                      onClick={() => {
                        const next = demoSwitchState === 'NORMAL' ? 'REVERSE' : 'NORMAL';
                        setDemoSwitchState(next);
                        sound.playSwitchClack();
                      }}
                      className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-mono text-xs font-semibold transition"
                    >
                      Throw Point Blades ({demoSwitchState === 'NORMAL' ? 'Diverge' : 'Straight'})
                    </button>
                  </div>
                </div>
              )}

              {/* Module 3 Sandbox: CBI Route Interlocking */}
              {selectedModuleIndex === 2 && (
                <div className="space-y-4">
                  <div className="w-full h-40 bg-[#05080f] rounded-xl border border-slate-800 p-4 relative flex items-center justify-center">
                    <svg viewBox="0 0 500 120" className="w-full h-full">
                      <line
                        x1="50"
                        y1="60"
                        x2="450"
                        y2="60"
                        stroke={demoRouteLocked ? '#ffffff' : '#475569'}
                        strokeWidth={demoRouteLocked ? 6 : 4}
                      />
                      {/* Signal 1 */}
                      <circle cx="100" cy="40" r="8" fill={demoRouteLocked ? '#10b981' : '#ef4444'} />
                      <text x="100" y="25" fill="#ffffff" fontSize="9" textAnchor="middle" fontFamily="JetBrains Mono">
                        S1
                      </text>

                      {/* Signal 2 */}
                      <circle cx="400" cy="40" r="8" fill="#10b981" />
                      <text x="400" y="25" fill="#ffffff" fontSize="9" textAnchor="middle" fontFamily="JetBrains Mono">
                        S2
                      </text>

                      {/* Lock Padlock indicator */}
                      {demoRouteLocked && (
                        <text x="250" y="50" fill="#38bdf8" fontSize="10" textAnchor="middle" fontFamily="JetBrains Mono" fontWeight="bold">
                          ROUTE R1 LOCKED (POINTS SECURED)
                        </text>
                      )}
                    </svg>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="text-xs font-mono text-slate-300">
                      Interlocking Status:{' '}
                      <span className={`font-bold ${demoRouteLocked ? 'text-emerald-400' : 'text-slate-400'}`}>
                        {demoRouteLocked ? 'ROUTE ACTIVE & LOCKED' : 'ROUTE RELEASED'}
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        const next = !demoRouteLocked;
                        setDemoRouteLocked(next);
                        if (next) {
                          sound.playRelayClick(true);
                          sound.playSwitchClack();
                        } else {
                          sound.playRelayClick(false);
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-semibold transition"
                    >
                      {demoRouteLocked ? 'Release Route Lock' : 'Command CBI Route Lock'}
                    </button>
                  </div>
                </div>
              )}

              {/* Module 4 Sandbox: ATP Dynamic Braking Curve */}
              {selectedModuleIndex === 3 && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-slate-400">Train Speed approaching Red Signal:</span>
                      <span className={`font-bold ${demoSpeed > 60 ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {demoSpeed} km/h (ATP Limit: 60 km/h)
                      </span>
                    </div>
                    <input
                      type="range"
                      min="20"
                      max="90"
                      value={demoSpeed}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setDemoSpeed(val);
                        if (val > 60) sound.playAtpWarning();
                      }}
                      className="w-full accent-rose-500 cursor-pointer"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono">
                    {demoSpeed > 60 ? (
                      <span className="text-rose-400 font-bold">
                        ⚠️ ATP INTERVENTION TRIGGERED: Speed exceeded target braking curve! Emergency brakes tripped!
                      </span>
                    ) : (
                      <span className="text-emerald-400 font-bold">
                        ✓ ATP SUPERVISION NORMAL: Speed is within safe braking parabola.
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Module 5 & 6 General Interactive View */}
              {selectedModuleIndex >= 4 && (
                <div className="p-4 bg-[#05080f] rounded-xl border border-slate-800 text-xs font-mono space-y-2 text-slate-300">
                  <div>System Architecture: Verified Fail-Safe</div>
                  <div>Automation Level: GoA-2 to GoA-4 (Full Driverless Automatic Supervision)</div>
                  <div className="text-emerald-400">All transponders and synoptic boards synchronizing.</div>
                </div>
              )}
            </div>

            {/* Theory Breakdown */}
            <div className="space-y-3">
              <h4 className="text-xs font-mono uppercase tracking-wider text-slate-400">
                Engineering Theory & Principles
              </h4>
              <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
                {currentModule.detailedTheory.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </div>

            {/* Real World Context */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80 text-xs text-slate-400 italic">
              <strong>Real-World Application:</strong> {currentModule.realWorldContext}
            </div>

            {/* Bottom Complete Button */}
            <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
              <div className="text-xs text-slate-500 font-mono">
                Click complete when you understand this principle
              </div>
              <button
                onClick={handleCompleteCurrent}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-sans text-xs font-bold transition shadow-lg shadow-emerald-950/40"
              >
                Mark Module 0{currentModule.moduleNumber} Complete & Next →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
