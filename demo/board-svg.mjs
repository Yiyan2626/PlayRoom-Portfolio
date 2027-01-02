import { SIZE, runsThrough } from './model.mjs';
import { notation } from './replay-export.mjs';

// 只接收已经校验、截到当前手数的记录。图内文字不包含路径或后续棋步。
export function boardSvg(moves, board) {
  const pitch = 42;
  const span = pitch * (SIZE - 1);
  const last = moves.at(-1);
  const runs = last ? runsThrough(board, last.row, last.col) : [];
  const lines = [], results = [];
  for (const run of runs) {
    if (run.count < 5) continue;
    // 最后一手可能填在连线中间。先退到起点，再跨过 count - 1 段找到终点。
    const { dr, dc, before, count } = run;
    const start = { row: last.row - before * dr, col: last.col - before * dc };
    const end = { row: start.row + (count - 1) * dr, col: start.col + (count - 1) * dc };
    const id = lines.length ? `winning-line-${run.direction}` : 'winning-line';
    lines.push(`<line id="${id}" x1="${start.col * pitch}" y1="${start.row * pitch}" x2="${end.col * pitch}" y2="${end.row * pitch}" stroke="#139276" stroke-width="40" stroke-linecap="round"/>`);
    results.push(`${last.stone === 1 ? 'Black' : 'White'} wins: ${count} in a row from ${notation(start)} to ${notation(end)}`);
  }
  const height = 774 + Math.max(0, results.length - 1) * 26;
  const caption = last ? `Move ${moves.length}  /  ${last.stone === 1 ? 'Black' : 'White'} ${notation(last)}` : 'Empty board';
  const sequence = moves.map((move, i) => `${i + 1} ${move.stone === 1 ? 'black' : 'white'} ${notation(move)}`);
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="${height}" viewBox="0 0 720 ${height}" role="img" aria-labelledby="title desc" font-family="Arial, sans-serif">`,
    `<title id="title">PlayRoom Gomoku - ${caption}</title>`,
    `<desc id="desc">${[...results, sequence.join('; ') || 'No stones placed.'].join('. ')}</desc>`,
    `<rect width="720" height="${height}" rx="20" fill="#fbf2dd"/>`,
    '<path d="M0 20Q0 0 20 0H700Q720 0 720 20V64H0Z" fill="#123e40"/>',
    '<text x="32" y="40" font-size="21" font-weight="bold" fill="#fff8e8">PlayRoom / Gomoku</text>',
    `<text x="688" y="40" font-size="20" text-anchor="end" fill="#fff8e8">${caption}</text>`,
    '<g transform="translate(66 121)" text-anchor="middle" fill="#544531" font-size="16">',
  ];
  // 15 个交点之间只有 14 段间距；A1 为局部坐标原点。
  for (let i = 0; i < SIZE; i++) {
    const p = i * pitch;
    svg.push(`<path d="M${p} 0v${span}M0 ${p}h${span}" stroke="#ae966e" stroke-width="1.4"/>`,
      `<text x="${p}" y="-28">${String.fromCharCode(65 + i)}</text>`,
      `<text x="-36" y="${p + 5}">${i + 1}</text>`);
  }
  for (const [row, col] of [[3, 3], [3, 11], [7, 7], [11, 3], [11, 11]]) {
    svg.push(`<circle cx="${col * pitch}" cy="${row * pitch}" r="4"/>`);
  }
  // 先画底色再画棋子，保留手数和最后一手的红圈。
  svg.push(...lines);
  moves.forEach(({ row, col, stone }, i) => {
    const black = stone === 1;
    svg.push(`<g transform="translate(${col * pitch} ${row * pitch})">`,
      `<circle r="17" fill="${black ? '#18272c' : '#ffffff'}" stroke="#18272c" stroke-width="1.5"/>`);
    if (i + 1 === moves.length) {
      svg.push('<circle id="last-move" r="19.5" fill="none" stroke="#c33920" stroke-width="3"/>');
    }
    svg.push(`<text y="5" font-weight="bold" font-size="${i < 99 ? 15 : 13}" fill="${black ? '#ffffff' : '#18272c'}">${i + 1}</text></g>`);
  });
  svg.push('</g>');
  results.forEach((result, index) => {
    svg.push(`<text x="360" y="${757 + index * 26}" text-anchor="middle" font-size="18" font-weight="bold" fill="#123e40">${result}</text>`);
  });
  return [...svg, '</svg>', ''].join('\n');
}
