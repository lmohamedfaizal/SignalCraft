import {
  RailScenario,
  Signal,
  Station,
  SwitchPoint,
  TrackBlock,
  TutorialModule,
  Train,
} from '../types/railway';

// Predefined Scenic Track Network for Valley Line
export function createValleyNetwork(): {
  blocks: TrackBlock[];
  switches: SwitchPoint[];
  signals: Signal[];
  stations: Station[];
  trains: Train[];
} {
  // Track Blocks with 2D world layout
  const blocks: TrackBlock[] = [
    // Main Line West Approach (Meadowdale)
    {
      id: 'BLK-01',
      name: 'Meadowdale Approach',
      points: [
        { x: 80, y: 320 },
        { x: 260, y: 320 },
      ],
      lengthMeters: 360,
      speedLimitKmh: 75,
      isOccupied: false,
      isRouteLocked: false,
    },
    // Meadowdale Station Platform Block
    {
      id: 'BLK-02',
      name: 'Meadowdale Platform 1',
      points: [
        { x: 260, y: 320 },
        { x: 440, y: 320 },
      ],
      lengthMeters: 300,
      speedLimitKmh: 45,
      isOccupied: true,
      occupiedByTrainId: 'TR-101',
      isRouteLocked: false,
      stationName: 'Meadowdale',
      hasPlatform: true,
    },
    // Junction Throat Block (Lead to switch SW-101)
    {
      id: 'BLK-03',
      name: 'Meadowdale Exit Interlocking',
      points: [
        { x: 440, y: 320 },
        { x: 560, y: 320 },
      ],
      lengthMeters: 200,
      speedLimitKmh: 60,
      isOccupied: false,
      isRouteLocked: false,
    },
    // Mainline Corridor (through route of SW-101 Normal)
    {
      id: 'BLK-04M',
      name: 'Valley Scenic Main Line',
      points: [
        { x: 560, y: 320 },
        { x: 740, y: 320 },
        { x: 920, y: 320 },
        { x: 1100, y: 320 },
      ],
      lengthMeters: 750,
      speedLimitKmh: 80,
      isOccupied: false,
      isRouteLocked: false,
    },
    // Passing Loop Siding (diverging route of SW-101 Reverse)
    {
      id: 'BLK-04S',
      name: 'Pine Ridge Passing Siding',
      points: [
        { x: 560, y: 320 },
        { x: 650, y: 430 },
        { x: 830, y: 430 },
        { x: 1010, y: 430 },
        { x: 1100, y: 320 },
      ],
      lengthMeters: 780,
      speedLimitKmh: 35,
      isOccupied: false,
      isRouteLocked: false,
      isPassingSiding: true,
    },
    // Convergence Block leading to Riverdale Station
    {
      id: 'BLK-05',
      name: 'Riverdale East Incline',
      points: [
        { x: 1100, y: 320 },
        { x: 1260, y: 320 },
      ],
      lengthMeters: 280,
      speedLimitKmh: 60,
      isOccupied: false,
      isRouteLocked: false,
    },
    // Riverdale Platform Block
    {
      id: 'BLK-06',
      name: 'Riverdale Central Platform',
      points: [
        { x: 1260, y: 320 },
        { x: 1440, y: 320 },
      ],
      lengthMeters: 320,
      speedLimitKmh: 45,
      isOccupied: false,
      isRouteLocked: false,
      stationName: 'Riverdale',
      hasPlatform: true,
    },
    // Riverdale Outbound line
    {
      id: 'BLK-07',
      name: 'Highland Terminus Spur',
      points: [
        { x: 1440, y: 320 },
        { x: 1680, y: 320 },
      ],
      lengthMeters: 400,
      speedLimitKmh: 70,
      isOccupied: false,
      isRouteLocked: false,
    },
  ];

  // Point Switches
  const switches: SwitchPoint[] = [
    {
      id: 'SW-101',
      name: 'Points 101 (Meadow Diverge)',
      x: 560,
      y: 320,
      state: 'NORMAL',
      targetState: 'NORMAL',
      motorStatus: 'IDLE',
      normalConnection: { blockId: 'BLK-04M', end: 'start' },
      reverseConnection: { blockId: 'BLK-04S', end: 'start' },
    },
    {
      id: 'SW-102',
      name: 'Points 102 (Siding Merge)',
      x: 1100,
      y: 320,
      state: 'NORMAL',
      targetState: 'NORMAL',
      motorStatus: 'IDLE',
      normalConnection: { blockId: 'BLK-04M', end: 'end' },
      reverseConnection: { blockId: 'BLK-04S', end: 'end' },
    },
  ];

  // Signals
  const signals: Signal[] = [
    {
      id: 'SIG-01',
      name: 'S1 (Meadow Departure)',
      x: 430,
      y: 295,
      direction: 'EAST',
      aspect: 'RED',
      isAuto: false,
    },
    {
      id: 'SIG-02',
      name: 'S2 (Mainline Mid Block)',
      x: 880,
      y: 295,
      direction: 'EAST',
      aspect: 'GREEN',
      isAuto: true,
    },
    {
      id: 'SIG-03',
      name: 'S3 (Siding Exit Signal)',
      x: 980,
      y: 405,
      direction: 'EAST',
      aspect: 'RED',
      isAuto: false,
    },
    {
      id: 'SIG-04',
      name: 'S4 (Riverdale Home Signal)',
      x: 1240,
      y: 295,
      direction: 'EAST',
      aspect: 'GREEN',
      isAuto: false,
    },
    // Opposing direction signals for passing loop safety
    {
      id: 'SIG-11R',
      name: 'S11R (Riverdale Westbound Entry)',
      x: 1120,
      y: 345,
      direction: 'WEST',
      aspect: 'RED',
      isAuto: false,
    },
  ];

  // Stations
  const stations: Station[] = [
    {
      id: 'STN-01',
      name: 'Meadowdale',
      blockId: 'BLK-02',
      platformLengthMeters: 280,
      x: 350,
      y: 270,
      passengersWaiting: 42,
      totalDeparted: 0,
    },
    {
      id: 'STN-02',
      name: 'Riverdale',
      blockId: 'BLK-06',
      platformLengthMeters: 300,
      x: 1350,
      y: 270,
      passengersWaiting: 68,
      totalDeparted: 0,
    },
  ];

  // Active Trains
  const trains: Train[] = [
    {
      id: 'TR-101',
      code: 'VALLEY-101',
      name: 'Meadow Express',
      color: '#059669', // Emerald forest green
      currentBlockId: 'BLK-02',
      distanceAlongBlock: 180,
      direction: 1,
      speedKmh: 0,
      targetSpeedKmh: 0,
      maxDesignSpeedKmh: 80,
      accelerationMs2: 0.8,
      atpEnforcedSpeedKmh: 0,
      atpIntervention: false,
      atpTargetDistanceMeters: 250,
      atpTargetReason: 'Held at Signal S1 (RED)',
      atoMode: 'ASSISTED',
      atoTargetStationId: 'STN-02',
      atoIsDwelling: false,
      atoDwellTimer: 0,
      passengers: 84,
      cars: [
        { type: 'LOCOMOTIVE', color: '#047857', length: 18 },
        { type: 'COACH', color: '#10B981', length: 22 },
        { type: 'COACH', color: '#10B981', length: 22 },
        { type: 'CABOOSE', color: '#065F46', length: 16 },
      ],
      statusMessage: 'Ready for departure at Meadowdale Platform 1',
      delaySeconds: 0,
    },
  ];

  return { blocks, switches, signals, stations, trains };
}

