# 两份棋谱从哪一手开始不同？

把[示例棋谱](../demo/examples/bridge.csv)里黑棋的第 7 手和第 9 手对调。前六手相同，中间三手如下：

| 棋谱 | 第 7 手（黑） | 第 8 手（白） | 第 9 手（黑） |
| --- | --- | --- | --- |
| 原谱 | E1 | G3 | F1 |
| 改谱 | F1 | G3 | E1 |

第 7 手后，两张棋盘不同。到第 9 手，黑棋都已经占了 E1 和 F1，两张棋盘又一样了。第 11 手，两盘都在 C1 连成六颗。拿两张终局图逐格核对，找不到那次交换。

## 不知道要查哪个坐标时

在仓库根目录打开 PowerShell。下面的命令保留原文件，把改过的记录通过管道传给比较工具。

```powershell
$file = 'demo/examples/bridge.csv'
$rows = Get-Content $file
$swapped = $rows -replace '7,black,E1','7,black,F1' -replace '9,black,F1','9,black,E1'
$swapped | node demo/validate-replay.mjs --compare $file
```

```text
First difference at move 7: black E1 vs black F1
```

[比较工具](../demo/validate-replay.mjs)按手数对齐两份记录，依次核对颜色、行和列。第 7 手首次出现不同，说明前六手相同。工具在这里停止比较，所以这行输出不能证明后面每一手都相同。

## 少一手和写错一手有什么区别？

保留上面的变量，先让第二份棋谱只包含表头和前十手，再试一份第 11 手重复落子的棋谱。

```powershell
$rows[0..10] | node demo/validate-replay.mjs --compare $file
($swapped -replace '11,black,C1','11,black,A1') | node demo/validate-replay.mjs --compare $file
```

第一份短谱可以合法回放，工具指出它在哪里结束：

```text
First difference at move 11: black C1 vs end of replay
```

第二次，第 7 手仍有差异，但工具只报告第 11 手的错误：

```text
Second replay: 棋谱包含非法落子：第 11 手重复落在 A1，第 1 手已占用
```

原因在于校验和比较的顺序。和 [Java 复盘模块核对落子记录](../backend/playroom-review-contract/src/main/java/dev/playroom/review/RuleEvidence.java)一样，工具先逐手检查记录是否合法。两份都能回放，才开始找第一处差异。否则一看到第 7 手不同就返回，读者就会漏掉后面那次重复落子。
