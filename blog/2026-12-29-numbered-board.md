# 六颗黑棋排成一行，最后落下的是哪一颗？

看[示例棋谱](../demo/examples/bridge.csv)的第一行。上面是普通棋盘，下面给每颗棋加上了落子手数。这里只截取 A 到 G 列。

```text
       A   B   C   D   E   F   G
普通   X   X   X   X   X   X   .
编号  X1  X3 X11  X5  X7  X9   .
```

最右边的 F1 是第 9 手，最后下的是中间的 C1。黑棋第 11 手填上缺口，把左边两颗和右边三颗接成了六连。

## 把棋盘倒回一手

在仓库根目录运行下面两条命令。`X` 代表黑棋，`O` 代表白棋，数字是双方共用的落子手数，点号是空位。

```sh
node demo/validate-replay.mjs --step 10 --numbers demo/examples/bridge.csv
node demo/validate-replay.mjs --numbers demo/examples/bridge.csv
```

第 10 手后，第一行还是 `X1 X3 . X5 X7 X9`。白棋的第 10 手在第三行的 I3，标作 `O10`。完整棋谱虽然已经写着第 11 手的答案，回放到第 10 手时 C1 仍然留空。

## 如果黑棋改走 G1 呢？

从同一个局面改走两手，把新棋谱直接传给编号棋盘。

```sh
node demo/validate-replay.mjs --step 10 --play 'G1,C1' demo/examples/bridge.csv | node demo/validate-replay.mjs --numbers
```

```text
      A   B   C   D   E   F   G
原谱 X1  X3 X11  X5  X7  X9   .
改谱 X1  X3 O12  X5  X7  X9 X11
```

这次第 11 手出现在 G1，C1 变成白棋第 12 手。两盘的 C1 都有棋子，写死原谱里的编号就会把颜色和手数一起标错。

[棋盘显示代码](../demo/board-text.mjs)按当前棋谱的落子顺序，把颜色和手数写到对应的行、列，和 [Java 复盘记录](../backend/playroom-review-contract/src/main/java/dev/playroom/review/RuleEvidence.java)里一手对应一个坐标的做法一致。显示时还要给数字留够位置：第 9 手只需两格字符放 `X9`，到第 225 手则要四格放 `X225`。可以用下面的满盘例子检查，最后一颗应当对齐 H 列第 8 行。

```sh
node demo/examples/last-empty.mjs draw | node demo/validate-replay.mjs --play H8 | node demo/validate-replay.mjs --numbers
```
