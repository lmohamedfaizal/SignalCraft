import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RailEngine } from '../simulation/railEngine';
import { TimeOfDay } from '../types/railway';
import { sound } from '../services/soundEffects';

interface ScenicView3DProps {
  engine: RailEngine;
  timeOfDay: TimeOfDay;
  onSelectTrain?: (trainId: string) => void;
  onSelectSwitch?: (switchId: string) => void;
  onSelectSignal?: (signalId: string) => void;
}

type CameraPreset = 'ORBIT' | 'CHASE' | 'STATION' | 'CAB_PULL';

export const ScenicView3D: React.FC<ScenicView3DProps> = ({
  engine,
  timeOfDay,
  onSelectTrain,
  onSelectSwitch,
  onSelectSignal,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('ORBIT');

  // Camera angles
  const cameraAngleRef = useRef({ theta: Math.PI / 4, phi: Math.PI / 3.8, radius: 46 });
  const cameraTargetRef = useRef(new THREE.Vector3(0, 1, 0));
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const isRightDragRef = useRef(false);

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

    // 1. Three.js Scene & Lighting
    const scene = new THREE.Scene();

    const getAtmosphereColors = () => {
      if (timeOfDay === 'NIGHT') {
        return { sky: 0x09111e, fogDensity: 0.014, sunColor: 0x38bdf8, sunInt: 0.35, hemiSky: 0x1e293b, hemiGround: 0x020617, exposure: 0.85 };
      }
      if (timeOfDay === 'SUNSET') {
        return { sky: 0x9a3412, fogDensity: 0.011, sunColor: 0xf97316, sunInt: 1.4, hemiSky: 0xfed7aa, hemiGround: 0x451a03, exposure: 1.15 };
      }
      if (timeOfDay === 'DAWN') {
        return { sky: 0xbfdbfe, fogDensity: 0.010, sunColor: 0xfde047, sunInt: 1.1, hemiSky: 0xdbeafe, hemiGround: 0x14532d, exposure: 1.1 };
      }
      // DAY: Vibrant cozy countryside
      return { sky: 0xbae6fd, fogDensity: 0.009, sunColor: 0xfffbeb, sunInt: 1.45, hemiSky: 0xfef9c3, hemiGround: 0x2e7d32, exposure: 1.25 };
    };

    const atmo = getAtmosphereColors();
    scene.background = new THREE.Color(atmo.sky);
    scene.fog = new THREE.FogExp2(atmo.sky, atmo.fogDensity);

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.5,
      300
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = atmo.exposure;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    // Studio Environment Reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Lighting Setup
    const hemiLight = new THREE.HemisphereLight(atmo.hemiSky, atmo.hemiGround, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(atmo.sunColor, atmo.sunInt);
    sunLight.position.set(38, 55, 30);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 130;
    sunLight.shadow.camera.left = -50;
    sunLight.shadow.camera.right = 50;
    sunLight.shadow.camera.top = 50;
    sunLight.shadow.camera.bottom = -50;
    sunLight.shadow.bias = -0.0004;
    scene.add(sunLight);

    // 2. High-Fidelity 3D Terrain, River & Countryside
    const riverMesh = buildRealisticLandscape(scene, timeOfDay);

    // 3. High-Fidelity 3D Railway Track Infrastructure
    const { switchIndicators, signalMeshes } = buildRealisticTracks(scene, engine);

    // 4. Stations & Village Buildings
    buildDetailedStations(scene, engine, timeOfDay);

    // 5. Rich Botanical Foliage (Pines, Oaks, Wildflowers, Fences)
    buildRichVegetation(scene);

    // 6. High-Fidelity 3D Train Consist with Rotating Wheels & Rods
    const { trainGroup, wheels, rods } = buildDetailedTrain(scene, engine);

    // 7. Billowing Smoke Plumes
    const smokeParticles = buildBillowingSmokeSystem(scene);

    // Raycaster for interactive clicks
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const handleCanvasClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(scene.children, true);

      for (const hit of intersects) {
        let curr: THREE.Object3D | null = hit.object;
        while (curr && curr !== scene) {
          if (curr.userData?.switchId) {
            engine.toggleSwitch(curr.userData.switchId);
            onSelectSwitch?.(curr.userData.switchId);
            return;
          }
          if (curr.userData?.signalId) {
            engine.toggleSignal(curr.userData.signalId);
            onSelectSignal?.(curr.userData.signalId);
            return;
          }
          if (curr.userData?.isTrain) {
            sound.playTrainWhistle();
            onSelectTrain?.(curr.userData.trainId);
            return;
          }
          curr = curr.parent;
        }
      }
    };

    renderer.domElement.addEventListener('click', handleCanvasClick);

    // Mouse drag handlers
    const onMouseDown = (e: MouseEvent) => {
      isDraggingRef.current = true;
      isRightDragRef.current = e.button === 2;
      dragStartRef.current = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      dragStartRef.current = { x: e.clientX, y: e.clientY };

      if (isRightDragRef.current) {
        const factor = 0.05;
        const forward = new THREE.Vector3();
        camera.getWorldDirection(forward);
        forward.y = 0;
        forward.normalize();
        const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0));

        cameraTargetRef.current.addScaledVector(right, -dx * factor);
        cameraTargetRef.current.addScaledVector(forward, dy * factor);
      } else {
        cameraAngleRef.current.theta -= dx * 0.0075;
        cameraAngleRef.current.phi = Math.max(
          0.12,
          Math.min(Math.PI / 2 - 0.04, cameraAngleRef.current.phi + dy * 0.0075)
        );
      }
    };

    const onMouseUp = () => {
      isDraggingRef.current = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraAngleRef.current.radius = Math.max(
        14,
        Math.min(110, cameraAngleRef.current.radius + e.deltaY * 0.05)
      );
    };

    const dom = renderer.domElement;
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('contextmenu', (e) => e.preventDefault());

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
    let wheelRot = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      // Update simulation physics
      engine.update(dt);

      const train = engine.state.trains[0];
      const speed = train?.speedKmh || 0;

      // Animate 3D Train along its polyline
      updateTrainPosition(trainGroup, engine);

      // Rotate locomotive driving wheels & side rods vertically on rails
      if (speed > 0) {
        wheelRot += (speed / 3.6 / 0.48) * dt; // radians based on wheel radius 0.48m
        wheels.forEach((w) => (w.rotation.z = -wheelRot));
        rods.forEach((r, idx) => {
          const zOffset = idx === 0 ? 0.84 : -0.84;
          r.position.set(0.6 + Math.cos(-wheelRot) * 0.24, 0.48 + Math.sin(-wheelRot) * 0.24, zOffset);
        });
      }

      // Water Ripple specular glint
      if (riverMesh) {
        riverMesh.position.y = -0.62 + Math.sin(now * 0.0015) * 0.02;
      }

      // Update Signals & Switches in 3D
      updateSignalLenses(signalMeshes, engine);
      updateSwitchBlades(switchIndicators, engine);

      // Update Smoke Particles
      updateBillowingSmoke(smokeParticles, trainGroup, engine, dt);

      // Camera Modes
      const trainWorldPos = trainGroup.position;

      if (cameraPreset === 'CHASE') {
        const offset = new THREE.Vector3(-22, 11, 0).applyEuler(trainGroup.rotation);
        camera.position.lerp(trainWorldPos.clone().add(offset), 0.07);
        camera.lookAt(trainWorldPos.clone().add(new THREE.Vector3(0, 1.8, 0)));
      } else if (cameraPreset === 'STATION') {
        camera.position.lerp(new THREE.Vector3(34, 9, -15), 0.05);
        camera.lookAt(new THREE.Vector3(26, 1.5, 0));
      } else if (cameraPreset === 'CAB_PULL') {
        // High 3/4 angle tracking train front
        const offset = new THREE.Vector3(12, 8, 12).applyEuler(trainGroup.rotation);
        camera.position.lerp(trainWorldPos.clone().add(offset), 0.06);
        camera.lookAt(trainWorldPos.clone().add(new THREE.Vector3(0, 1.5, 0)));
      } else {
        // Orbit
        const { theta, phi, radius } = cameraAngleRef.current;
        const target = cameraTargetRef.current;
        const cx = target.x + radius * Math.sin(phi) * Math.sin(theta);
        const cy = target.y + radius * Math.cos(phi);
        const cz = target.z + radius * Math.sin(phi) * Math.cos(theta);

        camera.position.set(cx, cy, cz);
        camera.lookAt(target);
      }

      renderer.render(scene, camera);
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      dom.removeEventListener('click', handleCanvasClick);
      dom.removeEventListener('mousedown', onMouseDown);
      dom.removeEventListener('wheel', onWheel);
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [engine, timeOfDay, cameraPreset]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-stone-950">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Floating Bottom Control Dock */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-stone-900/90 px-4 py-2 rounded-2xl border border-stone-700/60 shadow-2xl pointer-events-auto">
        <span className="text-[11px] font-mono text-stone-400 uppercase tracking-wider mr-1">
          Camera:
        </span>
        <button
          onClick={() => setCameraPreset('ORBIT')}
          className={`px-3 py-1 rounded-xl text-xs font-semibold font-mono transition ${
            cameraPreset === 'ORBIT'
              ? 'bg-emerald-600 text-white shadow'
              : 'text-stone-300 hover:text-white hover:bg-stone-800'
          }`}
        >
          Free Orbit
        </button>
        <button
          onClick={() => setCameraPreset('CHASE')}
          className={`px-3 py-1 rounded-xl text-xs font-semibold font-mono transition ${
            cameraPreset === 'CHASE'
              ? 'bg-emerald-600 text-white shadow'
              : 'text-stone-300 hover:text-white hover:bg-stone-800'
          }`}
        >
          Chase Cam
        </button>
        <button
          onClick={() => setCameraPreset('CAB_PULL')}
          className={`px-3 py-1 rounded-xl text-xs font-semibold font-mono transition ${
            cameraPreset === 'CAB_PULL'
              ? 'bg-emerald-600 text-white shadow'
              : 'text-stone-300 hover:text-white hover:bg-stone-800'
          }`}
        >
          Front Track Cam
        </button>
        <button
          onClick={() => setCameraPreset('STATION')}
          className={`px-3 py-1 rounded-xl text-xs font-semibold font-mono transition ${
            cameraPreset === 'STATION'
              ? 'bg-emerald-600 text-white shadow'
              : 'text-stone-300 hover:text-white hover:bg-stone-800'
          }`}
        >
          Station View
        </button>

        <div className="w-[1px] h-4 bg-stone-700 mx-1" />

        <button
          onClick={() => onSelectTrain?.(engine.state.trains[0]?.id || '')}
          className="px-3 py-1 rounded-xl text-xs font-bold font-mono bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition"
        >
          🚆 Enter 3D Cabin
        </button>
      </div>
    </div>
  );
};

