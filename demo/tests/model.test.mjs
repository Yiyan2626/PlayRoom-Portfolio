import test from 'node:test';
import assert from 'node:assert/strict';
import { DemoStore, SIZE, emptyBoard, hasWon, replayBoard } from '../model.mjs';
import { replayCsv } from '../replay-export.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

test('terminal replay displays the selected sample position and rejects invalid steps', () => {
  const cli = fileURLToPath(new URL('../replay-sample.mjs', import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
  for (const [args, step, last, blacks] of [[['0'], 0, '-', 0], [['8'], 8, 'G9', 4], [[], 9, 'H8', 5]]) {
    const { status, stdout } = run(...args);
    assert.equal(status, 0);
    const [summary, labels, ...rows] = stdout.trimEnd().split(/\r?\n/);
    assert.ok(summary.startsWith(`Step ${step}/9 | last: ${last} |`));
    assert.equal(labels.trim(), 'A B C D E F G H I J K L M N O');
    assert.equal(rows.length, 15);
    assert.equal(rows[7].trim().split(/\s+/).slice(4, 4 + blacks).join(''), 'X'.repeat(blacks));
    assert.equal(rows.join('').match(/X/g)?.length ?? 0, blacks);
    assert.equal(rows.join('').match(/O/g)?.length ?? 0, Math.floor(step / 2));
  }
  const csv = run('--csv');
  assert.equal(csv.status, 0);
  assert.equal(csv.stdout, replayCsv(new DemoStore().history.find(game => game.sample).moves));
  const fullRows = csv.stdout.trimEnd().split('\r\n');
  for (const step of [0, 1, 8, 9]) {
    const partial = run('--csv', String(step));
    assert.equal(partial.status, 0);
    assert.equal(partial.stdout, fullRows.slice(0, step + 1).join('\r\n') + '\r\n');
  }
  for (const args of [['10'], ['2.5'], ['1', '2'], ['--csv', '10'], ['--csv', '-1'], ['--csv', '2.5'], ['--csv', '8', '9']]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /0\.\.9/);
  }
});

test('between replay steps lists only new moves with their original numbers', () => {
  const cli = fileURLToPath(new URL('../replay-sample.mjs', import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [cli, '--between', ...args], { encoding: 'utf8' });
  for (const [from, to, lines] of [['7', '9', ['move 8: white G9', 'move 9: black H8']],
    ['0', '1', ['move 1: black D8']], ['9', '9', ['No new moves.']]]) {
    const result = run(from, to);
    assert.equal(result.status, 0);
    assert.deepEqual(result.stdout.trim().split(/\r?\n/), lines);
  }
  for (const args of [['9','8'], ['0','10'], ['1.5','4'], ['1'], ['0','1','2']]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /--between/);
  }
});

test('coordinate lookup distinguishes recorded moves, empty intersections and invalid input', () => {
  const cli = fileURLToPath(new URL('../replay-sample.mjs', import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [cli, '--at', ...args], { encoding: 'utf8' });
  for (const [position, expected] of [['h8', 'H8: move 9, black'], ['G9', 'G9: move 8, white'],
    ['A1', 'A1: empty'], ['O15', 'O15: empty']]) {
    const result = run(position);
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trimEnd(), expected);
  }
  for (const [pos, step, expected] of [['D8', '0', 'empty'], ['D8', '8', 'move 1, black'],
    ['G9', '7', 'empty'], ['G9', '8', 'move 8, white'], ['H8', '8', 'empty'], ['H8', '9', 'move 9, black']]) {
    const result = run(pos, step);
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trimEnd(), `${pos}: ${expected}`);
  }
  for (const args of [[], ['H0'], ['A16'], ['P1'], ['H08'], ['A1', 'B2'], ['H8', '10'], ['H8', '-1'], ['H8', '1.5']]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /--at A1\.\.O15/);
  }
});

function playing() {
  const store = new DemoStore({ random: () => 0 });
  const code = store.createRoom();
  store.ready(code);
  store.switchPlayer('chen'); store.joinRoom(code); store.ready(code);
  return { store, code, room: store.room(code) };
}

test('CSV preserves both colors, edge positions and move order without player fields', () => {
  const moves = [
    { row: 14, col: 14, stone: 1, playerId: 'black-id' },
    { row: 0, col: 0, stone: 2, playerId: 'white-id' },
  ];
  assert.equal(replayCsv(moves), 'move,stone,position\r\n1,black,O15\r\n2,white,A1\r\n');
  assert.equal(replayCsv([]), 'move,stone,position\r\n');
  assert.throws(() => replayCsv([moves[0], { ...moves[0], stone: 2 }]), /非法落子/);
});

test('both colors can finish a replay, but a move after five cannot be replayed or exported', () => {
  for (const winner of [1, 2]) {
    const moves = Array.from({ length: winner === 1 ? 9 : 10 }, (_, i) => {
      const stone = i % 2 + 1, n = Math.floor(i / 2);
      return { stone, row: stone === winner ? 0 : 2, col: stone === winner ? n : n * 2 };
    });
    const continued = [...moves, { row: 14, col: 14, stone: 3 - winner }];
    assert.equal(replayBoard(continued, moves.length)[0][4], winner);
    assert.doesNotThrow(() => replayCsv(moves));
    assert.throws(() => replayBoard(continued, continued.length), /五子连线后/);
    assert.throws(() => replayCsv(continued), /五子连线后/);
  }
});

