# 棋谱第四手落在 O15，应该回看哪一手？

2026-12-03

白棋先下在右下角 O15。黑棋随后在 B1 落子，白棋又下在 O15。四行棋谱的手数连续、颜色交替。逐手摆到棋盘上，第四手遇到了第二手留下的白子。

在仓库根目录用 PowerShell 运行下面的命令。先回放前三手，再加上有冲突的第四手。

```powershell
$opening = @('move,stone,position', '1,black,A1', '2,white,O15', '3,black,B1')
$opening | node demo/validate-replay.mjs
($opening + '4,white,O15') | node demo/validate-replay.mjs
```

三手时终端显示 `Valid replay (3 moves)`。四手时报出 `棋谱包含非法落子：第 4 手重复落在 O15，第 2 手已占用`。从第二行白棋记录开始核对原始对局，就能找到需要检查的两条记录。只凭这份 CSV，还无法判断实际下错的是哪一条。

把最后一个坐标改成紧邻的 O14，再运行一次。结果是 `Valid replay (4 moves)`。校验器逐手检查棋盘，仅在落点已被占用时回查该格最早出现的手数。
