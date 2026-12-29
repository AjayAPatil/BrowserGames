# Bridge Constructor

A zero-dependency, offline-ready **Graph Paper** bridge engineering game built for **Graph Paper Games (BrowserGames)**.

## Features
- **50 Campaign Levels** across 5 progressive difficulty tiers (Beginner, Easy, Intermediate, Advanced, Expert).
- **Endless Mode** with deterministic seeded procedural terrain, spans, anchors, vehicles, and guaranteed-solvable budgets.
- **6 Construction Materials:** Wooden Road, Wooden Support, Steel Beam, Steel Cable (tension-only), Reinforced Concrete, and Rope (tension-only). Steel and Concrete can also reinforce existing road deck segments.
- **8 Vehicle Types:** Motorcycle, Small Car, Family Car, Delivery Van, City Bus, Light Truck, Heavy Truck, and Construction Rig.
- **Deterministic XPBD 2D Truss Physics:** Fixed timestep, axial tension/compression force calculation (kN), Euler-style compression buckling penalty, slack tension-only cables/ropes, overload grace period, member snapping, vehicle axle load distribution, and water/canyon splash handling.
- **Responsive Controls:** Full mouse, keyboard, and mobile touch support including drag-to-connect, tap-to-connect, pinch-to-zoom, pan, undo/redo, right-click delete, blueprint hint overlay, and live beam stress inspector.
- **Offline PWA:** Dedicated `manifest.webmanifest`, `service-worker.js`, and generated PNG/SVG icons safe for GitHub Pages subpath hosting.