test('a room keeps two distinct seats and remains usable after a rejected join', () => {
  const store = new DemoStore();
  const code = store.createRoom();
  assert.deepEqual(store.room(code).members, ['lin']);
  store.joinRoom(code);
  assert.equal(store.room(code).members.length, 1);
  store.switchPlayer('chen'); store.joinRoom(code);
  assert.equal(store.joinRoom(code), code);
  store.switchPlayer('lin');
  assert.equal(store.joinRoom(code), code);
  assert.deepEqual(store.room(code).members, ['lin', 'chen']);
  store.switchPlayer('qiao');
  const fullRoomSnapshot = structuredClone(store.room(code));
  assert.throws(() => store.joinRoom(code), /房间已满/);
  assert.deepEqual(store.room(code), fullRoomSnapshot);
  store.switchPlayer('lin'); store.ready(code);
  store.switchPlayer('chen'); store.ready(code);
  assert.equal(store.room(code).status, 'playing');
  assert.deepEqual(store.room(code).members, ['lin', 'chen']);
});

test('existing players can re-enter a full ongoing game without changing its state', () => {
  const { store, code, room } = playing();
  store.switchPlayer('lin'); store.play(code, 7, 7);
  const snapshot = structuredClone(room);
  for (const identifier of ['lin', 'chen']) {
    store.switchPlayer(identifier);
    assert.equal(store.joinRoom(code), code);
    assert.deepEqual(room, snapshot);
  }
});

test('unknown room, full room and normalized room codes behave differently', () => {
  const store = new DemoStore();
  assert.throws(() => store.joinRoom('NOPE'), /不存在/);
  assert.throws(() => store.joinRoom('FULL15'), /已满/);
  assert.equal(store.joinRoom(' pr2026 '), 'PR2026');
});

test('both distinct players must prepare before the game starts', () => {
  const store = new DemoStore({ random: () => 0 });
  const code = store.createRoom();
  store.ready(code); store.ready(code);
  assert.equal(store.room(code).status, 'waiting');
  store.switchPlayer('chen');
  assert.throws(() => store.ready(code), /先加入/);
  store.joinRoom(code); store.ready(code);
  assert.equal(store.room(code).status, 'playing');
  assert.equal(store.room(code).turn, 'lin');
});

test('first-game color assignment uses both random branches', () => {
  const store = new DemoStore({ random: () => 0.9 });
  const code = store.createRoom(); store.ready(code);
  store.switchPlayer('chen'); store.joinRoom(code); store.ready(code);
  assert.equal(store.room(code).black, 'chen');
  assert.equal(store.room(code).turn, 'chen');
});

test('invalid turns and duplicate positions do not change the game', () => {
  const { store, code, room } = playing();
  assert.throws(() => store.play(code, 7, 7), /还没轮到/);
  store.switchPlayer('lin'); store.play(code, 7, 7);
  assert.throws(() => store.play(code, 7, 8), /还没轮到/);
  store.switchPlayer('chen');
  assert.throws(() => store.play(code, 7, 7), /已经有棋子/);
  assert.equal(room.moves.length, 1);
  assert.equal(room.turn, 'chen');
});

test('out-of-bounds, fractional and invalid coordinates are rejected', () => {
  const { store, code, room } = playing(); store.switchPlayer('lin');
  for (const [row, col] of [[-1, 0], [15, 0], [0, 15], [1.5, 0], [NaN, 0]]) {
    assert.throws(() => store.play(code, row, col), /超出了/);
  }
  assert.equal(room.moves.length, 0);
});

for (const [name, dr, dc, r, c] of [
  ['horizontal edge', 0, 1, 0, 0], ['vertical edge', 1, 0, 0, 14],
  ['descending diagonal', 1, 1, 0, 0], ['ascending diagonal', 1, -1, 0, 14],
]) {
  test(`five stones win along ${name}, four stones do not`, () => {
    const board = emptyBoard();
    for (let i = 0; i < 4; i++) board[r + dr * i][c + dc * i] = 1;
    assert.equal(hasWon(board, r, c), false);
    board[r + dr * 4][c + dc * 4] = 1;
    assert.equal(hasWon(board, r + dr * 2, c + dc * 2), true);
  });
}

test('freestyle overlines win, disconnected stones and empty cells do not', () => {
  const board = emptyBoard();
  for (let col = 2; col < 8; col++) board[7][col] = 2;
  assert.equal(hasWon(board, 7, 4), true);
  board[7][4] = 0;
  assert.equal(hasWon(board, 7, 4), false);
  assert.equal(hasWon(board, 7, 2), false);
});

test('a final move in the middle joins both halves of an ascending diagonal and wins', () => {
  const { store, code, room } = playing();
  const blackMoves = [[5, 9], [6, 8], [8, 6], [9, 5]];
  for (let index = 0; index < blackMoves.length; index++) {
    store.switchPlayer('lin'); store.play(code, ...blackMoves[index]);
    store.switchPlayer('chen'); store.play(code, 0, 2 * index);
  }
  assert.equal(room.status, 'playing');
  assert.equal(room.board[7][7], 0);
  store.switchPlayer('lin'); store.play(code, 7, 7);
  assert.equal(room.status, 'finished');
  assert.equal(room.winner, 'lin');
  assert.equal(room.reason, 'five');
  assert.equal(store.history[0].moves.at(-1).row, 7);
  assert.equal(store.history[0].moves.at(-1).col, 7);
});

test('empty or opponent cells interrupt same-color totals in every line', () => {
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    for (const stone of [1, 2]) {
      for (const blocker of [0, 3 - stone]) {
        const board = emptyBoard();
        for (const offset of [-2, -1, 0, 2, 3]) {
          board[7 + dr * offset][7 + dc * offset] = stone;
        }
        board[7 + dr][7 + dc] = blocker;
        assert.equal(hasWon(board, 7, 7), false);
      }
    }
  }
});