// --- Procedural 3D Builders ---

// 1. Realistic Terrain with River, Riverbed & Trestle Bridge
function buildRealisticLandscape(scene: THREE.Scene, timeOfDay: TimeOfDay): THREE.Mesh {
  const terrainGeo = new THREE.PlaneGeometry(180, 180, 64, 64);
  terrainGeo.rotateX(-Math.PI / 2);

  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);

    // River valley cut between x: -10 and +10
    const distToRiver = Math.abs(x + z * 0.35);
    let elevation = Math.sin(x * 0.04) * Math.cos(z * 0.04) * 4.2;

    if (distToRiver < 11) {
      elevation = -1.6 + (distToRiver / 11) * 1.1;
    } else {
      // Flatten rail corridor: Main line at z ~ 0, Passing Siding loops up to z ~ 8.8
      let distToTrackCorridor = 0;
      if (z < -4) {
        distToTrackCorridor = -4 - z;
      } else if (z > 13) {
        distToTrackCorridor = z - 13;
      } else {
        distToTrackCorridor = 0; // Inside track corridor (Main + Siding)
      }

      if (distToTrackCorridor < 7) {
        const flattenFactor = distToTrackCorridor / 7;
        elevation *= Math.pow(flattenFactor, 1.6);
      }
    }
    pos.setY(i, elevation - 0.28);
  }
  terrainGeo.computeVertexNormals();

  const grassColor =
    timeOfDay === 'NIGHT' ? 0x112117 : timeOfDay === 'SUNSET' ? 0x8a6e45 : 0x4d7c0f;

  const terrainMat = new THREE.MeshStandardMaterial({
    color: grassColor,
    roughness: 0.88,
    metalness: 0.05,
    flatShading: true,
  });

  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // River Mesh with realistic blue-green water sheen
  const riverGeo = new THREE.PlaneGeometry(28, 180);
  riverGeo.rotateX(-Math.PI / 2);
  riverGeo.rotateY(Math.PI / 6);
  const riverMat = new THREE.MeshStandardMaterial({
    color: timeOfDay === 'NIGHT' ? 0x0c2533 : 0x0284c7,
    roughness: 0.12,
    metalness: 0.85,
    transparent: true,
    opacity: 0.88,
  });
  const river = new THREE.Mesh(riverGeo, riverMat);
  river.position.set(0, -0.62, 0);
  scene.add(river);

  // Authentic Deck Viaduct Bridges across the River Valley
  // Track sits on top with full visibility; all piers, pillars and girders are strictly BELLOW the deck!
  const stoneAbutmentMat = new THREE.MeshStandardMaterial({
    color: 0x57534e, // Weathered stone masonry
    roughness: 0.88,
  });
  const steelGirderMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b, // Dark weathered railway steel plate girders
    roughness: 0.45,
    metalness: 0.85,
  });
  const walkwayMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.6,
  });
  const handrailMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.8,
    roughness: 0.3,
  });

  const trackZCenters = [0, 8.8];

  trackZCenters.forEach((zCenter) => {
    // 1. Riverbank Stone Masonry Abutments (West & East bank) strictly BELOW deck
    // Top of abutment is at y = -0.12m
    const abutmentWest = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 2.4, 3.8),
      stoneAbutmentMat
    );
    abutmentWest.position.set(-11.8, -1.32, zCenter);
    abutmentWest.castShadow = true;
    abutmentWest.receiveShadow = true;
    scene.add(abutmentWest);

    const abutmentEast = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 2.4, 3.8),
      stoneAbutmentMat
    );
    abutmentEast.position.set(11.8, -1.32, zCenter);
    abutmentEast.castShadow = true;
    abutmentEast.receiveShadow = true;
    scene.add(abutmentEast);

    // 2. Central Heavy Stone Pier in the River bed (top at y = -0.32m, strictly below deck & girders)
    const pierCenter = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 2.2, 3.4),
      stoneAbutmentMat
    );
    pierCenter.position.set(0, -1.42, zCenter);
    pierCenter.castShadow = true;
    scene.add(pierCenter);

    // Pier cutwaters (upstream & downstream flow wedges, top at y = -0.32m)
    const cutwaterUp = new THREE.Mesh(
      new THREE.CylinderGeometry(0, 1.2, 2.2, 3),
      stoneAbutmentMat
    );
    cutwaterUp.position.set(0, -1.42, zCenter + 2.1);
    cutwaterUp.rotation.y = Math.PI / 3;
    cutwaterUp.castShadow = true;
    scene.add(cutwaterUp);

    const cutwaterDown = new THREE.Mesh(
      new THREE.CylinderGeometry(0, 1.2, 2.2, 3),
      stoneAbutmentMat
    );
    cutwaterDown.position.set(0, -1.42, zCenter - 2.1);
    cutwaterDown.rotation.y = -Math.PI / 3;
    cutwaterDown.castShadow = true;
    scene.add(cutwaterDown);

    // 3. Intermediate Stone Support Bents in River (West span & East span, top at y = -0.32m)
    [-5.8, 5.8].forEach((xBent) => {
      const pierBent = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 2.2, 3.2),
        stoneAbutmentMat
      );
      pierBent.position.set(xBent, -1.42, zCenter);
      pierBent.castShadow = true;
      scene.add(pierBent);
    });

    // 4. Steel Plate Girders running UNDER the deck (from y = -0.32m to y = -0.06m)
    [-1.0, 1.0].forEach((zOff) => {
      const girder = new THREE.Mesh(
        new THREE.BoxGeometry(23.2, 0.26, 0.18),
        steelGirderMat
      );
      girder.position.set(0, -0.19, zCenter + zOff);
      girder.castShadow = true;
      scene.add(girder);
    });

    // Substructure Cross-Frames UNDER the deck
    for (let x = -9.6; x <= 9.6; x += 3.2) {
      const crossBeam = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.20, 2.0),
        steelGirderMat
      );
      crossBeam.position.set(x, -0.19, zCenter);
      scene.add(crossBeam);
    }

    // 5. Solid Deck Slab (Top is at y = -0.04m, so track sits cleanly ON TOP!)
    const deckTrough = new THREE.Mesh(
      new THREE.BoxGeometry(23.6, 0.08, 2.8),
      walkwayMat
    );
    deckTrough.position.set(0, -0.08, zCenter);
    deckTrough.receiveShadow = true;
    scene.add(deckTrough);

    // 6. Bridge Derailment Protection Guard Rails (Steel inner check rails across the bridge)
    [-0.26, 0.26].forEach((guardZ) => {
      const guardRail = new THREE.Mesh(
        new THREE.BoxGeometry(23.2, 0.08, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.9 })
      );
      guardRail.position.set(0, 0.14, zCenter + guardZ);
      scene.add(guardRail);
    });

    // 7. Low Open Safety Railings on the Outer Edges
    [-1.55, 1.55].forEach((zEdge) => {
      const railGroup = new THREE.Group();
      railGroup.position.set(0, 0, zCenter + zEdge);

      // Low stanchion posts along bridge edge (only 0.38m high)
      for (let x = -11.0; x <= 11.0; x += 2.2) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.02, 0.38, 8),
          handrailMat
        );
        post.position.set(x, 0.15, 0);
        railGroup.add(post);
      }

      // Top handrail wire
      const topRail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 23.2, 8),
        handrailMat
      );
      topRail.rotation.z = Math.PI / 2;
      topRail.position.set(0, 0.34, 0);
      railGroup.add(topRail);

      scene.add(railGroup);
    });
  });

  return river;
}

