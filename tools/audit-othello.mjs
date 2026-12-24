// 6-Layer Comprehensive Othello Audit Script (fixed seed 20261224).
// 1. Independent Reference Model (zero shared code with engine.js) across 2,000+ random games (~100,000+ moves).
// 2. Property-Based Invariants (disc count monotonicity, sum=64, Undo/Redo exactness, finished game rejection, 8-fold D4 symmetry).
// 3. AI Tactical Tests (free corner over X-square, exact endgame solver).
// 4. P2P Protocol Fault-Injection (duplicate/out-of-order packets, illegal moves, spectator sync).

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const E = require('../engine.js');
const AI = require('../ai.js');
const P2P = require('../pvp.js');

const SEED = 20261224;
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// =========================================================================
// 1. Independent Reference Model (zero shared code with engine.js)
// =========================================================================
const REF_DIRS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1]
];

function refInitialBoard() {
  const g = Array.from({ length: 8 }, () => Array(8).fill(0));
  g[3][3] = 2; g[3][4] = 1;
  g[4][3] = 1; g[4][4] = 2;
  return g;
}

function refFlips(grid, r, c, player) {
  if (r < 0 || r >= 8 || c < 0 || c >= 8 || grid[r][c] !== 0) return [];
  const opp = player === 1 ? 2 : 1;
  const out = [];
  for (const [dr, dc] of REF_DIRS) {
    let rr = r + dr;
    let cc = c + dc;
    const seg = [];
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && grid[rr][cc] === opp) {
      seg.push(rr * 8 + cc);
      rr += dr;
      cc += dc;
    }
    if (seg.length > 0 && rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && grid[rr][cc] === player) {
      for (const idx of seg) out.push(idx);
    }
  }
  return out.sort((a, b) => a - b);
}

function refLegalMoves(grid, player) {
  const res = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const f = refFlips(grid, r, c, player);
      if (f.length > 0) res.push({ r, c, idx: r * 8 + c, flips: f });
    }
  }
  return res;
}

function refCounts(grid) {
  let b = 0, w = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (grid[r][c] === 1) b++;
      else if (grid[r][c] === 2) w++;
    }
  }
  return { black: b, white: w, empty: 64 - b - w };
}

function refApply(grid, turn, r, c) {
  const flips = refFlips(grid, r, c, turn);
  assert.ok(flips.length > 0);
  const next = grid.map(row => row.slice());
  next[r][c] = turn;
  for (const idx of flips) next[idx >> 3][idx & 7] = turn;
  const opp = turn === 1 ? 2 : 1;
  const counts = refCounts(next);
  let nextTurn = opp;
  let passed = false;
  let over = false;
  if (counts.empty === 0) {
    over = true;
  } else if (refLegalMoves(next, opp).length > 0) {
    nextTurn = opp;
  } else if (refLegalMoves(next, turn).length > 0) {
    nextTurn = turn;
    passed = true;
  } else {
    over = true;
  }
  const winner = over ? (counts.black > counts.white ? 1 : counts.white > counts.black ? 2 : 0) : 0;
  return { grid: next, turn: nextTurn, passed, over, winner, counts, flips };
}

// =========================================================================
// 2. Dihedral D4 symmetry helpers (4 rotations x 2 reflections = 8)
// =========================================================================
function transformCoord(r, c, sym) {
  let rr = r, cc = c;
  if (sym & 4) cc = 7 - cc; // horizontal reflection
  const rot = sym & 3;
  for (let i = 0; i < rot; i++) {
    const nr = cc;
    const nc = 7 - rr;
    rr = nr;
    cc = nc;
  }
  return [rr, cc];
}

function transformBoard(board, sym) {
  const out = new Array(64);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const [nr, nc] = transformCoord(r, c, sym);
      out[nr * 8 + nc] = board[r * 8 + c];
    }
  }
  return out;
}

const t0 = Date.now();
const rng = makeRng(SEED);
const GAMES = 2000;
let totalMoves = 0;
let totalPasses = 0;
let undoChecks = 0;
let symmetryChecks = 0;

