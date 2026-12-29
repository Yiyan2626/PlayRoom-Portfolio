import { SIZE } from './model.mjs';

function formatGrid(cells, width) {
  const align = value => value.padStart(width);
  const columns = cells[0].map((_, col) => align(String.fromCharCode(65 + col)));
  const rows = cells.map((row, index) => {
    const number = String(index + 1).padStart(2);
    return `${number} ${row.map(align).join(' ')}`;
  });
  return ['   ' + columns.join(' '), ...rows].join('\n');
}

export function formatBoard(board) {
  return formatGrid(board.map(row => row.map(stone => '.XO'[stone])), 1);
}

// 传入已校验的落子记录。只给选中手数以内的棋子编号，列宽包含颜色标记。
export function formatNumberedBoard(moves, count) {
  const cells = Array.from({ length: SIZE }, () => Array(SIZE).fill('.'));
  for (let i = 0; i < count; i++) {
    const { row, col, stone } = moves[i];
    cells[row][col] = `${stone === 1 ? 'X' : 'O'}${i + 1}`;
  }
  return formatGrid(cells, 1 + String(count).length);
}
