import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { pushAction, setVirtualKey, type Action } from '../physics/input';
import { useGameStore } from '../store/useGameStore';

export const isTouchDevice = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true;

/** Hold-to-press button mapped to a virtual key (pointer capture keeps it held while the finger slides). */
function HoldButton({ code, className, children }: { code: string; className: string; children: ReactNode }) {
  const down = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setVirtualKey(code, true);
  };
  const up = () => setVirtualKey(code, false);
  return (
    <button className={`touch-btn ${className}`} onPointerDown={down} onPointerUp={up} onPointerCancel={up}
      onLostPointerCapture={up} onContextMenu={(e) => e.preventDefault()}>
      {children}
    </button>
  );
}

function TapButton({ action, children }: { action: Action; children: ReactNode }) {
  return (
    <button className="touch-btn small" onPointerDown={(e) => { e.preventDefault(); pushAction(action); }}
      onContextMenu={(e) => e.preventDefault()}>
      {children}
    </button>
  );
}

/** On-screen controls for phones/tablets: steering left, pedals right, extras above. */
export function TouchControls() {
  const pro = useGameStore((s) => s.mode === 'pro');
  return (
    <div className="touch">
      <div className="touch-steer">
        <HoldButton code="ArrowLeft" className="steer">◀</HoldButton>
        <HoldButton code="ArrowRight" className="steer">▶</HoldButton>
      </div>
      <div className="touch-extras">
        <TapButton action="reset">⟲ Reset</TapButton>
        <HoldButton code="Space" className="small">Handbrake</HoldButton>
        {pro && (
          <>
            <HoldButton code="KeyC" className="small clutch">Clutch</HoldButton>
            <TapButton action="shiftDown">Gear −</TapButton>
            <TapButton action="shiftUp">Gear +</TapButton>
            <TapButton action="ignition">Ignition</TapButton>
          </>
        )}
      </div>
      <div className="touch-pedals">
        <HoldButton code="ArrowDown" className="pedal-btn brake">BRAKE</HoldButton>
        <HoldButton code="ArrowUp" className="pedal-btn gas">GAS</HoldButton>
      </div>
    </div>
  );
}