// Helper: 2D Canvas Painter for Signal HUD Label
function drawSignalLabel(canvas: HTMLCanvasElement, id: string, name: string, aspect: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const isGreen = aspect === 'GREEN';
  const isYellow = aspect === 'YELLOW';
  const accentColor = isGreen ? '#10b981' : isYellow ? '#f59e0b' : '#ef4444';

  // Backdrop plate
  ctx.fillStyle = 'rgba(10, 15, 29, 0.94)';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 14);
  ctx.fill();
  ctx.stroke();

  // Signal Name & Code
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(name, canvas.width / 2, 38);

  // Status Badge
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  const statusText = isGreen ? '● GREEN (CLEAR)' : isYellow ? '▲ YELLOW (CAUTION)' : '■ RED (DANGER)';
  ctx.fillText(statusText, canvas.width / 2, 72);
}

// Helper: 2D Canvas Painter for Switch Point Machine Label
function drawSwitchLabel(canvas: HTMLCanvasElement, id: string, name: string, state: string) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const isNormal = state === 'NORMAL';
  const accentColor = isNormal ? '#38bdf8' : '#f59e0b';

  // Backdrop plate
  ctx.fillStyle = 'rgba(10, 15, 29, 0.94)';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 14);
  ctx.fill();
  ctx.stroke();

  // Points Machine ID
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`POINTS ${id}`, canvas.width / 2, 38);

  // Normal / Reverse status
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  ctx.fillText(isNormal ? 'NORMAL (MAIN LINE)' : 'REVERSE (SIDING LOOP)', canvas.width / 2, 72);
}