test('a completed game produces one immutable replay and cannot receive more moves', () => {
  const { store, code, room } = playing();
  for (let index = 0; index < 9; index++) {
    store.switchPlayer(room.turn);
    store.play(code, index % 2 ? 8 : 7, 3 + Math.floor(index / 2));
  }
  assert.equal(room.status, 'finished'); assert.equal(room.winner, 'lin');
  assert.equal(store.history.length, 2);
  assert.throws(() => store.play(code, 0, 0), /已经结束/);
  store.finish(room, 'chen', 'five');
  assert.equal(store.history.length, 2);
  assert.equal(store.history[0].winner, 'lin');
  assert.deepEqual(replayBoard(store.history[0].moves, 9), room.board);
});

test('a valid full board without five in a row is a draw', () => {
  const { store, code, room } = playing();
  const black = [], white = [];
  for (let row = 0; row < SIZE; row++) for (let col = 0; col < SIZE; col++) {
    ((row + 2 * col) % 4 < 2 ? black : white).push([row, col]);
  }
  assert.equal(black.length, white.length + 1);
  for (let i = 0; i < SIZE * SIZE; i++) {
    store.switchPlayer(room.turn);
    const [row, col] = (i % 2 ? white : black)[Math.floor(i / 2)];
    store.play(code, row, col);
  }
  assert.equal(room.status, 'finished'); assert.equal(room.reason, 'draw');
  assert.equal(room.winner, null);
});

test('simulated disconnection freezes the view and reconnect restores the latest board', () => {
  const { store, code, room } = playing();
  store.switchPlayer('lin'); store.play(code, 7, 7); store.toggleConnection();
  assert.throws(() => store.play(code, 7, 8), /模拟断线/);
  store.switchPlayer('chen'); store.play(code, 8, 7);
  store.switchPlayer('lin');
  assert.equal(store.viewRoom(code).moves.length, 1);
  assert.equal(room.moves.length, 2);
  store.toggleConnection();
  assert.equal(store.viewRoom(code).moves.length, 2);
  assert.equal(store.viewRoom(code).board[8][7], 2);
});

test('spectators cannot resign, and resignation only settles once', () => {
  const { store, code, room } = playing();
  store.switchPlayer('qiao'); assert.throws(() => store.resign(code), /不是这局/);
  store.switchPlayer('lin'); store.resign(code);
  assert.equal(room.winner, 'chen'); assert.equal(room.reason, 'resign');
  assert.throws(() => store.resign(code), /没有进行中/);
  assert.equal(store.history.length, 2);
});

test('rematches exchange colors, clear readiness and preserve the previous replay', () => {
  const { store, code, room } = playing();
  store.switchPlayer('lin'); store.play(code, 7, 7); store.resign(code);
  const history = structuredClone(store.history[0]);
  store.rematch(code);
  assert.equal(room.status, 'waiting'); assert.equal(room.black, 'chen');
  assert.deepEqual(room.ready, []); assert.equal(room.moves.length, 0);
  store.ready(code); store.switchPlayer('chen'); store.ready(code);
  assert.equal(room.turn, 'chen'); assert.equal(room.round, 2);
  assert.deepEqual(store.history[0], history);
});

test('replay detects duplicate, out-of-bounds and wrong-color records', () => {
  const a = { row: 7, col: 7, stone: 1 }, b = { row: 8, col: 7, stone: 2 };
  assert.equal(replayBoard([a, b], 1)[8][7], 0);
  for (const moves of [[a, { ...a, stone: 2 }], [{ ...a, row: 15 }], [{ ...a, stone: 2 }]]) {
    assert.throws(() => replayBoard(moves, moves.length), /非法落子/);
  }
  assert.throws(() => replayBoard([a], 2), /步数/);
});

test('move claims distinguish a matching square, a wrong square and invalid input', () => {
  const cli = fileURLToPath(new URL('../replay-sample.mjs', import.meta.url));
  const check = (...args) => spawnSync(process.execPath, [cli, '--check', ...args], { encoding: 'utf8' });
  const match = check('7', 'g8');
  assert.equal(match.status, 0);
  assert.equal(match.stdout.trim(), 'M7: claimed G8, replay G8 (match)');
  const miss = check('7', 'H8');
  assert.equal(miss.status, 2);
  assert.equal(miss.stdout.trim(), 'M7: claimed H8, replay G8 (mismatch)');
  for (const args of [['0', 'D8'], ['10', 'H8'], ['7', 'P8'], ['7']]) {
    assert.equal(check(...args).status, 1);
  }
});

test('CSV validator replays the public export and rejects edits that break the rules', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const check = input => spawnSync(process.execPath, [cli], { input, encoding: 'utf8' });
  const moves = new DemoStore().history.find(game => game.sample).moves;
  const csv = replayCsv(moves);
  for (const step of [0, 2, moves.length]) {
    const result = check(replayCsv(moves.slice(0, step)));
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), `Valid replay (${step} moves)`);
  }
  assert.equal(check('\uFEFF' + csv.trimEnd().replaceAll('\r\n', '\n')).status, 0);
  for (const bad of [csv.replace('position', 'square'), csv.replace('2,white', '3,white'),
    csv.replace('2,white', '2,black'), csv.replace('D9', 'D8'), csv.replace('H8', 'H16'),
    csv + '10,white,A1\n']) {
    const result = check(bad);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.ok(result.stderr.trim());
  }
});

