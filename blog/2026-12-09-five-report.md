# 第八手与第九手之间，哪颗棋子连成了五子？

同一盘示例棋，分别导出前八手和九手。在仓库根目录运行这两行，就能看到决定胜负的那一步。

```sh
node demo/replay-sample.mjs --csv 8 | node demo/validate-replay.mjs --five
node demo/replay-sample.mjs --csv 9 | node demo/validate-replay.mjs --five
```

第一条输出 `No five in the recorded moves.`。此时黑棋占着第 8 行的 D、E、F、G 四格。第二条多了一手 `9,black,H8`，当前版本输出 `black wins: 5 in a row (horizontal), move 9 at H8`。从 H8 向左数，连续四格都是黑棋，加上刚落的这一颗，正好五颗。

如果第九手改落 A1，即使同样有五颗黑子，最长的一段也只有四颗。CSV 只记录落子；若有人认输，单凭这份文件无法还原认输结果。因此工具报告的是这些落子中能看到的连五。整份棋谱会先经过校验；若成五后又多记一手，命令会报出多余的手数。
