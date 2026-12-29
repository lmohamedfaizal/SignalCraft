import React, { useState, useEffect } from 'react';
import { RailEngine } from '../simulation/railEngine';
import { sound } from '../services/soundEffects';

interface PassengerDisplaySystemProps {
  engine: RailEngine;
}

export const PassengerDisplaySystem: React.FC<PassengerDisplaySystemProps> = ({ engine }) => {
  const [selectedStationId, setSelectedStationId] = useState<string>('STN-01');
  const [tickerOffset, setTickerOffset] = useState<number>(0);
  const [lastAnnouncedStation, setLastAnnouncedStation] = useState<string>('');

  const stations = engine.state.stations;
  const currentStation = stations.find((s) => s.id === selectedStationId) || stations[0];
  const train = engine.state.trains[0];

  // Calculate ETA and status
  const isTrainAtStation =
    train &&
    ((selectedStationId === 'STN-01' && train.currentBlockId === 'BLK-02') ||
      (selectedStationId === 'STN-02' && train.currentBlockId === 'BLK-06'));

  const isApproaching =
    train &&
    ((selectedStationId === 'STN-01' && train.currentBlockId === 'BLK-01') ||
      (selectedStationId === 'STN-02' && (train.currentBlockId === 'BLK-04M' || train.currentBlockId === 'BLK-05')));

  let trainStatus: 'ON TIME' | 'BOARDING' | 'APPROACHING' | 'EN ROUTE' = 'ON TIME';
  if (isTrainAtStation) {
    trainStatus = train.atoIsDwelling ? 'BOARDING' : 'ON TIME';
  } else if (isApproaching) {
    trainStatus = 'APPROACHING';
  } else {
    trainStatus = 'EN ROUTE';
  }

  // Ticker animation
  useEffect(() => {
    const timer = setInterval(() => {
      setTickerOffset((prev) => (prev + 1) % 100);
    }, 150);
    return () => clearInterval(timer);
  }, []);

  // Station announcement button
  const triggerStationChime = () => {
    sound.playBellChime();
    setLastAnnouncedStation(currentStation?.name || '');
  };

  // Car crowding data
  const carCrowding = [
    { car: 1, load: 38, label: 'Low', color: 'text-emerald-400 bg-emerald-950/60 border-emerald-800/80' },
    { car: 2, load: 65, label: 'Moderate', color: 'text-amber-300 bg-amber-950/60 border-amber-800/80' },
    { car: 3, load: 45, label: 'Low', color: 'text-emerald-400 bg-emerald-950/60 border-emerald-800/80' },
    { car: 4, load: 20, label: 'Very Low', color: 'text-emerald-400 bg-emerald-950/60 border-emerald-800/80' },
  ];

  return (
    <div className="w-full bg-[#070b12] border border-slate-800 rounded-2xl p-5 shadow-2xl flex flex-col space-y-4">
      {/* Top PIDS Ribbon */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-sm" />
          <span className="font-mono text-xs uppercase tracking-wider text-slate-300 font-bold">
            Passenger Information Display System (PIDS / CCTV)
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-[11px] font-mono text-slate-400">
            STATION TELEMETRY & CONCOURSE BOARD
          </span>
        </div>

        {/* Station Selector Tabs */}
        <div className="flex items-center gap-1.5 bg-[#0f172a] p-1 rounded-xl border border-slate-800">
          {stations.map((stn) => (
            <button
              key={stn.id}
              onClick={() => {
                setSelectedStationId(stn.id);
                sound.playRelayClick(true);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-mono transition ${
                selectedStationId === stn.id
                  ? 'bg-cyan-600 text-white font-bold shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {stn.name}
            </button>
          ))}
        </div>
      </div>

      {/* Main Electronic Departures Board (TFT / LED Style) */}
      <div className="bg-[#03060a] border-2 border-amber-500/30 rounded-xl p-4 shadow-inner">
        {/* LED Header Bar */}
        <div className="flex items-center justify-between border-b border-amber-500/20 pb-2 mb-3 text-amber-400 font-mono text-xs">
          <div className="flex items-center gap-2">
            <span className="bg-amber-500/20 px-2 py-0.5 rounded text-[10px] font-bold">
              PLATFORM 1
            </span>
            <span className="font-bold tracking-wide">
              {currentStation?.name.toUpperCase()} STATION
            </span>
          </div>
          <div className="text-[11px] text-amber-300 tabular-nums">
            NEXT DEPARTURE: 08:15:00 AM
          </div>
        </div>

        {/* Departure Table */}
        <div className="space-y-2 font-mono text-xs">
          <div className="grid grid-cols-12 text-slate-500 text-[10px] uppercase tracking-wider border-b border-slate-800/80 pb-1">
            <div className="col-span-2">Service</div>
            <div className="col-span-4">Destination</div>
            <div className="col-span-2">Scheduled</div>
            <div className="col-span-2">Status</div>
            <div className="col-span-2 text-right">Crowding</div>
          </div>

          {/* Primary Train Service */}
          <div className="grid grid-cols-12 items-center text-amber-300 py-1.5 bg-amber-500/5 px-2 rounded-lg border border-amber-500/10">
            <div className="col-span-2 font-bold text-white flex items-center gap-1.5">
              <span>{train?.code || 'EX-101'}</span>
            </div>
            <div className="col-span-4 font-semibold text-amber-200">
              {selectedStationId === 'STN-01' ? 'Riverdale Central via Valley' : 'Meadowdale Terminus'}
            </div>
            <div className="col-span-2 text-amber-400 tabular-nums">08:15 AM</div>
            <div className="col-span-2">
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wide ${
                  trainStatus === 'BOARDING'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : trainStatus === 'APPROACHING'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}
              >
                {trainStatus}
              </span>
            </div>
            <div className="col-span-2 text-right text-[11px] text-emerald-400">
              Low (32%)
            </div>
          </div>

          {/* Upcoming scheduled services */}
          <div className="grid grid-cols-12 items-center text-slate-400 py-1.5 px-2">
            <div className="col-span-2 text-slate-300">COMM-204</div>
            <div className="col-span-4 text-slate-300">Highland Peak Local</div>
            <div className="col-span-2 text-slate-400 tabular-nums">08:30 AM</div>
            <div className="col-span-2 text-slate-400">ON TIME</div>
            <div className="col-span-2 text-right text-[11px] text-slate-400">Moderate</div>
          </div>
        </div>

        {/* Scrolling Concourse Announcement Ticker */}
        <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center gap-3 overflow-hidden text-[11px] font-mono">
          <span className="bg-cyan-950/80 text-cyan-300 px-2 py-0.5 rounded text-[10px] uppercase font-bold shrink-0">
            INFO
          </span>
          <div className="text-slate-300 whitespace-nowrap overflow-hidden">
            {isTrainAtStation && train?.atoIsDwelling ? (
              <span className="text-emerald-300">
                Doors open on Platform 1. Passengers boarding service {train.code}. Dwell timer: {Math.ceil(train.atoDwellTimer)}s remaining.
              </span>
            ) : isApproaching ? (
              <span className="text-cyan-300">
                Service {train?.code} is now approaching Platform 1. Please stand behind the yellow platform safety edge.
              </span>
            ) : (
              <span className="text-slate-400">
                Welcome to {currentStation?.name}. All services supervised by Automatic Train Protection. Please keep luggage with you at all times.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Lower Deck: Car Density & Station Concourse CCTV Preview */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Car Load Breakdown (7 cols) */}
        <div className="md:col-span-7 bg-[#0b101a] border border-slate-800 rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span>TRAIN CAR LOAD DENSITY METER</span>
            <span className="text-slate-500 text-[10px]">Real-Time Weigh-in-Motion</span>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-1 font-mono text-xs">
            {carCrowding.map((c) => (
              <div key={c.car} className={`p-2 rounded-lg border flex flex-col items-center ${c.color}`}>
                <span className="text-[10px] opacity-75">Car {c.car}</span>
                <span className="text-sm font-bold tabular-nums my-0.5">{c.load}%</span>
                <span className="text-[9px] uppercase tracking-wider">{c.label}</span>
              </div>
            ))}
          </div>

          <div className="text-[10px] font-mono text-slate-500 pt-1 flex justify-between">
            <span>Passengers on platform: <strong className="text-slate-300">{currentStation?.passengersWaiting || 0}</strong></span>
            <span>Total boarded today: <strong className="text-emerald-400">{engine.state.passengersServed}</strong></span>
          </div>
        </div>

        {/* Platform CCTV Berthing Feed (5 cols) */}
        <div className="md:col-span-5 bg-[#0b101a] border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
              CCTV CAM 0{selectedStationId === 'STN-01' ? '1' : '2'}
            </span>
            <span className="text-[10px] text-slate-500 font-mono tabular-nums">LIVE 25 FPS</span>
          </div>

          {/* CCTV Screen Frame */}
          <div className="h-24 bg-[#03060a] rounded-lg border border-slate-800/80 p-2 relative overflow-hidden flex items-center justify-center">
            {/* Scanlines effect */}
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-cyan-500/5 to-transparent pointer-events-none" />
            
            <div className="text-center space-y-1">
              <div className="text-[11px] font-mono text-cyan-400/90 font-bold">
                {currentStation?.name.toUpperCase()} · PLATFORM 1
              </div>
              <div className="text-[10px] font-mono text-slate-400">
                {isTrainAtStation
                  ? 'TRAIN BERTHED · DOORS MONITORED'
                  : 'PLATFORM CLEAR · BERTHING ZONE NOMINAL'}
              </div>
            </div>

            <div className="absolute bottom-1 right-2 text-[8px] font-mono text-slate-500">
              SAFETY INTERLOCK: ACTIVE
            </div>
          </div>

          {/* Station Announcement Trigger */}
          <div className="pt-2 flex justify-end">
            <button
              onClick={triggerStationChime}
              className="px-3 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-cyan-300 font-mono text-xs transition"
            >
              🔔 Play Station Announcement Chime
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
