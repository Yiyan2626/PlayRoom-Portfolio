# O8 右边还有一颗黑棋吗？

把五颗黑棋摆在 M8、N8、O8、A9、B9，最后一手落在 B9。如果把 15 列的棋盘逐行排成一串，这五格的下标恰好连续。但摆回棋盘，就能看出它们之间有多远。`X` 表示黑棋，`.` 表示空位。

```text
   A B C D E F G H I J K L M N O
 8 . . . . . . . . . . . . X X X
 9 X X . . . . . . . . . . . . .
```

从 B9 向左数，只有 B9、A9 两颗。再往左就出了棋盘。Java 的 `GomokuRules` 每走一步都先检查行和列是否在界内，因此这手返回 `ONGOING`，对局继续。如果把 A9、B9 两颗移到 K8、L8，第 8 行就从 K 连到 O，最后落在 L8 时左右两段接上，黑方获胜。

在仓库根目录运行下面的命令。第一条只验证图中的局面。第二条还会检查真正沿边连五时，最后一手落在两端或中间都能判胜。

```sh
mvn -f backend/playroom-core/pom.xml "-Dtest=GomokuRulesTest#horizontalLineStopsAtRightEdge" test
mvn -f backend/playroom-core/pom.xml -Dtest=GomokuRulesTest test
```
