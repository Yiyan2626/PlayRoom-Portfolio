import { readFileSync } from 'node:fs';
import { replayBoard } from './model.mjs';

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
  replayBoard(moves, moves.length);
  return moves.length;
}

try {
  const args = process.argv.slice(2);
  if (args.length > 1) throw new Error('Usage: node demo/validate-replay.mjs [file.csv]');
  const count = validate(readFileSync(args[0] ?? 0, 'utf8'));
  console.log(`Valid replay (${count} moves)`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