// Scenarios for guided learning
export const SCENARIOS: RailScenario[] = [
  {
    id: 'SCENARIO-01',
    title: 'First Departure: Interlocking Basics',
    difficulty: 'Beginner',
    category: 'Interlocking',
    description: 'Learn how to set a route, align point switches, and clear a signal for your first train departure from Meadowdale.',
    learningFocus: 'Signal Aspects · Route Locking · Track Circuit Shunting',
    initialNetworkId: 'VALLEY',
    objectives: [
      {
        id: 'OBJ-1',
        text: 'Ensure Points SW-101 are locked in NORMAL position for the main line',
        isComplete: false,
        hint: 'Click on Points SW-101 or use the CBI Route Setting button.',
      },
      {
        id: 'OBJ-2',
        text: 'Clear Signal S1 (change aspect from RED to GREEN / CAUTION)',
        isComplete: false,
        hint: 'Click Signal S1 to request route clearance once points are locked.',
      },
      {
        id: 'OBJ-3',
        text: 'Engage ATO (Automatic Train Operation) to depart Meadowdale',
        isComplete: false,
        hint: 'Click "Depart / Cruise" in Driver Cab or switch ATO to Assisted/Auto mode.',
      },
      {
        id: 'OBJ-4',
        text: 'Safely berth train VALLEY-101 at Riverdale Station',
        isComplete: false,
        hint: 'ATO will smoothly calculate the braking curve to stop at the platform.',
      },
    ],
    explanation: {
      title: 'The Golden Rule of Interlocking',
      paragraphs: [
        'In railway engineering, an Interlocking is an arrangement of signal apparatus and points connected so that their movements must succeed each other in proper sequence.',
        'A signal can NEVER be cleared to Proceed (Green/Yellow) unless all point switches along the route are locked in the correct position, opposing signals are held at Danger (Red), and the track blocks ahead are completely vacant.',
        'When the train rolls forward, its metal wheelsets electrically bridge (shunt) the two rails, dropping the fail-safe track relay and dropping the signal back to RED behind it immediately.',
      ],
    },
  },
  {
    id: 'SCENARIO-02',
    title: 'The Mountain Passing Loop: Single-Track Safety',
    difficulty: 'Intermediate',
    category: 'Interlocking',
    description: 'Two trains approaching each other on a single-line corridor. Divert the slower train into the passing siding to let the express pass safely.',
    learningFocus: 'Passing Loops · Flank Protection · Conflicting Route Prevention',
    initialNetworkId: 'PASSING_LOOP',
    objectives: [
      {
        id: 'OBJ-1',
        text: 'Switch Points SW-101 to REVERSE to divert oncoming train into Siding BLK-04S',
        isComplete: false,
        hint: 'Click SW-101 so the switch blades move to REVERSE position.',
      },
      {
        id: 'OBJ-2',
        text: 'Hold Siding Exit Signal S3 at RED to ensure train stops inside siding clearance',
        isComplete: false,
        hint: 'The siding signal must protect the downstream junction points.',
      },
      {
        id: 'OBJ-3',
        text: 'Allow oncoming Westbound Express to clear the main line',
        isComplete: false,
        hint: 'Wait until the Westbound train passes and clears Block BLK-04M.',
      },
      {
        id: 'OBJ-4',
        text: 'Restore SW-102 and clear Signal S3 to dispatch the held train',
        isComplete: false,
        hint: 'Align points 102 and set signal S3 to Green for safe journey.',
      },
    ],
    explanation: {
      title: 'Single-Line Tokenless Interlocking',
      paragraphs: [
        'Single track lines are the lifeblood of scenic and mountain railways, but pose the ultimate risk: head-on collision.',
        'Passing loops (sidings) allow bidirectional traffic. The Interlocking logic enforces Mutual Exclusion: it physically and electrically rejects any command that would authorize two trains into the same single-track block at once.',
        'Flank protection ensures points are set so any runaway vehicle is safely diverted into a sand trap or buffer rather than fouling an active express corridor.',
      ],
    },
  },
  {
    id: 'SCENARIO-03',
    title: 'ATP Braking Curve & Emergency Intervention',
    difficulty: 'Intermediate',
    category: 'ATC / Safety',
    description: 'Experience Automatic Train Protection (ATP) in real-time. Watch how on-board computers calculate speed-distance braking curves to prevent SPAD (Signal Passed At Danger).',
    learningFocus: 'ATP Braking Parabola · Target Distance · Emergency Braking (EB)',
    initialNetworkId: 'ATP_TEST',
    objectives: [
      {
        id: 'OBJ-1',
        text: 'Observe ATP target distance and ceiling speed in Driver Cab View',
        isComplete: false,
        hint: 'Switch to "Driver Cab" tab to inspect the real-time speed curve.',
      },
      {
        id: 'OBJ-2',
        text: 'Attempt to accelerate towards a RED signal in manual driving mode',
        isComplete: false,
        hint: 'Increase throttle in Manual Mode towards Signal S2.',
      },
      {
        id: 'OBJ-3',
        text: 'Witness ATP fail-safe brake intervention when crossing the safety curve',
        isComplete: false,
        hint: 'ATP will sound an alert and cut traction, applying full emergency brakes.',
      },
      {
        id: 'OBJ-4',
        text: 'Acknowledge ATP penalty, clear the signal, and resume normal speed',
        isComplete: false,
        hint: 'Once signal clears, ATP resets the movement authority limit (MA).',
      },
    ],
    explanation: {
      title: 'How Modern ATP Keeps Trains Safe',
      paragraphs: [
        'Automatic Train Protection (ATP) is the continuous speed-supervision system aboard modern trains (such as ETCS, CBTC, or AWS/TPWS).',
        'The track transponders (balises) transmit the "Movement Authority" (MA) — how far the train is authorized to travel. The on-board computer constantly calculates a dynamic braking curve based on train mass, gradient, and brake rate.',
        'If the driver fails to brake or overspeeds, ATP intervenes automatically with full emergency brakes before the red signal or buffer stop is breached.',
      ],
    },
  },
  {
    id: 'SCENARIO-04',
    title: 'ATS Supervision & Headway Management',
    difficulty: 'Advanced',
    category: 'Supervision / ATS',
    description: 'Step into the Centralized Traffic Control (CTC) tower. Balance multiple trains, resolve station dwell bottlenecks, and maintain 100% on-time performance.',
    learningFocus: 'Synoptic Line Overview · Automatic Route Setting (ARS) · Dwell Management',
    initialNetworkId: 'SUPERVISION',
    objectives: [
      {
        id: 'OBJ-1',
        text: 'Switch view to Automatic Train Supervision (ATS) View',
        isComplete: false,
        hint: 'Select "ATS View" in the top view mode selector.',
      },
      {
        id: 'OBJ-2',
        text: 'Activate Automatic Route Setting (ARS) to automate routine block paths',
        isComplete: false,
        hint: 'Toggle ARS switch in the ATS Supervision Panel.',
      },
      {
        id: 'OBJ-3',
        text: 'Maintain train headways to prevent cascading delays across the network',
        isComplete: false,
        hint: 'Monitor the train describer tags and delay readouts.',
      },
      {
        id: 'OBJ-4',
        text: 'Achieve zero passenger complaints and safely complete the shift',
        isComplete: false,
        hint: 'Ensure all passengers depart on time without emergency brake stops.',
      },
    ],
    explanation: {
      title: 'Centralized Traffic Supervision (ATS / CTC)',
      paragraphs: [
        'While Interlocking guarantees safety at the ground level, Automatic Train Supervision (ATS) oversees the entire network from a central control room.',
        'The ATS system tracks train positions, compares them against the daily timetable, projects conflicts before they occur, and automatically triggers routes (ARS).',
        'When disruptions happen, train dispatchers use the synoptic panel to re-route trains, adjust station dwell times, and restore headway balance.',
      ],
    },
  },
];

