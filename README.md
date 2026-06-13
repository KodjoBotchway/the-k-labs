# 🎮 Game Hub

A self-contained local-play game hub. No server required — just open `index.html` in your browser.

## Games

| Game | Status | Description |
|------|--------|-------------|
| 🧊 Rubik's Cube | ✅ Live | Full 3×3×3 interactive cube with Three.js |
| 🌉 Hashi Bridges | 🔜 Coming Soon | Island bridge logic puzzle |

---

## Running Locally

### Option 1 — Direct file open
Just double-click `index.html`. Works in Chrome and Edge without a server.

### Option 2 — Local HTTP server (recommended for best compatibility)

**Python:**
```bash
cd games/
python3 -m http.server 8080
# Open http://localhost:8080
```

**Node (npx):**
```bash
cd games/
npx serve .
```

**VS Code:**
Install the **Live Server** extension, right-click `index.html` → *Open with Live Server*.

---

## Rubik's Cube Controls

| Input | Action |
|-------|--------|
| Drag mouse | Orbit the cube |
| Scroll wheel | Zoom |
| `U D F B L R` | Face moves (clockwise) |
| `Shift + U/D/F/B/L/R` | Face moves (counter-clockwise) |
| `M E S` | Slice moves |
| `X Y Z` | Whole-cube rotations |
| `Ctrl+Z` | Undo |
| Click face buttons | Panel moves |

---

## Themes

Three themes available via the dot switcher in the top nav:

- 🟢 **Dark Nucor** (default) — dark green Nucor palette  
- ⬜ **Light Nucor** — clean light green  
- ⚫ **Midnight** — GitHub-style dark  

Theme preference is saved in `localStorage` and persists across pages.

---

## Project Structure

```
games/
├── index.html              ← Game hub landing page
├── README.md
├── shared/
│   ├── themes.css          ← CSS variables for all 3 themes
│   └── themes.js           ← Theme switcher (shared across pages)
├── rubiks-cube/
│   ├── index.html          ← Game shell + UI
│   └── cube.js             ← CubeState logic + Three.js renderer + Game controller
└── hashiwokakero/
    └── index.html          ← Placeholder (coming soon)
```

---

## Tech Stack

- **Rubik's Cube:** [Three.js r128](https://threejs.org/) via CDN — no build step needed
- **Themes:** Pure CSS custom properties
- **Persistence:** `localStorage` for best time and theme preference
- Zero npm, zero bundlers, zero installs
