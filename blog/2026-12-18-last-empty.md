# 第 225 手填满棋盘，为什么还能赢？

两盘棋都下了 224 手，黑白各 112 颗，唯一的空位都是 H8。轮到黑棋，只看第 8 行中间这七格就能发现区别。

```text
        E F G H I J K
第一盘  O X O . O X O
第二盘  O X X . X X O
```

`X` 是黑棋，`O` 是白棋。第一盘，H8 左右都是白棋，黑棋填进去后横向只有自己一颗。第二盘，H8 两边各有两颗黑棋，补上这一颗，F8 到 J8 正好连成五颗。

只看横向还不能断定第一盘是和棋。最后一颗也可能在竖向或两条斜线上连五，所以要把完整棋盘交给规则程序。

## 先试走，再把最后一手写进棋谱

在仓库根目录运行下面两条命令。[示例生成器](../demo/examples/last-empty.mjs)输出前 224 手，`--try` 在棋盘副本上试下 H8。

```sh
node demo/examples/last-empty.mjs draw | node demo/validate-replay.mjs --try H8
node demo/examples/last-empty.mjs win | node demo/validate-replay.mjs --try H8
```

两次试走的结果分别是：

```text
Trial: black at H8 | draw
Trial: black at H8 | wins now
```

再用 PowerShell 把第 225 手追加到两份棋谱，检查实际连线。这里用的是 `--five`，它只报告棋谱里有没有连五。

```powershell
foreach ($scenario in 'draw','win') {
  $moves = node demo/examples/last-empty.mjs $scenario
  ($moves + '225,black,H8') | node demo/validate-replay.mjs --five
}
```

```text
Valid replay (225 moves)
No five in the recorded moves.
Valid replay (225 moves)
black wins: 5 in a row (horizontal), move 225 at H8
```

如果程序一看棋盘已满就返回和棋，第二盘的五连就会被漏掉。[Java 棋规](../backend/playroom-core/src/main/java/dev/playroom/core/GomokuRules.java)和[试走工具](../demo/validate-replay.mjs)都先检查最后一手有没有连五。只有没赢且没有空位时，才判和棋。

这两份棋谱改编自 [Java 棋规测试](../backend/playroom-core/src/test/java/dev/playroom/core/GomokuRulesTest.java)。为了让两盘都试 H8，示例把第一盘原本留到最后的 N15 提前下了。第二盘把 G8、I8 换成黑棋，同时把 A1、C1 换成白棋，保证双方仍能轮流下完前 224 手。
