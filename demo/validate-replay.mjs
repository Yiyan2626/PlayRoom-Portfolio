import { readFileSync } from 'node:fs';
import { formatBoard } from './board-text.mjs';
import { notation } from './replay-export.mjs';
import { replayBoard, winningRun } from './model.mjs';

// The public exporter writes three unquoted fields and one move per line.
function validate(text) {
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
  return { board: replayBoard(moves, moves.length), count: moves.length, last: moves.at(-1) };
}

try {
  const args = process.argv.slice(2);
  const mode = ['--board', '--five', '--line'].includes(args[0]) ? args.shift() : null;
  if (args.length > 1) throw new Error('Usage: node demo/validate-replay.mjs [--board | --five | --line] [file.csv]');
  const { count, board, last } = validate(readFileSync(args[0] ?? 0, 'utf8'));
  console.log(`Valid replay (${count} moves)`);
  if (mode === '--five' || mode === '--line') {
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
    } else {
      console.log('No five in the recorded moves.');
    }
  }
  if (mode === '--board') {
    console.log('X black, O white, . empty');
    console.log(formatBoard(board));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
