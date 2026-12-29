import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RailEngine } from '../simulation/railEngine';
import { ATOMode } from '../types/railway';
import { sound } from '../services/soundEffects';

interface TrainCabin3DProps {
  engine: RailEngine;
  onRefresh: () => void;
}

export const TrainCabin3D: React.FC<TrainCabin3DProps> = ({ engine, onRefresh }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const train = engine.state.trains[0];

  // Driving & Cab states
  const [wiperActive, setWiperActive] = useState<boolean>(true);
  const [cabLightOn, setCabLightOn] = useState<boolean>(true);
  const [hornActive, setHornActive] = useState<boolean>(false);
  const [hudCollapsed, setHudCollapsed] = useState<boolean>(false);
  const [currentThrottleNotch, setCurrentThrottleNotch] = useState<number>(0); // 0, 25, 50, 75, 100%
  const [currentBrakeNotch, setCurrentBrakeNotch] = useState<number>(0); // 0: REL, 1: B1 (25%), 2: B2 (50%), 3: B3 (75%), 4: EMG (100%)
  const [hoveredControl, setHoveredControl] = useState<string | null>(null);

  // 3D Object references for physical animation & raycast detection
  const modeKnobRef = useRef<THREE.Group | null>(null);
  const motoringLeverRef = useRef<THREE.Group | null>(null);
  const brakeLeverRef = useRef<THREE.Group | null>(null);
  const reverserKnobRef = useRef<THREE.Group | null>(null);
  const ebPlungerRef = useRef<THREE.Group | null>(null);
  const wiperArmRef = useRef<THREE.Group | null>(null);
  const speedNeedleRef = useRef<THREE.Mesh | null>(null);
  const bpNeedleRef = useRef<THREE.Mesh | null>(null);
  const effortNeedleRef = useRef<THREE.Mesh | null>(null);
  const dmiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dmiTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const cctvCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cctvTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const cabLightRef = useRef<THREE.PointLight | null>(null);

  // Cabin look rotation
  const lookAngleRef = useRef({ yaw: 0, pitch: -0.06 });
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const totalDragDistanceRef = useRef(0);

  // Handle Throttle notch change
  const setThrottle = (pct: number) => {
    setCurrentThrottleNotch(pct);
    setCurrentBrakeNotch(0); // Release brake when advancing throttle
    sound.playLeverNotch();
    engine.setTrainThrottle(pct / 100);
    onRefresh();
  };

  // Handle Brake notch change
  const setBrake = (notch: number) => {
    setCurrentBrakeNotch(notch);
    sound.playLeverNotch();
    sound.playAirBrakeHiss();

    if (notch === 0) {
      // Release
      engine.applyBrake(0);
    } else if (notch === 1) {
      // Min service B1
      setCurrentThrottleNotch(0);
      engine.applyBrake(0.25);
    } else if (notch === 2) {
      // Full service B2
      setCurrentThrottleNotch(0);
      engine.applyBrake(0.5);
    } else if (notch === 3) {
      // Heavy service B3
      setCurrentThrottleNotch(0);
      engine.applyBrake(0.85);
    } else {
      // Emergency EMG
      handleEmergencyBrake();
      return;
    }
    onRefresh();
  };

  // Handle ATO/ATP Mode Selector Rotary Knob Click
  const cycleATOMode = () => {
    if (!train) return;
    sound.playKnobClick();
    const modes: ATOMode[] = ['MANUAL', 'ASSISTED', 'FULL_AUTO'];
    const currentIndex = modes.indexOf(train.atoMode);
    const nextMode = modes[(currentIndex + 1) % modes.length];
    engine.setATOMode(nextMode);
    if (nextMode !== 'MANUAL') {
      setCurrentThrottleNotch(0);
      setCurrentBrakeNotch(0);
    }
    onRefresh();
  };

  // Keyboard driving shortcuts inside Cabin
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;

      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = Math.min(100, currentThrottleNotch + 25);
        setThrottle(next);
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        e.preventDefault();
        const next = Math.max(0, currentThrottleNotch - 25);
        setThrottle(next);
      } else if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        const nextBrake = Math.min(3, currentBrakeNotch + 1);
        setBrake(nextBrake);
      } else if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        const prevBrake = Math.max(0, currentBrakeNotch - 1);
        setBrake(prevBrake);
      } else if (e.key === 'm' || e.key === 'M') {
        cycleATOMode();
      } else if (e.key === 'h' || e.key === 'H') {
        handleHorn();
      } else if (e.key === 'b' || e.key === 'B') {
        sound.playBellChime();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentThrottleNotch, currentBrakeNotch, train?.atoMode, engine]);

  const handleHorn = () => {
    setHornActive(true);
    sound.playTrainWhistle();
    setTimeout(() => setHornActive(false), 900);
  };

  const handleEmergencyBrake = () => {
    if (train) {
      train.atpIntervention = true;
      train.speedKmh = 0;
      setCurrentThrottleNotch(0);
      setCurrentBrakeNotch(4);
      sound.playAtpWarning();
      sound.playAirBrakeHiss();
      engine.addLog(`3D CABIN: Driver pulled emergency brake handle on ${train.code}!`, 'alert');
      onRefresh();
    }
  };

  const handleResetBrake = () => {
    if (train) {
      train.atpIntervention = false;
      train.speedKmh = 0;
      setCurrentThrottleNotch(0);
      setCurrentBrakeNotch(0);
      sound.playAirBrakeHiss();
      engine.addLog(`3D CABIN: Emergency brake reset acknowledged. Ready for manual driving.`, 'info');
      onRefresh();
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 1. Three.js Scene, Camera & Renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1424);

    const camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / container.clientHeight,
      0.1,
      250
    );
    camera.position.set(0, 1.44, 0.22); // Ergonomic driver view looking down at console

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    // Studio Environment Reflections for metallic levers & glass
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 2. Interior Lighting
    const ambientLight = new THREE.AmbientLight(0x64748b, 0.6);
    scene.add(ambientLight);

    const cabCeilingLight = new THREE.PointLight(0xffeedd, 2.2, 5.0);
    cabCeilingLight.position.set(0, 2.3, 0);
    scene.add(cabCeilingLight);
    cabLightRef.current = cabCeilingLight;

    // Console spot light illuminating the physical desk levers and mode knob
    const deskSpot = new THREE.SpotLight(0xecfeff, 1.5, 4.0, Math.PI / 4, 0.4);
    deskSpot.position.set(0, 1.8, -0.2);
    deskSpot.target.position.set(0, 0.85, -0.85);
    scene.add(deskSpot);
    scene.add(deskSpot.target);

    const sunLight = new THREE.DirectionalLight(0xfef08a, 1.35);
    sunLight.position.set(12, 25, -35);
    scene.add(sunLight);

    // 3. World Outside Windshield (Moving tracks, catenary, signals, trees)
    const outsideWorldGroup = new THREE.Group();
    buildOutsideRailway(outsideWorldGroup);
    scene.add(outsideWorldGroup);

    // 4. Complete Detailed 3D Driver Cabin Console with Physical Levers & Rotary Knob
    const interactiveMeshes: THREE.Object3D[] = [];

    buildFullCabinInterior(
      scene,
      interactiveMeshes,
      modeKnobRef,
      motoringLeverRef,
      brakeLeverRef,
      reverserKnobRef,
      ebPlungerRef,
      wiperArmRef,
      dmiCanvasRef,
      dmiTextureRef,
      cctvCanvasRef,
      cctvTextureRef,
      speedNeedleRef,
      bpNeedleRef,
      effortNeedleRef
    );

    // Raycasting for interactive 3D desk controls
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const getRaycastHit = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(interactiveMeshes, true);
      if (intersects.length > 0) {
        let obj: THREE.Object3D | null = intersects[0].object;
        while (obj && !obj.userData?.controlId) {
          obj = obj.parent;
        }
        return obj?.userData?.controlId || null;
      }
      return null;
    };

    // Mouse drag handlers to look around cabin or click controls
    const onMouseDown = (e: MouseEvent) => {
      isDraggingRef.current = true;
      dragStartRef.current = { x: e.clientX, y: e.clientY };
      totalDragDistanceRef.current = 0;
    };

    const onMouseMove = (e: MouseEvent) => {
      const hit = getRaycastHit(e.clientX, e.clientY);
      setHoveredControl(hit);
      renderer.domElement.style.cursor = hit ? 'pointer' : isDraggingRef.current ? 'grabbing' : 'grab';

      if (!isDraggingRef.current) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      totalDragDistanceRef.current += Math.abs(dx) + Math.abs(dy);
      dragStartRef.current = { x: e.clientX, y: e.clientY };

      lookAngleRef.current.yaw = Math.max(
        -0.85,
        Math.min(0.85, lookAngleRef.current.yaw - dx * 0.005)
      );
      lookAngleRef.current.pitch = Math.max(
        -0.5,
        Math.min(0.38, lookAngleRef.current.pitch - dy * 0.005)
      );
    };

    const onMouseUp = (e: MouseEvent) => {
      // If mouse moved less than 6px total, consider it a 3D click!
      if (totalDragDistanceRef.current < 6) {
        const hit = getRaycastHit(e.clientX, e.clientY);
        if (hit) {
          handleControlClick(hit);
        }
      }
      isDraggingRef.current = false;
    };

    const handleControlClick = (controlId: string) => {
      if (controlId === 'MODE_KNOB') {
        cycleATOMode();
      } else if (controlId === 'MOTORING_LEVER') {
        // Step motoring power forward: 0 -> 25 -> 50 -> 75 -> 100 -> 0
        const notches = [0, 25, 50, 75, 100];
        const nextIdx = (notches.indexOf(currentThrottleNotch) + 1) % notches.length;
        setThrottle(notches[nextIdx]);
      } else if (controlId === 'BRAKE_LEVER') {
        // Step braking: REL -> B1 -> B2 -> B3 -> REL
        const nextBrake = (currentBrakeNotch + 1) % 4;
        setBrake(nextBrake);
      } else if (controlId === 'EB_PLUNGER') {
        if (engine.state.trains[0]?.atpIntervention) {
          handleResetBrake();
        } else {
          handleEmergencyBrake();
        }
      } else if (controlId === 'HORN_ROPE') {
        handleHorn();
      } else if (controlId === 'REVERSER') {
        sound.playKnobClick();
        engine.addLog(`REVERSER: Forward position locked. Direction valid.`, 'info');
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    // Window Resize
    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    // Animation Loop
    let animId: number;
    let lastTime = performance.now();
    let wiperAngle = 0;
    let wiperDir = 1;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      // Advance physics simulation
      engine.update(dt);

      const activeTrain = engine.state.trains[0];
      const speed = activeTrain?.speedKmh || 0;

      // Animate outside track moving towards train based on actual speed
      outsideWorldGroup.position.z += (speed * 0.3) * dt;
      if (outsideWorldGroup.position.z > 30) {
        outsideWorldGroup.position.z -= 30;
      }

      // Windshield Wiper sweep
      if (wiperArmRef.current && wiperActive) {
        wiperAngle += wiperDir * dt * 3.4;
        if (wiperAngle > 0.95) wiperDir = -1;
        if (wiperAngle < -0.2) wiperDir = 1;
        wiperArmRef.current.rotation.z = wiperAngle;
      }

      // Physical Mode Knob Rotation Animation:
      // MANUAL = -0.78 rad (-45°), ASSISTED = 0 rad (0°), FULL_AUTO = +0.78 rad (+45°)
      if (modeKnobRef.current && activeTrain) {
        const targetRot =
          activeTrain.atoMode === 'MANUAL'
            ? -0.785
            : activeTrain.atoMode === 'ASSISTED'
            ? 0
            : 0.785;
        modeKnobRef.current.rotation.y = THREE.MathUtils.damp(
          modeKnobRef.current.rotation.y,
          targetRot,
          14,
          dt
        );
      }

      // Physical Motoring (Traction) Lever Tilt Animation:
      // Neutral = 0 rad, P4 full power = -0.55 rad (pushed forward)
      if (motoringLeverRef.current && activeTrain) {
        const powerRatio =
          activeTrain.atoMode === 'MANUAL'
            ? currentThrottleNotch / 100
            : activeTrain.targetSpeedKmh > 0
            ? Math.min(1, activeTrain.speedKmh / (activeTrain.targetSpeedKmh || 1))
            : 0;
        const targetMotoringRot = -powerRatio * 0.55;
        motoringLeverRef.current.rotation.x = THREE.MathUtils.damp(
          motoringLeverRef.current.rotation.x,
          targetMotoringRot,
          12,
          dt
        );
      }

      // Physical Brake Lever Tilt Animation:
      // Release = 0 rad, Full service / Emergency = +0.55 rad (pulled back toward driver)
      if (brakeLeverRef.current && activeTrain) {
        let brakeTarget = 0;
        if (activeTrain.atpIntervention) {
          brakeTarget = 0.58;
        } else if (currentBrakeNotch > 0) {
          brakeTarget = (currentBrakeNotch / 4) * 0.58;
        } else if (speed > 0 && activeTrain.targetSpeedKmh === 0) {
          brakeTarget = 0.35;
        }
        brakeLeverRef.current.rotation.x = THREE.MathUtils.damp(
          brakeLeverRef.current.rotation.x,
          brakeTarget,
          14,
          dt
        );
      }

      // Update DMI 2D Canvas Display
      if (dmiCanvasRef.current && dmiTextureRef.current && activeTrain) {
        drawHighFidelityDMI(dmiCanvasRef.current, activeTrain, currentThrottleNotch, currentBrakeNotch);
        dmiTextureRef.current.needsUpdate = true;
      }

      // Update Secondary CCTV & Telemetry Screen
      if (cctvCanvasRef.current && cctvTextureRef.current && activeTrain) {
        drawSecondaryConsoleScreen(cctvCanvasRef.current, activeTrain, engine);
        cctvTextureRef.current.needsUpdate = true;
      }

      // Analog Gauge Needles
      if (speedNeedleRef.current) {
        const angle = -Math.PI * 0.75 + (speed / 100) * (Math.PI * 1.5);
        speedNeedleRef.current.rotation.z = angle;
      }
      if (bpNeedleRef.current && activeTrain) {
        const bpPressure = activeTrain.atpIntervention
          ? 0
          : Math.max(0, 5.0 - currentBrakeNotch * 1.25);
        const angle = -Math.PI * 0.75 + (bpPressure / 8) * (Math.PI * 1.5);
        bpNeedleRef.current.rotation.z = angle;
      }
      if (effortNeedleRef.current && activeTrain) {
        const effort = speed < activeTrain.targetSpeedKmh ? 75 : 15;
        const angle = -Math.PI * 0.75 + (effort / 100) * (Math.PI * 1.5);
        effortNeedleRef.current.rotation.z = angle;
      }

      // Subtle mechanical vibration/bobbing at speed
      const bobY = speed > 3 ? Math.sin(now * 0.014) * 0.007 : 0;
      const bobX = speed > 3 ? Math.cos(now * 0.008) * 0.004 : 0;

      const euler = new THREE.Euler(
        lookAngleRef.current.pitch + bobY,
        lookAngleRef.current.yaw + bobX,
        0,
        'YXZ'
      );
      camera.quaternion.setFromEuler(euler);

      renderer.render(scene, camera);
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      dom.removeEventListener('mousedown', onMouseDown);
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [engine, wiperActive, cabLightOn, currentThrottleNotch, currentBrakeNotch]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-stone-950 font-sans">
      {/* 3D WebGL Canvas */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Interactive 3D Hover Tooltip Pill */}
      {hoveredControl && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 pointer-events-none bg-slate-900/95 border border-cyan-500/60 text-cyan-200 px-4 py-1.5 rounded-full shadow-2xl font-mono text-xs flex items-center gap-2 animate-pulse">
          <span className="w-2 h-2 rounded-full bg-cyan-400" />
          <span>
            {hoveredControl === 'MODE_KNOB' && 'Click Rotary Knob: Switch ATP / ATO Mode'}
            {hoveredControl === 'MOTORING_LEVER' && 'Click Motoring Lever: Notch Traction Power (W/S)'}
            {hoveredControl === 'BRAKE_LEVER' && 'Click Brake Lever: Apply Air Brake (X/Z)'}
            {hoveredControl === 'EB_PLUNGER' && 'Click Mushroom Button: Emergency Brake Trip'}
            {hoveredControl === 'HORN_ROPE' && 'Click Horn: Sound Warning (H)'}
            {hoveredControl === 'REVERSER' && 'Reverser: Forward Interlocked'}
          </span>
        </div>
      )}

      {/* Top Cab Control Bar & Key Hints */}
      <div className="absolute top-4 left-6 right-6 flex items-center justify-between pointer-events-none">
        <div className="pointer-events-auto bg-[#0a101d]/95 border border-slate-700/80 px-4 py-2 rounded-2xl shadow-xl flex items-center gap-4 text-xs font-mono">
          <span className="font-bold text-emerald-400">CABIN DESK ACTIVE</span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-300">
            Click 3D Desk Controls or Keys: <strong>W/S</strong> Motoring · <strong>X/Z</strong> Brake · <strong>M</strong> Mode Knob
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-amber-300">
            Mode: <strong>{train?.atoMode}</strong>
          </span>
        </div>

        {/* Quick Actions (Horn, Bell, Wiper, Cab Light) */}
        <div className="pointer-events-auto flex items-center gap-2 bg-[#0a101d]/95 border border-slate-700/80 p-1.5 rounded-2xl shadow-xl">
          <button
            onClick={handleHorn}
            className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold transition flex items-center gap-1.5 ${
              hornActive
                ? 'bg-amber-500 text-stone-950 scale-95'
                : 'bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40'
            }`}
            title="Press H or Click"
          >
            📯 Horn (H)
          </button>
          <button
            onClick={() => sound.playBellChime()}
            className="px-3 py-1.5 rounded-xl font-mono text-xs bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/40 transition"
            title="Press B or Click"
          >
            🔔 Bell (B)
          </button>
          <button
            onClick={() => setWiperActive(!wiperActive)}
            className={`px-3 py-1.5 rounded-xl font-mono text-xs transition border ${
              wiperActive
                ? 'bg-cyan-600/20 border-cyan-500/40 text-cyan-300'
                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
            }`}
          >
            Wiper: {wiperActive ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={() => {
              const next = !cabLightOn;
              setCabLightOn(next);
              if (cabLightRef.current) cabLightRef.current.intensity = next ? 2.2 : 0.4;
            }}
            className="px-3 py-1.5 rounded-xl font-mono text-xs bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition"
          >
            Cab Light: {cabLightOn ? 'ON' : 'DIM'}
          </button>
        </div>
      </div>

      {/* Ergonomic Bottom Driver Console Dock */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 w-full max-w-4xl px-4 pointer-events-none">
        <div className="pointer-events-auto bg-[#0c121e]/95 border border-slate-700/90 rounded-2xl p-4 shadow-2xl backdrop-blur-md">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-bold text-white uppercase tracking-wider">
                Physical Driver Desk Controls
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-[11px] font-mono text-emerald-400">
                Speed: <strong>{Math.round(train?.speedKmh || 0)} km/h</strong> (ATP Limit: {train?.atpEnforcedSpeedKmh} km/h)
              </span>
            </div>

            <button
              onClick={() => setHudCollapsed(!hudCollapsed)}
              className="text-xs text-slate-400 hover:text-white px-2 py-0.5 rounded bg-slate-800 transition"
            >
              {hudCollapsed ? '▴ Show Desk Panel' : '▾ Hide Desk Panel'}
            </button>
          </div>

          {!hudCollapsed && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-center">
              {/* 1. Mode Rotary Knob Control (3 cols) */}
              <div className="md:col-span-3 space-y-1 bg-slate-900/60 border border-slate-800 p-2 rounded-xl">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>ATO / ATP Knob:</span>
                  <span className="text-amber-400 font-bold">{train?.atoMode}</span>
                </div>
                <div className="grid grid-cols-3 gap-1 font-mono text-[10px]">
                  {(['MANUAL', 'ASSISTED', 'FULL_AUTO'] as ATOMode[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => {
                        sound.playKnobClick();
                        engine.setATOMode(m);
                        if (m !== 'MANUAL') {
                          setCurrentThrottleNotch(0);
                          setCurrentBrakeNotch(0);
                        }
                        onRefresh();
                      }}
                      className={`py-1.5 px-0.5 rounded border text-center transition font-bold ${
                        train?.atoMode === m
                          ? 'bg-amber-600 text-white border-amber-400 shadow-md'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      {m === 'MANUAL' ? 'MAN' : m === 'ASSISTED' ? 'ASST' : 'AUTO'}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Motoring Lever Notches (N, P1, P2, P3, P4) (4 cols) */}
              <div className="md:col-span-4 space-y-1 bg-slate-900/60 border border-slate-800 p-2 rounded-xl">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>Motoring Lever:</span>
                  <span className="text-emerald-400 font-bold">
                    {currentThrottleNotch === 0 ? 'N (Neutral)' : `P${currentThrottleNotch / 25} (${currentThrottleNotch}%)`}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1 font-mono text-xs">
                  {[0, 25, 50, 75, 100].map((notch) => (
                    <button
                      key={notch}
                      onClick={() => setThrottle(notch)}
                      className={`py-1.5 rounded-lg border text-center transition font-bold ${
                        currentThrottleNotch === notch
                          ? 'bg-emerald-600 text-white border-emerald-400 shadow-md'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      {notch === 0 ? 'N' : `P${notch / 25}`}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Train Air Brake Lever Notches (REL, B1, B2, B3, EMG) (3 cols) */}
              <div className="md:col-span-3 space-y-1 bg-slate-900/60 border border-slate-800 p-2 rounded-xl">
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>Brake Lever:</span>
                  <span className="text-rose-400 font-bold">
                    {currentBrakeNotch === 0
                      ? 'REL (Run)'
                      : currentBrakeNotch === 4
                      ? 'EMG'
                      : `B${currentBrakeNotch}`}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1 font-mono text-[11px]">
                  {[
                    { id: 0, label: 'REL' },
                    { id: 1, label: 'B1' },
                    { id: 2, label: 'B2' },
                    { id: 3, label: 'B3' },
                  ].map((b) => (
                    <button
                      key={b.id}
                      onClick={() => setBrake(b.id)}
                      className={`py-1.5 rounded-lg border text-center transition font-bold ${
                        currentBrakeNotch === b.id
                          ? 'bg-rose-600 text-white border-rose-400 shadow-md'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Emergency Trip Handle (2 cols) */}
              <div className="md:col-span-2">
                {train?.atpIntervention ? (
                  <button
                    onClick={handleResetBrake}
                    className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-mono text-xs font-bold uppercase transition"
                  >
                    Reset Trip
                  </button>
                ) : (
                  <button
                    onClick={handleEmergencyBrake}
                    className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-mono text-xs font-bold uppercase transition shadow-lg shadow-rose-950/50"
                  >
                    EB Trip
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// --- Procedural 3D Cabin Builder with Interactive Physical Controls ---
function buildFullCabinInterior(
  scene: THREE.Scene,
  interactiveMeshes: THREE.Object3D[],
  modeKnobRef: React.MutableRefObject<THREE.Group | null>,
  motoringLeverRef: React.MutableRefObject<THREE.Group | null>,
  brakeLeverRef: React.MutableRefObject<THREE.Group | null>,
  reverserKnobRef: React.MutableRefObject<THREE.Group | null>,
  ebPlungerRef: React.MutableRefObject<THREE.Group | null>,
  wiperArmRef: React.MutableRefObject<THREE.Group | null>,
  dmiCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>,
  dmiTextureRef: React.MutableRefObject<THREE.CanvasTexture | null>,
  cctvCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>,
  cctvTextureRef: React.MutableRefObject<THREE.CanvasTexture | null>,
  speedNeedleRef: React.MutableRefObject<THREE.Mesh | null>,
  bpNeedleRef: React.MutableRefObject<THREE.Mesh | null>,
  effortNeedleRef: React.MutableRefObject<THREE.Mesh | null>
) {
  // PBR Materials
  const deskMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.65,
    metalness: 0.45,
  });
  const darkWallMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.8,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.15,
    metalness: 0.95,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.25,
    metalness: 0.9,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.14,
    roughness: 0.04,
    transmission: 0.95,
    ior: 1.52,
  });

  // 1. Heavy Windshield Frame & Glass
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.9), glassMat);
  windshield.position.set(0, 1.62, -1.82);
  scene.add(windshield);

  // Pillars & Roof Trim
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.85 });
  const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 0.2), pillarMat);
  leftPillar.position.set(-1.9, 1.62, -1.8);
  scene.add(leftPillar);
  const rightPillar = leftPillar.clone();
  rightPillar.position.set(1.9, 1.62, -1.8);
  scene.add(rightPillar);
  const topPillar = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.2, 0.2), pillarMat);
  topPillar.position.set(0, 2.58, -1.8);
  scene.add(topPillar);

  // Windshield Wiper
  const wiperGroup = new THREE.Group();
  wiperGroup.position.set(0.35, 0.85, -1.78);
  const wiperBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.15, 0.02), chromeMat);
  wiperBlade.position.set(0, 0.58, 0);
  wiperGroup.add(wiperBlade);
  scene.add(wiperGroup);
  wiperArmRef.current = wiperGroup;

  // 2. Wrap-Around Curved Driver Console Desk
  const mainDesk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.9, 1.5), deskMat);
  mainDesk.position.set(0, 0.72, -1.1);
  mainDesk.rotation.x = 0.22;
  scene.add(mainDesk);

  // Side Consoles (Left & Right Wings)
  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 1.4), deskMat);
  leftWing.position.set(-1.6, 0.75, -0.85);
  leftWing.rotation.y = 0.35;
  scene.add(leftWing);

  const rightWing = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 1.4), deskMat);
  rightWing.position.set(1.6, 0.75, -0.85);
  rightWing.rotation.y = -0.35;
  scene.add(rightWing);

  // 3. Primary DMI ETCS Display Screen (Center-Left)
  const dmiCanvas = document.createElement('canvas');
  dmiCanvas.width = 512;
  dmiCanvas.height = 512;
  dmiCanvasRef.current = dmiCanvas;

  const dmiTexture = new THREE.CanvasTexture(dmiCanvas);
  dmiTexture.colorSpace = THREE.SRGBColorSpace;
  dmiTextureRef.current = dmiTexture;

  const dmiScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.92),
    new THREE.MeshBasicMaterial({ map: dmiTexture })
  );
  dmiScreen.position.set(-0.25, 1.08, -0.92);
  dmiScreen.rotation.x = -0.42;
  scene.add(dmiScreen);

  // Screen Bezel Frame
  const dmiFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 0.98, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.7 })
  );
  dmiFrame.position.copy(dmiScreen.position);
  dmiFrame.position.z -= 0.03;
  dmiFrame.rotation.copy(dmiScreen.rotation);
  scene.add(dmiFrame);

  // 4. Secondary Telemetry & CCTV Monitor (Right Center)
  const cctvCanvas = document.createElement('canvas');
  cctvCanvas.width = 512;
  cctvCanvas.height = 512;
  cctvCanvasRef.current = cctvCanvas;

  const cctvTexture = new THREE.CanvasTexture(cctvCanvas);
  cctvTexture.colorSpace = THREE.SRGBColorSpace;
  cctvTextureRef.current = cctvTexture;

  const cctvScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.75),
    new THREE.MeshBasicMaterial({ map: cctvTexture })
  );
  cctvScreen.position.set(0.75, 1.08, -0.92);
  cctvScreen.rotation.x = -0.42;
  scene.add(cctvScreen);

  // =========================================================================
  // 5. PHYSICAL CONTROLS ON DRIVER DESK
  // =========================================================================

  // --- A. Physical Rotary Selector Knob for ATP / ATO Mode Selection ---
  // Positioned directly below the primary DMI screen on the angled desk face
  const knobPanelGroup = new THREE.Group();
  knobPanelGroup.position.set(-0.25, 0.88, -0.74);
  knobPanelGroup.rotation.x = 0.22; // Aligned with desk slope

  // Backlit circular dial plate with mode text
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 256;
  plateCanvas.height = 256;
  const pCtx = plateCanvas.getContext('2d');
  if (pCtx) {
    pCtx.fillStyle = '#0f172a';
    pCtx.fillRect(0, 0, 256, 256);
    // Outer metallic ring
    pCtx.strokeStyle = '#38bdf8';
    pCtx.lineWidth = 8;
    pCtx.beginPath();
    pCtx.arc(128, 128, 116, 0, Math.PI * 2);
    pCtx.stroke();

    pCtx.fillStyle = '#94a3b8';
    pCtx.font = 'bold 20px "JetBrains Mono", monospace';
    pCtx.textAlign = 'center';
    pCtx.fillText('ATP / ATO MODE', 128, 38);

    // Left: ATP/MAN (-45 deg)
    pCtx.fillStyle = '#f59e0b';
    pCtx.fillText('MAN', 55, 95);
    // Center: ASST (0 deg)
    pCtx.fillStyle = '#38bdf8';
    pCtx.fillText('ASST', 128, 70);
    // Right: AUTO (+45 deg)
    pCtx.fillStyle = '#10b981';
    pCtx.fillText('AUTO', 200, 95);

    // Radial tick lines
    pCtx.strokeStyle = '#64748b';
    pCtx.lineWidth = 4;
    [-0.785, 0, 0.785].forEach((ang) => {
      const rx = 128 + Math.sin(ang) * 90;
      const ry = 128 - Math.cos(ang) * 90;
      pCtx.beginPath();
      pCtx.arc(rx, ry, 5, 0, Math.PI * 2);
      pCtx.fill();
    });
  }
  const plateTexture = new THREE.CanvasTexture(plateCanvas);
  plateTexture.colorSpace = THREE.SRGBColorSpace;

  const knobPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.02, 0.24),
    new THREE.MeshStandardMaterial({ map: plateTexture, roughness: 0.4, metalness: 0.6 })
  );
  knobPanelGroup.add(knobPlate);

  // Physical 3D Rotary Knob Body
  const knobBody = new THREE.Group();
  knobBody.position.set(0, 0.02, 0);

  // Fluted cylinder grip
  const knobCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.07, 0.05, 24),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.85 })
  );
  knobCylinder.position.y = 0.025;
  knobBody.add(knobCylinder);

  // Chrome pointer needle & glowing amber notch indicator
  const pointerArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.016, 0.06, 0.07),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.2, metalness: 0.9 })
  );
  pointerArm.position.set(0, 0.03, -0.035);
  knobBody.add(pointerArm);

  // Center cap screw
  const knobCap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.055, 16), chromeMat);
  knobCap.position.y = 0.028;
  knobBody.add(knobCap);

  knobPanelGroup.add(knobBody);
  modeKnobRef.current = knobBody;

  // Invisible hit proxy mesh for easy clicking in 3D
  const knobHitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.1, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  knobHitProxy.position.y = 0.04;
  knobHitProxy.userData = { controlId: 'MODE_KNOB' };
  knobPanelGroup.add(knobHitProxy);
  interactiveMeshes.push(knobHitProxy);

  scene.add(knobPanelGroup);

  // --- B. Physical Motoring (Traction) & Braking Dual-Lever Desk Console ---
  // Ergonomically mounted on the desk surface on the driver's left side
  const leverConsole = new THREE.Group();
  leverConsole.position.set(-0.75, 0.88, -0.74);
  leverConsole.rotation.x = 0.22;

  // Heavy cast-aluminum housing
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.7 });
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.52), housingMat);
  leverConsole.add(housing);

  // Polished guide quadrant arcs with detent notches
  const quadrantMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.95 });
  const leftQuadrant = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.42), quadrantMat);
  leftQuadrant.position.set(-0.12, 0.05, 0);
  leverConsole.add(leftQuadrant);

  const rightQuadrant = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.42), quadrantMat);
  rightQuadrant.position.set(0.12, 0.05, 0);
  leverConsole.add(rightQuadrant);

  // Quadrant Notches Textures (Left: N, P1, P2, P3, P4 / Right: REL, B1, B2, B3, EMG)
  const leftNotchPlate = createQuadrantLabelsCanvas(['N', 'P1', 'P2', 'P3', 'P4'], '#10b981');
  const leftPlateMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 0.4),
    new THREE.MeshBasicMaterial({ map: leftNotchPlate, transparent: true })
  );
  leftPlateMesh.rotation.x = -Math.PI / 2;
  leftPlateMesh.position.set(-0.19, 0.045, 0);
  leverConsole.add(leftPlateMesh);

  const rightNotchPlate = createQuadrantLabelsCanvas(['REL', 'B1', 'B2', 'B3', 'EMG'], '#ef4444');
  const rightPlateMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 0.4),
    new THREE.MeshBasicMaterial({ map: rightNotchPlate, transparent: true })
  );
  rightPlateMesh.rotation.x = -Math.PI / 2;
  rightPlateMesh.position.set(0.19, 0.045, 0);
  leverConsole.add(rightPlateMesh);

  // 1. Motoring (Traction) Lever
  const motoringPivot = new THREE.Group();
  motoringPivot.position.set(-0.12, 0.04, 0);

  const motoringShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 12), chromeMat);
  motoringShaft.position.set(0, 0.16, 0);
  motoringPivot.add(motoringShaft);

  // Ergonomic Contoured Grip Handle (Emerald Green)
  const motoringGrip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.034, 0.12, 16),
    new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.3, metalness: 0.4 })
  );
  motoringGrip.rotation.z = Math.PI / 2;
  motoringGrip.position.set(0, 0.3, 0);
  motoringPivot.add(motoringGrip);

  // Hit Proxy for Motoring Lever
  const motoringHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.38, 0.38),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  motoringHitProxy.position.set(0, 0.18, 0);
  motoringHitProxy.userData = { controlId: 'MOTORING_LEVER' };
  motoringPivot.add(motoringHitProxy);
  interactiveMeshes.push(motoringHitProxy);

  leverConsole.add(motoringPivot);
  motoringLeverRef.current = motoringPivot;

  // 2. Train Air Brake Lever
  const brakePivot = new THREE.Group();
  brakePivot.position.set(0.12, 0.04, 0);

  const brakeShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 12), chromeMat);
  brakeShaft.position.set(0, 0.16, 0);
  brakePivot.add(brakeShaft);

  // Red Safety Brake Grip with finger latch
  const brakeGrip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.034, 0.12, 16),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.4 })
  );
  brakeGrip.rotation.z = Math.PI / 2;
  brakeGrip.position.set(0, 0.3, 0);
  brakePivot.add(brakeGrip);

  // Mechanical trigger latch
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.04), chromeMat);
  latch.position.set(0, 0.24, -0.03);
  brakePivot.add(latch);

  // Hit Proxy for Brake Lever
  const brakeHitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.38, 0.38),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  brakeHitProxy.position.set(0, 0.18, 0);
  brakeHitProxy.userData = { controlId: 'BRAKE_LEVER' };
  brakePivot.add(brakeHitProxy);
  interactiveMeshes.push(brakeHitProxy);

  leverConsole.add(brakePivot);
  brakeLeverRef.current = brakePivot;

  scene.add(leverConsole);

  // --- C. Mushroom Emergency Stop Button on Desk ---
  const ebGroup = new THREE.Group();
  ebGroup.position.set(0.24, 0.88, -0.74);
  ebGroup.rotation.x = 0.22;

  // Yellow warning collar
  const ebCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.075, 0.03, 24),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
  );
  ebCollar.position.y = 0.015;
  ebGroup.add(ebCollar);

  // Red mushroom plunger
  const ebCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25, metalness: 0.2 })
  );
  ebCap.position.y = 0.03;
  ebGroup.add(ebCap);

  const ebHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.1, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  ebHit.position.y = 0.04;
  ebHit.userData = { controlId: 'EB_PLUNGER' };
  ebGroup.add(ebHit);
  interactiveMeshes.push(ebHit);

  scene.add(ebGroup);
  ebPlungerRef.current = ebGroup;

  // --- D. Reverser Switch Knob ---
  const reverserGroup = new THREE.Group();
  reverserGroup.position.set(0.38, 0.88, -0.74);
  reverserGroup.rotation.x = 0.22;

  const revBase = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.12), darkWallMat);
  reverserGroup.add(revBase);

  const revLever = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.12, 12),
    brassMat
  );
  revLever.rotation.x = -Math.PI / 6;
  revLever.position.set(0, 0.05, 0);
  reverserGroup.add(revLever);

  const revHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.15, 0.14),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  revHit.position.y = 0.06;
  revHit.userData = { controlId: 'REVERSER' };
  reverserGroup.add(revHit);
  interactiveMeshes.push(revHit);

  scene.add(reverserGroup);
  reverserKnobRef.current = reverserGroup;

  // 6. Analog Dial Gauges on Left Console (MR/BP, BC, Ammeter)
  buildAnalogGauge(scene, -0.85, 1.15, -1.05, 'BP / MR', bpNeedleRef);
  buildAnalogGauge(scene, -0.85, 1.38, -1.12, 'EFFORT', effortNeedleRef);

  // 7. Overhead Horn Pull Rope
  const hornGroup = new THREE.Group();
  hornGroup.position.set(0.1, 2.15, -0.7);

  const hornLever = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 8), brassMat);
  hornLever.rotation.z = Math.PI / 4;
  hornGroup.add(hornLever);

  const hornHit = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hornHit.userData = { controlId: 'HORN_ROPE' };
  hornGroup.add(hornHit);
  interactiveMeshes.push(hornHit);

  scene.add(hornGroup);
}

