export type SignalAspect = 'RED' | 'YELLOW' | 'GREEN';

export type SwitchState = 'NORMAL' | 'REVERSE';

export type SwitchMotorStatus = 'IDLE' | 'MOVING' | 'LOCKED' | 'FAILED';

export interface Signal {
  id: string;
  name: string;
  x: number;
  y: number;
  direction: 'EAST' | 'WEST' | 'NORTH' | 'SOUTH';
  aspect: SignalAspect;
  controlledByRoute?: string;
  isAuto: boolean; // Auto block signal vs Interlocked controlled signal
}

export interface SwitchPoint {
  id: string;
  name: string;
  x: number;
  y: number;
  state: SwitchState;
  targetState: SwitchState;
  motorStatus: SwitchMotorStatus;
  normalConnection: { blockId: string; end: 'start' | 'end' };
  reverseConnection: { blockId: string; end: 'start' | 'end' };
  lockedByRoute?: string; // If locked by CBI, cannot be thrown
  hasFailure?: boolean; // Educational scenario: detection loss
}

export interface TrackBlock {
  id: string;
  name: string;
  points: { x: number; y: number }[]; // Polyline track coordinates
  lengthMeters: number;
  speedLimitKmh: number;
  isOccupied: boolean;
  occupiedByTrainId?: string;
  isRouteLocked: boolean;
  lockedRouteId?: string;
  stationName?: string;
  hasPlatform?: boolean;
  isPassingSiding?: boolean;
}

export interface RouteLock {
  id: string;
  name: string;
  entrySignalId: string;
  exitSignalId: string;
  blockIds: string[];
  switchRequirements: { switchId: string; state: SwitchState }[];
  flankProtection: { switchId: string; state: SwitchState }[];
  isActive: boolean;
  isLocked: boolean;
}

export interface TrainCar {
  type: 'LOCOMOTIVE' | 'COACH' | 'CABOOSE' | 'FREIGHT';
  color: string;
  length: number;
}

export type ATOMode = 'MANUAL' | 'ASSISTED' | 'FULL_AUTO';

export interface Train {
  id: string;
  code: string; // e.g. "EX-101", "COMM-202"
  name: string;
  color: string;
  currentBlockId: string;
  distanceAlongBlock: number; // 0 to block.lengthMeters
  direction: 1 | -1; // 1 = forward along polyline, -1 = backward
  speedKmh: number;
  targetSpeedKmh: number;
  maxDesignSpeedKmh: number;
  accelerationMs2: number;
  
  // ATC Systems
  atpEnforcedSpeedKmh: number; // ATP calculated ceiling
  atpIntervention: boolean; // True if emergency braking active
  atpTargetDistanceMeters: number; // Distance to next stop signal / limit
  atpTargetReason: string;
  atoMode: ATOMode;
  atoTargetStationId?: string;
  atoIsDwelling: boolean;
  atoDwellTimer: number; // seconds remaining in station
  
  // Passenger & Ops
  passengers: number;
  cars: TrainCar[];
  statusMessage: string;
  delaySeconds: number;
}

export interface Station {
  id: string;
  name: string;
  blockId: string;
  platformLengthMeters: number;
  x: number;
  y: number;
  passengersWaiting: number;
  totalDeparted: number;
}

export interface ScenarioObjective {
  id: string;
  text: string;
  isComplete: boolean;
  hint: string;
}

export interface RailScenario {
  id: string;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  category: 'Interlocking' | 'ATC / Safety' | 'Supervision / ATS';
  description: string;
  learningFocus: string;
  initialNetworkId: string;
  objectives: ScenarioObjective[];
  explanation: {
    title: string;
    paragraphs: string[];
    diagramLabel?: string;
  };
}

export interface TutorialModule {
  id: string;
  moduleNumber: number;
  title: string;
  subtitle: string;
  conceptName: string;
  realWorldContext: string;
  keyRule: string;
  interactiveSteps: {
    instruction: string;
    actionPrompt: string;
    expectedStateCheck: string;
  }[];
  detailedTheory: string[];
}

export type ViewMode = 'SCENIC_3D' | 'ATS_VIEW' | 'CABIN_3D';

export type TimeOfDay = 'DAWN' | 'DAY' | 'SUNSET' | 'NIGHT';
