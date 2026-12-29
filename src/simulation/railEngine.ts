import { sound } from '../services/soundEffects';
import {
  ATOMode,
  Signal,
  Station,
  SwitchPoint,
  TrackBlock,
  Train,
} from '../types/railway';

export interface SimulationState {
  blocks: TrackBlock[];
  switches: SwitchPoint[];
  signals: Signal[];
  stations: Station[];
  trains: Train[];
  activeRoutes: string[]; // route IDs currently locked
  arsEnabled: boolean; // Automatic Route Setting
  simTimeSeconds: number;
  isPaused: boolean;
  timeMultiplier: number; // 1x, 2x, 5x
  logs: { time: string; message: string; type: 'info' | 'warning' | 'alert' | 'success' }[];
  emergencyCount: number;
  passengersServed: number;
}

export class RailEngine {
  public state: SimulationState;

  constructor(initialData: {
    blocks: TrackBlock[];
    switches: SwitchPoint[];
    signals: Signal[];
    stations: Station[];
    trains: Train[];
  }) {
    this.state = {
      ...initialData,
      activeRoutes: [],
      arsEnabled: false,
      simTimeSeconds: 8 * 3600, // 08:00:00 AM
      isPaused: false,
      timeMultiplier: 1,
      logs: [
        {
          time: '08:00:00',
          message: 'Computer-Based Interlocking (CBI) online. All fail-safe relays energized.',
          type: 'info',
        },
      ],
      emergencyCount: 0,
      passengersServed: 0,
    };

    this.recalculateSignals();
  }

  public addLog(message: string, type: 'info' | 'warning' | 'alert' | 'success' = 'info') {
    const hours = Math.floor(this.state.simTimeSeconds / 3600) % 24;
    const mins = Math.floor((this.state.simTimeSeconds % 3600) / 60);
    const secs = Math.floor(this.state.simTimeSeconds % 60);
    const pad = (n: number) => n.toString().padStart(2, '0');
    const time = `${pad(hours)}:${pad(mins)}:${pad(secs)}`;

    this.state.logs.unshift({ time, message, type });
    if (this.state.logs.length > 50) {
      this.state.logs.pop();
    }
  }

  // Toggle switch position (Normal <-> Reverse) if not locked by active CBI route
  public toggleSwitch(switchId: string): boolean {
    const sw = this.state.switches.find((s) => s.id === switchId);
    if (!sw) return false;

    if (sw.lockedByRoute) {
      this.addLog(
        `INTERLOCKING LOCK: ${sw.name} is locked by Route ${sw.lockedByRoute} and cannot be thrown!`,
        'warning'
      );
      sound.playAtpWarning();
      return false;
    }

    if (sw.hasFailure) {
      this.addLog(
        `SWITCH DETECTION FAULT: ${sw.name} points blade obstructed! Interlocking holds signals at Danger.`,
        'alert'
      );
      sound.playAtpWarning();
      return false;
    }

    const nextState = sw.state === 'NORMAL' ? 'REVERSE' : 'NORMAL';
    sw.state = nextState;
    sw.targetState = nextState;
    sw.motorStatus = 'MOVING';

    sound.playSwitchClack();
    this.addLog(`${sw.name} thrown to ${nextState} position.`, 'info');

    setTimeout(() => {
      sw.motorStatus = 'IDLE';
    }, 250);

    this.recalculateSignals();
    return true;
  }