// Helper: create 2D canvas texture for quadrant notch labels
function createQuadrantLabelsCanvas(labels: string[], activeColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 512);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 128, 512);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 120, 504);

    const step = 512 / labels.length;
    labels.forEach((label, i) => {
      const y = step * (i + 0.5);
      ctx.fillStyle = i === 0 ? '#94a3b8' : activeColor;
      ctx.font = 'bold 36px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, 64, y + 12);

      // Horizontal notch line
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, step * i);
      ctx.lineTo(118, step * i);
      ctx.stroke();
    });
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Helper: Build Backlit Analog Gauge Dial
function buildAnalogGauge(
  scene: THREE.Scene,
  x: number,
  y: number,
  z: number,
  label: string,
  needleRef: React.MutableRefObject<THREE.Mesh | null>
) {
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.04, 24),
    new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.6 })
  );
  ring.rotation.x = Math.PI / 2 + 0.35;
  ring.position.set(x, y, z);
  scene.add(ring);

  // Dial face (glow white)
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.11, 24),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  );
  face.position.set(x, y, z + 0.022);
  face.rotation.x = -0.35;
  scene.add(face);

  // Red Needle
  const needle = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.1, 0.005),
    new THREE.MeshBasicMaterial({ color: 0xdc2626 })
  );
  needle.position.set(x, y, z + 0.025);
  needle.rotation.x = -0.35;
  scene.add(needle);
  needleRef.current = needle;
}

