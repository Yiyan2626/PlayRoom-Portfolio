export function formatBoard(board) {
  const columns = board[0].map((_, col) => String.fromCharCode(65 + col));
  const rows = board.map((row, index) => {
    const number = String(index + 1).padStart(2);
    return `${number} ${row.map(stone => '.XO'[stone]).join(' ')}`;
  });
  return ['   ' + columns.join(' '), ...rows].join('\n');
}