  // Interlocking: Attempt to lock Route R1 (Meadowdale to Main Line)
  public requestRouteR1(): boolean {
    const sw101 = this.state.switches.find((s) => s.id === 'SW-101');
    const sw102 = this.state.switches.find((s) => s.id === 'SW-102');
    const sig01 = this.state.signals.find((s) => s.id === 'SIG-01');

    if (!sw101 || !sw102 || !sig01) return false;

    // Check if main corridor is occupied
    const blk04M = this.state.blocks.find((b) => b.id === 'BLK-04M');
    if (blk04M && blk04M.isOccupied) {
      this.addLog('ROUTE REJECTED: Main line block BLK-04M is occupied!', 'warning');
      sound.playAtpWarning();
      return false;
    }

    // Command switches to Normal
    sw101.state = 'NORMAL';
    sw101.targetState = 'NORMAL';
    sw101.lockedByRoute = 'R1-MAIN';

    sw102.state = 'NORMAL';
    sw102.targetState = 'NORMAL';
    sw102.lockedByRoute = 'R1-MAIN';

    if (blk04M) {
      blk04M.isRouteLocked = true;
      blk04M.lockedRouteId = 'R1-MAIN';
    }

    if (!this.state.activeRoutes.includes('R1-MAIN')) {
      this.state.activeRoutes.push('R1-MAIN');
    }

    sig01.aspect = 'GREEN';
    sound.playRelayClick(true);
    sound.playSwitchClack();
    this.addLog('CBI: Route R1-MAIN locked. Points secured. Signal S1 cleared to GREEN.', 'success');

    this.recalculateSignals();
    return true;
  }

  // Interlocking: Attempt to lock Route R2 (Meadowdale to Siding)
  public requestRouteR2(): boolean {
    const sw101 = this.state.switches.find((s) => s.id === 'SW-101');
    const sig01 = this.state.signals.find((s) => s.id === 'SIG-01');
    const blk04S = this.state.blocks.find((b) => b.id === 'BLK-04S');

    if (!sw101 || !sig01 || !blk04S) return false;

    if (blk04S.isOccupied) {
      this.addLog('ROUTE REJECTED: Siding block BLK-04S is occupied!', 'warning');
      sound.playAtpWarning();
      return false;
    }

    sw101.state = 'REVERSE';
    sw101.targetState = 'REVERSE';
    sw101.lockedByRoute = 'R2-SIDING';
    blk04S.isRouteLocked = true;
    blk04S.lockedRouteId = 'R2-SIDING';

    if (!this.state.activeRoutes.includes('R2-SIDING')) {
      this.state.activeRoutes.push('R2-SIDING');
    }

    // Diverging route cleared to YELLOW (Approach / speed restriction)
    sig01.aspect = 'YELLOW';
    sound.playRelayClick(true);
    sound.playSwitchClack();
    this.addLog('CBI: Route R2-SIDING locked. Points in REVERSE. Signal S1 cleared to YELLOW (35 km/h).', 'success');

    this.recalculateSignals();
    return true;
  }

  // Release route lock
  public releaseRoute(routeId: string) {
    this.state.activeRoutes = this.state.activeRoutes.filter((r) => r !== routeId);
    this.state.switches.forEach((s) => {
      if (s.lockedByRoute === routeId) {
        s.lockedByRoute = undefined;
      }
    });
    this.state.blocks.forEach((b) => {
      if (b.lockedRouteId === routeId) {
        b.isRouteLocked = false;
        b.lockedRouteId = undefined;
      }
    });
    this.recalculateSignals();
    this.addLog(`CBI: Route ${routeId} released.`, 'info');
  }

  // Toggle signal aspect manually or via CBI route
  public toggleSignal(signalId: string) {
    const sig = this.state.signals.find((s) => s.id === signalId);
    if (!sig) return;

    if (sig.aspect === 'RED') {
      // Check block ahead
      if (sig.id === 'SIG-01') {
        const sw101 = this.state.switches.find((s) => s.id === 'SW-101');
        if (sw101?.state === 'NORMAL') {
          this.requestRouteR1();
        } else {
          this.requestRouteR2();
        }
      } else {
        sig.aspect = 'GREEN';
        sound.playRelayClick(true);
        this.addLog(`Signal ${sig.name} cleared to GREEN.`, 'success');
      }
    } else {
      sig.aspect = 'RED';
      sound.playRelayClick(false);
      this.addLog(`Signal ${sig.name} placed at DANGER (RED).`, 'info');
    }
    this.recalculateSignals();
  }