// 2D Canvas Painter for Primary DMI ETCS Screen
function drawHighFidelityDMI(
  canvas: HTMLCanvasElement,
  train: any,
  throttleNotch: number,
  brakeNotch: number
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#050b14';
  ctx.fillRect(0, 0, 512, 512);

  // Top Ribbon
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 45);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.fillText('ETCS LEVEL 2 · ONBOARD SUPERVISION UNIT', 20, 28);

  // Circular Speedometer Arc
  const cx = 256;
  const cy = 205;
  const r = 115;

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();

  // ATP Speed Ceiling Hook Arc (Amber)
  const atpRatio = Math.min(1, train.atpEnforcedSpeedKmh / 100);
  ctx.strokeStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 0.75 + atpRatio * Math.PI * 1.5);
  ctx.stroke();

  // Actual Speed Arc (Emerald or Rose if overspeed)
  const speedRatio = Math.min(1, train.speedKmh / 100);
  ctx.strokeStyle = train.speedKmh > train.atpEnforcedSpeedKmh ? '#ef4444' : '#10b981';
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 0.75 + speedRatio * Math.PI * 1.5);
  ctx.stroke();

  // Center Speed Numbers
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(Math.round(train.speedKmh).toString(), cx, cy + 18);

  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('KM / H', cx, cy + 44);

  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  ctx.fillText(`ATP CEILING: ${train.atpEnforcedSpeedKmh} KM/H`, cx, cy + 85);

  // Driver Throttle Notch & Mode Indicator
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(30, 335, 452, 70);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(30, 335, 452, 70);

  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(
    `MOTORING: ${throttleNotch === 0 ? 'N (OFF)' : `P${throttleNotch / 25} (${throttleNotch}%)`}`,
    45,
    362
  );

  ctx.fillStyle = brakeNotch > 0 ? '#ef4444' : '#94a3b8';
  ctx.fillText(
    `BRAKE: ${brakeNotch === 0 ? 'RELEASED' : brakeNotch === 4 ? 'EMERGENCY TRIP' : `B${brakeNotch}`}`,
    260,
    362
  );

  ctx.fillStyle = '#38bdf8';
  ctx.font = '13px "JetBrains Mono", monospace';
  ctx.fillText(`TARGET DISTANCE: ${train.atpTargetDistanceMeters} METERS`, 45, 390);

  // Bottom Warning / Status Strip
  ctx.fillStyle = train.atpIntervention ? '#ef4444' : '#10b981';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.fillText(
    train.atpIntervention ? '⚠️ EMERGENCY BRAKE TRIPPED' : `ATO MODE: ${train.atoMode}`,
    45,
    455
  );

  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px "JetBrains Mono", monospace';
  ctx.fillText(train.atpTargetReason, 45, 482);
}

