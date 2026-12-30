import { SIZE } from './model.mjs';
import { notation } from './replay-export.mjs';

// 只接收已经校验、截到当前手数的记录。图内文字不包含路径或后续棋步。
export function boardSvg(moves) {
  const pitch = 42;
  const span = pitch * (SIZE - 1);
  const last = moves.at(-1);
  const caption = last ? `Move ${moves.length}  /  ${last.stone === 1 ? 'Black' : 'White'} ${notation(last)}` : 'Empty board';
  const sequence = moves.map((move, i) => `${i + 1} ${move.stone === 1 ? 'black' : 'white'} ${notation(move)}`);
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="774" viewBox="0 0 720 774" role="img" aria-labelledby="title desc" font-family="Arial, sans-serif">',
    `<title id="title">PlayRoom Gomoku - ${caption}</title>`,
    `<desc id="desc">${sequence.join('; ') || 'No stones placed.'}</desc>`,
    '<rect width="720" height="774" rx="20" fill="#fbf2dd"/>',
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
  moves.forEach(({ row, col, stone }, i) => {
    const black = stone === 1;
    svg.push(`<g transform="translate(${col * pitch} ${row * pitch})">`,
      `<circle r="17" fill="${black ? '#18272c' : '#ffffff'}" stroke="#18272c" stroke-width="1.5"/>`);
    if (i + 1 === moves.length) {
      svg.push('<circle id="last-move" r="19.5" fill="none" stroke="#c33920" stroke-width="3"/>');
    }
    svg.push(`<text y="5" font-weight="bold" font-size="${i < 99 ? 15 : 13}" fill="${black ? '#ffffff' : '#18272c'}">${i + 1}</text></g>`);
  });
  return [...svg, '</g>', '</svg>', ''].join('\n');
}