// Interactive Tutorial Curriculum for new joiners
export const TUTORIAL_MODULES: TutorialModule[] = [
  {
    id: 'MOD-01',
    moduleNumber: 1,
    title: 'Track Circuits & Fail-Safe Signaling',
    subtitle: 'The foundational heartbeat of railway safety',
    conceptName: 'Direct-Current Track Circuit (DC TC)',
    realWorldContext: 'Invented by William Robinson in 1872, the closed DC track circuit remains the gold standard of fail-safe engineering worldwide.',
    keyRule: 'Rule #1: De-energization MUST equal danger. If a wire breaks, power fails, or a train enters, the relay drops and the signal defaults to RED.',
    detailedTheory: [
      'A low-voltage electrical current is fed through one running rail, passes through a track relay coil at the far end, and returns via the opposite rail.',
      'When a train enters the block, the steel axles and wheels form a short-circuit (shunt) with near-zero electrical resistance.',
      'The relay loses current, its gravity-assisted armature drops open, and the signal circuit switches from Green to Red instantly.',
      'Notice that if the power cable is cut or the rail cracks, the relay also de-energizes! This is why it is called "Fail-Safe": every probable failure mode results in the safest possible state (Stop).',
    ],
    interactiveSteps: [
      {
        instruction: 'Look at the track circuit diagram. The circuit is currently ENERGIZED (Clear).',
        actionPrompt: 'Click "Simulate Train Axle Shunt" to drop the track circuit.',
        expectedStateCheck: 'trackShunted',
      },
      {
        instruction: 'The relay armature has dropped by gravity! The signal immediately shifted to RED.',
        actionPrompt: 'Click "Remove Axle Shunt" to test circuit restoration.',
        expectedStateCheck: 'trackRestored',
      },
    ],
  },
  {
    id: 'MOD-02',
    moduleNumber: 2,
    title: 'Switch Points & Point Machines',
    subtitle: 'How trains steer without steering wheels',
    conceptName: 'Turnout / Point Machine & Detection Rods',
    realWorldContext: 'Trains cannot steer. Point blades guide the wheel flanges from the main line to siding tracks.',
    keyRule: 'Rule #2: A switch must be properly thrown, detected, and locked before any signal above it can clear.',
    detailedTheory: [
      'A turnout consists of two movable tapered rails called "point blades" (or switch rails).',
      'Normal position typically aligns with the straight, higher-speed through track.',
      'Reverse position diverts the train into a branch line or siding, requiring lower speed due to centrifugal forces.',
      'Modern electro-hydraulic or electro-mechanical point machines drive the blades and feature detector rods with electrical contacts. If the switch blade is held open by just 3mm (e.g. ice or ballast stone), detection fails and all protecting signals stay Red.',
    ],
    interactiveSteps: [
      {
        instruction: 'The switch is currently aligned in NORMAL (straight main line).',
        actionPrompt: 'Click the switch to throw it to REVERSE (diverging siding).',
        expectedStateCheck: 'switchReversed',
      },
      {
        instruction: 'Notice the switch motor status: Idle -> Moving -> Locked. The route is now set for the siding.',
        actionPrompt: 'Lock the switch to demonstrate route protection.',
        expectedStateCheck: 'switchLocked',
      },
    ],
  },
  {
    id: 'MOD-03',
    moduleNumber: 3,
    title: 'Computer-Based Interlocking (CBI)',
    subtitle: 'The digital brain that prevents human error',
    conceptName: 'Route Interlocking & Flank Protection',
    realWorldContext: 'Early railways used massive mechanical lever frames with iron locking bars. Today, dual-redundant safety computers (2-out-of-2 or 2-out-of-3 architecture) execute Boolean interlocking equations.',
    keyRule: 'Rule #3: Never authorize two conflicting routes. Always protect the flanks from rogue movements.',
    detailedTheory: [
      'Route Setting requires 4 strict sequential steps:',
      '1. Route Calling: Dispatcher requests a path from Signal A to Signal B.',
      '2. Switch Alignment: Interlocking commands all required point machines into position.',
      '3. Route Locking: White indicator lights illuminate on the panel. The switches are electronically locked—no operator can move them.',
      '4. Signal Clearance: Once all switches are locked and all track circuits prove vacant, the signal turns Green or Yellow.',
      'Flank Protection: The interlocking also commands switches on adjacent converging tracks to divert away from the main route, ensuring a train overrunning a stop signal cannot broadside our active train.',
    ],
    interactiveSteps: [
      {
        instruction: 'Request Route R1 from Meadowdale Platform to Main Line.',
        actionPrompt: 'Click "Request Route R1" button to initialize CBI sequence.',
        expectedStateCheck: 'routeR1Active',
      },
      {
        instruction: 'The route is now locked in white and signal S1 has cleared to Green!',
        actionPrompt: 'Try clicking Points SW-101 to see Interlocking reject the command.',
        expectedStateCheck: 'lockRejectionTested',
      },
    ],
  },
  {
    id: 'MOD-04',
    moduleNumber: 4,
    title: 'Automatic Train Protection (ATP)',
    subtitle: 'The train’s guardian angel: speed supervision & braking curves',
    conceptName: 'Dynamic Braking Curve (EBD / SBD)',
    realWorldContext: 'Systems like ETCS (European Train Control System), CBTC (Communications-Based Train Control), and Japanese ATC enforce continuous braking profiles.',
    keyRule: 'Rule #4: If train speed touches the Emergency Brake curve, the system immediately cuts traction and dumps the brake pipe air.',
    detailedTheory: [
      'Before ATP, drivers relied purely on visual line-side signals. In dense fog or during fatigue, a missed red signal could result in disaster (SPAD - Signal Passed At Danger).',
      'ATP continuously computes the maximum permitted speed as a function of distance to the target (the "Permitted Speed Curve").',
      'As the train approaches a red signal or speed reduction, the curve slopes downward parabollacally according to v² = u² + 2as.',
      'Warning Curve: Alerts the driver with a chime to brake.',
      'Intervention Curve: If the driver ignores the alert, the ATP computer takes over automatically and stops the train before the red signal.',
    ],
    interactiveSteps: [
      {
        instruction: 'Examine the dynamic braking curve on the HUD. Target is the red signal at 300m.',
        actionPrompt: 'Speed up train in manual mode to test ATP Warning curve.',
        expectedStateCheck: 'atpWarningTriggered',
      },
      {
        instruction: 'Notice the visual amber warning band and audio chime.',
        actionPrompt: 'Push throttle further to trigger automatic emergency intervention.',
        expectedStateCheck: 'atpEmergencyTriggered',
      },
    ],
  },
  {
    id: 'MOD-05',
    moduleNumber: 5,
    title: 'Automatic Train Operation (ATO)',
    subtitle: 'Smooth cruising and precision platform docking',
    conceptName: 'ATO Speed Profile & Station Berthing',
    realWorldContext: 'Modern metro lines (Grade of Automation GoA 2 to GoA 4) like Paris Line 14, London Elizabeth Line, and Tokyo Yurikamome use ATO for precision stopping within +/- 30cm.',
    keyRule: 'Rule #5: ATO manages acceleration, coasting, and comfortable braking while ATP guarantees safe separation underneath.',
    detailedTheory: [
      'ATO is the autopilot. ATP is the safety envelope. ATO can only request speeds below what ATP authorizes.',
      'Station Berthing: ATO calculates an energy-efficient decelerating trajectory to align train doors perfectly with platform edges or platform screen doors (PSDs).',
      'Dwell Management: ATO handles door opening, ensures minimum passenger dwell time (e.g. 20 seconds), chimes the departure chime, and engages traction smoothly.',
    ],
    interactiveSteps: [
      {
        instruction: 'Train is coasting towards Riverdale Station platform.',
        actionPrompt: 'Engage ATO Auto-Docking mode.',
        expectedStateCheck: 'atoDockingActive',
      },
      {
        instruction: 'Train berths smoothly at the marker. Station doors open.',
        actionPrompt: 'Watch passenger count transfer during dwell countdown.',
        expectedStateCheck: 'dwellCompleted',
      },
    ],
  },
  {
    id: 'MOD-06',
    moduleNumber: 6,
    title: 'Centralized Traffic Supervision (ATS / CTC)',
    subtitle: 'The conductor of the entire rail orchestra',
    conceptName: 'Synoptic Line Overview & Automatic Route Setting (ARS)',
    realWorldContext: 'In city rail control centers, dispatchers monitor high-resolution video walls showing hundreds of track miles and thousands of daily services.',
    keyRule: 'Rule #6: Proactive conflict resolution beats reactive firefighting. Clear routes early, anticipate bottlenecks, and protect headways.',
    detailedTheory: [
      'The ATS system consolidates track circuit telemetry and train transponder telemetry into a unified live synoptic display.',
      'Train Describer: Every train is tagged with its service number (e.g. "EX-101") which moves from block to block on the board as track circuits trip.',
      'Automatic Route Setting (ARS): The computer reads the master timetable. When a train approaches an interlocking, ARS automatically queries CBI to set the required route 60 seconds before arrival.',
      'When perturbations occur (e.g. delayed boarding), the dispatcher can manually override routes, prioritize expresses, or loop slower trains to preserve passenger satisfaction.',
    ],
    interactiveSteps: [
      {
        instruction: 'Open the CTC Synoptic Line Overview board.',
        actionPrompt: 'Inspect the live track circuit indicators and train describer tag.',
        expectedStateCheck: 'ctcViewed',
      },
      {
        instruction: 'Toggle Automatic Route Setting (ARS) ON.',
        actionPrompt: 'Enable ARS to allow automated timetable dispatching.',
        expectedStateCheck: 'arsEnabled',
      },
    ],
  },
];
