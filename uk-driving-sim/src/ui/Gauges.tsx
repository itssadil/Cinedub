import { useRef } from 'react';
import { telemetry } from '../game/telemetry';
import { REDLINE_RPM } from '../physics/drivetrain';
import { useRafLoop } from './useRafLoop';

const SWEEP = 270;
const START = -135;

function Dial({ max, step, label, redFrom, needleRef, children }: {
  max: number; step: number; label: string; redFrom?: number;
  needleRef: React.RefObject<SVGLineElement | null>; children?: React.ReactNode;
}) {
  const ticks = [];
  for (let v = 0; v <= max; v += step / 2) {
    const a = ((START + (v / max) * SWEEP - 90) * Math.PI) / 180;
    const major = v % step === 0;
    const r0 = major ? 62 : 66;
    const red = redFrom !== undefined && v >= redFrom;
    ticks.push(
      <line key={v} x1={80 + Math.cos(a) * r0} y1={80 + Math.sin(a) * r0} x2={80 + Math.cos(a) * 72} y2={80 + Math.sin(a) * 72}
        stroke={red ? '#ff4d4d' : '#e8eef5'} strokeWidth={major ? 2.5 : 1.2} />,
    );
    if (major) {
      ticks.push(
        <text key={`t${v}`} x={80 + Math.cos(a) * 50} y={80 + Math.sin(a) * 50 + 4} className="dial-num">
          {label === 'rpm' ? v / 1000 : v}
        </text>,
      );
    }
  }
  return (
    <svg viewBox="0 0 160 160" className="dial">
      <circle cx="80" cy="80" r="76" className="dial-face" />
      {ticks}
      <line ref={needleRef} x1="80" y1="80" x2="80" y2="16" className="needle" />
      <circle cx="80" cy="80" r="6" fill="#ff6a3d" />
      <text x="80" y="138" className="dial-unit">{label === 'rpm' ? '×1000 rpm' : label}</text>
      {children}
    </svg>
  );
}

/** Analog + digital speedometer (mph) and tachometer with gear indicator. */
export function Gauges() {
  const speedNeedle = useRef<SVGLineElement>(null);
  const rpmNeedle = useRef<SVGLineElement>(null);
  const speedText = useRef<HTMLDivElement>(null);
  const gearText = useRef<SVGTextElement>(null);
  const stalled = useRef<HTMLDivElement>(null);

  useRafLoop(() => {
    const mph = telemetry.speedMph;
    speedNeedle.current?.setAttribute('transform', `rotate(${START + Math.min(1, mph / 120) * SWEEP} 80 80)`);
    rpmNeedle.current?.setAttribute('transform', `rotate(${START + Math.min(1, telemetry.rpm / 8000) * SWEEP} 80 80)`);
    if (speedText.current) speedText.current.textContent = String(Math.round(mph));
    if (gearText.current) gearText.current.textContent = telemetry.gear;
    if (stalled.current) stalled.current.style.display = telemetry.stalled ? 'block' : 'none';
  });

  return (
    <div className="gauges panel">
      <div className="gauge">
        <Dial max={8000} step={1000} label="rpm" redFrom={REDLINE_RPM} needleRef={rpmNeedle}>
          <text ref={gearText} x="80" y="112" className="gear">N</text>
        </Dial>
        <div ref={stalled} className="stalled">STALLED</div>
      </div>
      <div className="gauge">
        <Dial max={120} step={20} label="mph" needleRef={speedNeedle} />
        <div className="digital"><span ref={speedText}>0</span><small>mph</small></div>
      </div>
    </div>
  );
}