test('CSV diagnostics preserve the actual move number and distinguish malformed rows', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  for (const [row, message] of [
    ['3,white,B1', '第 2 条棋谱记录应编号为 2，实际为 3'],
    ['1,white,B1', '第 2 条棋谱记录应编号为 2，实际为 1'],
    ['02,white,B1', '第 2 条棋谱记录应编号为 2，实际为 02'],
    ['2,white', 'Invalid CSV record for move 2'],
  ]) {
    const input = `move,stone,position\n1,black,A1\n${row}\n`;
    const result = spawnSync(process.execPath, [cli], { input, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.equal(result.stderr.trim(), message);
    assert.equal(result.stdout, '');
  }
});

test('CSV error identifies the winning move and the first extra move for either side', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const sample = new DemoStore().history.find(game => game.sample).moves;
  const blackWin = replayCsv(sample);
  // Move black's fifth stone away so white can complete a row on the next turn.
  const whiteWin = blackWin.replace('9,black,H8', '9,black,A1') + '10,white,H9\n';
  for (const [game, extra, win] of [[blackWin, '10,white,H9', 9], [whiteWin, '11,black,B1', 10]]) {
    const run = input => spawnSync(process.execPath, [cli], { input, encoding: 'utf8' });
    assert.equal(run(game).status, 0);
    const rejected = run(game + extra + '\n');
    assert.equal(rejected.status, 1);
    assert.equal(rejected.stderr.trim(), `棋谱在五子连线后仍有落子：第 ${win} 手成五，第 ${win + 1} 手多余`);
  }
});

test('a replay prefix is valid until a later move revisits the occupied corner', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const check = input => spawnSync(process.execPath, [cli], { input, encoding: 'utf8' });
  const prefix = 'move,stone,position\n1,black,A1\n2,white,O15\n3,black,B1\n';
  assert.equal(check(prefix).status, 0);
  assert.equal(check(prefix + '4,white,O14\n').status, 0);
  const result = check(prefix + '4,white,O15\n');
  assert.equal(result.status, 1);
  assert.equal(result.stderr.trim(), '棋谱包含非法落子：第 4 手重复落在 O15，第 2 手已占用');
});

test('board preview shows the imported coordinates only after the entire replay is valid', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const preview = input => spawnSync(process.execPath, [cli, '--board'], { input, encoding: 'utf8' });
  const csv = 'move,stone,position\n1,black,B3\n2,white,O15\n';
  const result = preview(csv);
  assert.equal(result.status, 0, result.stderr);
  const [summary, legend, columns, ...rows] = result.stdout.trimEnd().split(/\r?\n/);
  assert.equal(summary, 'Valid replay (2 moves)');
  assert.equal(legend, 'X black, O white, . empty');
  assert.equal(columns.trim().split(' ').join(''), 'ABCDEFGHIJKLMNO');
  assert.equal(rows.length, 15);
  assert.equal(rows[2].trim().split(/\s+/)[2], 'X');
  assert.equal(rows[14].trim().split(/\s+/)[15], 'O');
  assert.equal(rows.join('').match(/\./g).length, 223);
  const invalid = preview(csv + '3,black,B3\n');
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, '');
  assert.match(invalid.stderr, /B3/);
});

test('numbered boards preserve move order and hide moves beyond the selected step', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const file = fileURLToPath(new URL('../examples/bridge.csv', import.meta.url));
  const render = (...args) => {
    const result = spawnSync(process.execPath, [cli, ...args, '--numbers', file], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trimEnd().split(/\r?\n/).slice(-15).map(row => row.trim().split(/\s+/).slice(1));
  };
  const full = render();
  assert.deepEqual(full[0].slice(0, 6), ['X1', 'X3', 'X11', 'X5', 'X7', 'X9']);
  assert.equal(full[2][8], 'O10');
  const before = render('--step', '10');
  assert.equal(before[0][2], '.');
  assert.equal(before[2][8], 'O10');
  assert.equal(before.flat().filter(cell => cell !== '.').length, 10);
  assert.deepEqual(render('--step', '0').flat(), Array(225).fill('.'));
});

test('SVG export of a historical step matches a truncated replay, including accessible text', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const run = (input, ...args) => spawnSync(process.execPath, [cli, ...args, '--svg'], { input, encoding: 'utf8' });
  const prefix = 'move,stone,position\n1,black,A1\n2,white,O15\n';
  const full = prefix + '3,black,H8\n';
  const view = run(full, '--step', '2');
  assert.equal(view.status, 0, view.stderr);
  assert.equal(view.stdout, run(prefix).stdout);
  assert.match(view.stdout, /^<svg [\s\S]*<\/svg>\s*$/);
  assert.match(view.stdout, /<desc id="desc">1 black A1; 2 white O15<\/desc>/);
  assert.doesNotMatch(view.stdout, /H8/);
  assert.match(view.stdout, /Move 2\s*\/\s*White O15/);
  assert.equal(view.stdout.match(/id="last-move"/g).length, 1);
  const empty = run(full, '--step', '0');
  assert.equal(empty.status, 0, empty.stderr);
  assert.match(empty.stdout, /No stones placed/);
  assert.doesNotMatch(empty.stdout, /A1|O15|H8|id="last-move"/);
  const invalid = run(prefix + '3,black,A1\n', '--step', '2');
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, '');
});

