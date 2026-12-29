import React from 'react';
import { SCENARIOS } from '../simulation/networkData';
import { RailScenario } from '../types/railway';
import { sound } from '../services/soundEffects';

interface ScenarioDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentScenarioId: string;
  onSelectScenario: (scenario: RailScenario) => void;
}

export const ScenarioDrawer: React.FC<ScenarioDrawerProps> = ({
  isOpen,
  onClose,
  currentScenarioId,
  onSelectScenario,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-3xl max-h-[85vh] bg-[#0c121e] border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 bg-[#121927] border-b border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base font-bold text-white font-sans">
              Guided Operational Scenarios
            </h2>
            <div className="text-xs text-slate-400">
              Hands-on operational missions from first departure to single-line loops
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white px-3 py-1 rounded-lg text-sm bg-slate-800 hover:bg-slate-700 transition"
          >
            Close ✕
          </button>
        </div>

        {/* Scenarios Grid */}
        <div className="p-6 overflow-y-auto space-y-4">
          {SCENARIOS.map((sc) => {
            const isCurrent = sc.id === currentScenarioId;

            return (
              <div
                key={sc.id}
                className={`p-5 rounded-2xl border transition ${
                  isCurrent
                    ? 'bg-emerald-950/20 border-emerald-500/80 shadow-lg shadow-emerald-950/30'
                    : 'bg-[#090d15] border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-4 mb-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-[10px] text-emerald-400 uppercase tracking-wider">
                        {sc.category}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span
                        className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded ${
                          sc.difficulty === 'Beginner'
                            ? 'bg-emerald-900/40 text-emerald-300'
                            : sc.difficulty === 'Intermediate'
                            ? 'bg-amber-900/40 text-amber-300'
                            : 'bg-rose-900/40 text-rose-300'
                        }`}
                      >
                        {sc.difficulty}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-white">{sc.title}</h3>
                  </div>

                  <button
                    onClick={() => {
                      sound.playTrainWhistle();
                      onSelectScenario(sc);
                      onClose();
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition shrink-0 ${
                      isCurrent
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    {isCurrent ? 'Restart Mission' : 'Launch Mission →'}
                  </button>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed mb-3">
                  {sc.description}
                </p>

                <div className="text-[11px] font-mono text-emerald-400/90 mb-3">
                  Focus: {sc.learningFocus}
                </div>

                {/* Objectives list */}
                <div className="space-y-1.5 pt-3 border-t border-slate-800/80">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Mission Objectives:
                  </span>
                  {sc.objectives.map((obj, i) => (
                    <div key={obj.id} className="text-xs text-slate-300 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-500 inline-block" />
                      <span>{obj.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
