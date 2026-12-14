# 黑棋下一手能赢，为什么有两个落点？

示例棋谱里，黑棋第九手下在 H8，赢了。把棋谱倒回第八手，如果黑棋改下 C8，结果会变吗？

只看棋盘中间两行。`X` 是黑棋，`O` 是白棋，`.` 是空位，`*` 标出试下的那颗黑棋。

```text
           C D E F G H
第八手后 8  . X X X X .
         9  . O O O O .

试下 C8  8  * X X X X .
试下 H8  8  . X X X X *
```

两种走法都赢。落在 C8 连起 C8 到 G8，落在 H8 连起 D8 到 H8。棋谱只记录了实际走出的 H8。要找到另一个答案，得回到黑棋还没落子的时候。

## 为什么第七手也有四颗黑棋，却查不到胜点？

在仓库根目录运行下面三条命令，分别截取同一份棋谱的前七手、八手和九手。

```sh
node demo/replay-sample.mjs --csv 7 | node demo/validate-replay.mjs --wins
node demo/replay-sample.mjs --csv 8 | node demo/validate-replay.mjs --wins
node demo/replay-sample.mjs --csv 9 | node demo/validate-replay.mjs --wins
```

取每次输出的最后一行，就能看出轮次的影响。

```text
white to move | immediate wins: none
black to move | immediate wins: C8 H8
Game over. No next move.
```

第七手刚下完，轮到白棋。白棋只有 D9、E9、F9 三颗，再下一颗最多四连。`none` 只说明白棋这一步赢不了。白棋第八手下在 G9 后，双方都已有四连，轮到黑棋先走，所以输出里只有第 8 行的两个点。到了第九手，黑棋已经连五，查询就此结束。

## 白棋抢先占了 C8 呢？

用 PowerShell 把传给程序的第八手从 G9 换成 C8。

```powershell
(node demo/replay-sample.mjs --csv 8) -replace '8,white,G9','8,white,C8' | node demo/validate-replay.mjs --wins
```

这次输出是 `black to move | immediate wins: H8`。黑棋仍有四连，但左端已被白棋占住，只剩右端可下。

[棋谱工具](../demo/validate-replay.mjs)和 [Java 复盘模块](../backend/playroom-review-contract/src/main/java/dev/playroom/review/BoardAnalysis.java)都通过逐个试下空位来找胜点。工具先复制棋盘，每试完一格就把它清空。这样试 H8 时，C8 仍是原来的空位，两种走法都从同一个局面出发。`--wins` 只检查当前一手能否连成五颗或更多，不推演后续攻防。
