import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const E = require('../engine.js');
const AI = require('../ai.js');
const Classics = require('../classics.js');
const P2P = require('../pvp.js');

test('initial setup has standard 4 center discs, Black first, and 4 legal moves', () => {
  const s = E.createInitialState();
  assert.equal(s.turn, E.BLACK);
  assert.equal(s.over, false);
  assert.equal(s.winner, E.EMPTY);
  assert.deepEqual(s.counts, { black: 2, white: 2, empty: 60 });
  assert.equal(s.board[E.indexOf(3, 3)], E.WHITE); // d4
  assert.equal(s.board[E.indexOf(3, 4)], E.BLACK); // e4
  assert.equal(s.board[E.indexOf(4, 3)], E.BLACK); // d5
  assert.equal(s.board[E.indexOf(4, 4)], E.WHITE); // e5

  const moves = E.getLegalMoves(s).map(m => E.coordToAlg(m.r, m.c)).sort();
  assert.deepEqual(moves, ['c4', 'd3', 'e6', 'f5']);
});

test('simultaneous 8-direction outflanking flips all 8 lines in one move', () => {
  const board = new Array(64).fill(E.EMPTY);
  const centerR = 3;
  const centerC = 3;
  // Place opponent (WHITE) adjacent in all 8 directions, bracketed by BLACK at distance 2
  for (const [dr, dc] of E.DIRS) {
    board[E.indexOf(centerR + dr, centerC + dc)] = E.WHITE;
    board[E.indexOf(centerR + dr * 2, centerC + dc * 2)] = E.BLACK;
  }
  const state = {
    board,
    turn: E.BLACK,
    over: false,
    winner: E.EMPTY,
    counts: E.countDiscs(board),
    lastMove: null,
    moveNumber: 0,
    history: [],
    redoStack: []
  };
  const flips = E.getFlips(board, centerR, centerC, E.BLACK);
  assert.equal(flips.length, 8);
  const res = E.applyMove(state, centerR, centerC);
  assert.equal(res.ok, true);
  assert.equal(res.move.flips.length, 8);
  assert.equal(res.state.counts.black, 17);
  assert.equal(res.state.counts.white, 0);
  // White has 0 discs left -> game over, Black wins
  assert.equal(res.over, true);
  assert.equal(res.state.over, true);
  assert.equal(res.state.winner, E.BLACK);
});

test('rejects illegal moves, occupied cells, out-of-bounds, and moves after game over', () => {
  const s = E.createInitialState();
  assert.equal(E.applyMove(s, 3, 3).ok, false); // occupied
  assert.equal(E.applyMove(s, 0, 0).ok, false); // no flips
  assert.equal(E.applyMove(s, -1, 0).ok, false); // out of bounds
  assert.equal(E.applyMove(s, 8, 8).ok, false); // out of bounds

  // Occupied square that would otherwise flank opponent discs MUST still be rejected
  const s1 = E.applyMove(s, 2, 3).state; // d3=B, d4=B, d5=B, e4=B, e5=W
  // Now it's White's turn; (3,3) is occupied by Black, adjacent to (3,4)=B, and (3,5) empty,
  // build explicit line: (0,0)=W (occupied), (0,1)=B, (0,2)=W -> White cannot play on occupied (0,0)
  const occBoard = new Array(64).fill(E.EMPTY);
  occBoard[E.indexOf(0, 0)] = E.WHITE;
  occBoard[E.indexOf(0, 1)] = E.BLACK;
  occBoard[E.indexOf(0, 2)] = E.WHITE;
  assert.equal(E.getFlips(occBoard, 0, 0, E.WHITE).length, 0);

  const finished = { ...E.cloneState(s1), over: true, winner: E.BLACK };
  assert.equal(E.applyMove(finished, 2, 2).ok, false);
  assert.equal(E.isLegalMove(finished, 2, 2), false);
});

