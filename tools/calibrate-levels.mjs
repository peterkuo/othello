#!/usr/bin/env node
'use strict';

import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';

const require = createRequire(import.meta.url);
const E = require('../engine.js');
const AI = require('../ai.js');

// CLI arguments:
//   --games <N>      Games per adjacent pair (even number, default 40; e.g. 80 or 100 for final verify)
//   --seed <S>       Base PRNG seed (default 20260401)
//   --pairs <list>   Optional comma-separated pairs like "2-1,3-2"
//   --json           Print JSON summary at the end
const args = process.argv.slice(2);
function getArg(name, fallback) {
  const idx = args.indexOf(name);
  if (idx >= 0 && idx + 1 < args.length) return args[idx + 1];
  return fallback;
}
const GAMES_PER_PAIR = Math.max(2, Number(getArg('--games', 40)) || 40);
const BASE_SEED = (Number(getArg('--seed', 20260401)) || 20260401) >>> 0;
const PAIRS_ARG = getArg('--pairs', '');
const JSON_OUT = args.includes('--json');

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Canonicalize an 8x8 board under 8 dihedral symmetries to avoid duplicate openings
function canonicalKey(board, turn) {
  const transforms = [
    (r, c) => r * 8 + c,
    (r, c) => r * 8 + (7 - c),
    (r, c) => (7 - r) * 8 + c,
    (r, c) => (7 - r) * 8 + (7 - c),
    (r, c) => c * 8 + r,
    (r, c) => c * 8 + (7 - r),
    (r, c) => (7 - c) * 8 + r,
    (r, c) => (7 - c) * 8 + (7 - r)
  ];
  let best = null;
  for (const fn of transforms) {
    let s = '';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        s += board[fn(r, c)];
      }
    }
    if (best === null || s < best) best = s;
  }
  return `${turn}:${best}`;
}

// Generate diverse, canonically unique 4-ply opening positions (or 6-ply if >50 needed)
function generateOpenings(count, seed) {
  const rng = makeRng(seed);
  const seen = new Set();
  const openings = [];

  // Enumerate all canonical 4-ply positions by BFS from initial state
  let frontier = [{ state: E.createInitialState(), line: [] }];
  for (let ply = 1; ply <= 4; ply++) {
    const nextMap = new Map();
    for (const node of frontier) {
      const moves = E.getLegalMoves(node.state);
      for (const m of moves) {
        const res = E.applyMove(node.state, m.r, m.c);
        if (!res.ok || res.over) continue;
        const key = canonicalKey(res.state.board, res.state.turn);
        if (!nextMap.has(key)) {
          nextMap.set(key, {
            state: res.state,
            line: [...node.line, E.coordToAlg(m.r, m.c)]
          });
        }
      }
    }
    frontier = Array.from(nextMap.values());
  }

  // Deterministic Fisher-Yates shuffle
  for (let i = frontier.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = frontier[i];
    frontier[i] = frontier[j];
    frontier[j] = tmp;
  }

  for (const item of frontier) {
    if (openings.length >= count) break;
    const key = canonicalKey(item.state.board, item.state.turn);
    if (!seen.has(key)) {
      seen.add(key);
      openings.push(item);
    }
  }

  // If more openings are requested than canonical 4-ply states, extend via 6-ply
  if (openings.length < count) {
    let extra = [];
    for (const node of frontier) {
      const m1 = E.getLegalMoves(node.state);
      for (const a of m1) {
        const s1 = E.applyMove(node.state, a.r, a.c);
        if (!s1.ok || s1.over) continue;
        const m2 = E.getLegalMoves(s1.state);
        for (const b of m2) {
          const s2 = E.applyMove(s1.state, b.r, b.c);
          if (!s2.ok || s2.over) continue;
          const key = canonicalKey(s2.state.board, s2.state.turn);
          if (!seen.has(key)) {
            seen.add(key);
            extra.push({
              state: s2.state,
              line: [...node.line, E.coordToAlg(a.r, a.c), E.coordToAlg(b.r, b.c)]
            });
          }
        }
      }
    }
    for (let i = extra.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = extra[i];
      extra[i] = extra[j];
      extra[j] = tmp;
    }
    for (const item of extra) {
      if (openings.length >= count) break;
      openings.push(item);
    }
  }

  return openings;
}

