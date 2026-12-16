import { useEffect, useRef, useState } from 'react';
import { telemetry } from '../game/telemetry';
import { pushAction } from '../physics/input';
import { useGameStore } from '../store/useGameStore';
import { FaultPanel } from './FaultPanel';
import { Gauges } from './Gauges';
import { RoadInfo } from './RoadInfo';
import { isTouchDevice, TouchControls } from './TouchControls';
import { TuningDrawer } from './TuningDrawer';
import { useRafLoop } from './useRafLoop';
import './hud.css';

function Toggle<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map(([v, label]) => (
        <button key={v} className={v === value ? 'on' : ''} onClick={(e) => { onChange(v); e.currentTarget.blur(); }}>{label}</button>
      ))}
    </div>
  );
}

function Pedals() {
  const bars = useRef<(HTMLDivElement | null)[]>([]);
  useRafLoop(() => {
    [telemetry.clutch, telemetry.brake, telemetry.throttle].forEach((v, i) => {
      const b = bars.current[i];
      if (b) b.style.height = `${Math.round(v * 100)}%`;
    });
  });
  return (
    <div className="pedals panel" title="Clutch / Brake / Throttle">
      {['C', 'B', 'T'].map((l, i) => (
        <div key={l} className="pedal"><div className={`fill p${i}`} ref={(el) => { bars.current[i] = el; }} /><span>{l}</span></div>
      ))}
    </div>
  );
}

function Toast() {
  const message = useGameStore((s) => s.message);
  const last = useGameStore((s) => s.faultLog[0]);
  const [visible, setVisible] = useState<{ text: string; cls: string } | null>(null);
  useEffect(() => {
    if (!message) return;
    setVisible({ text: message.text, cls: 'info' });
    const t = setTimeout(() => setVisible(null), 3200);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    if (!last) return;
    setVisible({ text: `${last.severity.toUpperCase()} FAULT — ${last.label}`, cls: `sev-${last.severity}` });
    const t = setTimeout(() => setVisible(null), 3500);
    return () => clearTimeout(t);
  }, [last]);
  return visible ? <div className={`toast ${visible.cls}`}>{visible.text}</div> : null;
}

const HELP: [string, string][] = [
  ['W / ↑', 'Throttle'], ['S / ↓', 'Brake (hold when stopped for reverse in Learner)'], ['A D / ← →', 'Steer'],
  ['Space', 'Handbrake'], ['C', 'Clutch (hold; release slowly to find the bite)'], ['Q / E', 'Shift down / up (Pro)'],
  ['I', 'Ignition — restart after a stall'], ['R', 'Reset car to nearest road'], ['M', 'Learner / Pro'], ['F', 'Weather'], ['V', 'Camera'],
  ['Gamepad', 'RT/LT pedals, stick steer, A handbrake, X clutch, LB/RB shift, Y ignition, B reset'],
];

export function HUD() {
  const mode = useGameStore((s) => s.mode);
  const weather = useGameStore((s) => s.weather);
  const setMode = useGameStore((s) => s.setMode);
  const toggleWeather = useGameStore((s) => s.toggleWeather);
  const mapSource = useGameStore((s) => s.mapSource);
  const [help, setHelp] = useState(!isTouchDevice());

  return (
    <div className="hud">
      <div className="topbar">
        <Toggle value={mode} options={[['learner', 'Learner'], ['pro', 'Pro']]} onChange={(m) => { if (m !== mode) pushAction('toggleMode'); else setMode(m); }} />
        <Toggle value={weather} options={[['clear', '☀'], ['rain', '🌧']]} onChange={(w) => { if (w !== weather) toggleWeather(); }} />
        <button className="chip" onClick={(e) => { pushAction('camera'); e.currentTarget.blur(); }}>🎥<span className="label"> Camera</span></button>
        <button className="chip" onClick={(e) => { setHelp(!help); e.currentTarget.blur(); }}>?<span className="label"> Controls</span></button>
        <span className="map-src">{mapSource}</span>
      </div>
      {help && (
        <div className="help panel" onClick={() => setHelp(false)}>
          <strong>Controls</strong> <span className="muted">(click to hide) — UK: keep LEFT</span>
          <table><tbody>{HELP.map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table>
        </div>
      )}
      <RoadInfo />
      <FaultPanel />
      <TuningDrawer />
      <div className="bottom">
        {mode === 'pro' && <Pedals />}
        <Gauges />
      </div>
      {isTouchDevice() && <TouchControls />}
      <Toast />
    </div>
  );
}