  // Fail-Safe signal calculation logic
  public recalculateSignals() {
    const sw101 = this.state.switches.find((s) => s.id === 'SW-101');
    const blk04M = this.state.blocks.find((b) => b.id === 'BLK-04M');
    const blk04S = this.state.blocks.find((b) => b.id === 'BLK-04S');
    const blk05 = this.state.blocks.find((b) => b.id === 'BLK-05');
    const blk06 = this.state.blocks.find((b) => b.id === 'BLK-06');

    // S2 (Mid block signal)
    const sig02 = this.state.signals.find((s) => s.id === 'SIG-02');
    if (sig02) {
      if (blk05?.isOccupied || blk06?.isOccupied) {
        sig02.aspect = 'YELLOW';
      } else {
        sig02.aspect = 'GREEN';
      }
    }

    // S4 (Riverdale Home Signal)
    const sig04 = this.state.signals.find((s) => s.id === 'SIG-04');
    if (sig04) {
      if (blk06?.isOccupied) {
        sig04.aspect = 'RED';
      } else {
        sig04.aspect = 'GREEN';
      }
    }

    // If points are moving or broken, hold protecting signals at Danger
    const sig01 = this.state.signals.find((s) => s.id === 'SIG-01');
    if (sig01 && sw101) {
      if (sw101.motorStatus === 'MOVING' || sw101.hasFailure) {
        sig01.aspect = 'RED';
      } else if (sig01.aspect !== 'RED') {
        const targetBlock = sw101.state === 'NORMAL' ? blk04M : blk04S;
        if (targetBlock?.isOccupied) {
          sig01.aspect = 'RED';
          this.addLog(`CBI: Signal S1 forced to RED because track ${targetBlock.name} is occupied!`, 'warning');
        }
      }
    }
  }

  // Automatic Route Setting (ARS) logic
  private updateARS() {
    if (!this.state.arsEnabled) return;

    for (const train of this.state.trains) {
      // If train is ready at Meadowdale Platform (BLK-02) and route not locked, automatically call Route R1
      if (train.currentBlockId === 'BLK-02' && !this.state.activeRoutes.includes('R1-MAIN') && !this.state.activeRoutes.includes('R2-SIDING')) {
        const blk04M = this.state.blocks.find((b) => b.id === 'BLK-04M');
        if (blk04M && !blk04M.isOccupied) {
          this.requestRouteR1();
          this.addLog(`ARS: Automated route set for ${train.code} to Main Line.`, 'info');
        }
      }
    }
  }

  // Physics, ATC (ATP/ATO), and Movement step
  public update(rawDtSeconds: number) {
    if (this.state.isPaused) return;

    // Clamp delta time to avoid frame skips
    const dt = Math.min(rawDtSeconds, 0.05) * this.state.timeMultiplier;
    this.state.simTimeSeconds += dt;

    this.updateARS();

    for (const train of this.state.trains) {
      this.updateTrain(train, dt);
    }

    // Update track block occupancies
    for (const block of this.state.blocks) {
      const trainOnBlock = this.state.trains.find((t) => t.currentBlockId === block.id);
      const wasOccupied = block.isOccupied;
      block.isOccupied = !!trainOnBlock;
      block.occupiedByTrainId = trainOnBlock ? trainOnBlock.id : undefined;

      if (!wasOccupied && block.isOccupied) {
        sound.playRelayClick(false); // Track shunt drop
      } else if (wasOccupied && !block.isOccupied) {
        sound.playRelayClick(true); // Track pick up
      }
    }
  }