function scoreToElo(scoreRate) {
  if (scoreRate >= 0.999) return '+800';
  if (scoreRate <= 0.001) return '-800';
  const elo = -400 * Math.log10(1 / scoreRate - 1);
  return `${elo >= 0 ? '+' : ''}${Math.round(elo)}`;
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return sorted[idx];
}

// Play a single game from `startState` with blackLevel vs whiteLevel
function playGame(startState, blackLevel, whiteLevel, seed, latenciesByLevel) {
  let state = E.cloneState(startState);
  let moveIdx = 0;
  while (!state.over && moveIdx < 80) {
    const lvl = state.turn === E.BLACK ? blackLevel : whiteLevel;
    const moveSeed = (seed + moveIdx * 7919 + state.turn * 104729) >>> 0;
    const t0 = performance.now();
    const move = AI.chooseMove(state, lvl, { seed: moveSeed });
    const dt = performance.now() - t0;
    if (latenciesByLevel[lvl]) latenciesByLevel[lvl].push(dt);
    if (!move) break;
    const res = E.applyMove(state, move.r, move.c);
    if (!res.ok) {
      throw new Error(`Illegal move returned by L${lvl} at move ${moveIdx}: (${move.r},${move.c})`);
    }
    state = res.state;
    moveIdx++;
  }
  return {
    winner: state.winner,
    black: state.counts.black,
    white: state.counts.white
  };
}

// =========================================================================
// 1. Adjacent Ladder
// =========================================================================
function runAdjacentLadder(openings, latenciesByLevel) {
  const defaultPairs = [[2, 1], [3, 2], [4, 3], [5, 4], [6, 5]];
  const pairs = PAIRS_ARG
    ? PAIRS_ARG.split(',').map(s => s.split('-').map(Number))
    : defaultPairs;

  const results = [];
  console.log('\n1. ADJACENT LADDER (Target: 65%–92% score rate)');
  console.log('Pair       | Games | W-D-L       | Score% | Elo  | Time  | Status');
  console.log('-'.repeat(70));
  for (const [hi, lo] of pairs) {
    let hiWins = 0;
    let draws = 0;
    let loWins = 0;
    const tPair0 = performance.now();

    for (let i = 0; i < openings.length; i++) {
      const op = openings[i];
      const seedBase = (BASE_SEED ^ (hi * 1000003) ^ (lo * 10007) ^ (i * 65537)) >>> 0;

      // Game A: hi = Black, lo = White
      const g1 = playGame(op.state, hi, lo, seedBase, latenciesByLevel);
      if (g1.winner === E.BLACK) hiWins++;
      else if (g1.winner === E.WHITE) loWins++;
      else draws++;

      // Game B: hi = White, lo = Black (color swap)
      const g2 = playGame(op.state, lo, hi, (seedBase + 1337) >>> 0, latenciesByLevel);
      if (g2.winner === E.WHITE) hiWins++;
      else if (g2.winner === E.BLACK) loWins++;
      else draws++;
    }

    const total = hiWins + draws + loWins;
    const scoreRate = (hiWins + 0.5 * draws) / total;
    const elapsedSec = ((performance.now() - tPair0) / 1000).toFixed(1);
    const pass = scoreRate >= 0.65 && scoreRate <= 0.92;
    const r = {
      pair: `L${hi} vs L${lo}`,
      hi,
      lo,
      games: total,
      hiWins,
      draws,
      loWins,
      scorePct: +(scoreRate * 100).toFixed(1),
      elo: scoreToElo(scoreRate),
      pass,
      elapsedSec
    };
    results.push(r);
    const wdl = `${r.hiWins}-${r.draws}-${r.loWins}`.padEnd(11);
    const st = r.pass ? 'PASS' : 'FAIL';
    console.log(
      `${r.pair.padEnd(10)} | ${String(r.games).padStart(5)} | ${wdl} | ${String(r.scorePct.toFixed(1) + '%').padStart(6)} | ${r.elo.padStart(4)} | ${(r.elapsedSec + 's').padStart(5)} | ${st}`
    );
  }
  return results;
}

