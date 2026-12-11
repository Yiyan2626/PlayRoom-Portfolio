# 黑棋连成六子，终端怎么报告？

看一份棋谱时，只知道“黑棋赢了”有时不够。自由五子棋允许五颗以上的长连；如果棋盘上实际连了六颗，复盘报告应当说清这个局面，而不是把长度硬写成五。

用命令行复跑这个例子：

```sh
printf 'move,stone,position\n1,black,A1\n2,white,A3\n3,black,B1\n4,white,C3\n5,black,D1\n6,white,E3\n7,black,E1\n8,white,G3\n9,black,F1\n10,white,I3\n11,black,C1\n' | node demo/validate-replay.mjs --five
```

工具会输出 `black wins: 6 in a row (horizontal), move 11 at C1`。报告从最后一手向四个方向统计同色相连的棋子，并把最后落点算在内。C1 将 A1、B1 与 D1、E1、F1 两段接起来，一共六颗。之前并没有获胜，因为两段中较长的一段只有三颗。

比较一个反例：如果第 11 手改落 `G1`，C1 仍是空格，两段黑棋没有连起来；此时最长的一段只有三颗，报告应为没有连五。报告前，命令仍会校验轮次、重复位置和胜局后的多余落子，因此错误棋谱不会被当成可信的胜局摘要。

可以直接在项目根目录运行上面的输入；完整回归检查是 `node --test demo/tests/model.test.mjs`。测试覆盖五连、六连、黑白胜局以及无胜局时的报告。
