import { readFileSync } from 'node:fs';
import { formatBoard, formatNumberedBoard } from './board-text.mjs';
import { boardSvg } from './board-svg.mjs';
import { describeSquare, notation, replayCsv } from './replay-export.mjs';
import { SIZE, hasWon, replayBoard, winningRun } from './model.mjs';

// The public exporter writes three unquoted fields and one move per line.
function validate(text, step) {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r?\n$/, '').split(/\r?\n/);
  if (lines.shift() !== 'move,stone,position') throw new Error('Expected header move,stone,position');
  const moves = lines.map((line, index) => {
    const fields = /^(\d+),(black|white),([A-O])([1-9]|1[0-5])$/.exec(line);
    if (!fields) throw new Error(`Invalid CSV record for move ${index + 1}`);
    if (fields[1] !== String(index + 1)) {
      throw new Error(`第 ${index + 1} 条棋谱记录应编号为 ${index + 1}，实际为 ${fields[1]}`);
    }
    return { stone: fields[2] === 'black' ? 1 : 2, col: fields[3].charCodeAt(0) - 65, row: Number(fields[4]) - 1 };
  });
  // 先核对整份棋谱，避免查早期局面时漏掉后面的非法落子。
  const total = moves.length;
  const finalBoard = replayBoard(moves, total);
  const count = step ?? total;
  if (count > total) throw new Error(`Step must be in 0..${total}.`);
  const board = count === total ? finalBoard : replayBoard(moves, count);
  return { board, count, total, moves, last: moves[count - 1] };
}

function winningSquares(board, stone) {
  const trial = board.map(row => row.slice());
  const wins = [];
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      if (trial[row][col]) continue;
      trial[row][col] = stone;
      if (hasWon(trial, row, col)) wins.push(notation({ row, col }));
      trial[row][col] = 0;
    }
  }
  return wins;
}

function nextMoveReport(board, count, last, mode, square) {
  if (count === SIZE * SIZE || (last && hasWon(board, last.row, last.col))) {
    if (mode === '--try') throw new Error('Game over. No next move.');
    return 'Game over. No next move.';
  }
  const stone = count % 2 === 0 ? 1 : 2;
  const color = stone === 1 ? 'black' : 'white';
  const opponent = stone === 1 ? 2 : 1;
  if (mode === '--try') {
    const row = Number(square.slice(1)) - 1;
    const col = square.charCodeAt(0) - 65;
    if (board[row][col]) throw new Error(`${square} is occupied.`);
    // 只在副本上试走。连五或最后一个空位填满后，对方没有下一手。
    const trial = board.map(line => line.slice());
    trial[row][col] = stone;
    const move = `Trial: ${color} at ${square}`;
    if (hasWon(trial, row, col)) return `${move} | wins now`;
    if (count + 1 === SIZE * SIZE) return `${move} | draw`;
    const replies = winningSquares(trial, opponent);
    return `${move} | opponent winning replies: ${replies.join(' ') || 'none'}`;
  }
  const wins = winningSquares(board, stone);
  const own = `${color} to move | immediate wins: ${wins.join(' ') || 'none'}`;
  if (mode === '--wins') return own;

  const threats = winningSquares(board, opponent);
  // 一颗棋只能占住一个空点。该点若能直接取胜，按 Java 复盘规则只列为胜点。
  const block = threats.length === 1 && !wins.includes(threats[0]) ? threats[0] : 'none';
  return `${own} | opponent wins: ${threats.join(' ') || 'none'} | blocking move: ${block}`;
}

function compareReplays(args) {
  if (args.length < 1 || args.length > 2 || args.some(arg => arg.startsWith('--'))) {
    throw new Error('Usage: node demo/validate-replay.mjs --compare first.csv [second.csv]');
  }
  function readMoves(path, label) {
    try {
      return validate(readFileSync(path, 'utf8')).moves;
    } catch (error) {
      throw new Error(`${label} replay: ${error.message}`);
    }
  }
  // 两份记录都通过完整校验后再比较，不能让前面的差异掩盖后面的非法落子。
  const first = readMoves(args[0], 'First');
  const second = readMoves(args[1] ?? 0, 'Second');
  const describe = move => move ? `${move.stone === 1 ? 'black' : 'white'} ${notation(move)}` : 'end of replay';
  for (let i = 0; i < Math.max(first.length, second.length); i++) {
    const a = first[i], b = second[i];
    if (!a || !b || a.stone !== b.stone || a.row !== b.row || a.col !== b.col) {
      console.log(`First difference at move ${i + 1}: ${describe(a)} vs ${describe(b)}`);
      process.exitCode = 2;
      return;
    }
  }
  console.log(`Same move sequence (${first.length} moves)`);
}

