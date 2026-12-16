import { useGameStore, type Tuning } from '../store/useGameStore';

const SLIDERS: { key: keyof Tuning; label: string; min: number; max: number; step: number; unit: string }[] = [
  { key: 'suspensionStiffness', label: 'Suspension stiffness', min: 15000, max: 70000, step: 1000, unit: 'N/m' },
  { key: 'suspensionDamping', label: 'Suspension damping', min: 1000, max: 7000, step: 100, unit: 'N·s/m' },
  { key: 'tireGrip', label: 'Tyre grip', min: 0.5, max: 1.6, step: 0.05, unit: 'μ' },
  { key: 'steeringSensitivity', label: 'Steering sensitivity', min: 0.4, max: 1.6, step: 0.05, unit: '×' },
];

/** Collapsible live physics tuning; the physics loop reads values via getState() each step. */
export function TuningDrawer() {
  const open = useGameStore((s) => s.tuningOpen);
  const setOpen = useGameStore((s) => s.setTuningOpen);
  const tuning = useGameStore((s) => s.tuning);
  const setTuning = useGameStore((s) => s.setTuning);
  const resetTuning = useGameStore((s) => s.resetTuning);
  return (
    <div className={`tuning panel ${open ? 'open' : ''}`}>
      <button className="tuning-toggle" onClick={(e) => { setOpen(!open); e.currentTarget.blur(); }}>
        ⚙ Physics tuning {open ? '▾' : '▸'}
      </button>
      {open && (
        <div className="tuning-body">
          {SLIDERS.map((s) => (
            <label key={s.key}>
              <span>{s.label}<em>{tuning[s.key]} {s.unit}</em></span>
              <input
                type="range" min={s.min} max={s.max} step={s.step} value={tuning[s.key]}
                onChange={(e) => setTuning({ [s.key]: parseFloat(e.target.value) })}
                onPointerUp={(e) => e.currentTarget.blur()}
              />
            </label>
          ))}
          <button onClick={(e) => { resetTuning(); e.currentTarget.blur(); }}>Reset defaults</button>
        </div>
      )}
    </div>
  );
}
