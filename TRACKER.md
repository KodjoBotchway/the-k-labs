# KD Lab — Project Tracker

> Living document. Tracks everything: what's built, what's planned, decisions made, features on the radar, and the mobile roadmap. Update this with every meaningful change.

---

## Project Identity

| Field | Value |
|-------|-------|
| **Repo name** | `kodjo-lab` (or `the-lab`) — TBD |
| **Purpose** | Personal hub for games, tools, dashboards, and utilities |
| **Primary dev environment** | VS Code + Claude Code (terminal) |
| **Design review / architecture** | Claude.ai (this chat) |
| **Local run** | `python3 -m http.server 8080` from repo root |
| **Mobile target** | Capacitor (future — wraps existing HTML/JS, minimal rewrite) |

---

## Tech Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Rendering (Rubik's Cube) | Three.js r128 via CDN | Full 3D, touch support, no build step |
| Styling system | CSS custom properties (themes.css) | Zero runtime cost, easy to extend |
| Theme persistence | `localStorage` | Simple, no backend needed |
| Best time persistence | `localStorage` | Same |
| Mobile path | Capacitor | Wraps existing HTML/JS/CSS natively for iOS + Android |
| Build tooling | None (currently) | Keep zero-dependency until mobile scaffold needed |
| Bundler | None (currently) | Revisit when project grows or mobile build requires it |

---

## Architecture Overview

```
kodjo-lab/
├── index.html              ← Hub landing page
├── README.md               ← Project overview (public-facing)
├── TRACKER.md              ← This file
├── shared/
│   ├── themes.css          ← CSS variables: dark-nucor, light-nucor, midnight
│   └── themes.js           ← Theme switcher (persists via localStorage)
├── games/
│   ├── rubiks-cube/
│   │   ├── index.html
│   │   └── cube.js
│   └── hashiwokakero/
│       └── index.html      ← Placeholder
└── [future]/
    ├── tools/
    ├── dashboards/
    └── mobile/             ← Capacitor scaffold (when ready)
```

> **Note:** Structure may reorganize when we add non-game modules. The `shared/` folder is intentionally at root level so all future sections can use themes.

---

## Changelog

### v0.1.0 — Initial Build
**Date:** 2026-06-10
**Built in:** Claude.ai

#### Added
- `index.html` — Hub landing page with game cards, theme switcher, dark Nucor default
- `shared/themes.css` — Three themes: Dark Nucor, Light Nucor, Midnight (CSS custom properties)
- `shared/themes.js` — Persistent theme switcher, synced across all pages via `localStorage`
- `rubiks-cube/index.html` — Full game shell: nav, stats bar (time/moves/best), controls panel, move history, keyboard hints
- `rubiks-cube/cube.js` — Full engine:
  - `CubeState` class: pure logical 6-face state, all standard moves (U/D/F/B/L/R), slice moves (M/E/S), whole-cube rotations (X/Y/Z), prime and double variants
  - `CubeRenderer` class: Three.js r128, 27 cubies with sticker planes, animated face rotations, drag-to-orbit, scroll-to-zoom, touch support
  - `Game` class: timer, move counter, best time (localStorage), scrambler (20 random moves), undo stack, keyboard shortcuts, toast notifications
- `hashiwokakero/index.html` — Coming soon placeholder
- `README.md` — Setup instructions, controls reference, project structure

### v0.2.0 — Hashi Bridges
**Date:** 2026-06-10
**Built in:** Claude.ai

#### Added
- `hashiwokakero/index.html` — Full game shell: nav, stats bar (time/bridges/remaining), difficulty tabs, puzzle selector, controls panel, island progress tracker, rules card, keyboard shortcuts
- `hashiwokakero/hashi.js` — Full engine:
  - `PUZZLES` — 9 built-in puzzles: 3 Easy (5×5–6×6), 3 Medium (7×7–8×7), 3 Hard (9×9–10×9)
  - `HashiState` — pure logical state: island grid, bridge map, neighbor validation, crossing detection, bridge cycling (0→1→2→0), island satisfaction check, BFS connectivity check, full solve detection, undo clone, hint engine
  - `HashiRenderer` — SVG renderer: island circles with labels, single/double bridge lines with offsets, grid dots, selection states (selected/satisfied/error), hint flash animation, auto-fit to wrapper
  - `HashiGame` — UI controller: island click flow (select→connect), timer, undo stack, clear, hint, keyboard shortcuts, difficulty switching, puzzle selector, toast notifications

#### Changed
- `index.html` (Hub) — Hashi card activated (removed "coming soon" state, updated tag to "Logic Puzzle")

---

## Active Development

### ✅ Hashi Bridges — COMPLETE (v0.2.0)
All planned v1 features shipped.

**Remaining backlog (future iterations):**
- [ ] Puzzle editor (build and save custom puzzles)
- [ ] Difficulty rating system
- [ ] Leaderboard (localStorage, per puzzle)
- [ ] Random puzzle generator
- [ ] Stronger hint engine (constraint propagation)

---

### 🔜 Next Up — TBD
Options (Kodjo to decide direction):
- PWA foundation (manifest + service worker — low effort, big mobile win)
- Sudoku game
- Personal dashboard / daily briefing
- Twi flashcard trainer

---

## Full Feature Backlog

