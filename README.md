# 小小厨房下班啦！

一款 Cocos Creator **3.8.8** 制作的二维仓鼠生活经营游戏。开场后回到渡口小屋，在料理台合成食物、接订单赚花生。七天里，邻居的拜访、天气和玩家的选择会改变小屋陈列、来电内容和夜厨房的开业方式。

从主页「外出」进入河岸地图。菜园有粮仓，钓场有泡泡打捞，集市有装盘和旧物修补，早餐档可以掌勺。差事随日期和剧情开放，完成后回到原地点。[首周生活与人物](docs/HOME-FIRST-WEEK.md) · [二合料理台](docs/MERGE-KITCHEN-DESIGN.md)

## 从这里继续

- [已确认的微信餐厅 Demo 1.0.1 与历史包](docs/DEMO1.md)
- [当前架构与资源位置](docs/ARCHITECTURE.md)
- [待制作事项](docs/BACKLOG.md)
- [美术与动画规范](docs/standards/ART.md)
- [本版十个界面实拍](art/illustrated-ui/verification/gameplay-overview.jpg) · [三种屏幕尺寸的对照与测量](art/illustrated-ui/verification/cross-pages/README.md)
- [换机与技能用法](docs/换机与环境配置.md)
- [历史档案及恢复](docs/HISTORY.md)

用Dashboard打开本目录，固定3.8.8，等待导入后预览 assets/scene/main.scene。MCP端口31388。新机器安装Node22+，执行 npm run setup；详细配置见换机文档。

```sh
npm test
npm run typecheck
npm run verify:wechat
```

进度、体力、引导、声音设置暂存各设备本地，尚无云存档。微信新用户空存档已在1.0.1修复，不通过清档掩盖异常。

日常只修改assets/scripts及对应资源；构建/生成命令见架构文档。不要运行历史生成器覆盖现有场景或已确认关卡。上传/发布需要单独明确授权。
