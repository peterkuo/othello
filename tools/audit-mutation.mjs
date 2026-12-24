// Isolated temp-dir targeted mutation testing on engine.js (12 P0/P1 mutations).
// 100% of mutations MUST be KILLED by tests/othello.test.mjs.

import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = resolve('.');
const source = readFileSync(join(root, 'engine.js'), 'utf8');

const MUTATIONS = [
  {
    id: 'M01',
    severity: 'P0',
    name: 'Corrupt initial d4/e4 center setup',
    target: 'board[indexOf(3, 3)] = WHITE; // d4',
    replacement: 'board[indexOf(3, 3)] = BLACK; // MUTATED'
  },
  {
    id: 'M02',
    severity: 'P0',
    name: 'Start turn as WHITE instead of BLACK',
    target: 'turn: BLACK,\n      over: false,',
    replacement: 'turn: WHITE,\n      over: false,'
  },
  {
    id: 'M03',
    severity: 'P0',
    name: 'Drop 8th search direction (down-right)',
    target: 'for (let d = 0; d < 8; d++) {',
    replacement: 'for (let d = 0; d < 7; d++) {'
  },
  {
    id: 'M04',
    severity: 'P0',
    name: 'Allow placing on occupied square',
    target: 'if (board[start] !== EMPTY) return [];',
    replacement: 'if (false && board[start] !== EMPTY) return [];'
  },
  {
    id: 'M05',
    severity: 'P0',
    name: 'Skip flipping outflanked discs',
    target: 'for (let i = 0; i < flips.length; i++) {\n      nextBoard[flips[i]] = player;\n    }',
    replacement: 'for (let i = 0; i < 0; i++) {\n      nextBoard[flips[i]] = player;\n    }'
  },
  {
    id: 'M06',
    severity: 'P0',
    name: 'Disable forced pass (always switch turn to opponent)',
    target: '} else if (hasAnyLegalMove(nextBoard, player)) {\n      nextTurn = player;\n      passed = true;',
    replacement: '} else if (hasAnyLegalMove(nextBoard, player)) {\n      nextTurn = opp;\n      passed = false;'
  },
  {
    id: 'M07',
    severity: 'P0',
    name: 'Skip game-over when neither player has legal moves',
    target: '} else {\n      over = true;\n      winner = determineWinner(counts);\n    }',
    replacement: '} else {\n      over = false;\n      winner = EMPTY;\n    }'
  },
  {
    id: 'M08',
    severity: 'P0',
    name: 'Invert winner determination',
    target: 'if (counts.black > counts.white) return BLACK;\n    if (counts.white > counts.black) return WHITE;',
    replacement: 'if (counts.black > counts.white) return WHITE;\n    if (counts.white > counts.black) return BLACK;'
  },
  {
    id: 'M09',
    severity: 'P1',
    name: 'Allow moves after game over',
    target: 'if (!state || state.over) {\n      return { ok: false, state, reason: \'gameOver\' };\n    }',
    replacement: 'if (!state) {\n      return { ok: false, state, reason: \'gameOver\' };\n    }'
  },
  {
    id: 'M10',
    severity: 'P1',
    name: 'Undo fails to restore previous state',
    target: 'const prev = history.pop();',
    replacement: 'const prev = cloneSnapshot(state); history.pop();'
  },
  {
    id: 'M11',
    severity: 'P1',
    name: 'Redo fails to restore undone state',
    target: 'const next = redoStack.pop();',
    replacement: 'const next = cloneSnapshot(state); redoStack.pop();'
  },
  {
    id: 'M12',
    severity: 'P1',
    name: 'Wrong empty disc count formula',
    target: 'return { black, white, empty: BOARD_CELLS - black - white };',
    replacement: 'return { black, white, empty: BOARD_CELLS - black };'
  }
];

const workDir = mkdtempSync(join(tmpdir(), 'othello-mut-'));
let killed = 0;
let survived = 0;
const results = [];

try {
  cpSync(join(root, 'ai.js'), join(workDir, 'ai.js'));
  cpSync(join(root, 'classics.js'), join(workDir, 'classics.js'));
  cpSync(join(root, 'tests'), join(workDir, 'tests'), { recursive: true });

  for (const m of MUTATIONS) {
    if (!source.includes(m.target)) {
      throw new Error(`Mutation ${m.id} target not found in engine.js`);
    }
    const mutated = source.replace(m.target, m.replacement);
    writeFileSync(join(workDir, 'engine.js'), mutated, 'utf8');

    let isKilled = false;
    try {
      execFileSync(process.execPath, ['--test', join(workDir, 'tests', 'othello.test.mjs')], {
        stdio: 'pipe',
        timeout: 15000
      });
    } catch {
      isKilled = true;
    }

    if (isKilled) killed++;
    else survived++;
    results.push({ id: m.id, severity: m.severity, name: m.name, status: isKilled ? 'KILLED' : 'SURVIVED' });
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}

console.log(JSON.stringify({
  total: MUTATIONS.length,
  killed,
  survived,
  killRate: `${((killed / MUTATIONS.length) * 100).toFixed(1)}%`,
  results
}, null, 2));

if (survived > 0) {
  process.exit(1);
}