// 2D Canvas Painter for Secondary Console Screen (Track map & pressures)
function drawSecondaryConsoleScreen(canvas: HTMLCanvasElement, train: any, engine: RailEngine) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#030712';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 45);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.fillText('DIAGNOSTICS & TELEMETRY UNIT', 20, 28);

  // Brake Pressures Bar
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.fillText('PNEUMATIC BRAKE PRESSURES:', 30, 85);

  // Main Res
  ctx.fillStyle = '#38bdf8';
  ctx.font = '14px "JetBrains Mono", monospace';
  ctx.fillText('MAIN RESERVOIR (MR): 9.2 BAR', 30, 115);

  // Brake Pipe
  const bp = train.atpIntervention ? 0 : 5.0;
  ctx.fillStyle = bp < 3 ? '#ef4444' : '#10b981';
  ctx.fillText(`BRAKE PIPE (BP): ${bp.toFixed(1)} BAR`, 30, 140);

  // Traction Effort
  ctx.fillStyle = '#f59e0b';
  ctx.fillText(`TRACTIVE EFFORT: ${Math.round(train.speedKmh * 1.8)} kN`, 30, 165);

  // Route & Current Block Box
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(30, 210, 452, 140);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(30, 210, 452, 140);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.fillText('CURRENT ROUTE BLOCK:', 50, 245);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(train.currentBlockId, 50, 280);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '14px "JetBrains Mono", monospace';
  ctx.fillText(`Passengers Onboard: ${train.passengers}`, 50, 315);

  // Bottom Notice
  ctx.fillStyle = '#64748b';
  ctx.font = '13px "JetBrains Mono", monospace';
  ctx.fillText('FAIL-SAFE INTERLOCKING MONITORED', 50, 450);
}

