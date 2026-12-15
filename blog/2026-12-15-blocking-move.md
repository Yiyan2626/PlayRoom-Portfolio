# 对手已经四连，堵住一头还来得及吗？

第七手后，黑棋从 D8 连到 G8。轮到白棋，先试着堵住左端 C8。黑棋接着走 H8，靠 D8 到 H8 的五颗棋子赢了。换个方向堵，黑棋也能从另一端连五。

下面只画第 8 行。`X` 是黑棋，`O` 是白棋，`.` 是空位，`*` 是黑棋下一手能赢的位置。

```text
            C D E F G H
第七手后    . X X X X .
白棋堵左端  O X X X X *
白棋堵右端  * X X X X O
```

如果白棋早在第二手就占了 C8 呢？此时再看第七手后的棋盘，黑棋只剩 H8 能一步取胜，白棋正好有一手去堵。两种局面里黑棋都连了四颗，区别在于白棋落子前还剩几个空点能让黑棋直接获胜。

## 只改第二手，比较两次结果

在仓库根目录用 PowerShell 运行下面两条命令。第二条把白棋的 D9 换成 C8，其他六手保持原样。

```powershell
node demo/replay-sample.mjs --csv 7 | node demo/validate-replay.mjs --defense
(node demo/replay-sample.mjs --csv 7) -replace '2,white,D9','2,white,C8' | node demo/validate-replay.mjs --defense
```

两次输出的最后一行分别是

```text
white to move | immediate wins: none | opponent wins: C8 H8 | blocking move: none
white to move | immediate wins: none | opponent wins: H8 | blocking move: H8
```

对手每个胜点都只差那一个空位。白棋落在别处，既没占住那个空位，也没移走原有的黑棋。因此只要还有两个不同的胜点，一颗白棋就堵不完。

## 没法全堵就一定会输吗？

把原棋谱往后多看一手。白棋第八手下在 G9，也有了四连。

```powershell
node demo/replay-sample.mjs --csv 8 | node demo/validate-replay.mjs --defense
```

```text
black to move | immediate wins: C8 H8 | opponent wins: C9 H9 | blocking move: none
```

轮到黑棋，直接下 C8 或 H8 就结束了。白棋虽然有 C9 和 H9 两个胜点，却轮不到它再走。所以读结果时先看己方能否立即取胜，再看对手的威胁和防守点。

[棋谱工具](../demo/validate-replay.mjs)沿用 [Java 复盘模块](../backend/playroom-review-contract/src/main/java/dev/playroom/review/BoardAnalysis.java)的分类。如果堵住对方的同时自己也能连五，该点归入己方胜点。防守栏只列能消除全部眼前威胁、又没有直接获胜的落点。它不预测几手之后的输赢。