// =========================================================================
// 2. Blunder Floor (Immediate Corner Grab, Win-in-1, Exact Endgame)
// =========================================================================
function bruteExact(board, player, prevPass) {
  const moves = E.getLegalMovesForBoard(board, player);
  if (moves.length === 0) {
    if (prevPass) {
      const c = E.countDiscs(board);
      return player === E.BLACK ? c.black - c.white : c.white - c.black;
    }
    return -bruteExact(board, E.opponent(player), true);
  }
  let best = -65;
  for (const m of moves) {
    const nb = board.slice();
    nb[m.idx] = player;
    for (const f of m.flips) nb[f] = player;
    const v = -bruteExact(nb, E.opponent(player), false);
    if (v > best) best = v;
  }
  return best;
}

function makeState(board, turn) {
  return {
    board,
    turn,
    over: false,
    winner: E.EMPTY,
    counts: E.countDiscs(board),
    lastMove: null,
    moveNumber: 64 - E.countDiscs(board).empty - 4,
    history: [],
    redoStack: []
  };
}

function buildTacticalSuite(seed) {
  const rng = makeRng(seed ^ 0x51a7c3);
  const suite = [];

  // (A) 8 Immediate Corner Grab positions:
  // Generated from realistic midgames where exactly 1 corner is legal and taking it
  // is strictly best (verified by L6 depth-6 evaluation with margin >= 80 pts).
  const cornerIdx = new Set([0, 7, 56, 63]);
  let attempts = 0;
  while (suite.filter(t => t.kind === 'corner').length < 8 && attempts < 800) {
    attempts++;
    let st = E.createInitialState();
    const targetPly = 16 + Math.floor(rng() * 18);
    for (let p = 0; p < targetPly && !st.over; p++) {
      const ms = E.getLegalMoves(st);
      const pick = ms[Math.floor(rng() * ms.length)];
      st = E.applyMove(st, pick.r, pick.c).state;
    }
    if (st.over || st.counts.empty < 16) continue;
    const ms = E.getLegalMoves(st);
    if (ms.length < 3) continue;
    const cornerMoves = ms.filter(m => cornerIdx.has(m.idx));
    if (cornerMoves.length !== 1) continue;
    const evals = AI.evaluateMoves(st, 6, { maxMs: 400 });
    if (evals.length < 2) continue;
    if (evals[0].idx === cornerMoves[0].idx && evals[0].score - evals[1].score >= 150) {
      suite.push({
        kind: 'corner',
        id: `corner-${suite.filter(t => t.kind === 'corner').length + 1}`,
        state: st,
        validMoves: new Set([cornerMoves[0].idx])
      });
    }
  }

  // (B) 6 Win-in-1 positions (2-empty positions where 1 move immediately ends the game
  // with a win or forces a win, and every other legal move loses)
  attempts = 0;
  while (suite.filter(t => t.kind === 'win1').length < 6 && attempts < 2000) {
    attempts++;
    let st = E.createInitialState();
    while (!st.over && st.counts.empty > 2) {
      const ms = E.getLegalMoves(st);
      const pick = ms[Math.floor(rng() * ms.length)];
      st = E.applyMove(st, pick.r, pick.c).state;
    }
    if (st.over || st.counts.empty !== 2) continue;
    const ms = E.getLegalMoves(st);
    if (ms.length < 2) continue;
    const moveScores = ms.map(m => {
      const res = E.applyMove(st, m.r, m.c);
      const nb = res.state.board;
      const diff = res.over
        ? (st.turn === E.BLACK ? res.state.counts.black - res.state.counts.white : res.state.counts.white - res.state.counts.black)
        : (res.state.turn === st.turn ? bruteExact(nb, st.turn, false) : -bruteExact(nb, E.opponent(st.turn), false));
      return { idx: m.idx, diff, immediate: res.over };
    });
    const winners = moveScores.filter(x => x.diff > 0);
    const losers = moveScores.filter(x => x.diff < 0);
    if (winners.length === 1 && losers.length >= 1) {
      suite.push({
        kind: 'win1',
        id: `win1-${suite.filter(t => t.kind === 'win1').length + 1}`,
        state: st,
        validMoves: new Set([winners[0].idx])
      });
    }
  }

  // (C) 8 Exact Endgame positions (5–6 empty squares, brute-force verified:
  // at least one winning move (diff > 0) and at least one losing move (diff < 0)).
  attempts = 0;
  while (suite.filter(t => t.kind === 'endgame').length < 8 && attempts < 1000) {
    attempts++;
    let st = E.createInitialState();
    const targetEmpty = 5 + (attempts % 2); // 5 or 6 empty
    while (!st.over && st.counts.empty > targetEmpty) {
      const ms = E.getLegalMoves(st);
      const pick = ms[Math.floor(rng() * ms.length)];
      st = E.applyMove(st, pick.r, pick.c).state;
    }
    if (st.over || st.counts.empty !== targetEmpty) continue;
    const ms = E.getLegalMoves(st);
    if (ms.length < 2) continue;

    const moveScores = ms.map(m => {
      const nb = st.board.slice();
      nb[m.idx] = st.turn;
      for (const f of m.flips) nb[f] = st.turn;
      const diff = -bruteExact(nb, E.opponent(st.turn), false);
      return { idx: m.idx, diff };
    });
    const bestDiff = Math.max(...moveScores.map(x => x.diff));
    const worstDiff = Math.min(...moveScores.map(x => x.diff));
    if (bestDiff > 0 && worstDiff < 0) {
      // Any move that still wins (diff > 0) is non-blunder; losing or drawing when win exists is blunder
      const winningMoves = new Set(moveScores.filter(x => x.diff > 0).map(x => x.idx));
      suite.push({
        kind: 'endgame',
        id: `endgame-${suite.filter(t => t.kind === 'endgame').length + 1}`,
        state: st,
        validMoves: winningMoves
      });
    }
  }

  return suite;
}