  private updateTrain(train: Train, dt: number) {
    const currentBlock = this.state.blocks.find((b) => b.id === train.currentBlockId);
    if (!currentBlock) return;

    // 1. Calculate distance to next signal / obstacle ahead
    let distanceToStop = 9999;
    let nextSignal: Signal | null = null;
    let reason = 'Clear line authorized';

    // Find signals protecting the forward journey
    if (train.currentBlockId === 'BLK-02') {
      nextSignal = this.state.signals.find((s) => s.id === 'SIG-01') || null;
      const remainingInBlock = currentBlock.lengthMeters - train.distanceAlongBlock;
      distanceToStop = remainingInBlock;
      if (nextSignal && nextSignal.aspect === 'RED') {
        reason = 'Signal S1 at Danger (RED)';
      }
    } else if (train.currentBlockId === 'BLK-03') {
      const sw101 = this.state.switches.find((s) => s.id === 'SW-101');
      if (sw101?.motorStatus === 'MOVING' || sw101?.hasFailure) {
        distanceToStop = currentBlock.lengthMeters - train.distanceAlongBlock;
        reason = 'Points 101 Unlocked / Fault';
      }
    } else if (train.currentBlockId === 'BLK-04S') {
      nextSignal = this.state.signals.find((s) => s.id === 'SIG-03') || null;
      distanceToStop = currentBlock.lengthMeters - train.distanceAlongBlock;
      if (nextSignal && nextSignal.aspect === 'RED') {
        reason = 'Siding Exit Signal S3 at Danger';
      }
    } else if (train.currentBlockId === 'BLK-05') {
      nextSignal = this.state.signals.find((s) => s.id === 'SIG-04') || null;
      distanceToStop = currentBlock.lengthMeters - train.distanceAlongBlock;
      if (nextSignal && nextSignal.aspect === 'RED') {
        reason = 'Riverdale Home Signal S4 at Danger';
      }
    }

    train.atpTargetDistanceMeters = Math.max(0, Math.round(distanceToStop));
    train.atpTargetReason = reason;

    // 2. ATP Speed Supervision Curve
    // Brake deceleration rate ~ 1.1 m/s^2 for comfortable service brake, 1.6 m/s^2 for emergency brake
    const lineSpeed = currentBlock.speedLimitKmh;
    let permittedKmh = lineSpeed;

    if (nextSignal && nextSignal.aspect === 'RED') {
      // Parabolic braking curve: v = sqrt(2 * a * d) * 3.6
      const safeDistance = Math.max(0, distanceToStop - 15); // 15m safety margin
      const atpMaxSpeedMs = Math.sqrt(2 * 1.2 * safeDistance);
      permittedKmh = Math.min(lineSpeed, Math.round(atpMaxSpeedMs * 3.6));
    } else if (nextSignal && nextSignal.aspect === 'YELLOW') {
      // Approach aspect: speed ceiling 35 km/h
      permittedKmh = Math.min(lineSpeed, 35);
    }

    train.atpEnforcedSpeedKmh = permittedKmh;

    // 3. ATP Intervention check
    if (train.speedKmh > permittedKmh + 3) {
      if (!train.atpIntervention) {
        train.atpIntervention = true;
        this.state.emergencyCount++;
        sound.playAtpWarning();
        this.addLog(
          `ATP INTERVENTION: ${train.code} overspeed (${Math.round(train.speedKmh)} km/h > ${permittedKmh} km/h limit)! Emergency brakes applied!`,
          'alert'
        );
      }
    }

    // Check SPAD (Signal Passed At Danger)
    if (
      nextSignal &&
      nextSignal.aspect === 'RED' &&
      distanceToStop <= 2 &&
      train.speedKmh > 0
    ) {
      train.atpIntervention = true;
      train.speedKmh = 0;
      this.state.emergencyCount++;
      sound.playAtpWarning();
      this.addLog(
        `CRITICAL SPAD: ${train.code} PASSED SIGNAL ${nextSignal.name} AT DANGER! Emergency trip applied!`,
        'alert'
      );
    }

    // 4. Station Dwell & Boarding (ATO feature)
    if (train.atoIsDwelling) {
      train.atoDwellTimer -= dt;
      train.speedKmh = 0;
      train.statusMessage = `Station dwell: boarding passengers (${Math.ceil(train.atoDwellTimer)}s left)`;

      if (train.atoDwellTimer <= 0) {
        train.atoIsDwelling = false;
        train.passengers += 30;
        this.state.passengersServed += 30;
        sound.playBellChime();
        sound.playTrainWhistle();
        this.addLog(
          `STATION DWELL COMPLETE: ${train.code} doors closed. Passenger exchange complete.`,
          'success'
        );
        train.statusMessage = 'Departing station under ATO supervision';
      }
      return;
    }

    // 5. ATO Autopilot & Throttle regulation
    if (train.atpIntervention) {
      // Rapid deceleration under emergency brake
      const decel = 4.5 * dt * 3.6; // ~16 km/h per second
      train.speedKmh = Math.max(0, train.speedKmh - decel);
      train.statusMessage = 'EMERGENCY BRAKE ACTIVE - Bring train to complete stop to reset';
      if (train.speedKmh === 0) {
        train.atpIntervention = false;
        this.addLog(`ATP: Train ${train.code} stopped. Emergency brake penalty released.`, 'info');
      }
    } else if (train.atoMode === 'MANUAL') {
      // Manual Driving: Driver controls speed directly via targetSpeedKmh, supervised by ATP ceiling
      const desiredSpeed = Math.min(train.targetSpeedKmh, permittedKmh);

      if (train.speedKmh < desiredSpeed) {
        const accel = train.accelerationMs2 * dt * 3.6;
        train.speedKmh = Math.min(desiredSpeed, train.speedKmh + accel);
      } else if (train.speedKmh > desiredSpeed) {
        const decel = 1.6 * dt * 3.6; // Brake decel
        train.speedKmh = Math.max(desiredSpeed, train.speedKmh - decel);
      }

      train.statusMessage =
        train.speedKmh > 0
          ? `Manual driving at ${Math.round(train.speedKmh)} km/h (Throttle Target: ${Math.round(desiredSpeed)} km/h)`
          : `Stationary (Manual Mode) - Advance throttle lever to drive forward`;
    } else if (train.atoMode === 'FULL_AUTO' || train.atoMode === 'ASSISTED') {
      // Target speed matches ATP ceiling unless dwelling or arriving at platform
      let desiredSpeed = permittedKmh;

      // Platform berthing curve
      if (currentBlock.hasPlatform && distanceToStop < 120 && distanceToStop > 0) {
        desiredSpeed = Math.min(desiredSpeed, Math.max(10, distanceToStop * 0.35));
      }

      if (train.speedKmh < desiredSpeed) {
        const accel = train.accelerationMs2 * dt * 3.6;
        train.speedKmh = Math.min(desiredSpeed, train.speedKmh + accel);
      } else if (train.speedKmh > desiredSpeed) {
        const decel = 1.2 * dt * 3.6;
        train.speedKmh = Math.max(desiredSpeed, train.speedKmh - decel);
      }

      train.statusMessage =
        desiredSpeed > 0
          ? `ATO Cruising at ${Math.round(train.speedKmh)} km/h (Target: ${Math.round(desiredSpeed)} km/h)`
          : `Holding: ${reason}`;
    }

    // 6. Advance position along block
    const metersTravelled = (train.speedKmh / 3.6) * dt;
    train.distanceAlongBlock += metersTravelled;

    // Check station berthing
    if (
      currentBlock.hasPlatform &&
      train.distanceAlongBlock >= currentBlock.lengthMeters * 0.55 &&
      train.speedKmh <= 15 &&
      !train.atoIsDwelling &&
      train.currentBlockId === 'BLK-06'
    ) {
      train.atoIsDwelling = true;
      train.atoDwellTimer = 8; // 8 seconds cozy demo dwell
      train.speedKmh = 0;
      sound.playBellChime();
      this.addLog(`BERTHED: ${train.code} docked perfectly at Riverdale Station platform.`, 'success');
      return;
    }

    // Transition to next block when reaching end of current block
    if (train.distanceAlongBlock >= currentBlock.lengthMeters) {
      this.transitionTrainToNextBlock(train);
    }
  }

