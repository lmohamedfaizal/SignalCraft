import React, { useEffect, useRef, useState } from 'react';
import { RailEngine } from '../simulation/railEngine';
import { TimeOfDay } from '../types/railway';
import { sound } from '../services/soundEffects';

interface ScenicCanvasProps {
  engine: RailEngine;
  timeOfDay: TimeOfDay;
  onSelectTrain?: (trainId: string) => void;
  onSelectSwitch?: (switchId: string) => void;
  onSelectSignal?: (signalId: string) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  opacity: number;
  maxLife: number;
  life: number;
}

export const ScenicCanvas: React.FC<ScenicCanvasProps> = ({
  engine,
  timeOfDay,
  onSelectTrain,
  onSelectSwitch,
  onSelectSignal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Camera state for pan and zoom
  const [zoom, setZoom] = useState<number>(0.95);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 30, y: 50 });
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });

  // Smoke particles from train chimney
  const particlesRef = useRef<Particle[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let lastTime = performance.now();

    const resize = () => {
      if (!canvas || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const render = (currentTime: number) => {
      const rawDt = (currentTime - lastTime) / 1000;
      lastTime = currentTime;
      const dt = Math.min(rawDt, 0.05);

      // Advance engine simulation
      engine.update(dt);

      const width = canvas.width / (window.devicePixelRatio || 1);
      const height = canvas.height / (window.devicePixelRatio || 1);

      ctx.clearRect(0, 0, width, height);

      ctx.save();
      // Apply camera pan & zoom
      ctx.translate(pan.x, pan.y);
      ctx.scale(zoom, zoom);

      // 1. Draw World Background (Cozy rolling hills, river, valley paths)
      drawLandscape(ctx, width, height, timeOfDay);

      // 2. Draw Stations & Platforms
      drawStations(ctx, engine, timeOfDay);

      // 3. Draw Track Blocks & Switches
      drawTracksAndSwitches(ctx, engine);

      // 4. Draw Signals & Aspects
      drawSignals(ctx, engine);

      // 5. Draw Trains & Passenger Cars
      drawTrains(ctx, engine, dt, particlesRef.current);

      // 6. Draw Atmosphere overlay for dusk / night
      drawAtmosphere(ctx, timeOfDay);

      ctx.restore();

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [engine, pan, zoom, timeOfDay]);

  // Handle canvas clicks to interact with Switches, Signals, Trains
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;

    // Convert screen coordinates to world coordinates
    const worldX = (screenX - pan.x) / zoom;
    const worldY = (screenY - pan.y) / zoom;

    // Check click on Switches (hit radius ~35px)
    for (const sw of engine.state.switches) {
      const dist = Math.hypot(worldX - sw.x, worldY - sw.y);
      if (dist < 38) {
        engine.toggleSwitch(sw.id);
        onSelectSwitch?.(sw.id);
        return;
      }
    }

    // Check click on Signals (hit radius ~30px)
    for (const sig of engine.state.signals) {
      const dist = Math.hypot(worldX - sig.x, worldY - sig.y);
      if (dist < 32) {
        engine.toggleSignal(sig.id);
        onSelectSignal?.(sig.id);
        return;
      }
    }

    // Check click on Trains
    const train = engine.state.trains[0];
    if (train) {
      // Find train world position
      const pos = getTrainWorldPos(train, engine);
      if (pos) {
        const dist = Math.hypot(worldX - pos.x, worldY - pos.y);
        if (dist < 50) {
          onSelectTrain?.(train.id);
          sound.playTrainWhistle();
          return;
        }
      }
    }
  };

  // Drag pan handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current) return;
    setPan({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.08 : -0.08;
    setZoom((z) => Math.min(1.8, Math.max(0.55, z + delta)));
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none cursor-grab active:cursor-grabbing bg-[#eaf3e2]"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onWheel={handleWheel}
    >
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        className="block w-full h-full"
      />

      {/* Floating Canvas Controls (Bottom Right) */}
      <div className="absolute bottom-6 right-6 flex items-center gap-2 bg-stone-900/80 backdrop-blur-md px-3 py-1.5 rounded-xl border border-stone-700/60 shadow-xl pointer-events-auto">
        <button
          onClick={() => setZoom((z) => Math.min(1.8, z + 0.15))}
          className="text-stone-300 hover:text-white px-2 py-1 text-sm font-semibold transition"
          title="Zoom In"
        >
          +
        </button>
        <span className="text-stone-400 font-mono text-xs tabular-nums w-12 text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => setZoom((z) => Math.max(0.55, z - 0.15))}
          className="text-stone-300 hover:text-white px-2 py-1 text-sm font-semibold transition"
          title="Zoom Out"
        >
          -
        </button>
        <div className="w-[1px] h-4 bg-stone-700" />
        <button
          onClick={() => {
            setZoom(0.95);
            setPan({ x: 30, y: 50 });
          }}
          className="text-xs text-stone-300 hover:text-emerald-400 px-2 py-1 transition"
          title="Reset View"
        >
          Center
        </button>
      </div>

      {/* Quick interactive hint in bottom center */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-stone-900/70 backdrop-blur-md px-4 py-1.5 rounded-full border border-stone-700/40 text-stone-300 text-xs flex items-center gap-4 pointer-events-none shadow-md">
        <span>Click <strong>Switches</strong> to throw</span>
        <span className="text-stone-600">·</span>
        <span>Click <strong>Signals</strong> to clear</span>
        <span className="text-stone-600">·</span>
        <span>Drag to pan & zoom</span>
      </div>
    </div>
  );
};

// Helper: Calculate world coordinates of train on its polyline
function getTrainWorldPos(train: any, engine: RailEngine) {
  const block = engine.state.blocks.find((b) => b.id === train.currentBlockId);
  if (!block || block.points.length < 2) return null;

  const ratio = Math.min(1, Math.max(0, train.distanceAlongBlock / block.lengthMeters));
  // Multi-point polyline interpolation
  const numSegments = block.points.length - 1;
  const segIndex = Math.min(numSegments - 1, Math.floor(ratio * numSegments));
  const segRatio = (ratio * numSegments) - segIndex;

  const p1 = block.points[segIndex];
  const p2 = block.points[segIndex + 1];

  const x = p1.x + (p2.x - p1.x) * segRatio;
  const y = p1.y + (p2.y - p1.y) * segRatio;
  const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);

  return { x, y, angle };
}

// 1. Draw Scenic Landscape
function drawLandscape(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeOfDay: TimeOfDay
) {
  // Base Meadow Grass
  ctx.fillStyle = timeOfDay === 'NIGHT' ? '#17281f' : timeOfDay === 'SUNSET' ? '#927958' : '#c9e4b6';
  ctx.fillRect(-500, -500, 3000, 2000);

  // Soft rolling hill contours
  ctx.fillStyle = timeOfDay === 'NIGHT' ? '#1c3127' : timeOfDay === 'SUNSET' ? '#a28864' : '#bfe0aa';
  ctx.beginPath();
  ctx.ellipse(300, 160, 480, 220, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(1200, 180, 560, 260, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(800, 560, 600, 280, 0, 0, Math.PI * 2);
  ctx.fill();

  // Winding River Stream under the tracks
  ctx.save();
  ctx.strokeStyle = timeOfDay === 'NIGHT' ? '#16323c' : timeOfDay === 'SUNSET' ? '#867268' : '#7dbac4';
  ctx.lineWidth = 42;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(760, -100);
  ctx.bezierCurveTo(800, 180, 720, 280, 750, 480);
  ctx.bezierCurveTo(770, 620, 840, 780, 830, 950);
  ctx.stroke();

  // River highlight glint
  ctx.strokeStyle = timeOfDay === 'NIGHT' ? '#214957' : '#99d2dc';
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.restore();

  // Wooden Trestle Bridge piers across the river at x: 740 - 760
  ctx.save();
  ctx.fillStyle = '#6d4c33';
  ctx.fillRect(728, 304, 8, 32);
  ctx.fillRect(756, 304, 8, 32);
  ctx.fillRect(720, 316, 50, 4);
  ctx.restore();

  // Clustered pine trees & flower patches
  drawTree(ctx, 160, 200, '#2d5a37');
  drawTree(ctx, 190, 220, '#224d2c');
  drawTree(ctx, 230, 190, '#2d5a37');

  drawTree(ctx, 640, 160, '#2d5a37');
  drawTree(ctx, 680, 190, '#224d2c');

  drawTree(ctx, 960, 210, '#2d5a37');
  drawTree(ctx, 1020, 180, '#224d2c');
  drawTree(ctx, 1060, 220, '#356841');

  drawTree(ctx, 1520, 220, '#2d5a37');
  drawTree(ctx, 1560, 180, '#224d2c');

  // Wildflower dots
  const flowerColors = ['#f472b6', '#fbbf24', '#ffffff', '#a78bfa'];
  ctx.save();
  for (let i = 0; i < 40; i++) {
    const fx = (i * 47) % 1700;
    const fy = ((i * 73) % 400) + 120;
    if (Math.abs(fy - 320) > 60 && Math.abs(fy - 430) > 40) {
      ctx.fillStyle = flowerColors[i % flowerColors.length];
      ctx.beginPath();
      ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawTree(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  // Trunk
  ctx.fillStyle = '#5c4033';
  ctx.fillRect(x - 3, y, 6, 14);

  // Pine Foliage
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - 26);
  ctx.lineTo(x + 14, y);
  ctx.lineTo(x - 14, y);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x, y - 36);
  ctx.lineTo(x + 10, y - 14);
  ctx.lineTo(x - 10, y - 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// 2. Draw Stations
function drawStations(ctx: CanvasRenderingContext2D, engine: RailEngine, timeOfDay: TimeOfDay) {
  for (const stn of engine.state.stations) {
    ctx.save();

    // Wooden Platform Boards along track
    const platX = stn.x - 90;
    const platY = 320 - 24;
    const platW = 180;
    const platH = 14;

    // Platform base
    ctx.fillStyle = '#b5936d';
    ctx.fillRect(platX, platY, platW, platH);

    // Platform plank lines
    ctx.strokeStyle = '#8d6d4a';
    ctx.lineWidth = 1;
    for (let px = platX; px < platX + platW; px += 10) {
      ctx.beginPath();
      ctx.moveTo(px, platY);
      ctx.lineTo(px, platY + platH);
      ctx.stroke();
    }

    // Platform tactile edge
    ctx.fillStyle = '#eab308';
    ctx.fillRect(platX, platY + platH - 2, platW, 2);

    // Station Building behind platform
    const bldgW = 110;
    const bldgH = 55;
    const bldgX = stn.x - bldgW / 2;
    const bldgY = platY - bldgH - 4;

    // Cozy timber walls
    ctx.fillStyle = '#9c6f44';
    ctx.fillRect(bldgX, bldgY, bldgW, bldgH);

    // Roof (Clay terracotta or dark slate)
    ctx.fillStyle = '#a8432a';
    ctx.beginPath();
    ctx.moveTo(bldgX - 12, bldgY);
    ctx.lineTo(stn.x, bldgY - 24);
    ctx.lineTo(bldgX + bldgW + 12, bldgY);
    ctx.closePath();
    ctx.fill();

    // Cozy illuminated windows
    const isNightOrSunset = timeOfDay === 'NIGHT' || timeOfDay === 'SUNSET';
    ctx.fillStyle = isNightOrSunset ? '#fed7aa' : '#fef08a';
    ctx.fillRect(bldgX + 16, bldgY + 16, 20, 22);
    ctx.fillRect(bldgX + bldgW - 36, bldgY + 16, 20, 22);

    // Window glow in dark
    if (isNightOrSunset) {
      ctx.save();
      ctx.fillStyle = 'rgba(254, 215, 170, 0.25)';
      ctx.beginPath();
      ctx.arc(bldgX + 26, bldgY + 27, 24, 0, Math.PI * 2);
      ctx.arc(bldgX + bldgW - 26, bldgY + 27, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Station Name Signboard
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(stn.x - 48, bldgY - 8, 96, 16);
    ctx.fillRect(stn.x - 48, bldgY - 8, 96, 16);

    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 9px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stn.name.toUpperCase(), stn.x, bldgY);

    // Waiting passenger sprites on platform
    for (let i = 0; i < Math.min(6, Math.ceil(stn.passengersWaiting / 10)); i++) {
      const px = platX + 25 + i * 24;
      const py = platY + 6;
      ctx.fillStyle = ['#dc2626', '#2563eb', '#059669', '#d97706'][i % 4];
      ctx.beginPath();
      ctx.arc(px, py - 6, 3, 0, Math.PI * 2); // Head
      ctx.fill();
      ctx.fillRect(px - 2, py - 3, 4, 6); // Coat
    }

    ctx.restore();
  }
}

// 3. Draw Track Blocks & Switches
function drawTracksAndSwitches(ctx: CanvasRenderingContext2D, engine: RailEngine) {
  // First pass: Ballast stone foundation
  for (const block of engine.state.blocks) {
    if (block.points.length < 2) continue;
    ctx.save();
    ctx.strokeStyle = '#c4b5a0'; // Warm gravel ballast
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(block.points[0].x, block.points[0].y);
    for (let i = 1; i < block.points.length; i++) {
      ctx.lineTo(block.points[i].x, block.points[i].y);
    }
    ctx.stroke();

    // If block is route locked by CBI, highlight route bed in soft white
    if (block.isRouteLocked) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 22;
      ctx.stroke();
    }

    // If block is occupied by train, show amber track circuit shunt detection
    if (block.isOccupied) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.lineWidth = 24;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Second pass: Wooden Ties (Sleepers)
  for (const block of engine.state.blocks) {
    for (let i = 0; i < block.points.length - 1; i++) {
      const p1 = block.points[i];
      const p2 = block.points[i + 1];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const normalAngle = angle + Math.PI / 2;

      const sleeperSpacing = 9;
      const count = Math.floor(dist / sleeperSpacing);

      ctx.save();
      ctx.strokeStyle = '#5a3d28'; // Rich dark timber
      ctx.lineWidth = 3;

      for (let s = 0; s <= count; s++) {
        const t = (s * sleeperSpacing) / dist;
        const cx = p1.x + (p2.x - p1.x) * t;
        const cy = p1.y + (p2.y - p1.y) * t;

        const sx1 = cx + Math.cos(normalAngle) * 9;
        const sy1 = cy + Math.sin(normalAngle) * 9;
        const sx2 = cx - Math.cos(normalAngle) * 9;
        const sy2 = cy - Math.sin(normalAngle) * 9;

        ctx.beginPath();
        ctx.moveTo(sx1, sy1);
        ctx.lineTo(sx2, sy2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Third pass: Dual Steel Rail Lines
  for (const block of engine.state.blocks) {
    for (let i = 0; i < block.points.length - 1; i++) {
      const p1 = block.points[i];
      const p2 = block.points[i + 1];
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const normalAngle = angle + Math.PI / 2;
      const gaugeHalf = 4.5;

      ctx.save();
      ctx.strokeStyle = '#475569'; // Steel rail web
      ctx.lineWidth = 2.2;

      // Rail 1
      ctx.beginPath();
      ctx.moveTo(p1.x + Math.cos(normalAngle) * gaugeHalf, p1.y + Math.sin(normalAngle) * gaugeHalf);
      ctx.lineTo(p2.x + Math.cos(normalAngle) * gaugeHalf, p2.y + Math.sin(normalAngle) * gaugeHalf);
      ctx.stroke();

      // Rail 2
      ctx.beginPath();
      ctx.moveTo(p1.x - Math.cos(normalAngle) * gaugeHalf, p1.y - Math.sin(normalAngle) * gaugeHalf);
      ctx.lineTo(p2.x - Math.cos(normalAngle) * gaugeHalf, p2.y - Math.sin(normalAngle) * gaugeHalf);
      ctx.stroke();

      // Rail head metallic shine
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();
    }
  }

  // Switch Points: Movable blades, point machine box, and state indicator
  for (const sw of engine.state.switches) {
    ctx.save();

    // Point Machine electrical motor case
    ctx.fillStyle = sw.lockedByRoute ? '#3b82f6' : sw.state === 'NORMAL' ? '#10b981' : '#f59e0b';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.fillRect(sw.x - 12, sw.y + 16, 24, 14);
    ctx.strokeRect(sw.x - 12, sw.y + 16, 24, 14);

    // Point machine detector rod
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sw.x, sw.y + 6);
    ctx.lineTo(sw.x, sw.y + 16);
    ctx.stroke();

    // Movable switch tongue blade animation
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (sw.state === 'NORMAL') {
      ctx.moveTo(sw.x - 8, sw.y - 4);
      ctx.lineTo(sw.x + 12, sw.y - 4);
    } else {
      ctx.moveTo(sw.x - 8, sw.y - 4);
      ctx.lineTo(sw.x + 12, sw.y + 8);
    }
    ctx.stroke();

    // Interactive clickable badge & label
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${sw.name.split(' ')[0]} [${sw.state[0]}]`, sw.x, sw.y + 42);

    if (sw.lockedByRoute) {
      // Small padlock badge
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(sw.x, sw.y - 14, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

// 4. Draw Signals & Aspects
function drawSignals(ctx: CanvasRenderingContext2D, engine: RailEngine) {
  for (const sig of engine.state.signals) {
    ctx.save();

    // Signal Mast Post
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sig.x, sig.y + 22);
    ctx.lineTo(sig.x, sig.y);
    ctx.stroke();

    // Mast Base
    ctx.fillStyle = '#64748b';
    ctx.fillRect(sig.x - 4, sig.y + 20, 8, 4);

    // Signal Head Backing Plate (Target plate with visor)
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(sig.x - 6, sig.y - 18, 12, 22, 4);
    ctx.fill();
    ctx.stroke();

    // Aspect Lens Glow
    let color = '#ef4444'; // Red
    let glowColor = 'rgba(239, 68, 68, 0.6)';

    if (sig.aspect === 'GREEN') {
      color = '#10b981';
      glowColor = 'rgba(16, 185, 129, 0.6)';
    } else if (sig.aspect === 'YELLOW') {
      color = '#f59e0b';
      glowColor = 'rgba(245, 158, 11, 0.6)';
    }

    // Glow Halo
    ctx.fillStyle = glowColor;
    ctx.beginPath();
    ctx.arc(sig.x, sig.y - 7, 10, 0, Math.PI * 2);
    ctx.fill();

    // Core Lens
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(sig.x, sig.y - 7, 4, 0, Math.PI * 2);
    ctx.fill();

    // Lens reflection
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sig.x - 1, sig.y - 8, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Signal Name label
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(sig.name.split(' ')[0], sig.x, sig.y - 22);

    ctx.restore();
  }
}

// 5. Draw Trains & Animated Smoke
function drawTrains(
  ctx: CanvasRenderingContext2D,
  engine: RailEngine,
  dt: number,
  particles: Particle[]
) {
  for (const train of engine.state.trains) {
    const pos = getTrainWorldPos(train, engine);
    if (!pos) continue;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(pos.angle);

    // Draw Locomotive
    const locoLength = 40;
    const locoWidth = 14;

    // Locomotive Body (Green timber & brass boiler)
    ctx.fillStyle = train.color;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-locoLength / 2, -locoWidth / 2, locoLength, locoWidth, 3);
    ctx.fill();
    ctx.stroke();

    // Cab roof
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(-locoLength / 2 + 2, -locoWidth / 2, 14, locoWidth);

    // Cab Windows
    ctx.fillStyle = '#fed7aa';
    ctx.fillRect(-locoLength / 2 + 4, -locoWidth / 2 + 2, 4, 3);
    ctx.fillRect(-locoLength / 2 + 4, locoWidth / 2 - 5, 4, 3);

    // Brass boiler rings
    ctx.fillStyle = '#d97706';
    ctx.fillRect(4, -locoWidth / 2 + 1, 2, locoWidth - 2);
    ctx.fillRect(12, -locoWidth / 2 + 1, 2, locoWidth - 2);

    // Front Headlight (Warm cone beam)
    ctx.save();
    const grad = ctx.createRadialGradient(locoLength / 2, 0, 2, locoLength / 2 + 65, 0, 40);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    grad.addColorStop(0.3, 'rgba(254, 240, 138, 0.35)');
    grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(locoLength / 2, -3);
    ctx.lineTo(locoLength / 2 + 80, -25);
    ctx.lineTo(locoLength / 2 + 80, 25);
    ctx.lineTo(locoLength / 2, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Golden headlight lens
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(locoLength / 2, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Smoke Chimney coordinate in world space
    const chimneyLocalX = 14;
    const chimneyLocalY = 0;
    const chimneyWorldX = pos.x + Math.cos(pos.angle) * chimneyLocalX;
    const chimneyWorldY = pos.y + Math.sin(pos.angle) * chimneyLocalX;

    // Spawn smoke particles when moving
    if (train.speedKmh > 2 && Math.random() < 0.45) {
      particles.push({
        x: chimneyWorldX,
        y: chimneyWorldY,
        vx: (Math.random() - 0.5) * 8 - 4,
        vy: -14 - Math.random() * 10,
        size: 3 + Math.random() * 3,
        opacity: 0.65,
        maxLife: 1.4,
        life: 0,
      });
      // Soft audio chuff
      if (Math.random() < 0.12) {
        sound.playChuff(train.speedKmh / 80);
      }
    }

    // Train identification tag
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(train.code, 0, -locoWidth / 2 - 4);

    // Draw Behind Passenger Coaches
    for (let c = 0; c < 2; c++) {
      const coachOffset = -(locoLength + 12 + c * 38);
      ctx.fillStyle = '#047857';
      ctx.beginPath();
      ctx.roundRect(coachOffset - 15, -locoWidth / 2 + 1, 30, locoWidth - 2, 2);
      ctx.fill();
      ctx.stroke();

      // Coach Windows
      ctx.fillStyle = '#fef08a';
      for (let w = -10; w <= 10; w += 8) {
        ctx.fillRect(coachOffset + w - 2, -locoWidth / 2 + 2, 4, 2.5);
        ctx.fillRect(coachOffset + w - 2, locoWidth / 2 - 4.5, 4, 2.5);
      }

      // Coupler bar
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(coachOffset + 15, 0);
      ctx.lineTo(coachOffset + 21, 0);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Draw and update smoke particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      particles.splice(i, 1);
      continue;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.size += 7 * dt;
    const progress = p.life / p.maxLife;
    const currentOpacity = p.opacity * (1 - progress);

    ctx.save();
    ctx.fillStyle = `rgba(240, 240, 240, ${currentOpacity})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// 6. Atmosphere tinting
function drawAtmosphere(ctx: CanvasRenderingContext2D, timeOfDay: TimeOfDay) {
  if (timeOfDay === 'DAY') return;

  ctx.save();
  if (timeOfDay === 'SUNSET') {
    ctx.fillStyle = 'rgba(234, 88, 12, 0.12)';
    ctx.fillRect(-500, -500, 3000, 2000);
  } else if (timeOfDay === 'NIGHT') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
    ctx.fillRect(-500, -500, 3000, 2000);
  } else if (timeOfDay === 'DAWN') {
    ctx.fillStyle = 'rgba(147, 197, 253, 0.15)';
    ctx.fillRect(-500, -500, 3000, 2000);
  }
  ctx.restore();
}