test('automatic forced pass when opponent has no legal moves', () => {
  // Construct board where Black plays (0, 2) flipping (0, 1), leaving White with 0 legal moves,
  // while Black still has (0, 4) legal.
  const board = new Array(64).fill(E.EMPTY);
  board[E.indexOf(0, 0)] = E.BLACK;
  board[E.indexOf(0, 1)] = E.WHITE;
  board[E.indexOf(0, 3)] = E.WHITE;
  // Wait: if Black plays (0,2), row 0 becomes B B B W .
  // Then White has no flanking Black (row 0 is B B B W .), while Black can play (0,4) flipping (0,3)!
  const state = {
    board,
    turn: E.BLACK,
    over: false,
    winner: E.EMPTY,
    counts: E.countDiscs(board),
    lastMove: null,
    moveNumber: 0,
    history: [],
    redoStack: []
  };
  const res = E.applyMove(state, 0, 2);
  assert.equal(res.ok, true);
  assert.equal(res.passed, true);
  assert.equal(res.over, false);
  assert.equal(res.state.turn, E.BLACK);
  assert.equal(res.state.lastMove.passedOpponent, true);
  const nextMoves = E.getLegalMoves(res.state);
  assert.equal(nextMoves.length, 1);
  assert.equal(nextMoves[0].r, 0);
  assert.equal(nextMoves[0].c, 4);
});

test('game over and tie detection when board is full with 32-32 discs', () => {
  const board = new Array(64).fill(E.BLACK);
  // Make 33 white, 30 black, 1 empty at (0,0), where Black plays (0,0) and flips 1 white -> 32-32 tie!
  for (let i = 0; i < 33; i++) board[i] = E.WHITE;
  board[0] = E.EMPTY;
  board[1] = E.WHITE;
  board[2] = E.BLACK;
  // Ensure (0,0) flips ONLY (0,1): set (1,0)=BLACK, (1,1)=BLACK
  board[8] = E.BLACK;
  board[9] = E.BLACK;
  // Recount and adjust so black=30, white=33, empty=1
  let b = 0;
  let w = 0;
  for (let i = 1; i < 64; i++) {
    if (board[i] === E.BLACK) b++;
    else if (board[i] === E.WHITE) w++;
  }
  // Adjust cells >= 16 to reach w=33, b=30
  for (let i = 16; i < 64 && w !== 33; i++) {
    if (w < 33 && board[i] === E.BLACK) { board[i] = E.WHITE; w++; b--; }
    else if (w > 33 && board[i] === E.WHITE) { board[i] = E.BLACK; w--; b++; }
  }
  assert.equal(b, 30);
  assert.equal(w, 33);

  const state = {
    board,
    turn: E.BLACK,
    over: false,
    winner: E.EMPTY,
    counts: E.countDiscs(board),
    lastMove: null,
    moveNumber: 59,
    history: [],
    redoStack: []
  };
  const res = E.applyMove(state, 0, 0);
  assert.equal(res.ok, true);
  assert.equal(res.over, true);
  assert.equal(res.state.counts.black, 32);
  assert.equal(res.state.counts.white, 32);
  assert.equal(res.state.counts.empty, 0);
  assert.equal(res.state.winner, E.EMPTY); // Tie
});

test('Undo and Redo round-trip restores exact board, turn, counts, and history', () => {
  const s0 = E.createInitialState();
  const r1 = E.applyMove(s0, 2, 3); // d3
  assert.equal(r1.ok, true);
  const s1 = r1.state;
  const r2 = E.applyMove(s1, 2, 2); // c3
  assert.equal(r2.ok, true);
  const s2 = r2.state;

  const u1 = E.undo(s2);
  assert.equal(u1.ok, true);
  assert.deepEqual(u1.state.board, s1.board);
  assert.equal(u1.state.turn, s1.turn);
  assert.deepEqual(u1.state.counts, s1.counts);
  assert.equal(u1.state.moveNumber, 1);

  const u2 = E.undo(u1.state);
  assert.equal(u2.ok, true);
  assert.deepEqual(u2.state.board, s0.board);
  assert.equal(u2.state.turn, E.BLACK);
  assert.equal(u2.state.moveNumber, 0);
  assert.equal(E.undo(u2.state).ok, false);

  const d1 = E.redo(u2.state);
  assert.equal(d1.ok, true);
  assert.deepEqual(d1.state.board, s1.board);
  const d2 = E.redo(d1.state);
  assert.equal(d2.ok, true);
  assert.deepEqual(d2.state.board, s2.board);
  assert.equal(E.redo(d2.state).ok, false);
});