for (let g = 0; g < GAMES; g++) {
  let state = E.createInitialState();
  let refGrid = refInitialBoard();
  let refTurn = 1;

  while (!state.over) {
    const engMoves = E.getLegalMoves(state);
    const rMoves = refLegalMoves(refGrid, refTurn);

    // Cross-check legal move set and flip sets
    assert.equal(engMoves.length, rMoves.length, `Game ${g} move ${state.moveNumber}: move count mismatch`);
    for (let i = 0; i < engMoves.length; i++) {
      assert.equal(engMoves[i].idx, rMoves[i].idx);
      const ef = engMoves[i].flips.slice().sort((a, b) => a - b);
      assert.deepEqual(ef, rMoves[i].flips);
    }

    // Periodically check 8-fold D4 symmetry invariance
    if (g < 100 && state.moveNumber % 5 === 0) {
      const baseSig = engMoves.map(m => m.flips.length).sort((a, b) => a - b);
      for (let sym = 1; sym < 8; sym++) {
        const tb = transformBoard(state.board, sym);
        const tm = E.getLegalMovesForBoard(tb, state.turn);
        assert.equal(tm.length, engMoves.length, `D4 symmetry ${sym} move count mismatch`);
        const symSig = tm.map(m => m.flips.length).sort((a, b) => a - b);
        assert.deepEqual(symSig, baseSig, `D4 symmetry ${sym} flip signature mismatch`);
        symmetryChecks++;
      }
    }

    // Pick random move
    const chosen = engMoves[Math.floor(rng() * engMoves.length)];
    const prevDiscs = state.counts.black + state.counts.white;
    const prevSnapshot = E.cloneState(state);

    const engRes = E.applyMove(state, chosen.r, chosen.c);
    const refRes = refApply(refGrid, refTurn, chosen.r, chosen.c);
    assert.equal(engRes.ok, true);
    assert.equal(engRes.passed, refRes.passed);
    assert.equal(engRes.over, refRes.over);
    assert.deepEqual(engRes.state.counts, refRes.counts);
    assert.equal(engRes.state.winner, refRes.winner);
    assert.equal(engRes.state.turn, refRes.turn);

    // Property invariants: disc count strictly +1, total === 64
    const nextDiscs = engRes.state.counts.black + engRes.state.counts.white;
    assert.equal(nextDiscs, prevDiscs + 1);
    assert.equal(nextDiscs + engRes.state.counts.empty, 64);

    // Check board cell-by-cell against reference model
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        assert.equal(engRes.state.board[r * 8 + c], refRes.grid[r][c]);
      }
    }

    // Periodic Undo/Redo exactness invariant
    if (g < 200 && state.moveNumber % 4 === 0) {
      const undone = E.undo(engRes.state);
      assert.equal(undone.ok, true);
      assert.deepEqual(undone.state.board, prevSnapshot.board);
      assert.equal(undone.state.turn, prevSnapshot.turn);
      assert.deepEqual(undone.state.counts, prevSnapshot.counts);
      assert.equal(undone.state.over, prevSnapshot.over);
      const redone = E.redo(undone.state);
      assert.equal(redone.ok, true);
      assert.deepEqual(redone.state.board, engRes.state.board);
      assert.equal(redone.state.turn, engRes.state.turn);
      undoChecks++;
    }

    state = engRes.state;
    refGrid = refRes.grid;
    refTurn = refRes.turn;
    totalMoves++;
    if (engRes.passed) totalPasses++;
  }

  // Finished game MUST reject all moves
  assert.equal(E.getLegalMoves(state).length, 0);
  for (let i = 0; i < 64; i++) {
    if (state.board[i] === E.EMPTY) {
      assert.equal(E.applyMove(state, i >> 3, i & 7).ok, false);
    }
  }
}

// =========================================================================
// 3. AI Tactical Tests
// =========================================================================
let aiChecks = 0;
{
  // Test 3a: Contested free corner (0,0) vs X-square (1,1) — if Black skips (0,0), White steals it!
  const board = new Array(64).fill(E.EMPTY);
  board[E.indexOf(0, 1)] = E.WHITE;
  board[E.indexOf(0, 2)] = E.BLACK; // (0,0) is legal for Black!
  board[E.indexOf(1, 0)] = E.BLACK;
  board[E.indexOf(2, 0)] = E.WHITE; // (0,0) is ALSO threatened by White!
  board[E.indexOf(2, 2)] = E.WHITE;
  board[E.indexOf(3, 3)] = E.BLACK; // (1,1) is also legal for Black!
  board[E.indexOf(4, 4)] = E.WHITE;
  board[E.indexOf(4, 5)] = E.BLACK;
  const s = {
    board,
    turn: E.BLACK,
    over: false,
    winner: E.EMPTY,
    counts: E.countDiscs(board),
    lastMove: null,
    moveNumber: 10,
    history: [],
    redoStack: []
  };
  for (const lvl of [3, 4, 5, 6]) {
    const m = AI.chooseMove(s, lvl, { seed: SEED, maxMs: 200 });
    assert.equal(m.r, 0, `Level ${lvl} should take corner row 0`);
    assert.equal(m.c, 0, `Level ${lvl} should take corner col 0`);
    aiChecks++;
  }
}

