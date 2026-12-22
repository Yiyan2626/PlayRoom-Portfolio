import { replayBoard } from './model.mjs';

export const notation = ({ row, col }) => `${String.fromCharCode(65 + col)}${row + 1}`;

// 只查已重放的记录。棋盘能给出颜色，原始手数要从落子顺序里找。
export function describeSquare(moves, step, square) {
  const position = square.toUpperCase();
  for (let i = 0; i < step; i++) {
    if (notation(moves[i]) === position) {
      return `${position}: move ${i + 1}, ${moves[i].stone === 1 ? 'black' : 'white'}`;
    }
  }
  return `${position}: empty`;
}

export function replayCsv(moves) {
  replayBoard(moves, moves.length);
  return ['move,stone,position', ...moves.map((move, index) =>
    `${index + 1},${move.stone === 1 ? 'black' : 'white'},${notation(move)}`)].join('\r\n') + '\r\n';
}