test('serialization round-trip preserves board and metadata', () => {
  const s = E.applyMove(E.createInitialState(), 2, 3).state;
  const raw = E.serializeState(s);
  const restored = E.deserializeState(raw);
  assert.ok(restored);
  assert.deepEqual(restored.board, s.board);
  assert.equal(restored.turn, s.turn);
  assert.deepEqual(restored.counts, s.counts);
  assert.equal(restored.moveNumber, s.moveNumber);
  assert.equal(E.positionKey(restored.board, restored.turn), E.positionKey(s.board, s.turn));
});

test('AI levels 1-6 return legal moves and are deterministic with seed', () => {
  const s = E.createInitialState();
  for (let lvl = 1; lvl <= 6; lvl++) {
    const m1 = AI.chooseMove(s, lvl, { seed: 42, maxMs: 120 });
    const m2 = AI.chooseMove(s, lvl, { seed: 42, maxMs: 120 });
    assert.ok(m1, `Level ${lvl} returned move`);
    assert.equal(E.isLegalMove(s, m1.r, m1.c), true, `Level ${lvl} move must be legal`);
    assert.equal(m1.idx, m2.idx, `Level ${lvl} deterministic with same seed`);
  }
});

test('Level 6 exact endgame solver finds exact disc differential and winning move', () => {
  // 4 empty squares left: Black can choose between a winning move and a losing move.
  const board = new Array(64).fill(E.WHITE);
  // Make rows 0..3 mostly BLACK (32 black), rows 4..7 mostly WHITE (28 white)
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 8; c++) board[E.indexOf(r, c)] = E.BLACK;
  }
  // Create 4 empty squares on row 0: (0,0), (0,1), (0,6), (0,7)
  // Put WHITE at (0,2), (0,3), (0,4), (0,5) so Black at (0,1) or (0,6) flips the row
  board[E.indexOf(0, 0)] = E.EMPTY;
  board[E.indexOf(0, 1)] = E.EMPTY;
  board[E.indexOf(0, 2)] = E.WHITE;
  board[E.indexOf(0, 3)] = E.WHITE;
  board[E.indexOf(0, 4)] = E.WHITE;
  board[E.indexOf(0, 5)] = E.WHITE;
  board[E.indexOf(0, 6)] = E.EMPTY;
  board[E.indexOf(0, 7)] = E.EMPTY;
  // Anchor BLACK at (1,1) and (1,6) so (0,1) and (0,6) are legal for Black via diagonals/verticals
  board[E.indexOf(1, 2)] = E.WHITE;
  board[E.indexOf(2, 3)] = E.BLACK;
  board[E.indexOf(1, 5)] = E.WHITE;
  board[E.indexOf(2, 4)] = E.BLACK;

  const state = {
    board,
    turn: E.BLACK,
    over: false,
    winner: E.EMPTY,
    counts: E.countDiscs(board),
    lastMove: null,
    moveNumber: 56,
    history: [],
    redoStack: []
  };
  const evals = AI.evaluateMoves(state, 6, { maxMs: 500 });
  assert.ok(evals.length > 0);
  assert.equal(evals[0].exact, true);
  assert.equal(typeof evals[0].discDiff, 'number');

  // Verify exact score by brute-force independent minimax
  function brute(b, p, prevPass) {
    const ms = E.getLegalMovesForBoard(b, p);
    if (ms.length === 0) {
      if (prevPass) {
        const c = E.countDiscs(b);
        return p === E.BLACK ? c.black - c.white : c.white - c.black;
      }
      return -brute(b, E.opponent(p), true);
    }
    let best = -65;
    for (const m of ms) {
      const nb = b.slice();
      nb[m.idx] = p;
      for (const f of m.flips) nb[f] = p;
      const v = -brute(nb, E.opponent(p), false);
      if (v > best) best = v;
    }
    return best;
  }

  const expectedDiff = brute(board, E.BLACK, false);
  assert.equal(evals[0].discDiff, expectedDiff);
});

