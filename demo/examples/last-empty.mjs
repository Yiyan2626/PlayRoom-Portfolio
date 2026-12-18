import { SIZE } from '../model.mjs';
import { replayCsv } from '../replay-export.mjs';

// 对照 GomokuRulesTest，两局都留出 H8，方便试走同一个落点。
function beforeLastMove(scenario) {
  const black = [], white = [];
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      if (row === 7 && col === 7) continue;
      let isBlack = (row + 2 * col) % 4 < 2;
      if (scenario === 'win') {
        // G8、I8 改为黑棋，A1、C1 改为白棋，保持双方各 112 手。
        if (row === 7 && (col === 6 || col === 8)) isBlack = true;
        if (row === 0 && (col === 0 || col === 2)) isBlack = false;
      }
      if (isBlack) black.push({ row, col, stone: 1 });
      else white.push({ row, col, stone: 2 });
    }
  }
  return black.flatMap((move, index) => [move, white[index]]);
}

const args = process.argv.slice(2);
if (args.length !== 1 || !['draw', 'win'].includes(args[0])) {
  console.error('Usage: node demo/examples/last-empty.mjs draw|win');
  process.exitCode = 1;
} else {
  process.stdout.write(replayCsv(beforeLastMove(args[0])));
}
