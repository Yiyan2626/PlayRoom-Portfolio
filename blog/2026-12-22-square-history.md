# 棋盘完全一样，A1 为什么一盘是第一手，另一盘是第三手？

两盘棋都只下三手。白棋固定下在 O15，黑棋把 A1 和 B1 的落子顺序换了一下。

| 棋谱 | 第一手（黑） | 第二手（白） | 第三手（黑） |
| --- | --- | --- | --- |
| 甲 | **A1** | O15 | B1 |
| 乙 | B1 | O15 | **A1** |

第三手过后，两张棋盘逐格相同：A1、B1 是黑棋，O15 是白棋。只拿一张棋盘截图，能看出 A1 的颜色，却无法知道它是哪一手落下的。

## 用三行落子记录查一次

在仓库根目录打开 PowerShell，分别查询两份棋谱的 A1。最后一条命令把乙盘停在第二手，再查一次。

```powershell
$first = 'move,stone,position','1,black,A1','2,white,O15','3,black,B1'
$second = 'move,stone,position','1,black,B1','2,white,O15','3,black,A1'
$first | node demo/validate-replay.mjs --at A1
$second | node demo/validate-replay.mjs --at A1
$second | node demo/validate-replay.mjs --step 2 --at A1
```

三次查询各自的最后一行是：

```text
A1: move 1, black
A1: move 3, black
A1: empty
```

第三次查询最容易出错。乙盘文件里确实有 A1，但第二手结束时，棋盘上还只有 B1 和 O15。如果直接搜索整份文件，查询就会把第三手提前显示出来。

## 棋盘和棋谱分别能回答什么？

棋盘按位置存颜色，适合判断一个点能不能下。棋谱按时间存落子，能回答哪一手占了这个点。[坐标查询](../demo/replay-export.mjs)按顺序检查记录，查到指定手数就停。乙盘的第三条记录位于数组下标 2，显示给读者时要加 1，才是第 3 手。

[Java 复盘模块](../backend/playroom-review-contract/src/main/java/dev/playroom/review/RuleEvidence.java)也保留了手数和坐标的对应关系。比如要核实“第 3 手黑棋下在 A1”，甲乙两盘的最终棋盘都符合“A1 有黑棋”，但只有乙盘的第 3 条记录能证明这句话。
