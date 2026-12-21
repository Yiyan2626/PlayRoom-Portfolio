# 改掉第 11 手，复盘第 10 手的答案会变吗？

[示例棋谱](../demo/examples/bridge.csv)里，黑棋第 11 手下在 C1，连成六颗。回看第 10 手，工具也说黑棋下一手能赢的位置是 C1。怎么知道它是从当时的棋盘算出来的，还是直接读了下一行？

把第 11 手改到 G1，前十手一颗都不动。只看第一行，`X` 是黑棋，`.` 是空位。

```text
              A B C D E F G
第 10 手后    X X . X X X .
第 11 手 C1   X X X X X X .
第 11 手 G1   X X . X X X X
```

第 10 手后，C1 左边两颗，右边三颗。黑棋补上缺口就有六连。走 G1 则只连起 D1 到 G1 的四颗，C1 仍然空着。

## 两份棋谱，回到同一手

在仓库根目录用 PowerShell 运行下面三行。`--step 10` 表示已经下完十手，`--wins` 列出轮到的一方能立即取胜的落点。替换只发生在传入程序的数据里，原文件保持不变。

```powershell
node demo/validate-replay.mjs --step 10 --wins demo/examples/bridge.csv
$other = (Get-Content demo/examples/bridge.csv) -replace '11,black,C1','11,black,G1'
$other | node demo/validate-replay.mjs --step 10 --wins
```

两次输出完全相同：

```text
Valid replay (11 moves)
Position after 10 of 11 moves
black to move | immediate wins: C1
```

再往前走一手，结果就分开了：

```powershell
node demo/validate-replay.mjs --step 11 demo/examples/bridge.csv
$other | node demo/validate-replay.mjs --step 11
```

原谱报告 `black wins: 6 in a row (horizontal), move 11 at C1`。改谱报告 `Ongoing: white to move | empty squares: 214`，这时轮到白棋了。

## 为什么第 11 手写错了，第 10 手也查不了？

再把第 11 手换到第一手就占用的 A1。

```powershell
(Get-Content demo/examples/bridge.csv) -replace '11,black,C1','11,black,A1' | node demo/validate-replay.mjs --step 10 --wins
```

这次工具报错：`棋谱包含非法落子：第 11 手重复落在 A1，第 1 手已占用`。

[棋谱工具](../demo/validate-replay.mjs)和 [Java 复盘模块](../backend/playroom-review-contract/src/main/java/dev/playroom/review/BoardAnalysis.java)分两步处理。先检查整份记录是否合法，再从空棋盘重放到指定手数。第 11 手是否合法决定文件能不能通过检查；通过以后，分析第 10 手时，棋盘里只有前十颗棋子。
