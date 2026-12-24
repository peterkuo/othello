# Othello / Reversi — 6-Layer Audit Report

- **Project**: `C:\projects\webApp\othello`
- **Version**: `v001` (Xiangqi-spec UI + Dual 32-bit Bitboard AI + Study Mode + Endgame Setup)
- **Audit Seed**: `20261224`
- **Overall Result**: **PASS (100%)**

## One-Liner Verification Command

```powershell
Set-Location -LiteralPath 'C:\projects\webApp\othello'; node tools/offline.mjs; node --test tools/verify.mjs tests/othello.test.mjs; node tools/audit-othello.mjs; node tools/audit-mutation.mjs
```

## Bitboard AI Benchmark Highlights (`ai.js`)

- **Opening Search (Level 6)**: Depth 11 (~313,926 nodes) in **~271 ms** (>1.15M nodes/sec pure JS, zero-GC typed-array Zobrist TT).
- **Exact Endgame Solver (12 empty squares)**: Exact disc differential solved in **~19–72 ms** (Fastest-First move ordering + PVS + Endgame TT; exact solver active up to `empty <= 14`).
- **Evaluation Consistency**: `◎ Evaluate` always invokes Level 6 Bitboard PVS/Exact solver (`Fast` 300ms / `Deep` 800ms / `Max` 1800ms).

## Summary by QA Layer

| Layer | Suite | Result | Exact Metrics |
| --- | --- | --- | --- |
| 1. Offline Build & Packaging | `node tools/offline.mjs` | **PASS** | Single-file `offline.html` generated with inline CSS/JS (including `classics.js`), full MIT License, zero external `src=`/`href=` |
| 2. WebApp-Kit Compliance | `node --test tools/verify.mjs` | **PASS** | **16 / 16** passed (18 locales with 151 keys each, `zh-TW` `前進` / `zh-CN` `前进`, SW cache, PWA manifest, safe-area `--top-gap`, archive CSP/storage isolation, GoatCounter isolation, localized `directory-names.json`) |
| 3. Engine, Classics & AI Unit Tests | `node --test tests/othello.test.mjs` | **PASS** | **11 / 11** passed (initial setup, 8-direction flips, illegal/occupied/OOB/post-game rejection, forced pass, 32–32 tie, Undo/Redo round-trip, serialization, AI Lv.1–6 deterministic seed, Lv.6 exact endgame solver, **14 / 14 `classics.js` games 100% legal**, **12-empty Bitboard exact endgame solve**) |
| 4. Differential & Property Audit | `node tools/audit-othello.mjs` | **PASS** | **2,000** random games (**119,927** moves, **875** forced passes) 100% matched independent zero-shared-code reference model; **3,000** Undo/Redo checks; **8,400** 8-fold D4 symmetry checks; disc count monotonic +1 & sum=64 invariant verified |
| 5. AI Tactical & P2P Fault-Injection | `node tools/audit-othello.mjs` | **PASS** | **5 / 5** AI tactical checks (Lv.3–6 take contested corner over X-square; Lv.6 exact endgame solver matches brute-force minimax); **10 / 10** P2P fault checks (duplicate `seq`, out-of-order sync, wrong-turn, illegal move resync, read-only spectator sync) |
| 6. Targeted Mutation Testing & DOM Integrity | `node tools/audit-mutation.mjs` | **PASS** | **12 / 12 KILLED (100.0%)** in isolated temp directory (`M01`–`M12`, P0/P1 mutations on `engine.js`); 0 duplicate HTML IDs, 0 missing `el()` references, 0 JS syntax errors |

## Mutation Testing Breakdown (`engine.js`)

| ID | Severity | Mutation | Status |
| --- | --- | --- | --- |
| M01 | P0 | Corrupt initial `d4`/`e4` center setup | KILLED |
| M02 | P0 | Start turn as WHITE instead of BLACK | KILLED |
| M03 | P0 | Drop 8th search direction (down-right) | KILLED |
| M04 | P0 | Allow placing on occupied square | KILLED |
| M05 | P0 | Skip flipping outflanked discs | KILLED |
| M06 | P0 | Disable forced pass (always switch turn to opponent) | KILLED |
| M07 | P0 | Skip game-over when neither player has legal moves | KILLED |
| M08 | P0 | Invert winner determination | KILLED |
| M09 | P1 | Allow moves after game over | KILLED |
| M10 | P1 | Undo fails to restore previous state | KILLED |
| M11 | P1 | Redo fails to restore undone state | KILLED |
| M12 | P1 | Wrong empty disc count formula | KILLED |
