import React from 'react';
import { RailEngine } from '../simulation/railEngine';
import { sound } from '../services/soundEffects';

interface CTCSupervisionBoardProps {
  engine: RailEngine;
  onRefresh: () => void;
}

export const CTCSupervisionBoard: React.FC<CTCSupervisionBoardProps> = ({
  engine,
  onRefresh,
}) => {
  const train = engine.state.trains[0];
  const sw101 = engine.state.switches.find((s) => s.id === 'SW-101');
  const sw102 = engine.state.switches.find((s) => s.id === 'SW-102');

  const handleSetR1 = () => {
    engine.requestRouteR1();
    onRefresh();
  };

  const handleSetR2 = () => {
    engine.requestRouteR2();
    onRefresh();
  };

  const handleReleaseRoutes = () => {
    engine.releaseRoute('R1-MAIN');
    engine.releaseRoute('R2-SIDING');
    onRefresh();
  };

  const handleToggleARS = () => {
    engine.toggleARS();
    onRefresh();
  };

  const handleEmergencyStop = () => {
    if (train) {
      train.atpIntervention = true;
      train.speedKmh = 0;
      sound.playAtpWarning();
      engine.addLog('ATS EMERGENCY ALL-STOP: Dispatcher tripped emergency brakes on all lines!', 'alert');
      onRefresh();
    }
  };

  return (
    <div className="w-full h-full bg-[#0b0f17] text-slate-100 flex flex-col font-sans select-none overflow-y-auto">
      {/* Top ATS Telemetry Strip */}
      <div className="border-b border-slate-800 bg-[#101726] px-6 py-3 flex items-center justify-between gap-6 shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-mono text-sm tracking-wide text-slate-200 uppercase font-semibold">
            Centralized Traffic Control (CTC) · Valley Line
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-xs font-mono text-slate-400">
            CBI INTERLOCKING: 2-OUT-OF-2 FAIL-SAFE
          </span>
        </div>

        <div className="flex items-center gap-6 font-mono text-xs tabular-nums">
          <div>
            <span className="text-slate-500">ARS AUTOMATION: </span>
            <span className={engine.state.arsEnabled ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
              {engine.state.arsEnabled ? 'ENGAGED (AUTO)' : 'MANUAL DISPATCH'}
            </span>
          </div>
          <div>
            <span className="text-slate-500">PASSENGERS: </span>
            <span className="text-slate-200 font-bold">{engine.state.passengersServed}</span>
          </div>
          <div>
            <span className="text-slate-500">ALERTS: </span>
            <span className={engine.state.emergencyCount > 0 ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
              {engine.state.emergencyCount}
            </span>
          </div>
        </div>
      </div>

      {/* Main Synoptic Mimic Track Display */}
      <div className="flex-1 p-6 flex flex-col justify-center min-h-[340px]">
        <div className="border border-slate-800/80 rounded-2xl bg-[#080d14] p-8 shadow-2xl relative">
          <div className="flex items-center justify-between mb-6">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
              Synoptic Line Overview Diagram (Domino 67 Standard)
            </span>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="flex items-center gap-1.5 text-slate-400">
                <span className="w-3 h-1 bg-slate-600 inline-block" /> Track Free
              </span>
              <span className="flex items-center gap-1.5 text-white">
                <span className="w-3 h-1 bg-white inline-block shadow-sm" /> Route Locked
              </span>
              <span className="flex items-center gap-1.5 text-rose-400">
                <span className="w-3 h-1 bg-rose-500 inline-block" /> Track Occupied
              </span>
            </div>
          </div>

          {/* SVG Synoptic Schematic Diagram */}
          <div className="w-full overflow-x-auto py-4">
            <svg viewBox="0 0 1000 240" className="w-full max-w-5xl mx-auto block">
              <defs>
                <filter id="glowWhite" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>

              {/* Station Platforms markers */}
              <rect x="120" y="55" width="160" height="12" fill="#1e293b" rx="3" />
              <text x="200" y="50" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono">
                MEADOWDALE PLATFORM 1
              </text>

              <rect x="740" y="55" width="160" height="12" fill="#1e293b" rx="3" />
              <text x="820" y="50" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono">
                RIVERDALE PLATFORM 1
              </text>

              {/* Track Lines: Main Line */}
              {/* Block 1 & 2 (Meadowdale) */}
              <line
                x1="40"
                y1="80"
                x2="320"
                y2="80"
                stroke={getBlockColor('BLK-02', engine)}
                strokeWidth={getBlockWidth('BLK-02', engine)}
              />

              {/* Block 3 (Throat) */}
              <line
                x1="320"
                y1="80"
                x2="420"
                y2="80"
                stroke={getBlockColor('BLK-03', engine)}
                strokeWidth={getBlockWidth('BLK-03', engine)}
              />

              {/* Block 4M (Main Line corridor) */}
              <line
                x1="420"
                y1="80"
                x2="680"
                y2="80"
                stroke={getBlockColor('BLK-04M', engine)}
                strokeWidth={getBlockWidth('BLK-04M', engine)}
              />

              {/* Block 4S (Passing Siding loop) */}
              <path
                d="M 420 80 L 480 150 L 620 150 L 680 80"
                fill="none"
                stroke={getBlockColor('BLK-04S', engine)}
                strokeWidth={getBlockWidth('BLK-04S', engine)}
              />
              <text x="550" y="175" textAnchor="middle" fill="#64748b" fontSize="9" fontFamily="JetBrains Mono">
                PINE RIDGE PASSING SIDING (35 km/h)
              </text>

              {/* Block 5 & 6 (Riverdale Approach & Platform) */}
              <line
                x1="680"
                y1="80"
                x2="840"
                y2="80"
                stroke={getBlockColor('BLK-05', engine)}
                strokeWidth={getBlockWidth('BLK-05', engine)}
              />
              <line
                x1="840"
                y1="80"
                x2="960"
                y2="80"
                stroke={getBlockColor('BLK-06', engine)}
                strokeWidth={getBlockWidth('BLK-06', engine)}
              />

              {/* Switch Points Nodes */}
              {/* SW-101 */}
              <g transform="translate(420, 80)">
                <circle cx="0" cy="0" r="8" fill="#0f172a" stroke={sw101?.lockedByRoute ? '#3b82f6' : '#94a3b8'} strokeWidth="2" />
                <text x="0" y="-14" textAnchor="middle" fill="#38bdf8" fontSize="10" fontFamily="JetBrains Mono" fontWeight="bold">
                  SW-101 [{sw101?.state[0]}]
                </text>
              </g>

              {/* SW-102 */}
              <g transform="translate(680, 80)">
                <circle cx="0" cy="0" r="8" fill="#0f172a" stroke={sw102?.lockedByRoute ? '#3b82f6' : '#94a3b8'} strokeWidth="2" />
                <text x="0" y="-14" textAnchor="middle" fill="#38bdf8" fontSize="10" fontFamily="JetBrains Mono" fontWeight="bold">
                  SW-102 [{sw102?.state[0]}]
                </text>
              </g>

              {/* Signals */}
              {/* SIG-01 (Meadow Departure) */}
              <g transform="translate(310, 60)">
                <circle cx="0" cy="0" r="6" fill={getSignalHex('SIG-01', engine)} />
                <text x="0" y="-10" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontFamily="JetBrains Mono">
                  S1
                </text>
              </g>

              {/* SIG-02 (Mid Mainline) */}
              <g transform="translate(560, 60)">
                <circle cx="0" cy="0" r="6" fill={getSignalHex('SIG-02', engine)} />
                <text x="0" y="-10" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontFamily="JetBrains Mono">
                  S2
                </text>
              </g>

              {/* SIG-03 (Siding Exit) */}
              <g transform="translate(610, 130)">
                <circle cx="0" cy="0" r="6" fill={getSignalHex('SIG-03', engine)} />
                <text x="0" y="-10" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontFamily="JetBrains Mono">
                  S3
                </text>
              </g>

              {/* SIG-04 (Riverdale Home) */}
              <g transform="translate(830, 60)">
                <circle cx="0" cy="0" r="6" fill={getSignalHex('SIG-04', engine)} />
                <text x="0" y="-10" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontFamily="JetBrains Mono">
                  S4
                </text>
              </g>

              {/* Live Train Describer Tag */}
              {train && (
                <g transform={`translate(${getTrainSvgX(train)}, ${getTrainSvgY(train)})`}>
                  <rect x="-42" y="-12" width="84" height="24" rx="4" fill="#ef4444" stroke="#ffffff" strokeWidth="1.5" />
                  <text x="0" y="4" textAnchor="middle" fill="#ffffff" fontSize="9" fontFamily="JetBrains Mono" fontWeight="bold">
                    {train.code} · {Math.round(train.speedKmh)}k
                  </text>
                </g>
              )}
            </svg>
          </div>
        </div>
      </div>

      {/* Dispatcher Command Panel & Real-time Event Logger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6 border-t border-slate-800 bg-[#0d131f] shrink-0">
        {/* Route Setting Controls */}
        <div className="lg:col-span-1 space-y-3">
          <div className="text-xs font-mono uppercase tracking-wider text-slate-400">
            Route Setting & Interlocking Commands
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleSetR1}
              className="px-3 py-2.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold font-mono text-left transition"
            >
              <div className="text-white">ROUTE R1 (MAIN)</div>
              <div className="text-[10px] text-emerald-400/80">S1 → Main Line → S4</div>
            </button>

            <button
              onClick={handleSetR2}
              className="px-3 py-2.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-300 text-xs font-semibold font-mono text-left transition"
            >
              <div className="text-white">ROUTE R2 (SIDING)</div>
              <div className="text-[10px] text-amber-400/80">S1 → Siding BLK-04S</div>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={handleToggleARS}
              className={`px-3 py-2 rounded-lg text-xs font-mono font-medium border transition ${
                engine.state.arsEnabled
                  ? 'bg-cyan-600/30 border-cyan-400 text-cyan-200'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              ARS: {engine.state.arsEnabled ? 'AUTO ON' : 'MANUAL'}
            </button>

            <button
              onClick={handleReleaseRoutes}
              className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-300 text-xs font-mono transition"
            >
              Release Routes
            </button>
          </div>

          <button
            onClick={handleEmergencyStop}
            className="w-full py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-mono text-xs font-bold tracking-wider uppercase transition shadow-lg shadow-rose-950/40"
          >
            Emergency All-Stop (Trip EB)
          </button>
        </div>

        {/* Live Train Status Deck */}
        <div className="lg:col-span-1 space-y-3">
          <div className="text-xs font-mono uppercase tracking-wider text-slate-400">
            Active Consist Telemetry ({train?.code})
          </div>
          {train ? (
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400">Current Block:</span>
                <span className="text-emerald-400 font-bold">{train.currentBlockId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">ATP Permitted Speed:</span>
                <span className="text-amber-300 font-bold">{train.atpEnforcedSpeedKmh} km/h</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Actual Speed:</span>
                <span className="text-white font-bold">{Math.round(train.speedKmh)} km/h</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Distance to Limit:</span>
                <span className="text-cyan-300 font-bold">{train.atpTargetDistanceMeters} m</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">ATO State:</span>
                <span className="text-slate-200">{train.statusMessage}</span>
              </div>
            </div>
          ) : (
            <div className="text-slate-500 text-xs font-mono">No active train on network.</div>
          )}
        </div>

        {/* Operational Event Terminal */}
        <div className="lg:col-span-1 flex flex-col space-y-2">
          <div className="text-xs font-mono uppercase tracking-wider text-slate-400 flex items-center justify-between">
            <span>ATS Event Log</span>
            <span className="text-[10px] text-slate-500">Auto-scrolling</span>
          </div>
          <div className="flex-1 bg-black/60 rounded-xl border border-slate-800/80 p-2.5 overflow-y-auto max-h-40 font-mono text-[11px] space-y-1.5">
            {engine.state.logs.map((log, idx) => (
              <div
                key={idx}
                className={`leading-relaxed ${
                  log.type === 'alert'
                    ? 'text-rose-400'
                    : log.type === 'warning'
                    ? 'text-amber-400'
                    : log.type === 'success'
                    ? 'text-emerald-400'
                    : 'text-slate-400'
                }`}
              >
                <span className="text-slate-600 mr-1.5">[{log.time}]</span>
                {log.message}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// SVG helpers
function getBlockColor(blockId: string, engine: RailEngine): string {
  const block = engine.state.blocks.find((b) => b.id === blockId);
  if (!block) return '#334155';
  if (block.isOccupied) return '#ef4444'; // Red
  if (block.isRouteLocked) return '#ffffff'; // White route lock
  return '#475569'; // Slate
}

function getBlockWidth(blockId: string, engine: RailEngine): number {
  const block = engine.state.blocks.find((b) => b.id === blockId);
  if (block?.isOccupied || block?.isRouteLocked) return 6;
  return 4;
}

function getSignalHex(signalId: string, engine: RailEngine): string {
  const sig = engine.state.signals.find((s) => s.id === signalId);
  if (!sig) return '#ef4444';
  if (sig.aspect === 'GREEN') return '#10b981';
  if (sig.aspect === 'YELLOW') return '#f59e0b';
  return '#ef4444';
}

function getTrainSvgX(train: any): number {
  if (train.currentBlockId === 'BLK-02') return 200;
  if (train.currentBlockId === 'BLK-03') return 360;
  if (train.currentBlockId === 'BLK-04M') return 550;
  if (train.currentBlockId === 'BLK-04S') return 550;
  if (train.currentBlockId === 'BLK-05') return 750;
  if (train.currentBlockId === 'BLK-06') return 880;
  return 100;
}

function getTrainSvgY(train: any): number {
  if (train.currentBlockId === 'BLK-04S') return 150;
  return 80;
}