function writeContinuation(moves, count, squares) {
  // 后续落子从所选局面重新开始，不能把原棋谱的下一手一起带进来。
  const branch = moves.slice(0, count);
  for (const square of squares) {
    branch.push({
      row: Number(square.slice(1)) - 1,
      col: square.charCodeAt(0) - 65,
      stone: branch.length % 2 === 0 ? 1 : 2,
    });
  }
  // replayCsv 在返回文本前重放整条分支，非法续走不会留下半份输出。
  process.stdout.write(replayCsv(branch));
}

function reportReplay(args) {
  let step;
  if (args[0] === '--step') {
    args.shift();
    const value = args.shift();
    if (!/^(0|[1-9]\d*)$/.test(value)) throw new Error('Expected --step followed by a non-negative integer.');
    step = Number(value);
  }
  const modes = ['--board', '--numbers', '--svg', '--five', '--status', '--line', '--wins', '--defense', '--csv'];
  const validSquare = value => /^[A-O](?:[1-9]|1[0-5])$/.test(value);
  const squareMode = args[0] === '--try' || args[0] === '--at';
  const hasMode = squareMode || args[0] === '--play' || modes.includes(args[0]);
  const mode = hasMode ? args.shift() : (step === undefined ? null : '--status');
  const square = squareMode ? args.shift()?.toUpperCase() : null;
  const continuation = mode === '--play' ? (args.shift() ?? '').toUpperCase().split(',') : [];
  if (continuation.some(value => !validSquare(value))) {
    throw new Error('Expected --play followed by comma-separated squares, e.g. --play G1,C1');
  }
  if (args.length > 1 || args[0] === '--step' || (squareMode && !validSquare(square))) {
    throw new Error(`Usage: node demo/validate-replay.mjs [--step N] [${modes.join(' | ')} | --play A1,B2,... | --try A1..O15 | --at A1..O15] [file.csv]\n       node demo/validate-replay.mjs --compare first.csv [second.csv]`);
  }
  const { count, total, board, moves, last } = validate(readFileSync(args[0] ?? 0, 'utf8'), step);
  if (mode === '--svg') {
    process.stdout.write(boardSvg(moves.slice(0, count), board));
    return;
  }
  if (mode === '--csv' || mode === '--play') return writeContinuation(moves, count, continuation);
  const report = ['--wins', '--defense', '--try'].includes(mode)
    ? nextMoveReport(board, count, last, mode, square) : null;
  console.log(`Valid replay (${total} moves)`);
  if (step !== undefined) console.log(`Position after ${count} of ${total} moves`);
  if (mode === '--at') console.log(describeSquare(moves, count, square));
  if (report) console.log(report);
  if (mode === '--five' || mode === '--line' || mode === '--status') {
    const run = last && winningRun(board, last.row, last.col);
    if (mode === '--line' && !run) {
      console.log('No moves recorded.');
    } else if (mode === '--line') {
      const { count: length, direction, before, dr, dc } = run;
      const squares = Array.from({ length }, (_, i) => notation({
        row: last.row + (i - before) * dr,
        col: last.col + (i - before) * dc,
      }));
      console.log(`Move ${count} at ${notation(last)}: ${length} (${direction}): ${squares.join(' ')}`);
    } else if (run && run.count >= 5) {
      const color = last.stone === 1 ? 'black' : 'white';
      console.log(`${color} wins: ${run.count} in a row (${run.direction}), move ${count} at ${notation(last)}`);
    } else if (mode === '--status') {
      // 棋谱已逐手校验。最后一手未成五，才能按剩余空位判断是否和棋。
      const empty = SIZE * SIZE - count;
      console.log(empty === 0 ? 'Draw: board full.' :
        `Ongoing: ${count % 2 === 0 ? 'black' : 'white'} to move | empty squares: ${empty}`);
    } else {
      console.log('No five in the recorded moves.');
    }
  }
  if (mode === '--board') {
    console.log('X black, O white, . empty');
    console.log(formatBoard(board));
  } else if (mode === '--numbers') {
    console.log('X black, O white, number = move, . empty');
    console.log(formatNumberedBoard(moves, count));
  }
}

try {
  const args = process.argv.slice(2);
  if (args[0] === '--compare') compareReplays(args.slice(1));
  else reportReplay(args);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
