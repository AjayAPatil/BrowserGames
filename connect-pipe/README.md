# Connect Pipe

A relaxing, 50-level graph-paper plumbing connection puzzle game built with zero external runtime dependencies. Fully offline-capable PWA compatible with desktop, laptop, Android mobile browsers, and GitHub Pages.

## Features

- **50 Handcrafted Levels across 5 Environments:**
  1. **Home Plumbing (1–10):** Overhead tanks, taps, washbasins, showers, toilets, T-joints, water filters, washing machines, pipe caps, and first geyser.
  2. **Advanced Home (11–20):** Two-floor risers, drainage lines, triple washbasins, twin showers, hot/cold crossover bridges, 4-way splitters, valves, pressure regulators, and meters.
  3. **Factory Plumbing (21–30):** Industrial units, cooling towers, water filtration bays, steam & coolant separation, dual tanks, pumps, regulators, and wash stations.
  4. **Farm Irrigation (31–40):** Borewells, farm tanks, crop fields, drip irrigation, greenhouses, sprinklers, and independent valved zones.
  5. **Animal Farm & Advanced Systems (41–50):** Cattle stations, poultry drinkers, water troughs, dairy hygiene, animal sheds, independent drink/clean/drain networks, and the Master Plumber finale.
- **23 Plumbing Components:**
  - **Pipes:** Cold Pipe (Blue), Hot Pipe (Red), Drain Pipe (Grey), Short Pipe, Long Pipe, Adjustable-Length Pipe (1–6 cells), and Flexible Pipe.
  - **Joints:** 90° Elbow, 45° Elbow, T-Joint, Cross Joint (with **Crossover Bridge Mode**), Straight Connector, Reducer, Pipe Cap, and End Adapter.
  - **Additional Parts:** Water Valve, Stopcock, Water Pump, Water Filter, Water Meter, Pressure Regulator, Splitter, and Geyser (Cold Inlet → Hot Outlet).
- **Real Plumbing Simulation:**
  - Wave-based BFS flow propagation from active sources strictly through connected ports.
  - Detects leaks (unsealed open pipe ends), hot/cold/drain mismatches, closed valves, and missing water filters.
  - Geyser requires cold water entering its blue inlet before emitting hot water through its red outlet.
  - **START WATER FLOW**, **Pause/Resume**, **Reset Flow**, and **Stop** controls.
- **Controls:**
  - **Desktop:** Click-to-place, drag-and-drop from toolbar, drag placed parts to move, drag Adjustable Pipe tip to resize, right-click to delete, scroll zoom, and shortcuts (`R` Rotate, `C` Cut, `M` Move, `X`/`Del` Delete, `H` Hint, `Ctrl+Z`/`Ctrl+Y` Undo/Redo, `Space` Flow, `Esc` Pause).
  - **Mobile:** Tap-to-select & tap-to-place, drag-to-move, pinch-to-zoom, two-finger pan, horizontally scrollable toolbar.
- **Progress & Hints:** Automatic `localStorage` save, unlimited undo/redo, and unlimited next-step hints.
