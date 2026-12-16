# UK Driving Simulator — Bristol (Learner & Pro)

A 3D browser driving simulator on real OpenStreetMap geometry from Bristol's Old Market, with UK left-hand traffic rules.

```bash
npm install
npm run map:fetch   # optional: fetch real OSM data (falls back to the bundled sample offline)
npm run dev         # → http://localhost:5173
```

## Features
- **Offline map pipeline** (`scripts/fetch-uk-map.ts`): Overpass → roads (width, lanes, mph limits, one-way, roundabouts), traffic signals, zebra crossings, building footprints/heights → `public/map/bristol-*.json`. The game never calls Overpass at runtime.
- **Procedural UK town**: tarmac with kerbs, dashed centre lines, double yellows, roundabout give-way lines, zebra crossings with Belisha beacons, brick/render/Bath-stone terraces with gabled/hipped slate roofs.
- **Traffic lights** on the UK sequence Red → Red+Amber → Green → Amber → Red with stop lines.
- **Raycast vehicle** on Rapier: spring/damper suspension, weight transfer, slip-angle tyre grip, friction circle, ABS/TC/ESC (Learner), wheelspin and lock-ups (Pro).
- **Learner mode**: automatic, assists, speed-limit warnings, turn-by-turn navigation, DVSA fault marking (driving / serious / dangerous).
- **Pro mode**: manual 6-speed with clutch bite point, stalling (clutch + `I` to restart), torque curve, no assists, UK rain/fog (−30 % grip).

## Controls
W/S or ↑/↓ throttle/brake · A/D or ←/→ steer · Space handbrake · C clutch · Q/E shift · I ignition · R reset to road · M mode · F weather · V camera. Gamepad: RT/LT, left stick, A handbrake, X clutch, LB/RB shift, Y ignition, B reset.

Map data © OpenStreetMap contributors (ODbL).
