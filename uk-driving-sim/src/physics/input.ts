/** Keyboard + Gamepad input. Continuous axes are polled per physics step; one-shot actions are queued. */
export type Action = 'shiftUp' | 'shiftDown' | 'reset' | 'ignition' | 'toggleMode' | 'toggleWeather' | 'camera';

export interface DriverInput {
  throttle: number;
  brake: number;
  steer: number; // -1 left … +1 right
  handbrake: boolean;
  clutch: number; // pedal 0 (up) … 1 (floored)
}

const keys = new Set<string>();
const actions: Action[] = [];
const KEY_ACTIONS: Record<string, Action> = {
  KeyE: 'shiftUp', KeyQ: 'shiftDown', KeyR: 'reset', KeyI: 'ignition', KeyM: 'toggleMode', KeyF: 'toggleWeather', KeyV: 'camera',
};
const GAME_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
// Standard Gamepad mapping: A=0 B=1 X=2 Y=3 LB=4 RB=5 LT=6 RT=7 Back=8 Start=9
const PAD_ACTIONS: [number, Action][] = [[5, 'shiftUp'], [4, 'shiftDown'], [1, 'reset'], [3, 'ignition'], [9, 'toggleMode'], [8, 'camera']];
const padPrev: boolean[] = [];

let attached = false;
export function attachInput(): () => void {
  if (attached) return () => undefined;
  attached = true;
  const down = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat && KEY_ACTIONS[e.code]) actions.push(KEY_ACTIONS[e.code]);
    keys.add(e.code);
  };
  const up = (e: KeyboardEvent) => keys.delete(e.code);
  const blur = () => keys.clear();
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  return () => {
    attached = false;
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', blur);
  };
}

/** On-screen touch controls press "virtual keys" so they share the keyboard's pedal/steering ramps. */
export function setVirtualKey(code: string, down: boolean): void {
  if (down) keys.add(code); else keys.delete(code);
}

export function pushAction(a: Action): void {
  actions.push(a);
}

export function drainActions(): Action[] {
  return actions.splice(0, actions.length);
}

const state: DriverInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, clutch: 0 };
const approach = (v: number, target: number, rate: number) => (v < target ? Math.min(target, v + rate) : Math.max(target, v - rate));
const dead = (v: number, d = 0.12) => (Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d));

function pollPad(): Gamepad | null {
  const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) if (p && p.connected) return p;
  return null;
}

/** Sample input for one fixed step: keyboard axes are ramped to feel like pedals/steering. */
export function readInput(dt: number): DriverInput {
  const k = (...codes: string[]) => codes.some((c) => keys.has(c));
  const kThrottle = k('KeyW', 'ArrowUp') ? 1 : 0;
  const kBrake = k('KeyS', 'ArrowDown') ? 1 : 0;
  const kSteer = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
  let clutchHeld = k('KeyC');
  let handbrake = k('Space');

  const pad = pollPad();
  let padThrottle = 0, padBrake = 0, padSteer = 0;
  if (pad) {
    padSteer = dead(pad.axes[0] ?? 0);
    padThrottle = pad.buttons[7]?.value ?? 0;
    padBrake = pad.buttons[6]?.value ?? 0;
    handbrake ||= !!pad.buttons[0]?.pressed;
    clutchHeld ||= !!pad.buttons[2]?.pressed;
    for (const [i, a] of PAD_ACTIONS) {
      const p = !!pad.buttons[i]?.pressed;
      if (p && !padPrev[i]) actions.push(a);
      padPrev[i] = p;
    }
  }

  state.throttle = padThrottle > 0.02 ? padThrottle : approach(state.throttle, kThrottle, dt * 3.5);
  state.brake = padBrake > 0.02 ? padBrake : approach(state.brake, kBrake, dt * 5);
  if (Math.abs(padSteer) > 0) state.steer = padSteer;
  else {
    const rate = kSteer === 0 ? 3.2 : Math.sign(kSteer) !== Math.sign(state.steer) && state.steer !== 0 ? 5 : 2.2;
    state.steer = approach(state.steer, kSteer, dt * rate);
  }
  // Clutch goes down fast and comes up slowly so the bite point can be found.
  state.clutch = approach(state.clutch, clutchHeld ? 1 : 0, dt * (clutchHeld ? 7 : 1.25));
  state.handbrake = handbrake;
  return state;
}