  private transitionTrainToNextBlock(train: Train) {
    const sw101 = this.state.switches.find((s) => s.id === 'SW-101');
    const sw102 = this.state.switches.find((s) => s.id === 'SW-102');

    let nextBlockId: string | null = null;

    if (train.currentBlockId === 'BLK-01') {
      nextBlockId = 'BLK-02';
    } else if (train.currentBlockId === 'BLK-02') {
      nextBlockId = 'BLK-03';
    } else if (train.currentBlockId === 'BLK-03') {
      // Governed by Points 101
      nextBlockId = sw101?.state === 'NORMAL' ? 'BLK-04M' : 'BLK-04S';
    } else if (train.currentBlockId === 'BLK-04M' || train.currentBlockId === 'BLK-04S') {
      nextBlockId = 'BLK-05';
    } else if (train.currentBlockId === 'BLK-05') {
      nextBlockId = 'BLK-06';
    } else if (train.currentBlockId === 'BLK-06') {
      nextBlockId = 'BLK-07';
    } else if (train.currentBlockId === 'BLK-07') {
      // Loop back to BLK-01 for continuous joyful simulation!
      nextBlockId = 'BLK-01';
      train.distanceAlongBlock = 0;
      this.addLog(`TIMETABLE: ${train.code} completed round trip through Riverdale! Resetting loop.`, 'success');
    }

    if (nextBlockId) {
      const prevBlock = train.currentBlockId;
      train.currentBlockId = nextBlockId;
      train.distanceAlongBlock = 0;
      this.addLog(`BLOCK OCCUPANCY: ${train.code} cleared ${prevBlock} -> entered ${nextBlockId}`, 'info');

      // Sequential route release: if train cleared BLK-04M/04S, release R1
      if (prevBlock === 'BLK-04M' || prevBlock === 'BLK-04S') {
        this.releaseRoute('R1-MAIN');
        this.releaseRoute('R2-SIDING');
      }

      this.recalculateSignals();
    }
  }