// Scenery Outside Windshield
function buildOutsideRailway(group: THREE.Group) {
  // Ground
  const groundGeo = new THREE.PlaneGeometry(120, 240);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ color: 0x2e4a1e, roughness: 0.95 })
  );
  ground.position.y = -0.55;
  group.add(ground);

  // Steel Rails (Dark weathered railway steel)
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    metalness: 0.88,
    roughness: 0.38,
  });

  const rail1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 240), railMat);
  rail1.position.set(-0.8, 0, 0);
  group.add(rail1);

  const rail2 = rail1.clone();
  rail2.position.set(0.8, 0, 0);
  group.add(rail2);

  // Dark Creosote Wooden Sleepers along line
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x1c130d, roughness: 0.95 });
  for (let z = -120; z <= 120; z += 2.2) {
    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.38), sleeperMat);
    sleeper.position.set(0, -0.06, z);
    group.add(sleeper);
  }

  // Catenary Masts / Telegraph Poles with cross arms
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85 });
  for (let z = -110; z <= 110; z += 28) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 7.5, 8), poleMat);
    pole.position.set(3.8, 3.75, z);
    group.add(pole);

    const crossArm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.12), poleMat);
    crossArm.position.set(2.6, 7.2, z);
    group.add(crossArm);

    // Catenary wire snippet
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 28, 6), poleMat);
    wire.rotation.x = Math.PI / 2;
    wire.position.set(1.4, 7.1, z);
    group.add(wire);
  }

  // Pine trees alongside track corridor
  const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
  const treePineMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85, flatShading: true });

  const treeZ = [-95, -70, -45, -20, 5, 30, 55, 80, 105];
  treeZ.forEach((z, i) => {
    const side = i % 2 === 0 ? 6.5 : -6.5;
    const tree = new THREE.Group();
    tree.position.set(side, 0, z);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.35, 2, 6), treeTrunkMat);
    trunk.position.y = 1;
    tree.add(trunk);

    const foliage = new THREE.Mesh(new THREE.ConeGeometry(2, 4, 6), treePineMat);
    foliage.position.y = 3.5;
    tree.add(foliage);

    group.add(tree);
  });
}