test('SVG highlights the whole six-stone line only after its gap is filled', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const file = fileURLToPath(new URL('../examples/bridge.csv', import.meta.url));
  const render = step => {
    const result = spawnSync(process.execPath, [cli, '--step', String(step), '--svg', file], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  assert.doesNotMatch(render(10), /winning-line|wins:|black C1/);
  const won = render(11);
  assert.match(won, /<desc id="desc">Black wins: 6 in a row from A1 to F1/);
  assert.match(won, /id="winning-line" x1="0" y1="0" x2="210" y2="0"/);
  assert.match(won, /id="last-move"/);
});

test('a shared winning square highlights both axes, including a shorter winning line', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const csv = readFileSync(new URL('../examples/cross-win.csv', import.meta.url), 'utf8');
  const run = (input, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { input, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  assert.doesNotMatch(run(csv, '--step', '16', '--svg'), /winning-line|wins:|black H8/);
  assert.match(run(csv, '--step', '16', '--wins'), /immediate wins: H8\s*$/);
  assert.match(run(csv, '--line'), /5 \(horizontal\): F8 G8 H8 I8 J8/);
  // 多放一颗 K8 后，横线变为六连，竖线仍应显示。
  const longer = csv.replace('17,black,H8', '17,black,K8\n18,white,A1\n19,black,H8');
  for (const [input, horizontal] of [[csv, '5 in a row from F8 to J8'], [longer, '6 in a row from F8 to K8']]) {
    const svg = run(input, '--svg');
    assert.equal(svg.match(/<line /g).length, 2);
    assert.equal(svg.match(/id="last-move"/g).length, 1);
    const description = svg.match(/<desc id="desc">(.*?)<\/desc>/)[1];
    assert.ok(description.includes(horizontal));
    assert.match(description, /5 in a row from H6 to H10/);
  }
});

test('SVG maps a white anti-diagonal win to its endpoints, not the final move', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const input = readFileSync(new URL('../examples/diagonal-gap.csv', import.meta.url), 'utf8');
  const result = spawnSync(process.execPath, [cli, '--svg'], { input, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /White wins: 5 in a row from J6 to F10/);
  assert.match(result.stdout, /id="winning-line" x1="378" y1="210" x2="210" y2="378"/);
});

test('three-digit move numbers stay under their column, and invalid replays produce no grid', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const generator = fileURLToPath(new URL('../examples/last-empty.mjs', import.meta.url));
  const csv = spawnSync(process.execPath, [generator, 'draw'], { encoding: 'utf8' });
  assert.equal(csv.status, 0, csv.stderr);
  const input = csv.stdout + '225,black,H8\n';
  const result = spawnSync(process.execPath, [cli, '--numbers'], { input, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const [columns, ...rows] = result.stdout.trimEnd().split(/\r?\n/).slice(-16);
  assert.ok(rows.every(row => row.length === columns.length));
  const end = columns.indexOf('H') + 1;
  assert.equal(rows[7].slice(end - 4, end), 'X225');
  const invalid = spawnSync(process.execPath, [cli, '--step', '1', '--numbers'], {
    input: 'move,stone,position\n1,black,A1\n2,white,A1\n', encoding: 'utf8',
  });
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, '');
  assert.match(invalid.stderr, /A1/);
});

test('validate an exported file by path, including spaces and missing files', t => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), 'playroom-csv-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'two moves.csv');
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
  assert.equal(run(file).status, 1);
  writeFileSync(file, 'move,stone,position\n1,black,A1\n2,white,B1\n');
  const good = run(file);
  assert.equal(good.status, 0, good.stderr);
  assert.equal(good.stdout.trim(), 'Valid replay (2 moves)');
  writeFileSync(file, 'move,stone,position\n1,black,A1\n2,white,A1\n');
  assert.match(run(file).stderr, /第 2 手重复落在 A1/);
  assert.match(run(file, file).stderr, /Usage:/);
});

test('export a playable CSV through the selected move without revealing the next move', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const file = fileURLToPath(new URL('../examples/bridge.csv', import.meta.url));
  const run = (args, input = '') => spawnSync(process.execPath, [cli, ...args], { input, encoding: 'utf8' });
  const prefix = run(['--step', '10', '--csv', file]);
  assert.equal(prefix.status, 0, prefix.stderr);
  const lines = readFileSync(file, 'utf8').trimEnd().split(/\r?\n/);
  assert.deepEqual(prefix.stdout.trimEnd().split(/\r?\n/), lines.slice(0, 11));
  const trial = run(['--try', 'C1'], prefix.stdout);
  assert.equal(trial.status, 0, trial.stderr);
  assert.match(trial.stdout, /Trial: black at C1 \| wins now/);
  const restored = run(['--compare', file], prefix.stdout + '11,black,C1\n');
  assert.equal(restored.status, 0, restored.stderr);
  assert.equal(restored.stdout.trim(), 'Same move sequence (11 moves)');
});

test('play replaces future moves and exports a continuation with alternating colors', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const file = fileURLToPath(new URL('../examples/bridge.csv', import.meta.url));
  const source = readFileSync(file, 'utf8');
  const branch = spawnSync(process.execPath, [cli, '--step', '10', '--play', 'g1,C1', file], { encoding: 'utf8' });
  assert.equal(branch.status, 0, branch.stderr);
  const firstTen = source.trimEnd().split(/\r?\n/).slice(0, 11);
  assert.deepEqual(branch.stdout.trimEnd().split(/\r?\n/), [...firstTen, '11,black,G1', '12,white,C1']);
  assert.equal(readFileSync(file, 'utf8'), source);
  const check = spawnSync(process.execPath, [cli, '--status'], { input: branch.stdout, encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);
  assert.match(check.stdout, /black to move .*213/);
  const append = spawnSync(process.execPath, [cli, '--play', 'O15'], {
    input: 'move,stone,position\n1,black,A1\n', encoding: 'utf8',
  });
  assert.equal(append.status, 0, append.stderr);
  assert.equal(append.stdout.trimEnd().split(/\r?\n/).at(-1), '2,white,O15');
});

test('play rejects the whole branch if any move is invalid or follows a win', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const input = readFileSync(new URL('../examples/bridge.csv', import.meta.url), 'utf8');
  for (const [args, error] of [
    [[], /--play/], [['G1,'], /--play/], [['G1,P1'], /--play/],
    [['G1,G1'], /第 12 手重复落在 G1/], [['A1'], /第 1 手已占用/],
    [['C1,G1'], /第 11 手成五，第 12 手多余/],
  ]) {
    const result = spawnSync(process.execPath, [cli, '--step', '10', '--play', ...args], { input, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, error);
  }
});

