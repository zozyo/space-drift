// Every tuning number, colour and celestial archetype in one place. The playfield is a fixed
// 1280x720 logical sector; the renderer scales it to the window, so no rule here depends on the
// screen. Distances are in sector pixels, times in seconds, resources in whole units.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The ship: a small survey cutter with real momentum, so thrust shows as drift. */
export const SHIP = {
  length: 38,
  width: 24,
  accel: 235,
  retro: 120,
  maxSpeed: 255,
  drag: 0.42,
  turn: 2.9,
  fuelBurn: 2.3,
  idleBurn: 0.05,
  radius: 11,
};

/** What a run starts with, and the caps a docking refills to. */
export const START = { fuel: 100, oxygen: 100, samples: 0, credits: 0 };
export const CAPS = { fuel: 100, oxygen: 100 };

/** Life support: oxygen is the clock, and it drains whether or not you thrust. */
export const OXYGEN_DRAIN = 0.5;

/** The scan pulse: an expanding ring that resolves contacts it passes over. */
export const SCAN = { radius: 330, speed: 430, cooldown: 2.1, fuel: 1.4, ringWidth: 26 };

/** Surveying a contact: hold station inside range until the bar fills. */
export const SURVEY = { range: 54, seconds: 2.2, fuel: 1.6 };

/** Docking at the station: inside range, slow enough, and the run resupplies. */
export const DOCK = { range: 62, maxSpeed: 90, sampleValue: 14 };

/** The station every run leaves from and returns to. */
export const STATION = { x: 126, y: 372, radius: 34, name: 'KESTREL STATION' };

/** How the sector is laid out: three rings of contacts around the station, richer further out. */
export const SECTOR = {
  centre: { x: 520, y: 400 },
  rings: [
    { rx: 152, ry: 108, count: 3, spread: 0.3, types: ['ice', 'rock', 'ocean'] },
    { rx: 262, ry: 188, count: 3, spread: 0.34, types: ['gasgiant', 'derelict', 'comet'] },
    { rx: 368, ry: 262, count: 3, spread: 0.38, types: ['lava', 'beacon', 'anomaly'] },
  ],
  margin: 70,
  /** The chart's usable box: the log panel and the target card sit outside it. */
  box: { left: 46, right: 930, top: 100, bottom: 686 },
};

export const PALETTE = {
  space: '#05070f',
  spaceDeep: '#02030a',
  ink: '#e6eefc',
  dim: '#8fa0bd',
  faint: '#4d5b74',
  cyan: '#6fe3ff',
  cyanDark: '#1d6b82',
  amber: '#ffc46b',
  green: '#7ce8a4',
  red: '#ff6b6b',
  violet: '#b98cff',
  panel: 'rgba(11, 18, 32, 0.82)',
  panelEdge: 'rgba(111, 227, 255, 0.28)',
  hull: '#dbe6f5',
  hullDark: '#7d8ea6',
  flame: '#ffb347',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

/**
 * The nine kinds of place worth reaching. `samples`, `fuel`, `oxygen` and `credits` are what a
 * completed survey yields; a negative `oxygen` is a hazard that costs life support. `reveal` is how
 * many further contacts a beacon resolves. `flavor` is the log line a discovery writes.
 */
export const BODY_TYPES = {
  gasgiant: {
    label: 'GAS GIANT', color: '#d99a63', color2: '#6d3f2c', ring: true, radius: 46,
    samples: 3, fuel: 0, oxygen: 0, credits: 0,
    flavor: 'Hydrogen bands, one storm older than the chart. Cores sampled from orbit.',
  },
  ice: {
    label: 'ICE MOON', color: '#c8ecf7', color2: '#4f8ba6', ring: false, radius: 26,
    samples: 1, fuel: 18, oxygen: 0, credits: 0,
    flavor: 'Frozen seas under a cracked shell. The drill bites clean; the tanks fill.',
  },
  rock: {
    label: 'ROCKY MOON', color: '#c3b3a0', color2: '#5f5548', ring: false, radius: 22,
    samples: 2, fuel: 0, oxygen: 0, credits: 0,
    flavor: 'Cratered and quiet. The core samples come up warm and heavier than they look.',
  },
  ocean: {
    label: 'OCEAN WORLD', color: '#5cc0e6', color2: '#12496b', ring: false, radius: 34,
    samples: 2, fuel: 0, oxygen: 22, credits: 0,
    flavor: 'Open water beneath thin cloud. The scrubbers drink it in and the tanks sigh.',
  },
  lava: {
    label: 'VOLCANIC WORLD', color: '#ef7440', color2: '#3d1512', ring: false, radius: 30,
    samples: 4, fuel: 0, oxygen: -10, credits: 0,
    flavor: 'The hull ticks with heat. Four sample casks, and the air scrubber pays for them.',
  },
  derelict: {
    label: 'DERELICT', color: '#a8b3c6', color2: '#39424f', ring: false, radius: 28,
    samples: 1, fuel: 12, oxygen: 0, credits: 40,
    flavor: 'A dead hauler, hold still sealed. Salvage what floats and leave the rest.',
  },
  comet: {
    label: 'COMET', color: '#dff4ff', color2: '#6fa8c8', ring: false, radius: 18,
    samples: 0, fuel: 28, oxygen: 0, credits: 0,
    flavor: 'Dirty ice shedding into the dark. Scoop the tail while it is still there.',
  },
  beacon: {
    label: 'SURVEY BEACON', color: '#ffd479', color2: '#7a5a1e', ring: false, radius: 14,
    samples: 1, fuel: 0, oxygen: 0, credits: 0, reveal: 2,
    flavor: 'An old beacon, still singing. Its chart is ours now: two more contacts resolved.',
  },
  anomaly: {
    label: 'ANOMALY', color: '#c39bff', color2: '#3a1f66', ring: false, radius: 24,
    samples: 2, fuel: 0, oxygen: -14, credits: 55,
    flavor: 'Instruments disagree about it. The sample jar hums on the shelf all the way home.',
  },
};

/** The order the sector chart lists contacts in, and the type each ring of the sector holds. */
export const TYPE_ORDER = ['ice', 'rock', 'ocean', 'gasgiant', 'derelict', 'comet', 'lava', 'beacon', 'anomaly'];

/** Invented place names, drawn without repeats so every chart reads as a real survey. */
export const NAME_POOL = [
  'VEYRA', 'OSSUN', 'TALITH', 'KARREN', 'NIMBRA', 'SABLE',
  'ORIN', 'HALCYON', 'MIRREN', 'DAGON', 'ELSU', 'PERRIN',
];

/** Where the best charted run is kept between visits (this browser only). */
export const BEST_KEY = 'kestrel.sector.best';