test('all built-in classics.js openings, tactics, and endgame puzzles are 100% legal', () => {
  assert.ok(Classics.GAMES.length >= 12, 'Should have at least 12 classic entries');
  for (const g of Classics.GAMES) {
    let s;
    if (g.startBoard) {
      const b = Classics.boardFromStr(g.startBoard);
      assert.ok(b, `Valid startBoard for ${g.id}`);
      s = {
        board: b,
        turn: g.startTurn || E.BLACK,
        over: false,
        winner: E.EMPTY,
        counts: E.countDiscs(b),
        lastMove: null,
        moveNumber: 0,
        history: [],
        redoStack: []
      };
    } else {
      s = E.createInitialState();
    }
    assert.ok(g.moves.length >= 6, `${g.id} has moves`);
    for (let i = 0; i < g.moves.length; i++) {
      const c = E.algToCoord(g.moves[i]);
      assert.ok(c, `${g.id} move #${i + 1} valid coord ${g.moves[i]}`);
      const r = E.applyMove(s, c.r, c.c);
      assert.equal(r.ok, true, `${g.id} move #${i + 1} (${g.moves[i]}) must be legal`);
      s = r.state;
    }
  }
});

test('Bitboard AI Level 6 solves 12-empty endgame accurately and quickly', () => {
  // Deterministic 12-empty realistic position
  let seed = 2026;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let st = E.createInitialState();
  while (!st.over && st.counts.empty > 12) {
    const ms = E.getLegalMoves(st);
    const pick = ms[Math.floor(rand() * ms.length)];
    st = E.applyMove(st, pick.r, pick.c).state;
  }
  assert.equal(st.counts.empty, 12);
  const t0 = Date.now();
  const evals = AI.evaluateMoves(st, 6, { maxMs: 2500 });
  const elapsed = Date.now() - t0;
  assert.ok(evals.length > 0);
  assert.equal(evals[0].exact, true, '12-empty endgame must be solved exactly');
  assert.ok(elapsed < 2000, `12-empty exact solve should be fast (was ${elapsed}ms)`);
  // Verify deterministic L4..L6
  const mA = AI.chooseMove(st, 6, { maxMs: 2500 });
  const mB = AI.chooseMove(st, 6, { maxMs: 2500 });
  assert.equal(mA.idx, mB.idx);
  assert.equal(mA.discDiff, evals[0].discDiff);
});