test('CSV export handles empty and complete positions and never emits a prefix of a broken game', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const run = (input, ...args) => spawnSync(process.execPath, [cli, ...args, '--csv'], { input, encoding: 'utf8' });
  const csv = '\uFEFFmove,stone,position\n1,black,A1\n2,white,O15\n';
  const empty = run(csv, '--step', '0');
  assert.equal(empty.status, 0, empty.stderr);
  assert.equal(empty.stdout, 'move,stone,position\r\n');
  const full = run(csv);
  assert.equal(full.status, 0, full.stderr);
  assert.equal(full.stdout, 'move,stone,position\r\n1,black,A1\r\n2,white,O15\r\n');
  const invalid = run(csv + '3,black,A1\n', '--step', '1');
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, '');
  assert.match(invalid.stderr, /第 3 手重复落在 A1/);
});

test('comparison finds the first changed or missing move and ignores CSV line endings', t => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), 'playroom-compare-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const first = join(dir, 'first game.csv');
  const second = join(dir, 'second game.csv');
  const common = 'move,stone,position\n1,black,A1\n2,white,B2\n';
  const full = common + '3,black,C1\n4,white,D2\n5,black,E1\n';
  writeFileSync(first, full);
  writeFileSync(second, '\uFEFF' + full.replaceAll('\n', '\r\n'));
  const compare = (paths, input = '') => spawnSync(process.execPath, [cli, '--compare', ...paths], { input, encoding: 'utf8' });
  const same = compare([first, second]);
  assert.equal(same.status, 0, same.stderr);
  assert.equal(same.stdout.trim(), 'Same move sequence (5 moves)');
  // 交换黑方的第三、五手，最终棋盘相同，但第三手已经分叉。
  const swapped = compare([first], common + '3,black,E1\n4,white,D2\n5,black,C1\n');
  assert.equal(swapped.status, 2);
  assert.equal(swapped.stdout.trim(), 'First difference at move 3: black C1 vs black E1');
  writeFileSync(second, common);
  for (const [paths, expected] of [
    [[first, second], 'black C1 vs end of replay'],
    [[second, first], 'end of replay vs black C1'],
  ]) {
    const result = compare(paths);
    assert.equal(result.status, 2);
    assert.equal(result.stdout.trim(), 'First difference at move 3: ' + expected);
  }
});

test('an illegal move after a divergence invalidates the comparison', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const file = fileURLToPath(new URL('../examples/bridge.csv', import.meta.url));
  const input = 'move,stone,position\n1,black,O15\n2,white,O15\n';
  const result = spawnSync(process.execPath, [cli, '--compare', file], { input, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Second replay: .*第 2 手重复落在 O15/);
});

test('turn errors identify the move, square and both colors', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  for (const [rows, detail] of [
    ['1,white,O15', '第 1 手 O15 应为黑棋，记录为白棋'],
    ['1,black,A1\n2,black,B1', '第 2 手 B1 应为白棋，记录为黑棋'],
  ]) {
    const input = `move,stone,position\n${rows}\n`;
    const result = spawnSync(process.execPath, [cli], { input, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.equal(result.stderr.trim(), `棋谱包含非法落子：${detail}`);
  }
});

test('five report identifies the decisive move only after validating the whole CSV', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const run = input => spawnSync(process.execPath, [cli, '--five'], { input, encoding: 'utf8' });
  const sample = new DemoStore().history.find(game => game.sample).moves;
  const black = replayCsv(sample);
  const white = black.replace('9,black,H8', '9,black,A1') + '10,white,H9\n';
  for (const [csv, expected] of [
    [replayCsv([]), 'No five in the recorded moves.'],
    [replayCsv(sample.slice(0, 8)), 'No five in the recorded moves.'],
    [black, 'black wins: 5 in a row (horizontal), move 9 at H8'],
    [white, 'white wins: 5 in a row (horizontal), move 10 at H9'],
  ]) {
    const result = run(csv);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trimEnd().split(/\r?\n/).at(-1), expected);
  }
  const invalid = run(white + '11,black,B2\n');
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, '');
  const overline = readFileSync(new URL('../examples/bridge.csv', import.meta.url), 'utf8');
  const longWin = run(overline);
  assert.equal(longWin.status, 0, longWin.stderr);
  assert.equal(longWin.stdout.trimEnd().split(/\r?\n/).at(-1), 'black wins: 6 in a row (horizontal), move 11 at C1');
});

test('CSV lookup distinguishes identical boards with different move order and respects the selected step', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const original = 'move,stone,position\n1,black,A1\n2,white,O15\n3,black,B1\n';
  const swapped = 'move,stone,position\n1,black,B1\n2,white,O15\n3,black,A1\n';
  const report = (input, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { input, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trimEnd().split(/\r?\n/);
  };
  assert.deepEqual(report(original, '--board'), report(swapped, '--board'));
  assert.equal(report(original, '--at', 'a1').at(-1), 'A1: move 1, black');
  assert.equal(report(swapped, '--at', 'A1').at(-1), 'A1: move 3, black');
  assert.equal(report(swapped, '--step', '2', '--at', 'A1').at(-1), 'A1: empty');
  assert.equal(report(swapped, '--step', '2', '--at', 'o15').at(-1), 'O15: move 2, white');
  assert.equal(report(original, '--step', '0', '--at', 'A1').at(-1), 'A1: empty');
});