### Rubik's Cube
- [ ] Solve assistant / step-by-step guide (beginner method)
- [ ] Timer with inspection countdown (like speedcubing)
- [ ] Session stats (average of 5, average of 12)
- [ ] Algorithm library panel (OLL, PLL patterns)
- [ ] Custom scramble input (paste a scramble string)
- [ ] Animated cube solution replay

### Hashi Bridges
- [x] Puzzle grid renderer (SVG)
- [x] Click to draw bridges (single or double, cycles 0→1→2→0)
- [x] Bridge crossing detection
- [x] Connectivity check (BFS win condition)
- [x] 9 built-in puzzles (3 Easy / 3 Medium / 3 Hard)
- [x] Hint system (constraint-based forced move detection)
- [x] Timer + bridge counter + remaining counter
- [x] Undo stack
- [x] Mobile touch support
- [ ] Random puzzle generator
- [ ] Puzzle editor
- [ ] Leaderboard (localStorage, per puzzle)

### Hub / Global
- [ ] Hub search / filter when more modules are added
- [ ] Dark/light system preference auto-detection on first visit
- [ ] Offline support (service worker / PWA manifest)
- [ ] 4th theme slot (user-defined custom colors?)

### Future Games / Tools (ideas — not committed)
- [ ] Sudoku
- [ ] Nonogram (Picross)
- [ ] Minesweeper
- [ ] Personal dashboard / daily briefing (NUE stock, Databricks tip, Bible verse)
- [ ] Twi language flashcard trainer
- [ ] Workout tracker

---

## Mobile Roadmap

**Target:** iOS + Android via [Capacitor](https://capacitorjs.com/)

**Why Capacitor:**
- Wraps existing HTML/JS/CSS — no rewrite required
- Native plugins available (haptics, notifications, storage, camera)
- Works alongside existing local web build (same codebase)

**Rough phases:**

| Phase | Work |
|-------|------|
| **M1 — PWA foundation** | Add `manifest.json`, service worker, offline caching. Makes hub installable from browser. |
| **M2 — Capacitor scaffold** | `npm init @capacitor/app`, add iOS + Android targets, test existing games on device |
| **M3 — Native polish** | Haptic feedback on moves, splash screen, app icon, home screen shortcuts per game |
| **M4 — App store** | Bundle, signing, submission (if desired) |

> M1 can happen any time with zero impact on existing code. Worth doing soon.

---

## Known Issues / Tech Debt

| Issue | Severity | Notes |
|-------|----------|-------|
| Cubie position drift after many animations | Low | Floating point accumulation in Three.js matrix baking. Snap-to-grid logic mitigates it but may need a periodic reset. |
| Whole-cube rotations (X/Y/Z) don't update internal cubie coordinate tracking | Medium | Visual only for now; doesn't affect logical solve state. Affects move-to-cubie mapping after rotation. |
| No build step means no tree-shaking on Three.js CDN load | Low | Fine for local play; revisit if mobile bundle size matters |

---

## TRACKER.md Protocol — Read This First

This file is the **single source of truth** and the **communication bridge** between:
- **Claude.ai** (design, architecture, feature planning)
- **Claude Code** (implementation, iteration, bug fixes)
- **You** (decisions, direction, priorities)

### Rules for Claude Code
When you complete any work session, update this file before closing:
1. Add a changelog entry under the current version (or start a new version block)
2. Check off any backlog items completed (`- [x]`)
3. Add any new issues discovered to the Known Issues table
4. Add any new tech decisions made to the Tech Decisions table
5. Leave a `## Last Session` block at the top (overwrite it each time) summarizing what was done, what's in progress, and what's blocked

### Rules for Claude.ai
When Kodjo opens a new chat and pastes this file:
1. Read `## Last Session` first — that's the current state
2. Read the changelog to understand trajectory
3. Do not ask Kodjo to re-explain what was built — it's all here
4. Pick up where Claude Code left off

### Last Session
> *(Claude Code: overwrite this block every session)*

**Status:** v0.2.0 complete. Built in Claude.ai. Not yet pushed to GitHub.
**Completed this session:** Full Hashi Bridges game — 9 puzzles, full logic engine, SVG renderer, hint system, undo, timer. Hub card activated.
**In progress:** Nothing — ready for full repo push
**Blocked:** Nothing
**Next action:** Push entire `games/` folder to GitHub. Both games fully playable locally.

---

## Development Workflow

```
Claude.ai (this chat)
  ↓  Design, architecture, full file generation
  ↓
GitHub repo (kodjo-lab)
  ↓  Source of truth
  ↓
VS Code + Claude Code
  ↓  Active development, iteration, bug fixes
  ↓
Bring back to Claude.ai
     For review, new features, architecture decisions
```

**Rule of thumb:**
- New module / major feature → design here first, then implement in Claude Code
- Bug fix / small iteration → Claude Code directly
- Architecture decision → document in this file under Tech Decisions

---

## Notes & Decisions Log

**2026-06-10**
- Chose Three.js over CSS 3D transforms for Rubik's Cube — lighting and true 3D depth worth the CDN dependency
- Dark Nucor as default theme — Nucor brand palette adapted for dark mode
- Capacitor flagged as mobile path from day one — no decisions that would conflict with it
- Repo may grow beyond games (tools, dashboards, personal utilities) — name should reflect that
- Development loop: design in Claude.ai → implement in Claude Code → review back in Claude.ai