test('parseImportText loads numbered move list, spaced moves, compact transcript, ?pos= URL, ?moves= URL, and raw 64-char board', () => {
  // 1. Numbered move list with disc markers
  const numbered = E.parseImportText('1. ●f5 2. ○d6 3. ●c3 4. ○d3');
  assert.equal(numbered.ok, true);
  assert.equal(numbered.kind, 'moves');
  assert.deepEqual(numbered.moves, ['f5', 'd6', 'c3', 'd3']);
  assert.equal(numbered.state.moveNumber, 4);
  assert.equal(numbered.state.history.length, 4);

  // 2. Spaced move list
  const spaced = E.parseImportText('f5 d6 c3 d3');
  assert.equal(spaced.ok, true);
  assert.deepEqual(spaced.state.board, numbered.state.board);

  // 3. Compact transcript (case-insensitive)
  const compact = E.parseImportText('F5D6C3D3');
  assert.equal(compact.ok, true);
  assert.deepEqual(compact.state.board, numbered.state.board);

  // 4. Full share URL with ?pos= and &turn=w
  const posStr = E.boardToStr(numbered.state.board);
  const urlRes = E.parseImportText(`https://peterkuo.github.io/othello/?pos=${posStr}&turn=w`);
  assert.equal(urlRes.ok, true);
  assert.equal(urlRes.kind, 'position');
  assert.deepEqual(urlRes.state.board, numbered.state.board);
  assert.equal(urlRes.state.turn, E.WHITE);

  // 5. Query string with ?moves=
  const qMoves = E.parseImportText('?moves=f5d6c3d3');
  assert.equal(qMoves.ok, true);
  assert.deepEqual(qMoves.state.board, numbered.state.board);

  // 6. Raw 64-char board string with explicit turn
  const rawBoard = E.parseImportText(`${posStr} w`);
  assert.equal(rawBoard.ok, true);
  assert.equal(rawBoard.kind, 'position');
  assert.deepEqual(rawBoard.state.board, numbered.state.board);
  assert.equal(rawBoard.state.turn, E.WHITE);

  // 7. Invalid inputs rejected cleanly without throwing
  assert.equal(E.parseImportText('').ok, false);
  assert.equal(E.parseImportText('   ').ok, false);
  assert.equal(E.parseImportText('not a valid notation').ok, false);
  assert.equal(E.parseImportText('a1 b2').ok, false); // a1 is illegal from start
  assert.equal(E.parseImportText('https://example.com/?pos=short').ok, false);
  assert.equal(E.parseImportText('.'.repeat(64)).ok, false); // empty board rejected
});

test('2P Computer Assist permission logic covers Local 2P, Online P2P, Spectator, AI, Study, and Setup', () => {
  // Solo AI & Study always allowed; Setup always disallowed
  assert.equal(P2P.isAssistAllowed({ mode: 'ai', assistMode: 'off', turn: E.BLACK }), true);
  assert.equal(P2P.isAssistAllowed({ mode: 'study', assistMode: 'off', turn: E.WHITE }), true);
  assert.equal(P2P.isAssistAllowed({ mode: 'setup', assistMode: 'both', turn: E.BLACK }), false);

  // Local 2P
  assert.equal(P2P.isAssistAllowed({ mode: 'local', assistMode: 'off', turn: E.BLACK }), false);
  assert.equal(P2P.isAssistAllowed({ mode: 'local', assistMode: 'both', turn: E.BLACK }), true);
  assert.equal(P2P.isAssistAllowed({ mode: 'local', assistMode: 'both', turn: E.WHITE }), true);
  assert.equal(P2P.isAssistAllowed({ mode: 'local', assistMode: 'black', turn: E.BLACK }), true);
  assert.equal(P2P.isAssistAllowed({ mode: 'local', assistMode: 'black', turn: E.WHITE }), false);
  assert.equal(P2P.isAssistAllowed({ mode: 'local', assistMode: 'white', turn: E.BLACK }), false);
  assert.equal(P2P.isAssistAllowed({ mode: 'local', assistMode: 'white', turn: E.WHITE }), true);

  // Online P2P (must match local player's color; spectators never allowed)
  assert.equal(P2P.isAssistAllowed({ mode: 'online', assistMode: 'off', myColor: E.BLACK, isSpectator: false }), false);
  assert.equal(P2P.isAssistAllowed({ mode: 'online', assistMode: 'both', myColor: E.BLACK, isSpectator: false }), true);
  assert.equal(P2P.isAssistAllowed({ mode: 'online', assistMode: 'both', myColor: E.WHITE, isSpectator: false }), true);
  assert.equal(P2P.isAssistAllowed({ mode: 'online', assistMode: 'black', myColor: E.BLACK, isSpectator: false }), true);
  assert.equal(P2P.isAssistAllowed({ mode: 'online', assistMode: 'black', myColor: E.WHITE, isSpectator: false }), false);
  assert.equal(P2P.isAssistAllowed({ mode: 'online', assistMode: 'white', myColor: E.WHITE, isSpectator: false }), true);
  assert.equal(P2P.isAssistAllowed({ mode: 'online', assistMode: 'white', myColor: E.BLACK, isSpectator: false }), false);
  assert.equal(P2P.isAssistAllowed({ mode: 'online', assistMode: 'both', myColor: 0, isSpectator: true }), false);
});

