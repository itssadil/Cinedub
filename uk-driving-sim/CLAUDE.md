# UK Driving Simulator (Bristol)

3D browser driving sim on real OpenStreetMap geometry (Bristol Old Market). UK rules: drive on the LEFT, speeds in mph.

## Stack
Vite + React 19 + TypeScript (`strict: true`), three + @react-three/fiber + drei, @dimforge/rapier3d-compat (used directly, no @react-three/rapier), zustand.

## Commands
- `npm run dev` — Vite dev server (http://localhost:5173)
- `npm run typecheck` — `tsc --noEmit` (must be zero errors)
- `npm run build` — typecheck + production bundle
- `npm run map:fetch` — fetch Overpass data → `public/map/bristol-{roads,buildings}.json`; on failure copies the bundled sample
- `npm run map:sample` — regenerate the synthetic fallback `public/map/sample-*.json`
- Behind an HTTP(S) proxy, run the fetch with `NODE_USE_ENV_PROXY=1` (Node ≥ 22.21) so `fetch` honours `HTTPS_PROXY`.
- Dev only: `window.__sim` exposes `telemetry`, the zustand `store`, R3F state (`three`) and `debug.{car,signals,nav}` for smoke tests (e.g. `__sim.debug.car.place(x, z, yaw)`).

## Layout
- `scripts/` — offline map pipeline (Node/tsx). `scripts/lib/` = projection + OSM → scene processing, shared by fetch and sample generator.
- `src/types/map.ts` — JSON contract between pipeline and game (keep both sides in sync).
- `src/world/` — road/marking/building/traffic-light meshes, colliders, road spatial index (`roadNetwork.ts`), signal timing.
- `src/physics/` — Rapier world bootstrap, `VehicleController.ts` (custom raycast vehicle), `drivetrain.ts` (engine/clutch/gearbox), `input.ts` (keyboard + Gamepad).
- `src/game/` — `Simulation.tsx` (the single fixed-step loop), car visuals, camera, DVSA rules, navigation, `telemetry.ts`.
- `src/ui/` — HUD overlay (DOM, outside the Canvas).
- `src/store/useGameStore.ts` — zustand: mode, weather, tuning, faults, discrete HUD state.

## Physics / loop rules (do not break)
- Rapier steps at a FIXED 1/60 s inside one `useFrame` accumulator loop (`src/game/Simulation.tsx`). Chassis visuals are interpolated.
- No React state updates per frame. Per-frame values (speed, rpm, gear…) go into the mutable `telemetry` object; HUD reads it in its own rAF and writes DOM refs directly.
- Inside `useFrame`/physics code read zustand with `useGameStore.getState()`, never hooks. Only push to the store on discrete changes (fault, new speed limit, nav instruction change).
- Coordinates: x = east (m), z = south (m, i.e. north is −z), y up. Origin = map centre. Vehicle forward is local −z.
- Keep files under ~250 lines; split modules rather than grow them.