// 2. High-Fidelity Tracks, Rails, Tie Plates & Signals with High-Contrast Dark Colors
function buildRealisticTracks(scene: THREE.Scene, engine: RailEngine) {
  // Dark weathered gunmetal railway steel instead of pale white
  const steelRailMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    roughness: 0.38,
    metalness: 0.88,
  });
  // Dark charcoal / basalt crushed rock ballast bed
  const ballastMat = new THREE.MeshStandardMaterial({
    color: 0x181a20,
    roughness: 0.98,
    metalness: 0.05,
  });
  // Deep creosote treated dark railway timber
  const creosoteSleeperMat = new THREE.MeshStandardMaterial({
    color: 0x1c130d,
    roughness: 0.95,
  });
  // Dark cast iron tie plates
  const tiePlateMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    metalness: 0.85,
  });

  const switchIndicators: {
    id: string;
    blade: THREE.Mesh;
    labelSprite?: THREE.Sprite;
    labelCanvas?: HTMLCanvasElement;
    labelTexture?: THREE.CanvasTexture;
    name: string;
    lastState?: string;
  }[] = [];

  const signalMeshes: {
    id: string;
    lenses: THREE.Mesh[];
    spot: THREE.PointLight;
    labelSprite?: THREE.Sprite;
    labelCanvas?: HTMLCanvasElement;
    labelTexture?: THREE.CanvasTexture;
    name: string;
    lastAspect?: string;
  }[] = [];

  for (const block of engine.state.blocks) {
    if (block.points.length < 2) continue;

    const curvePoints = block.points.map(
      (p) => new THREE.Vector3((p.x - 900) * 0.08, 0.06, (p.y - 320) * 0.08)
    );
    const curve = new THREE.CatmullRomCurve3(curvePoints);

    // Ballast stone foundation bed
    const ballast = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 48, 0.95, 7, false),
      ballastMat
    );
    ballast.scale.set(1, 0.25, 1);
    ballast.position.y = -0.04;
    ballast.receiveShadow = true;
    scene.add(ballast);

    // Extruded Dual Rails & Sleepers sitting cleanly ON TOP
    const divisions = 68;
    const railPoints1: THREE.Vector3[] = [];
    const railPoints2: THREE.Vector3[] = [];
    const gauge = 0.48;

    for (let i = 0; i <= divisions; i++) {
      const t = i / divisions;
      const pt = curve.getPoint(t);
      const tangent = curve.getTangent(t);
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

      // Rails explicitly sit at y = 0.18m
      const p1 = pt.clone().addScaledVector(normal, gauge);
      p1.y = 0.18;
      const p2 = pt.clone().addScaledVector(normal, -gauge);
      p2.y = 0.18;

      railPoints1.push(p1);
      railPoints2.push(p2);

      // Wooden Sleepers with metal tie plates sitting firmly ON TOP of ballast/deck (y = 0.06)
      if (i % 2 === 0) {
        const sleeper = new THREE.Mesh(
          new THREE.BoxGeometry(1.65, 0.12, 0.32),
          creosoteSleeperMat
        );
        sleeper.position.set(pt.x, 0.06, pt.z);
        sleeper.rotation.y = Math.atan2(tangent.x, tangent.z);
        sleeper.castShadow = true;
        scene.add(sleeper);

        // Tie plates under rails
        const tp1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.26), tiePlateMat);
        tp1.position.copy(sleeper.position);
        tp1.position.addScaledVector(normal, gauge);
        tp1.position.y = 0.13;
        scene.add(tp1);

        const tp2 = tp1.clone();
        tp2.position.copy(sleeper.position);
        tp2.position.addScaledVector(normal, -gauge);
        tp2.position.y = 0.13;
        scene.add(tp2);
      }
    }

    const railCurve1 = new THREE.CatmullRomCurve3(railPoints1);
    const railCurve2 = new THREE.CatmullRomCurve3(railPoints2);

    const rail1 = new THREE.Mesh(new THREE.TubeGeometry(railCurve1, 56, 0.06, 8, false), steelRailMat);
    const rail2 = new THREE.Mesh(new THREE.TubeGeometry(railCurve2, 56, 0.06, 8, false), steelRailMat);
    rail1.castShadow = true;
    rail2.castShadow = true;
    scene.add(rail1);
    scene.add(rail2);
  }

  // 3D Switch Points with Movable Switch Blade & High-Visibility Labels
  for (const sw of engine.state.switches) {
    const swPos = new THREE.Vector3((sw.x - 900) * 0.08, 0.1, (sw.y - 320) * 0.08);

    const swGroup = new THREE.Group();
    swGroup.position.copy(swPos);
    swGroup.userData = { switchId: sw.id };

    // Point Machine Cast Steel Casing
    const motorCase = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.45, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.4, metalness: 0.7 })
    );
    motorCase.position.set(0, 0.22, 1.35);
    motorCase.castShadow = true;
    swGroup.add(motorCase);

    // Physical Enamel ID Plaque on point machine casing
    const plateCanvas = document.createElement('canvas');
    plateCanvas.width = 128;
    plateCanvas.height = 64;
    const pCtx = plateCanvas.getContext('2d');
    if (pCtx) {
      pCtx.fillStyle = '#facc15';
      pCtx.fillRect(0, 0, 128, 64);
      pCtx.strokeStyle = '#020617';
      pCtx.lineWidth = 4;
      pCtx.strokeRect(2, 2, 124, 60);
      pCtx.fillStyle = '#020617';
      pCtx.font = 'bold 24px "JetBrains Mono", monospace';
      pCtx.textAlign = 'center';
      pCtx.fillText(sw.id, 64, 40);
    }
    const plaqueTexture = new THREE.CanvasTexture(plateCanvas);
    plaqueTexture.colorSpace = THREE.SRGBColorSpace;
    const plaqueMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.35),
      new THREE.MeshBasicMaterial({ map: plaqueTexture })
    );
    plaqueMesh.position.set(0, 0.25, 1.81);
    swGroup.add(plaqueMesh);

    // Movable Switch Blade rail
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.12, 0.08),
      steelRailMat
    );
    blade.position.set(0, 0.08, 0);
    swGroup.add(blade);

    // Elevated Billboard Sprite Label above point machine (always camera-facing)
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 256;
    labelCanvas.height = 96;
    drawSwitchLabel(labelCanvas, sw.id, sw.name, sw.state);

    const labelTexture = new THREE.CanvasTexture(labelCanvas);
    labelTexture.colorSpace = THREE.SRGBColorSpace;
    const labelMaterial = new THREE.SpriteMaterial({
      map: labelTexture,
      depthTest: false,
      transparent: true,
    });
    const labelSprite = new THREE.Sprite(labelMaterial);
    labelSprite.position.set(0, 2.1, 1.35);
    labelSprite.scale.set(2.4, 0.9, 1);
    labelSprite.userData = { switchId: sw.id };
    swGroup.add(labelSprite);

    scene.add(swGroup);
    switchIndicators.push({
      id: sw.id,
      blade,
      labelSprite,
      labelCanvas,
      labelTexture,
      name: sw.name,
      lastState: sw.state,
    });
  }

  // 3D Signal Masts with Target Plates, Lenses and High-Visibility Labels
  for (const sig of engine.state.signals) {
    const sigPos = new THREE.Vector3((sig.x - 900) * 0.08, 0, (sig.y - 320) * 0.08 - 1.4);

    const sigGroup = new THREE.Group();
    sigGroup.position.copy(sigPos);
    sigGroup.userData = { signalId: sig.id };

    // Steel Lattice Mast
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 3.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85 })
    );
    mast.position.y = 1.7;
    mast.castShadow = true;
    sigGroup.add(mast);

    // Physical Enamel ID plate clamped to mast
    const sigPlateCanvas = document.createElement('canvas');
    sigPlateCanvas.width = 128;
    sigPlateCanvas.height = 64;
    const spCtx = sigPlateCanvas.getContext('2d');
    if (spCtx) {
      spCtx.fillStyle = '#ffffff';
      spCtx.fillRect(0, 0, 128, 64);
      spCtx.strokeStyle = '#020617';
      spCtx.lineWidth = 4;
      spCtx.strokeRect(2, 2, 124, 60);
      spCtx.fillStyle = '#020617';
      spCtx.font = 'bold 24px "JetBrains Mono", monospace';
      spCtx.textAlign = 'center';
      spCtx.fillText(sig.id, 64, 40);
    }
    const sigPlaqueTex = new THREE.CanvasTexture(sigPlateCanvas);
    sigPlaqueTex.colorSpace = THREE.SRGBColorSpace;
    const sigPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.65, 0.32),
      new THREE.MeshBasicMaterial({ map: sigPlaqueTex })
    );
    sigPlaque.position.set(0, 2.0, 0.12);
    sigGroup.add(sigPlaque);

    // Target Shield Plate
    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 1.3, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.8 })
    );
    shield.position.y = 3.15;
    sigGroup.add(shield);

    // Aspect Lenses
    const redLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    redLens.position.set(0, 3.48, 0.12);
    sigGroup.add(redLens);

    const yellowLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0x78350f })
    );
    yellowLens.position.set(0, 3.15, 0.12);
    sigGroup.add(yellowLens);

    const greenLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0x064e3b })
    );
    greenLens.position.set(0, 2.82, 0.12);
    sigGroup.add(greenLens);

    // Point Light illuminating ground around signal
    const light = new THREE.PointLight(0xef4444, 1.4, 8);
    light.position.set(0, 3.2, 0.4);
    sigGroup.add(light);

    // Elevated Billboard Sprite Label above signal mast (always camera-facing)
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 256;
    labelCanvas.height = 96;
    drawSignalLabel(labelCanvas, sig.id, sig.name, sig.aspect);

    const labelTexture = new THREE.CanvasTexture(labelCanvas);
    labelTexture.colorSpace = THREE.SRGBColorSpace;
    const labelMaterial = new THREE.SpriteMaterial({
      map: labelTexture,
      depthTest: false,
      transparent: true,
    });
    const labelSprite = new THREE.Sprite(labelMaterial);
    labelSprite.position.set(0, 4.3, 0);
    labelSprite.scale.set(2.4, 0.9, 1);
    labelSprite.userData = { signalId: sig.id };
    sigGroup.add(labelSprite);

    scene.add(sigGroup);
    signalMeshes.push({
      id: sig.id,
      lenses: [redLens, yellowLens, greenLens],
      spot: light,
      labelSprite,
      labelCanvas,
      labelTexture,
      name: sig.name,
      lastAspect: sig.aspect,
    });
  }

  return { switchIndicators, signalMeshes };
}