test('P2P protocol handles initial assistMode sync and assist_req / assist_res consent flow', () => {
  const host = P2P.createProtocol(E, 'host', E.BLACK, 'black');
  const guest = P2P.createProtocol(E, 'guest', E.BLACK);

  // Sync carries host's initial assistMode to guest
  const syncPkt = host.makeSyncPacket();
  assert.equal(syncPkt.assistMode, 'black');
  const synced = guest.handlePacket(syncPkt);
  assert.equal(synced.accepted, true);
  assert.equal(guest.getAssistMode(), 'black');

  // Guest proposes changing assistMode to 'both'
  const reqRes = host.handlePacket({ type: 'assist_req', reqId: 1, assistMode: 'both' });
  assert.equal(reqRes.event, 'assist_req');
  assert.equal(reqRes.assistMode, 'both');

  // Host declines -> guest remains 'black'
  const decRes = guest.handlePacket({ type: 'assist_res', reqId: 1, ok: false, assistMode: 'black' });
  assert.equal(decRes.event, 'assist_res');
  assert.equal(decRes.ok, false);
  assert.equal(guest.getAssistMode(), 'black');

  // Host approves -> both update to 'both'
  host.setAssistMode('both');
  const accRes = guest.handlePacket({ type: 'assist_res', reqId: 2, ok: true, assistMode: 'both' });
  assert.equal(accRes.event, 'assist_res');
  assert.equal(accRes.ok, true);
  assert.equal(guest.getAssistMode(), 'both');
});

test('evaluateMoves adjusts expected win% by opponentLevel while preserving objective move ranking', () => {
  const s = E.createInitialState();
  const ev1 = AI.evaluateMoves(s, 6, { maxMs: 150, opponentLevel: 1 });
  const ev3 = AI.evaluateMoves(s, 6, { maxMs: 150, opponentLevel: 3 });
  const ev6 = AI.evaluateMoves(s, 6, { maxMs: 150, opponentLevel: 6 });
  const evDefault = AI.evaluateMoves(s, 6, { maxMs: 150 });

  assert.equal(ev1.length, 4);
  assert.equal(ev3.length, 4);
  assert.equal(ev6.length, 4);
  // Move ranking and objective scores remain identical regardless of opponentLevel
  assert.deepEqual(ev1.map(m => m.idx), ev6.map(m => m.idx));
  assert.deepEqual(ev3.map(m => m.idx), ev6.map(m => m.idx));
  assert.equal(ev6[0].winPct, evDefault[0].winPct);
  // Expected win% decreases strictly as opponent gets stronger: Lv.1 > Lv.3 > Lv.6
  assert.ok(ev1[0].winPct > ev3[0].winPct, `Expected Lv.1 (${ev1[0].winPct}%) > Lv.3 (${ev3[0].winPct}%)`);
  assert.ok(ev3[0].winPct > ev6[0].winPct, `Expected Lv.3 (${ev3[0].winPct}%) > Lv.6 (${ev6[0].winPct}%)`);
  // Huge blunders still drop sharply relative to best move even against Lv.1
  const blunderPct = AI.scoreToWinPct(-540, false, 1);
  assert.ok(blunderPct < ev1[0].winPct - 40, `Expected huge blunder (${blunderPct}%) to drop sharply below best (${ev1[0].winPct}%)`);
});
