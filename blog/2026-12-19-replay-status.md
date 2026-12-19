# 没人连五，这盘棋还能继续下吗？

把同一份棋谱分别停在第 224 手和第 225 手，用 `--five` 检查，两次都得到 `No five in the recorded moves.`。如果要恢复对局，只有第一份棋谱还能让黑棋落子。区别只在最后一条记录。

```text
225,black,H8
```

这行记录表示黑棋第 225 手下在 H8。要看它怎样改变局面，在仓库根目录用 PowerShell 运行下面三行。第一行生成前 224 手，后两行分别检查加上这条记录前后的棋盘。

```powershell
$moves = node demo/examples/last-empty.mjs draw
$moves | node demo/validate-replay.mjs --status
($moves + '225,black,H8') | node demo/validate-replay.mjs --status
```

```text
Valid replay (224 moves)
Ongoing: black to move | empty squares: 1
Valid replay (225 moves)
Draw: board full.
```

第 224 手后，双方各下了 112 颗，轮到黑棋，H8 还是空的。第 225 手填上 H8 后，没人连五，也没有空位。此时只按手数奇偶切换颜色，就会错误地提示白棋继续走。

## 满盘还有另一种结果

换成[另一份棋谱](2026-12-18-last-empty.md)，仍然追加完全相同的最后一行。

```powershell
$other = node demo/examples/last-empty.mjs win
($other + '225,black,H8') | node demo/validate-replay.mjs --status
```

```text
Valid replay (225 moves)
black wins: 5 in a row (horizontal), move 225 at H8
```

这次黑棋从 F8 连到 J8。[棋谱工具](../demo/validate-replay.mjs)先逐手校验记录，遇到重复落子或胜负已定后的多余记录就报错。通过校验后，才按[Java 棋规](../backend/playroom-core/src/main/java/dev/playroom/core/GomokuRules.java)的顺序判断局面。

1. 最后一手连成至少五颗，报告胜方和连线。
2. 没有连五且棋盘已满，报告和棋。
3. 还有空位且无人获胜，报告下一手颜色和剩余空位数。

这里的 `Ongoing` 只表示按落子记录还能继续走。CSV 只保存手数、颜色和坐标，如果有人中途认输，单凭这份文件无法还原认输结果。
