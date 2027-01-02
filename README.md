# PlayRoom | 五子棋对战与棋局复盘

PlayRoom 是一个双人在线五子棋项目。公开作品集提供可运行的棋盘 Demo、Java 棋规、房间状态机和棋局复盘的规则证据生成代码。完整系统中的登录、MySQL 持久化、实时通知和独立复盘服务在下方架构中说明。

[开发时间线](docs/development-log.md) · [Java 棋规](backend/playroom-core/src/main/java/dev/playroom/core/GomokuRules.java) · [复盘证据](backend/playroom-review-contract/src/main/java/dev/playroom/review/RuleEvidence.java) · [公开提交记录](https://github.com/Yiyan2626/PlayRoom-Portfolio/commits/main/)

## 三分钟看懂项目

| 想看什么 | 从哪里读 |
| --- | --- |
| 一局棋如何验证落子、回合和胜负 | [GameState](backend/playroom-core/src/main/java/dev/playroom/core/GameState.java)、[棋规测试](backend/playroom-core/src/test/java/dev/playroom/core/GomokuRulesTest.java) |
| 玩家就座、准备、开局和房间状态怎么关联 | [Room](backend/playroom-core/src/main/java/dev/playroom/core/Room.java)、[房间生命周期测试](backend/playroom-core/src/test/java/dev/playroom/core/RoomLifecycleTest.java) |
| 复盘怎样从棋谱重放，产出可引用的事实 | [RuleEvidence](backend/playroom-review-contract/src/main/java/dev/playroom/review/RuleEvidence.java)、[规则证据测试](backend/playroom-review-contract/src/test/java/dev/playroom/review/RuleEvidenceTest.java) |
| 如何检查一步成五、挡住对方和只读试落 | [BoardAnalysis](backend/playroom-review-contract/src/main/java/dev/playroom/review/BoardAnalysis.java)、[分析测试](backend/playroom-review-contract/src/test/java/dev/playroom/review/BoardAnalysisTest.java) |

完整系统中，一步落子由已验证账号发送。服务端检查房间成员、棋局版本和规则，数据库事务提交棋步及回执后才更新内存并推送快照。复盘服务只接收已授权的棋谱事实，Java 负责重演与规则判断，模型负责解释。只读试落产生临时局面，不写回真实棋局。

```mermaid
flowchart LR
    U[浏览器] --> G[网关]
    G --> S[对战服务]
    S --> D[(MySQL: 棋局、棋步、回执)]
    S -->|提交后推送快照| U
    S -->|已授权棋谱| R[只读复盘服务]
    R --> E[规则重演与证据]
    E --> M[可选模型解释]
```

上图描述完整工程。此仓库的浏览器 Demo 使用本地模拟数据，不连接线上对战、数据库或模型。公开 Java 模块用于独立运行棋规和复盘证据测试。

## 体验与复跑

用 Python 3 启动 Demo，打开终端显示的 `http://127.0.0.1:8765`。页面内可以切换模拟玩家、建房、准备、落子和回放。

在「我的棋谱」打开一局后，可导出完整对局的 CSV。内容只有手数、黑白和棋盘坐标，例如 `1,black,D8`；切换回放进度不会改变导出范围。

复盘可用键盘操作：聚焦步数滑块，方向键逐手查看，Home 和 End 跳到开局或终局。「上一手」和「下一手」可连续按；走到边界时焦点回到滑块。

```bash
python demo/serve.py
```

也可以只用 Node.js 在终端回放同一份示例棋谱，无需启动服务。运行 `node demo/replay-sample.mjs 8`，第 8 行的 D–G 列有四颗黑子，第 9 行的 G 列是刚下的白子。再运行 `node demo/replay-sample.mjs` 查看终局：黑方在 H8 连成五子。传 `0` 可查看空棋盘。

运行 `node demo/replay-sample.mjs --csv` 可在终端取得与网页导出相同的完整示例棋谱：第一手是 `1,black,D8`，最后一手是 `9,black,H8`。输出只包含 CSV，可直接交给下一个工具读取。要保存回放到第 8 手时的棋谱，用 `node demo/replay-sample.mjs --csv 8`。传 `0` 只输出表头。

要在终端查看下载棋谱的局面，可运行 `node demo/validate-replay.mjs --board "two moves.csv"`。要检查已下载的 UTF-8 文件，可运行 `node demo/validate-replay.mjs "two moves.csv"`。验证导出的 CSV 能否逐手回放，运行 `node demo/replay-sample.mjs --csv 2 | node demo/validate-replay.mjs`。重复落在同一格、手数跳号或胜负已定后继续落子都会返回非零退出码。

要分享带编号的棋盘图，在 PowerShell 中运行 `node demo/replay-sample.mjs --csv | node demo/validate-replay.mjs --step 8 --svg | Set-Content -Encoding utf8 move-8.svg`。红圈标出最后一手，标题和文字描述也只包含选定局面的信息。[预览导出的棋盘](blog/2026-12-30-move-8.svg)。

棋局获胜时，SVG 用绿线标出经过最后一手的所有获胜连线，并在图下方和文字描述里逐条列出胜方、连子数与两端坐标。红圈只标最后一手。用 `--line` 可单独查看最长的一条。[斜五示例](blog/2026-12-31-winning-line.md) · [横竖同时成五的棋盘图](blog/2027-01-02-cross-win.svg)

要在棋盘上同时看到颜色和落子顺序，运行 `node demo/validate-replay.mjs --numbers demo/examples/bridge.csv`。例如 C1 的 `X11` 表示黑棋第 11 手。把 `--step 10` 放在 `--numbers` 前，C1 就会显示为空位。

回看指定手数时，把 `--step N` 放在其他选项前。例如 `node demo/validate-replay.mjs --step 10 --wins demo/examples/bridge.csv` 会列出第 10 手后的胜点 C1。把 `--wins` 换成 `--board` 可查看当时的棋盘，省略则显示局面状态。手数从 0（空棋盘）到记录总手数。程序先检查完整棋谱，再重放到指定手数。

要判断棋盘上能否继续落子，运行 `node demo/validate-replay.mjs --status demo/examples/shared-e1.csv`。示例中轮到白棋，还剩 216 个空位。已连五时报告胜方，满盘且无人连五时报告和棋。CSV 没有认输记录，工具只能判断棋盘上的状态。

查看下载棋谱的胜方、连子数量、方向和最后落点，可运行 `node demo/validate-replay.mjs --five "two moves.csv"`。自由五子棋允许长连，因此工具会报告实际连续数量。

要逐格核对最后一手连到了哪里，运行 `node demo/validate-replay.mjs --line demo/examples/bridge.csv`。即使还没连五，工具也会列出经过最后一手的最长连续同色棋子。长度相同时，按横、竖、右下斜、左下斜的顺序选第一条。

要找出轮到的一方下一手下在哪里能赢，运行 `node demo/replay-sample.mjs --csv 8 | node demo/validate-replay.mjs --wins`。示例中黑棋可下 `C8` 或 `H8`。没有一步获胜点时显示 `none`，棋局结束后不再列出落点。

要比较最后一格成五和满盘和棋，运行 `node demo/examples/last-empty.mjs win | node demo/validate-replay.mjs --try H8`，再把 `win` 换成 `draw`。两份棋谱都只剩 H8 可下，只有第一份能让黑棋连五。

要在棋盘副本上试下一手，运行 `node demo/validate-replay.mjs --try E1 demo/examples/shared-e1.csv`。白棋走 E1 直接获胜，改试 H8 则会给黑棋留下 E1。坐标范围是 A1 到 O15，试走不会写回原棋谱。

试试[双方都能在 E1 连五的棋谱](demo/examples/shared-e1.csv)。运行 `node demo/validate-replay.mjs --defense demo/examples/shared-e1.csv`，观察为什么 E1 同时出现在双方胜点里，防守栏却显示 `none`。

想看对手下一手能在哪里取胜，运行 `node demo/replay-sample.mjs --csv 7 | node demo/validate-replay.mjs --defense`。黑棋在 C8 和 H8 都能连五，白棋一手堵不完。输出分别列出己方胜点、对手胜点和能一次消除全部威胁的防守点。能直接取胜的走法只计入己方胜点。

要把导入的棋谱截成一道练习题，运行 `node demo/validate-replay.mjs --step 10 --csv demo/examples/bridge.csv`。标准输出只有表头和前十手，可直接传给其他棋谱命令。手数为 0 时只输出表头，省略 `--step` 则导出全部落子。[保存题目并核对答案](blog/2026-12-27-replay-puzzle.md)。

从第十手开始改走两步，运行 `node demo/validate-replay.mjs --step 10 --play 'G1,C1' demo/examples/bridge.csv`。工具保留前十手，自动补上手数和颜色，输出一份新的 CSV。省略 `--step` 会从输入棋谱末尾接着走。续走中任何一步不合法，都不会输出棋谱。[查看两种落子顺序的结果](blog/2026-12-28-replay-continuation.md)。

比较两份棋谱，运行 `node demo/validate-replay.mjs --compare first.csv second.csv`。工具会报告第一处不同的手数和双方落点；省略第二个文件时从标准输入读取。退出码 `0` 表示落子序列相同，`2` 表示两份合法记录有差异，`1` 表示参数、读取或校验出错。[用示例棋谱试一下](blog/2026-12-24-compare-replays.md)。

查询导入棋谱中的落子手数，运行 `node demo/validate-replay.mjs --at E5 demo/examples/shared-e1.csv`，结果是 `E5: move 8, white`。在 `--at` 前加上 `--step 7`，结果是 `E5: empty`，因为第七手后白棋还没落到这里。

想知道示例棋盘上某颗子是哪一手下的，运行 `node demo/replay-sample.mjs --at H8`，会得到 `H8: move 9, black`。查询空交点 `O15` 会得到 `O15: empty`。列为 A–O，行号为 1–15；列名不区分大小写。

也可以只查询前几手：`node demo/replay-sample.mjs --at H8 8` 输出 `H8: empty`；把最后的 `8` 换成 `9`，输出 `H8: move 9, black`。手数 `0` 表示尚未落子，省略手数则查询终局。

核对一条回答中的手数与坐标，运行 `node demo/replay-sample.mjs --check 7 G8`。把 G8 改成 H8，可看到声称位置和实际落点相差一列。

要比较两个回放时刻，运行 `node demo/replay-sample.mjs --between 7 9`。它从第 7 手结束后的棋盘开始，列出新增的第 8 手白棋 G9 和第 9 手黑棋 H8。相同步数表示没有新增落子；起点晚于终点会报错。

检验 Java 21 / Maven 3.9 和 Node.js 20+ 下的公开代码：

```bash
mvn -B -f backend/pom.xml verify
node --test demo/tests/model.test.mjs
```

两组测试不需要 MySQL、云服务、API Key 或账号。第一次构建 Maven 会下载公开依赖。依赖及来源见[说明](docs/sources.md)。

## 开发记录怎么读

[项目博客](docs/blog/README.md)用具体问题记录项目里的技术取舍。最新文章是[《只有一个获胜落点，为什么能画出两条胜线？》](blog/2027-01-02-cross-win.md)。

公开仓库于 2026-11-18 从经筛选的项目代码建立。[开发时间线](docs/development-log.md)记录原工程中已核对的真实日期与成果；早期日期是历史整理，不是补造的公开提交。之后本仓库的真实变化可以直接在 `main` 的提交记录查看。
