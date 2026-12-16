import { create } from 'zustand';

export type DriveMode = 'learner' | 'pro';
export type Weather = 'clear' | 'rain';
export type FaultSeverity = 'driving' | 'serious' | 'dangerous';

export interface Tuning {
  /** Spring rate per corner, N/m. */
  suspensionStiffness: number;
  /** Damper rate per corner, N·s/m. */
  suspensionDamping: number;
  /** Peak tyre friction coefficient (dry). */
  tireGrip: number;
  /** Steering lock multiplier. */
  steeringSensitivity: number;
}

export const DEFAULT_TUNING: Tuning = { suspensionStiffness: 34000, suspensionDamping: 3200, tireGrip: 1.05, steeringSensitivity: 1 };

export interface FaultEntry { id: number; t: number; severity: FaultSeverity; label: string }

interface GameState {
  mode: DriveMode;
  weather: Weather;
  camera: 'chase' | 'bonnet';
  tuning: Tuning;
  tuningOpen: boolean;
  faults: Record<FaultSeverity, number>;
  faultLog: FaultEntry[];
  speedLimit: number;
  speeding: boolean;
  roadName: string;
  nav: { instruction: string; distance: number; arrivals: number };
  message: { text: string; id: number } | null;
  mapSource: string;

  setMode: (m: DriveMode) => void;
  toggleMode: () => void;
  toggleWeather: () => void;
  toggleCamera: () => void;
  setTuning: (t: Partial<Tuning>) => void;
  resetTuning: () => void;
  setTuningOpen: (open: boolean) => void;
  addFault: (severity: FaultSeverity, label: string) => void;
  resetFaults: () => void;
  setRoadInfo: (limit: number, name: string) => void;
  setSpeeding: (s: boolean) => void;
  setNav: (instruction: string, distance: number) => void;
  arrived: () => void;
  notify: (text: string) => void;
  setMapSource: (s: string) => void;
}

let ids = 0;

export const useGameStore = create<GameState>((set, get) => ({
  mode: 'learner',
  weather: 'clear',
  camera: 'chase',
  tuning: { ...DEFAULT_TUNING },
  tuningOpen: false,
  faults: { driving: 0, serious: 0, dangerous: 0 },
  faultLog: [],
  speedLimit: 30,
  speeding: false,
  roadName: '',
  nav: { instruction: '', distance: 0, arrivals: 0 },
  message: null,
  mapSource: '',

  setMode: (mode) => set({ mode }),
  toggleMode: () => {
    const mode = get().mode === 'learner' ? 'pro' : 'learner';
    set({ mode });
    get().notify(mode === 'learner' ? 'Learner mode: automatic, assists on, DVSA marking' : 'Pro mode: manual 6-speed, no assists — clutch C, shift Q/E');
  },
  toggleWeather: () => {
    const weather = get().weather === 'clear' ? 'rain' : 'clear';
    set({ weather });
    get().notify(weather === 'rain' ? 'UK rain & fog: tyre grip −30%' : 'Clear skies');
  },
  toggleCamera: () => set({ camera: get().camera === 'chase' ? 'bonnet' : 'chase' }),
  setTuning: (t) => set({ tuning: { ...get().tuning, ...t } }),
  resetTuning: () => set({ tuning: { ...DEFAULT_TUNING } }),
  setTuningOpen: (tuningOpen) => set({ tuningOpen }),
  addFault: (severity, label) => {
    const f = get().faults;
    set({
      faults: { ...f, [severity]: f[severity] + 1 },
      faultLog: [{ id: ++ids, t: Date.now(), severity, label }, ...get().faultLog].slice(0, 30),
    });
  },
  resetFaults: () => set({ faults: { driving: 0, serious: 0, dangerous: 0 }, faultLog: [] }),
  setRoadInfo: (speedLimit, roadName) => set({ speedLimit, roadName }),
  setSpeeding: (speeding) => set({ speeding }),
  setNav: (instruction, distance) => set({ nav: { ...get().nav, instruction, distance } }),
  arrived: () => {
    set({ nav: { ...get().nav, arrivals: get().nav.arrivals + 1 } });
    get().notify('Destination reached — new destination set');
  },
  notify: (text) => set({ message: { text, id: ++ids } }),
  setMapSource: (mapSource) => set({ mapSource }),
}));