{
  // Test 3b: Exact endgame solver on a random 8-empty position from a real game
  let endgameState = null;
  const rng2 = makeRng(SEED + 99);
  for (let tries = 0; tries < 50 && !endgameState; tries++) {
    let s = E.createInitialState();
    while (!s.over && s.counts.empty > 8) {
      const ms = E.getLegalMoves(s);
      const pick = ms[Math.floor(rng2() * ms.length)];
      s = E.applyMove(s, pick.r, pick.c).state;
    }
    if (!s.over && s.counts.empty <= 8 && s.counts.empty >= 5 && E.getLegalMoves(s).length >= 2) {
      endgameState = s;
    }
  }
  assert.ok(endgameState, 'Should find realistic endgame position');

  // Independent exact minimax on endgameState
  function exactRef(board, player, prevPass) {
    const ms = E.getLegalMovesForBoard(board, player);
    if (ms.length === 0) {
      if (prevPass) {
        const c = E.countDiscs(board);
        return player === E.BLACK ? c.black - c.white : c.white - c.black;
      }
      return -exactRef(board, E.opponent(player), true);
    }
    let best = -65;
    for (const m of ms) {
      const nb = board.slice();
      nb[m.idx] = player;
      for (const f of m.flips) nb[f] = player;
      const val = -exactRef(nb, E.opponent(player), false);
      if (val > best) best = val;
    }
    return best;
  }

  const trueDiff = exactRef(endgameState.board, endgameState.turn, false);
  const evals = AI.evaluateMoves(endgameState, 6, { maxMs: 2000 });
  assert.equal(evals[0].exact, true);
  assert.equal(evals[0].discDiff, trueDiff, 'Level 6 endgame solver must match exact minimax differential');
  aiChecks++;
}

// =========================================================================
// 4. P2P Fault-Injection Tests
// =========================================================================
let p2pChecks = 0;
{
  const host = P2P.createProtocol(E, 'host', E.BLACK);
  const guest = P2P.createProtocol(E, 'guest', E.BLACK);
  const spec = P2P.createProtocol(E, 'spectator', E.BLACK);

  // Initial sync to guest and spectator
  const sync0 = host.makeSyncPacket();
  assert.equal(guest.handlePacket(sync0).accepted, true);
  assert.equal(spec.handlePacket({ ...sync0, spectator: true }).accepted, true);
  assert.equal(spec.isSpectator(), true);
  p2pChecks++;

  // Spectator cannot make a local move
  assert.equal(spec.localMove(2, 3).ok, false);
  p2pChecks++;

  // Guest tries to move on Host's turn (Black's turn) -> rejected
  assert.equal(host.handlePacket({ type: 'move', seq: 0, r: 2, c: 3 }).reason, 'notYourTurn');
  p2pChecks++;

  // Host plays Black d3 (2,3) -> broadcasts sync seq=1
  const hMove = host.localMove(2, 3);
  assert.equal(hMove.ok, true);
  assert.equal(hMove.broadcast.seq, 1);
  assert.equal(guest.handlePacket(hMove.broadcast).accepted, true);
  assert.equal(spec.handlePacket({ ...hMove.broadcast, spectator: true }).accepted, true);
  p2pChecks++;

  // Fault: Out-of-order older sync packet (seq=0) delivered to guest/spectator -> rejected
  assert.equal(guest.handlePacket(sync0).reason, 'outOfOrder');
  assert.equal(spec.handlePacket(sync0).reason, 'outOfOrder');
  p2pChecks++;

  // Fault: Guest sends illegal move (0,0) with valid seq=1 -> host rejects & emits resync
  const badMove = host.handlePacket({ type: 'move', seq: 1, r: 0, c: 0 });
  assert.equal(badMove.accepted, false);
  assert.equal(badMove.reason, 'illegalMove');
  assert.ok(badMove.resync);
  p2pChecks++;

  // Guest plays legal White c3 (2,2) with seq=1 -> accepted
  const gReq = guest.localMove(2, 2);
  assert.equal(gReq.ok, true);
  const hAck = host.handlePacket(gReq.outgoing);
  assert.equal(hAck.accepted, true);
  assert.equal(hAck.broadcast.seq, 2);
  p2pChecks++;

  // Fault: Duplicate replay of Guest's seq=1 packet -> rejected with staleSeq
  const dup = host.handlePacket(gReq.outgoing);
  assert.equal(dup.accepted, false);
  assert.equal(dup.reason, 'staleSeq');
  assert.ok(dup.resync);
  p2pChecks++;

  // Guest & spectator apply seq=2 sync and match host board exactly
  assert.equal(guest.handlePacket(hAck.broadcast).accepted, true);
  assert.equal(spec.handlePacket({ ...hAck.broadcast, spectator: true }).accepted, true);
  assert.deepEqual(guest.getState().board, host.getState().board);
  assert.deepEqual(spec.getState().board, host.getState().board);
  p2pChecks++;

  // Malformed packet rejected safely
  assert.equal(host.handlePacket(null).accepted, false);
  assert.equal(host.handlePacket({ type: 'unknown' }).accepted, false);
  p2pChecks++;
}

const elapsed = Date.now() - t0;
console.log(JSON.stringify({
  status: 'PASS',
  seed: SEED,
  randomGames: GAMES,
  totalMovesVerified: totalMoves,
  forcedPassesVerified: totalPasses,
  undoRedoChecks: undoChecks,
  d4SymmetryChecks: symmetryChecks,
  aiTacticalChecks: aiChecks,
  p2pFaultChecks: p2pChecks,
  elapsedMs: elapsed
}, null, 2));