function runBlunderFloor(suite) {
  const summary = {};
  for (let lvl = 1; lvl <= 6; lvl++) {
    let blunders = 0;
    const byKind = { corner: 0, win1: 0, endgame: 0 };
    const totalsByKind = { corner: 0, win1: 0, endgame: 0 };

    for (let i = 0; i < suite.length; i++) {
      const t = suite[i];
      totalsByKind[t.kind]++;
      const move = AI.chooseMove(t.state, lvl, { seed: (BASE_SEED + lvl * 997 + i * 31) >>> 0 });
      if (!move || !t.validMoves.has(move.idx)) {
        blunders++;
        byKind[t.kind]++;
      }
    }
    const rate = +((blunders / suite.length) * 100).toFixed(1);
    summary[lvl] = {
      level: lvl,
      tested: suite.length,
      blunders,
      ratePct: rate,
      byKind,
      totalsByKind,
      pass: lvl >= 3 ? blunders === 0 : true
    };
  }
  return summary;
}

// =========================================================================
// 3. Determinism & L6 Agreement with evaluateMoves
// =========================================================================
function runDeterminism(seed) {
  const rng = makeRng(seed ^ 0x9e3779);
  const positions = [];
  for (let p = 0; p < 5; p++) {
    let st = E.createInitialState();
    const plies = 20 + p * 4; // 20, 24, 28, 32, 36 plies (midgame)
    for (let i = 0; i < plies && !st.over; i++) {
      const ms = E.getLegalMoves(st);
      const pick = ms[Math.floor(rng() * ms.length)];
      st = E.applyMove(st, pick.r, pick.c).state;
    }
    if (!st.over && E.getLegalMoves(st).length >= 3) {
      positions.push(st);
    }
  }

  const results = {};
  for (const lvl of [4, 5, 6]) {
    let consistent = 0;
    for (const pos of positions) {
      const picks = [];
      for (let run = 0; run < 5; run++) {
        // Deliberately omit seed to test true determinism
        const m = AI.chooseMove(pos, lvl);
        picks.push(m ? m.idx : -1);
      }
      if (picks.every(x => x === picks[0])) consistent++;
    }
    results[`L${lvl}`] = {
      consistent,
      total: positions.length,
      pct: +((consistent / positions.length) * 100).toFixed(1),
      pass: consistent === positions.length
    };
  }

  // L6 chooseMove agrees with evaluateMoves(pos, 6)[0]
  let agree = 0;
  for (const pos of positions) {
    const evals = AI.evaluateMoves(pos, 6);
    const chosen = AI.chooseMove(pos, 6);
    if (evals.length > 0 && chosen && evals[0].idx === chosen.idx) agree++;
  }
  results.L6EvalAgreement = {
    agree,
    total: positions.length,
    pct: +((agree / positions.length) * 100).toFixed(1),
    pass: agree === positions.length
  };

  return results;
}