test('CSV lookup rejects invalid coordinates and corrupt later moves before returning a result', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const csv = 'move,stone,position\n1,black,A1\n';
  for (const [args, input, error] of [
    [[], csv, /--at A1\.\.O15/],
    [['P1'], csv, /Usage/],
    [['A01'], csv, /Usage/],
    [['A1'], csv + '2,white,A1\n', /第 2 手重复落在 A1/],
  ]) {
    const result = spawnSync(process.execPath, [cli, '--step', '1', '--at', ...args], { input, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, error);
  }
});

test('step replays only the requested moves for status, lines and trial moves', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const file = fileURLToPath(new URL('../examples/bridge.csv', import.meta.url));
  for (const [step, flags, expected] of [
    [0, [], 'Ongoing: black to move | empty squares: 225'],
    [0, ['--line'], 'No moves recorded.'],
    [9, ['--status'], 'Ongoing: white to move | empty squares: 216'],
    [9, ['--line'], 'Move 9 at F1: 3 (horizontal): D1 E1 F1'],
    [10, ['--wins'], 'black to move | immediate wins: C1'],
    [10, ['--try', 'C1'], 'Trial: black at C1 | wins now'],
    [11, [], 'black wins: 6 in a row (horizontal), move 11 at C1'],
  ]) {
    const args = [cli, '--step', String(step), ...flags, file];
    const result = spawnSync(process.execPath, args, { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trimEnd().split(/\r?\n/), [
      'Valid replay (11 moves)', `Position after ${step} of 11 moves`, expected,
    ]);
  }
});

test('a different legal continuation changes the result without changing earlier advice', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const original = readFileSync(new URL('../examples/bridge.csv', import.meta.url), 'utf8');
  const alternative = original.replace('11,black,C1', '11,black,G1');
  const report = (input, ...args) => {
    const result = spawnSync(process.execPath, [cli, ...args], { input, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  assert.match(report(original, '--status'), /black wins/);
  assert.match(report(alternative, '--status'), /white to move/);
  for (const mode of ['--board', '--wins']) {
    assert.equal(report(original, '--step', '10', mode), report(alternative, '--step', '10', mode));
  }
});

test('step rejects invalid indices and checks later moves before printing a historical board', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const csv = 'move,stone,position\n1,black,A1\n2,white,O15\n';
  for (const [args, input, error] of [
    [[], csv, /--step/],
    [['-1'], csv, /--step/],
    [['1.5'], csv, /--step/],
    [['3'], csv, /0\.\.2/],
    [['1', '--board'], csv + '3,black,A1\n', /第 3 手重复落在 A1/],
  ]) {
    const result = spawnSync(process.execPath, [cli, '--step', ...args], { input, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, error);
  }
});

test('status reports whose turn it is or the winner only after validating the whole replay', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const run = input => spawnSync(process.execPath, [cli, '--status'], { input, encoding: 'utf8' });
  const sample = new DemoStore().history.find(game => game.sample).moves;
  const whiteWin = replayCsv(sample).replace('9,black,H8', '9,black,A1') + '10,white,H9\n';
  for (const [csv, expected] of [
    [replayCsv([]), 'Ongoing: black to move | empty squares: 225'],
    [replayCsv(sample.slice(0, 1)), 'Ongoing: white to move | empty squares: 224'],
    [replayCsv(sample.slice(0, 8)), 'Ongoing: black to move | empty squares: 217'],
    [whiteWin, 'white wins: 5 in a row (horizontal), move 10 at H9'],
  ]) {
    const result = run(csv);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trimEnd().split(/\r?\n/).at(-1), expected);
  }
  const invalid = run(whiteWin + '11,black,B2\n');
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, '');
});

test('immediate wins respect turn, blockers, gaps and the end of play', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const run = input => spawnSync(process.execPath, [cli, '--wins'], { input, encoding: 'utf8' });
  const sample = new DemoStore().history.find(game => game.sample).moves;
  const eight = replayCsv(sample.slice(0, 8));
  const bridge = readFileSync(new URL('../examples/bridge.csv', import.meta.url), 'utf8');
  for (const [csv, expected] of [
    [replayCsv([]), 'black to move | immediate wins: none'],
    [replayCsv(sample.slice(0, 7)), 'white to move | immediate wins: none'],
    [eight, 'black to move | immediate wins: C8 H8'],
    [eight.replace('8,white,G9', '8,white,C8'), 'black to move | immediate wins: H8'],
    [eight + '9,black,A1\n', 'white to move | immediate wins: C9 H9'],
    [bridge.split('11,black,C1')[0], 'black to move | immediate wins: C1'],
    [replayCsv(sample), 'Game over. No next move.'],
  ]) {
    const result = run(csv);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trimEnd().split(/\r?\n/).at(-1), expected);
  }
  const invalid = run(eight + '9,black,D8\n');
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, '');
  assert.match(invalid.stderr, /D8/);
});

test('defense separates a forced block, two threats and a win on the shared square', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const run = input => spawnSync(process.execPath, [cli, '--defense'], { input, encoding: 'utf8' });
  const sample = new DemoStore().history.find(game => game.sample).moves;
  const seven = replayCsv(sample.slice(0, 7));
  // 黑棋在第一行、白棋在 E 列都只差 E1。白棋抢占这里就能直接取胜。
  const shared = ['A1', 'E2', 'B1', 'E3', 'C1', 'E4', 'D1', 'E5', 'E6']
    .map((square, i) => `${i + 1},${i % 2 ? 'white' : 'black'},${square}\n`).join('');
  for (const [input, expected] of [
    [replayCsv([]), 'black to move | immediate wins: none | opponent wins: none | blocking move: none'],
    [seven, 'white to move | immediate wins: none | opponent wins: C8 H8 | blocking move: none'],
    [seven.replace('2,white,D9', '2,white,C8'),
      'white to move | immediate wins: none | opponent wins: H8 | blocking move: H8'],
    [replayCsv(sample.slice(0, 8)), 'black to move | immediate wins: C8 H8 | opponent wins: C9 H9 | blocking move: none'],
    [replayCsv([]) + shared, 'white to move | immediate wins: E1 | opponent wins: E1 | blocking move: none'],
    [replayCsv(sample), 'Game over. No next move.'],
  ]) {
    const result = run(input);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trimEnd().split(/\r?\n/).at(-1), expected);
  }
  const invalid = run(seven + '8,white,G8\n');
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, '');
  assert.match(invalid.stderr, /G8/);
});

