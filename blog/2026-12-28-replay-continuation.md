# 同样是 G1 和 C1，为什么换个顺序就走不了第二步？

[这份棋谱](../demo/examples/bridge.csv)的第 10 手结束后，黑棋有两种走法。下在 G1，白棋还能回到 C1 补防；先下 C1，白棋就没有下一手了。

只看第一行，`X` 是黑棋，`O` 是白棋，`.` 是空位。

```text
             A B C D E F G
第 10 手后   X X . X X X .
黑 G1，白 C1 X X O X X X X
黑 C1        X X X X X X .
```

## 从第 10 手改走两步

原谱第 11 手是黑棋 C1。在仓库根目录打开 PowerShell，保留前十手，改走黑棋 G1、白棋 C1。用引号把两个坐标一起传给 `--play`。

```powershell
$file = 'demo/examples/bridge.csv'
$branch = node demo/validate-replay.mjs --step 10 --play 'G1,C1' $file
$branch | Select-Object -Last 3
$branch | node demo/validate-replay.mjs --status
```

新棋谱最后三行和重新读入的结果如下：

```text
10,white,I3
11,black,G1
12,white,C1
Valid replay (12 moves)
Ongoing: black to move | empty squares: 213
```

第 11 手现在是 G1。黑棋从 D1 连到了 G1，只有四颗。白棋占住 C1 后，轮到黑棋继续。新棋谱存在 `$branch` 里，原文件仍然记录着黑棋 C1。

## 交换两个坐标试试

```powershell
node demo/validate-replay.mjs --step 10 --play 'C1,G1' demo/examples/bridge.csv
```

这两格在第 10 手后都空着，但这次程序报错：

```text
棋谱在五子连线后仍有落子：第 11 手成五，第 12 手多余
```

黑棋下在 C1，左边两颗、右边三颗，加上刚落下的这一颗，正好六连。按[自由五子棋规则](../backend/playroom-core/src/main/java/dev/playroom/core/GomokuRules.java)，六连也算获胜。G1 仍然是空位，可对局已经结束。

这个例子说明，检查一串坐标时，光看它们在起始棋盘上是否都空着还不够。[导出工具](../demo/replay-export.mjs)会逐手回放整份新棋谱，全部合法后才输出 CSV。因此第二步出错时，后续命令也不会把只有第一步的残缺结果当成完整答案。
