import { useEffect, useRef } from 'react';

/** Run `cb` every animation frame without causing React renders (write to DOM refs inside). */
export function useRafLoop(cb: () => void): void {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => {
    let id = 0;
    const tick = () => {
      ref.current();
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
}
