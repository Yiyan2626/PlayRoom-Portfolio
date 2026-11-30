# 同一个 D8，能写进棋谱两次吗？

2026-11-30

黑棋下在 D8，白棋下在 D9。把第二行里的 `D9` 改成 `D8`，文件依然有三列，手数也从 1 排到了 2。第一次落子之后，D8 已经有一颗黑棋。只有把第一手的结果留在棋盘上，再执行第二手，才能发现这次冲突。

在仓库根目录运行下面的命令，让示例导出前两手，再让验证工具从标准输入读回同一份棋谱。

```sh
node demo/replay-sample.mjs --csv 2 | node demo/validate-replay.mjs
```

输出为 `Valid replay (2 moves)`。要复现那个只差一格的反例，运行下列命令。引号内由 Node 输出三行 CSV，Windows PowerShell 和常见 Unix shell 都可以执行。

```sh
node -e "console.log('move,stone,position\n1,black,D8\n2,white,D8')" | node demo/validate-replay.mjs
```

这次工具报告 `棋谱包含非法落子`，退出码为 `1`。读入时，它先核对表头、连续手数和坐标格式，再把 `D8` 转为从零计数的第 7 行、第 3 列。Demo 的回放函数依次检查该轮颜色和格子是否为空，随后把这颗子留在盘上，供下一手检查。

这个检查有个边界。把白棋改下在空着的 E9，仍是一段合法棋谱，也会通过。如果要证明白棋在原局确实下在 D9，还得和原始棋步记录比对。