// =========================================================================
// Main
// =========================================================================
function main() {
  const openingCount = Math.ceil(GAMES_PER_PAIR / 2);
  console.log(`Othello L1–L6 Calibration | games/pair=${openingCount * 2} (${openingCount} openings × 2 colors) | seed=${BASE_SEED}`);
  console.log('='.repeat(78));

  const openings = generateOpenings(openingCount, BASE_SEED);
  const latenciesByLevel = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };

  // 1. Adjacent Ladder
  const ladder = runAdjacentLadder(openings, latenciesByLevel);

  // 2. Blunder Floor
  const tacticalSuite = buildTacticalSuite(BASE_SEED);
  const blunders = runBlunderFloor(tacticalSuite);
  console.log(`\n2. BLUNDER FLOOR (${tacticalSuite.length} positions: corner=${blunders[1].totalsByKind.corner}, win1=${blunders[1].totalsByKind.win1}, endgame=${blunders[1].totalsByKind.endgame}; Target: L3–L6 = 0%)`);
  console.log('Level | Blunders | Rate   | Corner | Win1 | Endgame | Status');
  console.log('-'.repeat(62));
  for (let lvl = 1; lvl <= 6; lvl++) {
    const b = blunders[lvl];
    const st = b.pass ? 'PASS' : 'FAIL';
    console.log(
      `L${lvl}    | ${String(b.blunders + '/' + b.tested).padStart(8)} | ${String(b.ratePct.toFixed(1) + '%').padStart(6)} | ${String(b.byKind.corner).padStart(6)} | ${String(b.byKind.win1).padStart(4)} | ${String(b.byKind.endgame).padStart(7)} | ${st}`
    );
  }

  // 3. Determinism
  const det = runDeterminism(BASE_SEED);
  console.log('\n3. DETERMINISM (5 midgame positions × 5 runs; Target: L4–L6 100%, L6=eval 100%)');
  for (const [k, v] of Object.entries(det)) {
    const countStr = v.consistent !== undefined ? `${v.consistent}/${v.total}` : `${v.agree}/${v.total}`;
    console.log(`  ${k.padEnd(16)}: ${countStr} (${v.pct.toFixed(1)}%) [${v.pass ? 'PASS' : 'FAIL'}]`);
  }

  // 4. Latency
  console.log('\n4. LATENCY (Target: L1–L5 P95 <= 400ms, L6 P95 <= 1000ms)');
  console.log('Level | Moves | Avg ms  | P95 ms  | Max ms  | Budget | Status');
  console.log('-'.repeat(66));
  const latencySummary = {};
  for (let lvl = 1; lvl <= 6; lvl++) {
    const arr = latenciesByLevel[lvl].slice().sort((a, b) => a - b);
    const avg = arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : 0;
    const p95 = percentile(arr, 0.95);
    const max = arr.length ? arr[arr.length - 1] : 0;
    const budget = lvl === 6 ? 1000 : 400;
    const pass = p95 <= budget;
    latencySummary[lvl] = {
      moves: arr.length,
      avgMs: +avg.toFixed(2),
      p95Ms: +p95.toFixed(2),
      maxMs: +max.toFixed(2),
      budget,
      pass
    };
    console.log(
      `L${lvl}    | ${String(arr.length).padStart(5)} | ${avg.toFixed(2).padStart(7)} | ${p95.toFixed(2).padStart(7)} | ${max.toFixed(2).padStart(7)} | ${String(budget + 'ms').padStart(6)} | ${pass ? 'PASS' : 'FAIL'}`
    );
  }

  const allPass =
    ladder.every(r => r.pass) &&
    [3, 4, 5, 6].every(l => blunders[l].pass) &&
    Object.values(det).every(v => v.pass) &&
    Object.values(latencySummary).every(v => v.pass);

  console.log('\n' + '='.repeat(78));
  console.log(`OVERALL: ${allPass ? 'ALL PASS' : 'NEEDS TUNING'}`);

  if (JSON_OUT) {
    console.log('\nJSON_SUMMARY=' + JSON.stringify({ ladder, blunders, det, latencySummary, allPass }));
  }
  process.exitCode = allPass ? 0 : 1;
}

main();
