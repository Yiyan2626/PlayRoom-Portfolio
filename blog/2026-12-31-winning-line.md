# 白棋最后下在 H8，为什么绿线从 J6 开始？

第 10 手，白棋补上了两段斜线之间的空位。红圈标的是刚落下的棋子，绿线标的是让白棋获胜的五颗棋子。

![白棋第十手落在 H8，连起右上方的 J6、I7 和左下方的 G9、F10](2026-12-31-diagonal.svg)

沿着绿线从右上往左下读，棋子的手数是 **2、4、10、6、8**。如果从最后下的第 10 手开始，只往左下数，就只能数到 H8、G9、F10 三颗。

## 从落点往两边找

[Java 棋规](../backend/playroom-core/src/main/java/dev/playroom/core/GomokuRules.java)沿每条直线向两侧数连续的同色棋子。这里从 H8 往右上走两格到 J6，往左下走两格到 F10。把 H8 自己算一次，就是 2 + 1 + 2 = 5。

[绘图程序](../demo/board-svg.mjs)用同样的两端画线。五个交点之间只有四段间距，所以从 J6 出发，横向左移四列、纵向下移四行，终点刚好是 F10。若移动五格，绿线就会伸到空位 E11。

在仓库根目录打开 PowerShell，下面两条命令分别列出连线坐标、生成上图。输入是这份[十手棋谱](../demo/examples/diagonal-gap.csv)。

```powershell
$file = 'demo/examples/diagonal-gap.csv'
node demo/validate-replay.mjs --line $file
node demo/validate-replay.mjs --svg $file | Set-Content -Encoding utf8 diagonal.svg
```

```text
Move 10 at H8: 5 (anti-diagonal): J6 I7 H8 G9 F10
```

## 同样五颗白棋，改走 K5 会怎样？

保留前九手，把白棋第十手改到右上方的 K5。

```powershell
node demo/validate-replay.mjs --step 9 --play K5 $file | node demo/validate-replay.mjs --line
```

```text
Move 10 at K5: 3 (anti-diagonal): K5 J6 I7
```

五颗白棋仍在同一条斜线上，但 I7 和 G9 之间的 H8 是空的。数到 I7 就得停。把最后一条命令的 `--line` 换成 `--svg` 导出图片，红圈会移到 K5，绿线则不会出现。