test('trial moves distinguish a win from leaving the opponent one or two winning replies', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const sample = new DemoStore().history.find(game => game.sample).moves;
  const seven = replayCsv(sample.slice(0, 7));
  const eight = replayCsv(sample.slice(0, 8));
  for (const [input, square, expected] of [
    [seven, 'c8', 'white at C8 | opponent winning replies: H8'],
    [seven, 'H8', 'white at H8 | opponent winning replies: C8'],
    [seven, 'G9', 'white at G9 | opponent winning replies: C8 H8'],
    [seven.replace('2,white,D9', '2,white,C8'), 'H8', 'white at H8 | opponent winning replies: none'],
    [eight, 'C8', 'black at C8 | wins now'],
    [eight, 'C9', 'black at C9 | opponent winning replies: H9'],
  ]) {
    const result = spawnSync(process.execPath, [cli, '--try', square], { input, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trimEnd().split(/\r?\n/).at(-1), 'Trial: ' + expected);
  }
});

test('the same last empty square can draw or win, with victory taking precedence', () => {
  const generator = fileURLToPath(new URL('../examples/last-empty.mjs', import.meta.url));
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  for (const [scenario, outcome, report] of [
    ['draw', 'draw', 'No five in the recorded moves.'],
    ['win', 'wins now', 'black wins: 5 in a row (horizontal), move 225 at H8'],
  ]) {
    const csv = spawnSync(process.execPath, [generator, scenario], { encoding: 'utf8' });
    assert.equal(csv.status, 0, csv.stderr);
    const before = spawnSync(process.execPath, [cli, '--status'], { input: csv.stdout, encoding: 'utf8' });
    assert.equal(before.status, 0, before.stderr);
    assert.equal(before.stdout.trimEnd().split(/\r?\n/).at(-1), 'Ongoing: black to move | empty squares: 1');
    const trial = spawnSync(process.execPath, [cli, '--try', 'H8'], { input: csv.stdout, encoding: 'utf8' });
    assert.equal(trial.status, 0, trial.stderr);
    assert.deepEqual(trial.stdout.trimEnd().split(/\r?\n/), [
      'Valid replay (224 moves)', 'Trial: black at H8 | ' + outcome,
    ]);
    // 再用真实第 225 手验证预测，防止把最后一格成五误报为平局。
    const input = csv.stdout + '225,black,H8\n';
    const after = spawnSync(process.execPath, [cli, '--status'], { input, encoding: 'utf8' });
    assert.equal(after.status, 0, after.stderr);
    assert.equal(after.stdout.trimEnd().split(/\r?\n/).at(-1), scenario === 'draw' ? 'Draw: board full.' : report);
    const final = spawnSync(process.execPath, [cli, '--five'], { input, encoding: 'utf8' });
    assert.equal(final.status, 0, final.stderr);
    assert.equal(final.stdout.trimEnd().split(/\r?\n/).at(-1), report);
    const extra = spawnSync(process.execPath, [cli, '--try', 'A1'], { input, encoding: 'utf8' });
    assert.equal(extra.status, 1);
    assert.match(extra.stderr, /Game over/);
  }
});

test('trial moves reject malformed, occupied and post-game moves without printing a prediction', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const sample = new DemoStore().history.find(game => game.sample).moves;
  const seven = replayCsv(sample.slice(0, 7));
  for (const [input, args, error] of [
    [seven, [], /Usage/],
    [seven, ['P9'], /Usage/],
    [seven, ['A16'], /Usage/],
    [seven, ['D8'], /D8 is occupied/],
    [seven + '8,white,D8\n', ['O15'], /D8/],
    [replayCsv(sample), ['O15'], /Game over/],
  ]) {
    const result = spawnSync(process.execPath, [cli, '--try', ...args], { input, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, error);
  }
});

test('line report lists only connected stones through the last move, in board order', () => {
  const cli = fileURLToPath(new URL('../validate-replay.mjs', import.meta.url));
  const run = input => spawnSync(process.execPath, [cli, '--line'], { input, encoding: 'utf8' });
  const bridge = readFileSync(new URL('../examples/bridge.csv', import.meta.url), 'utf8');
  for (const [input, expected] of [
    [bridge, 'Move 11 at C1: 6 (horizontal): A1 B1 C1 D1 E1 F1'],
    [bridge.replace('11,black,C1', '11,black,G1'), 'Move 11 at G1: 4 (horizontal): D1 E1 F1 G1'],
    ['move,stone,position\n1,black,M3\n2,white,A1\n3,black,O1\n4,white,A2\n5,black,N2\n',
      'Move 5 at N2: 3 (anti-diagonal): O1 N2 M3'],
    [replayCsv([]), 'No moves recorded.'],
  ]) {
    const result = run(input);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trimEnd().split(/\r?\n/).at(-1), expected);
  }
  const invalid = run(bridge.replace('11,black,C1', '11,black,A1'));
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, '');
  assert.match(invalid.stderr, /A1/);
});