// 3. Detailed Stations with Platforms, Clocks, Lampposts, Benches & Passengers
function buildDetailedStations(scene: THREE.Scene, engine: RailEngine, timeOfDay: TimeOfDay) {
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
  const roofTileMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  for (const stn of engine.state.stations) {
    const stnPos = new THREE.Vector3((stn.x - 900) * 0.08, 0, (stn.y - 320) * 0.08 - 2.9);

    const stnGroup = new THREE.Group();
    stnGroup.position.copy(stnPos);

    // Platform Deck (Stone with yellow safety edge)
    const platform = new THREE.Mesh(new THREE.BoxGeometry(20, 0.5, 3.8), stoneMat);
    platform.position.set(0, 0.25, 1.25);
    platform.receiveShadow = true;
    stnGroup.add(platform);

    const tactileEdge = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.02, 0.25),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    tactileEdge.position.set(0, 0.51, 3.0);
    stnGroup.add(tactileEdge);

    // Station Building (Pitched terracotta roof, chimney)
    const building = new THREE.Mesh(new THREE.BoxGeometry(9, 4, 4.8), timberMat);
    building.position.set(0, 2.0, -2.1);
    building.castShadow = true;
    stnGroup.add(building);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.6, 4), roofTileMat);
    roof.position.set(0, 4.8, -2.1);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    stnGroup.add(roof);

    // Brick Chimney
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 1.8, 0.8),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.9 })
    );
    chimney.position.set(2.4, 5.4, -2.1);
    stnGroup.add(chimney);

    // Platform Lampposts with warm lanterns
    for (const lx of [-7, 0, 7]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 3.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x020617, metalness: 0.9 })
      );
      post.position.set(lx, 1.6, 0.4);
      stnGroup.add(post);

      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), lampGlowMat);
      lantern.position.set(lx, 3.2, 0.4);
      stnGroup.add(lantern);

      if (timeOfDay === 'NIGHT' || timeOfDay === 'SUNSET') {
        const pLight = new THREE.PointLight(0xfef08a, 1.8, 10);
        pLight.position.set(lx, 3.2, 0.4);
        stnGroup.add(pLight);
      }
    }

    // Platform Benches
    for (const bx of [-4, 4]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 0.5), timberMat);
      bench.position.set(bx, 0.7, 0.3);
      stnGroup.add(bench);
    }

    scene.add(stnGroup);
  }
}

