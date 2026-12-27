# 怎样把一份完整棋谱变成一道不带答案的练习题？

想请朋友猜黑棋第 11 手该下在哪儿。如果发过去的是完整文件，即使回放停在第 10 手，打开 CSV 还是能看见答案。

以[这份 11 手棋谱](../demo/examples/bridge.csv)为例。第 10 手后，第一行的局面如下，`X` 是黑棋，`.` 是空位。

```text
  A B C D E F G
1 X X . X X X .
```

## 把前十手单独导出

在仓库根目录打开 PowerShell。把 `--step 10` 和 `--csv` 放在一起，就能得到一份只包含表头和前十手的棋谱。

```powershell
$file = 'demo/examples/bridge.csv'
$puzzle = node demo/validate-replay.mjs --step 10 --csv $file
$puzzle | Select-Object -Last 2
$puzzle | node demo/validate-replay.mjs --status
```

最后两条记录和重新读入后的结果如下：

```text
9,black,F1
10,white,I3
Valid replay (10 moves)
Ongoing: black to move | empty squares: 215
```

要分享题目，可以用 `$puzzle | Set-Content -Encoding ascii puzzle.csv` 保存到新文件。这里的 CSV 只有英文表头、颜色、数字、字母和逗号。收到文件的人可以运行 `node demo/validate-replay.mjs --board puzzle.csv` 看棋盘。

## 填回第 11 手，检查有没有改动前面的记录

继续使用上面的变量，分别把 C1 和 G1 作为第 11 手，和原谱逐手比较。

```powershell
($puzzle + '11,black,C1') | node demo/validate-replay.mjs --compare $file
($puzzle + '11,black,G1') | node demo/validate-replay.mjs --compare $file
```

```text
Same move sequence (11 moves)
First difference at move 11: black C1 vs black G1
```

填回 C1 后，全部 11 手都和原谱一致。换成 G1，前十手依然一致，差异恰好从第 11 手开始。比较工具只回答是否与原谱相同；要判断这手棋能否取胜，可以运行 `$puzzle | node demo/validate-replay.mjs --try C1`，实测输出为 `Trial: black at C1 | wins now`。

[导出工具](../demo/validate-replay.mjs)沿用 [Java 复盘模块](../backend/playroom-review-contract/src/main/java/dev/playroom/review/BoardAnalysis.java)的处理顺序，先校验完整记录，再取前 N 手。即使只导出十手，原谱第 11 手如果重复占用了已有的棋位，工具也会报错，标准输出中不会留下半份题目。
