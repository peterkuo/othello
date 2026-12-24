# Othello (黑白棋 / リバーシ)

An offline-first 8×8 Othello / Reversi web app for phones, tablets, and desktops, aligned with the TaiOne Two-Player Game interface standard.

## Features

- **Superhuman Dual 32-bit Bitboard AI (Levels 1–6)**: Fast Kogge-Stone bitwise move generation and flipping (>1M nodes/sec in pure JS), fixed-size Zobrist Transposition Tables (zero GC), Principal Variation Search (PVS), killer/corner move ordering, dynamic corner-anchored edge stability + mobility + frontier + parity evaluation, and an **Exact Endgame Solver** (up to **14 empty squares** at Level 6) with Fastest-First ordering.
- **Consistent Level 6 Live Move Evaluation**: Toggle **Evaluate** (`Fast` / `Deep` / `Max`) to display ranked win-rate or exact endgame disc-differential badges directly on legal squares using the strongest Level 6 engine.
- **Classic Games & Study Mode (名局打譜)**: 14 verified classic openings (Tiger, Rose-v-Tigh, Buffalo, Heath, Cat, Parallel), midgame tactical studies, and exact 8-empty endgame puzzles with step navigation, Auto-Play, Guess-the-Move, Level 6 Evaluation, and Play-from-Here takeover.
- **Endgame Setup Mode (擺殘局)**: Interactive 8×8 board editor with Black/White/Empty brush, side-to-move toggle, Standard/Clear resets, immediate play, and shareable `?pos=...&turn=...` URLs & QR codes.
- **4 Eye-Comfort Board Themes**: Classic Deep Green, Warm Wood, Soft Warm Gray, and Night Dark (persisted in `localStorage`).
- **Scrollable Interactive Move Log & Share Dialog**: Click any past move to inspect, evaluate, branch, or resume AI (`▶ Let AI move`). Dedicated Share dialog with Board PNG + URL export, QR Code popup, Copy Position Link, and Copy Game Notation.
- **Online P2P Multiplayer + Live Spectators**: Zero-dependency WebRTC P2P rooms via 4-digit codes and scannable QR invite links (`?room=XXXX`), host-authoritative sync, and up to 8 read-only live spectators.
- **18 Languages & Offline Ready**: Automatic language detection across 18 languages, subtle Web Audio disc click toggle, standalone offline HTML export, and PWA home-screen installation.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/othello/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input and actions. Local previews, offline launches and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it. If you have a game in progress, reopen the app after finishing. Both modes can use their last complete copy offline.

To keep a version, download its offline HTML before updating using Ctrl+S, ⌘S or **? → Download offline HTML**. The saved file stays fixed on that version even when online.

## Development & Verification

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/offline.mjs
node --test tools/verify.mjs tests/othello.test.mjs
node tools/audit-othello.mjs
node tools/audit-mutation.mjs
node tools/preview.mjs
```

Open [the preview](http://127.0.0.1:4173/). Pass `--lan <ip>` to `tools/preview.mjs` to test on a local network device.

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Audit Report](AUDIT_REPORT.md) · [Handoff](docs/HANDOFF.md)