// 4. Rich Botanical Foliage (Pines, Deciduous Oaks, Flowering Bushes, Farm Fences)
function buildRichVegetation(scene: THREE.Scene) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85, flatShading: true });
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.8, flatShading: true });
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.5 });

  // Coords for forest clusters
  const trees = [
    { x: -58, z: 16, type: 'PINE' }, { x: -48, z: 22, type: 'OAK' },
    { x: -42, z: -18, type: 'PINE' }, { x: -28, z: 25, type: 'OAK' },
    { x: -14, z: -28, type: 'PINE' }, { x: 12, z: -26, type: 'OAK' },
    { x: 26, z: 22, type: 'PINE' }, { x: 44, z: 18, type: 'OAK' },
    { x: 54, z: -22, type: 'PINE' }, { x: 68, z: 14, type: 'OAK' },
    { x: -22, z: -22, type: 'PINE' }, { x: 36, z: -28, type: 'PINE' },
    { x: -62, z: -12, type: 'OAK' }, { x: 60, z: 24, type: 'OAK' },
  ];

  for (const t of trees) {
    const tree = new THREE.Group();
    tree.position.set(t.x, 0, t.z);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 2.2, 6), trunkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    tree.add(trunk);

    if (t.type === 'PINE') {
      const cone1 = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3.6, 6), pineMat);
      cone1.position.y = 3.2;
      cone1.castShadow = true;
      tree.add(cone1);

      const cone2 = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.8, 6), pineMat);
      cone2.position.y = 4.8;
      cone2.castShadow = true;
      tree.add(cone2);
    } else {
      // Round Oak
      const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 1), oakMat);
      foliage.position.y = 3.6;
      foliage.castShadow = true;
      tree.add(foliage);
    }

    scene.add(tree);
  }

  // Wildflower dots along track verge
  for (let f = 0; f < 35; f++) {
    const fx = -60 + f * 3.5;
    const fz = (f % 2 === 0 ? 3.5 : -3.5) + (Math.sin(f) * 1.5);
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), flowerMat);
    flower.position.set(fx, 0.15, fz);
    scene.add(flower);
  }
}

