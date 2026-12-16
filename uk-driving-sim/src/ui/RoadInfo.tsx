import { useRef } from 'react';
import { telemetry } from '../game/telemetry';
import { useGameStore } from '../store/useGameStore';
import { useRafLoop } from './useRafLoop';

/** UK speed-limit roundel, road name, Learner speeding banner and nav arrow. */
export function RoadInfo() {
  const limit = useGameStore((s) => s.speedLimit);
  const road = useGameStore((s) => s.roadName);
  const speeding = useGameStore((s) => s.speeding);
  const learner = useGameStore((s) => s.mode === 'learner');
  const nav = useGameStore((s) => s.nav);
  const arrow = useRef<HTMLDivElement>(null);
  const dest = useRef<HTMLSpanElement>(null);

  useRafLoop(() => {
    if (arrow.current) arrow.current.style.transform = `rotate(${telemetry.navBearing - Math.PI / 2}rad)`;
    if (dest.current) dest.current.textContent = `${Math.round(telemetry.navDistance)} m to destination`;
  });

  return (
    <>
      <div className="road-info">
        <div className="roundel" title="Speed limit (mph)"><span>{limit}</span></div>
        <div className="road-name">{road || 'Unnamed road'}</div>
      </div>
      {learner && speeding && (
        <div className="speed-banner">SLOW DOWN — speed limit {limit} mph</div>
      )}
      {learner && (
        <div className="nav panel">
          <div ref={arrow} className="nav-arrow">➤</div>
          <div className="nav-text">
            <strong>{nav.instruction || 'Calculating route…'}</strong>
            <span>{nav.instruction ? `in ${nav.distance} m` : ''}</span>
            <span ref={dest} className="muted" />
          </div>
        </div>
      )}
    </>
  );
}