  public setTrainThrottle(throttleRatio: number) {
    const train = this.state.trains[0];
    if (!train) return;
    train.atoMode = 'MANUAL';
    train.targetSpeedKmh = train.maxDesignSpeedKmh * throttleRatio;
    if (throttleRatio > 0 && train.speedKmh === 0) {
      sound.playTrainWhistle();
    }
  }

  public setATOMode(mode: ATOMode) {
    const train = this.state.trains[0];
    if (!train) return;
    train.atoMode = mode;
    this.addLog(`ATO mode updated to ${mode} on train ${train.code}.`, 'info');
  }

  public stepThrottle(step: number) {
    const train = this.state.trains[0];
    if (!train) return;
    train.atoMode = 'MANUAL';
    const currentRatio = train.targetSpeedKmh / train.maxDesignSpeedKmh;
    const newRatio = Math.max(0, Math.min(1, currentRatio + step));
    this.setTrainThrottle(newRatio);
  }

  public applyBrake(brakeRatio: number) {
    const train = this.state.trains[0];
    if (!train) return;
    train.atoMode = 'MANUAL';
    train.targetSpeedKmh = Math.max(0, train.targetSpeedKmh * (1 - brakeRatio));
  }

  public toggleARS() {
    this.state.arsEnabled = !this.state.arsEnabled;
    this.addLog(`Automatic Route Setting (ARS): ${this.state.arsEnabled ? 'ENABLED' : 'DISABLED'}`, 'info');
    return this.state.arsEnabled;
  }
}