// 5. 10+ Part Realistic Locomotive & Coaches with Rotating Wheels & Connecting Rods
function buildDetailedTrain(scene: THREE.Scene, engine: RailEngine) {
  const trainGroup = new THREE.Group();
  trainGroup.userData = { isTrain: true, trainId: engine.state.trains[0]?.id };

  const locoBodyMat = new THREE.MeshStandardMaterial({
    color: 0x059669, // Forest green
    roughness: 0.35,
    metalness: 0.7,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.2,
    metalness: 0.95,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.85,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.3,
    metalness: 0.9,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 0.7,
    roughness: 0.1,
  });

  // Chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 1.45), darkMetalMat);
  chassis.position.y = 0.55;
  chassis.castShadow = true;
  trainGroup.add(chassis);

  // Boiler Cylinder
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 3.0, 16), locoBodyMat);
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(0.6, 1.35, 0);
  boiler.castShadow = true;
  trainGroup.add(boiler);

  // Brass Boiler Bands
  for (const bx of [-0.2, 0.6, 1.4, 2.0]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.035, 8, 24), brassMat);
    band.rotation.y = Math.PI / 2;
    band.position.set(bx, 1.35, 0);
    trainGroup.add(band);
  }

  // Steam Dome & Sand Dome
  const dome1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), brassMat);
  dome1.position.set(0.4, 2.05, 0);
  trainGroup.add(dome1);

  const dome2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), brassMat);
  dome2.position.set(1.4, 2.05, 0);
  trainGroup.add(dome2);

  // Chimney
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.85, 12), darkMetalMat);
  chimney.position.set(1.9, 2.15, 0);
  chimney.castShadow = true;
  trainGroup.add(chimney);

  // Driver Cabin
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.75, 1.45), locoBodyMat);
  cab.position.set(-1.4, 1.5, 0);
  cab.castShadow = true;
  trainGroup.add(cab);

  // Cab Roof Curve
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.75, 12, 1, false, 0, Math.PI), darkMetalMat);
  roof.rotation.z = Math.PI / 2;
  roof.position.set(-1.4, 2.35, 0);
  trainGroup.add(roof);

  // Windows
  const cabWin1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.05), windowMat);
  cabWin1.position.set(-1.4, 1.75, 0.74);
  trainGroup.add(cabWin1);
  const cabWin2 = cabWin1.clone();
  cabWin2.position.set(-1.4, 1.75, -0.74);
  trainGroup.add(cabWin2);

  // Headlight with 3D Spotlight cone
  const headMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.4, 12), brassMat);
  headMesh.rotation.z = Math.PI / 2;
  headMesh.position.set(2.4, 1.5, 0);
  trainGroup.add(headMesh);

  const spot = new THREE.SpotLight(0xfef08a, 5.0, 32, Math.PI / 5.5, 0.45);
  spot.position.set(2.6, 1.5, 0);
  spot.target.position.set(16, 0, 0);
  trainGroup.add(spot);
  trainGroup.add(spot.target);

  // 6 Driving Wheels (3 on each side) with visible spokes for vertical rolling
  const wheels: THREE.Group[] = [];
  const wheelX = [-0.6, 0.6, 1.8];

  const wheelRimGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.12, 24);
  wheelRimGeo.rotateX(Math.PI / 2); // Rotate geometry once so cylinder axis is along Z

  wheelX.forEach((wx) => {
    // Left Wheel Group
    const wGroupLeft = new THREE.Group();
    wGroupLeft.position.set(wx, 0.48, 0.76);

    const rimLeft = new THREE.Mesh(wheelRimGeo, wheelMat);
    wGroupLeft.add(rimLeft);

    // Visible Spokes and Counterweight
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.04), brassMat);
      spoke.rotation.z = s * (Math.PI / 3);
      wGroupLeft.add(spoke);
    }
    const pinLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8), darkMetalMat);
    pinLeft.rotation.x = Math.PI / 2;
    pinLeft.position.set(0.24, 0, 0);
    wGroupLeft.add(pinLeft);

    trainGroup.add(wGroupLeft);
    wheels.push(wGroupLeft);

    // Right Wheel Group
    const wGroupRight = new THREE.Group();
    wGroupRight.position.set(wx, 0.48, -0.76);

    const rimRight = new THREE.Mesh(wheelRimGeo, wheelMat);
    wGroupRight.add(rimRight);

    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.04), brassMat);
      spoke.rotation.z = s * (Math.PI / 3);
      wGroupRight.add(spoke);
    }
    const pinRight = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 8), darkMetalMat);
    pinRight.rotation.x = Math.PI / 2;
    pinRight.position.set(0.24, 0, 0);
    wGroupRight.add(pinRight);

    trainGroup.add(wGroupRight);
    wheels.push(wGroupRight);
  });

  // Connecting Side Rods
  const rods: THREE.Mesh[] = [];
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.95, roughness: 0.2 });

  const rodLeft = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.04), rodMat);
  rodLeft.position.set(0.6, 0.48, 0.84);
  trainGroup.add(rodLeft);
  rods.push(rodLeft);

  const rodRight = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.04), rodMat);
  rodRight.position.set(0.6, 0.48, -0.84);
  trainGroup.add(rodRight);
  rods.push(rodRight);

  // Two Passenger Carriages with wooden siding and warm windows
  const coachMat = new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.45, metalness: 0.5 });
  for (let c = 0; c < 2; c++) {
    const coachOffset = -(5.4 + c * 5.0);
    const coach = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.7, 1.4), coachMat);
    coach.position.set(coachOffset, 1.35, 0);
    coach.castShadow = true;
    trainGroup.add(coach);

    // Windows
    for (let wx = -1.4; wx <= 1.4; wx += 0.9) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.05), windowMat);
      win.position.set(coachOffset + wx, 1.45, 0.72);
      trainGroup.add(win);
      const winBack = win.clone();
      winBack.position.set(coachOffset + wx, 1.45, -0.72);
      trainGroup.add(winBack);
    }
  }

  scene.add(trainGroup);
  return { trainGroup, wheels, rods };
}

