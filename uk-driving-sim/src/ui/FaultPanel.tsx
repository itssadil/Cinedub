import { useState } from 'react';
import { useGameStore } from '../store/useGameStore';

/** DVSA marking sheet: 15+ driving faults or any serious/dangerous fault = fail. */
export function FaultPanel() {
  const learner = useGameStore((s) => s.mode === 'learner');
  const faults = useGameStore((s) => s.faults);
  const log = useGameStore((s) => s.faultLog);
  const reset = useGameStore((s) => s.resetFaults);
  const [open, setOpen] = useState(false);
  if (!learner) return null;
  const fail = faults.serious > 0 || faults.dangerous > 0 || faults.driving >= 15;
  return (
    <div className="faults panel">
      <div className="faults-head">
        <span className="title">DVSA test</span>
        <span className={fail ? 'result fail' : 'result pass'}>{fail ? 'FAIL' : 'ON COURSE TO PASS'}</span>
      </div>
      <div className="fault-row">
        <div><b>{faults.driving}</b><small>Driving</small></div>
        <div className="sev-serious"><b>{faults.serious}</b><small>Serious</small></div>
        <div className="sev-dangerous"><b>{faults.dangerous}</b><small>Dangerous</small></div>
      </div>
      <div className="fault-actions">
        <button onClick={(e) => { setOpen(!open); e.currentTarget.blur(); }}>{open ? 'Hide log' : `Log (${log.length})`}</button>
        <button onClick={(e) => { reset(); e.currentTarget.blur(); }}>New test</button>
      </div>
      {open && (
        <ul className="fault-log">
          {log.length === 0 && <li className="muted">No faults yet — keep left!</li>}
          {log.map((f) => <li key={f.id} className={`sev-${f.severity}`}>{f.label}</li>)}
        </ul>
      )}
    </div>
  );
}