// 6. Billowing Volumetric Steam Particles
function buildBillowingSmokeSystem(scene: THREE.Scene): THREE.Mesh[] {
  const particles: THREE.Mesh[] = [];
  const puffGeo = new THREE.DodecahedronGeometry(0.35, 1);
  const puffMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.95,
    transparent: true,
    opacity: 0.55,
  });

  for (let i = 0; i < 30; i++) {
    const p = new THREE.Mesh(puffGeo, puffMat.clone());
    p.visible = false;
    scene.add(p);
    particles.push(p);
  }
  return particles;
}

function updateBillowingSmoke(
  particles: THREE.Mesh[],
  trainGroup: THREE.Group,
  engine: RailEngine,
  dt: number
) {
  const train = engine.state.trains[0];
  if (!train || train.speedKmh < 1.5) return;

  if (Math.random() < 0.3) {
    const freePuff = particles.find((p) => !p.visible);
    if (freePuff) {
      freePuff.visible = true;
      const chimneyPos = trainGroup.position.clone().add(
        new THREE.Vector3(1.9, 2.3, 0).applyEuler(trainGroup.rotation)
      );
      freePuff.position.copy(chimneyPos);
      freePuff.scale.set(0.6, 0.6, 0.6);
      (freePuff.material as THREE.MeshStandardMaterial).opacity = 0.55;
      freePuff.userData = { life: 0, maxLife: 1.9 };
    }
  }

  for (const puff of particles) {
    if (!puff.visible) continue;
    puff.userData.life += dt;
    if (puff.userData.life >= puff.userData.maxLife) {
      puff.visible = false;
      continue;
    }
    puff.position.y += 1.9 * dt;
    puff.scale.addScalar(0.75 * dt);
    const progress = puff.userData.life / puff.userData.maxLife;
    (puff.material as THREE.MeshStandardMaterial).opacity = 0.55 * (1 - progress);
  }
}

// Track and train positioning helpers
function updateTrainPosition(trainGroup: THREE.Group, engine: RailEngine) {
  const train = engine.state.trains[0];
  if (!train) return;

  const currentBlock = engine.state.blocks.find((b) => b.id === train.currentBlockId);
  if (!currentBlock || currentBlock.points.length < 2) return;

  const ratio = Math.min(1, Math.max(0, train.distanceAlongBlock / currentBlock.lengthMeters));
  const numSegments = currentBlock.points.length - 1;
  const segIndex = Math.min(numSegments - 1, Math.floor(ratio * numSegments));
  const segRatio = ratio * numSegments - segIndex;

  const p1 = currentBlock.points[segIndex];
  const p2 = currentBlock.points[segIndex + 1];

  const x2d = p1.x + (p2.x - p1.x) * segRatio;
  const y2d = p1.y + (p2.y - p1.y) * segRatio;

  const x3d = (x2d - 900) * 0.08;
  const z3d = (y2d - 320) * 0.08;
  const angle = Math.atan2((p2.y - p1.y) * 0.08, (p2.x - p1.x) * 0.08);

  trainGroup.position.set(x3d, 0, z3d);
  trainGroup.rotation.y = -angle;
}

function updateSignalLenses(
  signalMeshes: {
    id: string;
    lenses: THREE.Mesh[];
    spot: THREE.PointLight;
    labelSprite?: THREE.Sprite;
    labelCanvas?: HTMLCanvasElement;
    labelTexture?: THREE.CanvasTexture;
    name: string;
    lastAspect?: string;
  }[],
  engine: RailEngine
) {
  for (const sm of signalMeshes) {
    const sig = engine.state.signals.find((s) => s.id === sm.id);
    if (!sig) continue;

    const [red, yellow, green] = sm.lenses;
    if (sig.aspect === 'GREEN') {
      (red.material as THREE.MeshBasicMaterial).color.setHex(0x3f1212);
      (yellow.material as THREE.MeshBasicMaterial).color.setHex(0x452308);
      (green.material as THREE.MeshBasicMaterial).color.setHex(0x10b981);
      sm.spot.color.setHex(0x10b981);
    } else if (sig.aspect === 'YELLOW') {
      (red.material as THREE.MeshBasicMaterial).color.setHex(0x3f1212);
      (yellow.material as THREE.MeshBasicMaterial).color.setHex(0xf59e0b);
      (green.material as THREE.MeshBasicMaterial).color.setHex(0x064e3b);
      sm.spot.color.setHex(0xf59e0b);
    } else {
      (red.material as THREE.MeshBasicMaterial).color.setHex(0xef4444);
      (yellow.material as THREE.MeshBasicMaterial).color.setHex(0x452308);
      (green.material as THREE.MeshBasicMaterial).color.setHex(0x064e3b);
      sm.spot.color.setHex(0xef4444);
    }

    // Dynamic HUD label update on aspect change
    if (sm.lastAspect !== sig.aspect && sm.labelCanvas && sm.labelTexture) {
      sm.lastAspect = sig.aspect;
      drawSignalLabel(sm.labelCanvas, sig.id, sig.name, sig.aspect);
      sm.labelTexture.needsUpdate = true;
    }
  }
}

function updateSwitchBlades(
  indicators: {
    id: string;
    blade: THREE.Mesh;
    labelSprite?: THREE.Sprite;
    labelCanvas?: HTMLCanvasElement;
    labelTexture?: THREE.CanvasTexture;
    name: string;
    lastState?: string;
  }[],
  engine: RailEngine
) {
  for (const ind of indicators) {
    const sw = engine.state.switches.find((s) => s.id === ind.id);
    if (!sw) continue;

    if (sw.state === 'REVERSE') {
      ind.blade.rotation.y = THREE.MathUtils.damp(ind.blade.rotation.y, 0.28, 8, 0.05);
    } else {
      ind.blade.rotation.y = THREE.MathUtils.damp(ind.blade.rotation.y, 0, 8, 0.05);
    }

    // Dynamic HUD label update on switch state change
    if (ind.lastState !== sw.state && ind.labelCanvas && ind.labelTexture) {
      ind.lastState = sw.state;
      drawSwitchLabel(ind.labelCanvas, sw.id, sw.name, sw.state);
      ind.labelTexture.needsUpdate = true;
    }
  }
}
