---
name: minicooking-context
description: 在 MiniCooking 小游戏合集工程中接手新对话、按定稿修改玩法或界面、交付美术及维护已确认决定时使用。按当前任务只读取对应专题。
---

# 小小厨房项目交接

先确定本次请求涉及哪个页面或玩法。家园为生活经营主线，料理台为二合日常。餐厅、装盘、囤粮、泡泡和拼图从小镇的对应地点进入。用户最新明确决定优先；源码用于核对实际实现，待办和旧聊天不作为新需求。

| 本次涉及 | 按需读取 |
| --- | --- |
| 首页、选关、弹窗、图标、参考稿、切图与清理 | [界面与美术](references/ui-art.md) |
| 板栗、广告、存档、GM、声音、编辑器、发布检查 | [共用系统](references/systems.md) |
| Demo1 单厨师滑行做菜 | [餐厅闯关](references/restaurant.md) |
| Demo2 拖动食品和餐盒 | [装盘收纳](references/packing.md) |
| Demo3 收集颗粒、传送带与补瓶 | [仓鼠囤粮](references/harvest.md) |
| Demo4 渡口打捞泡泡玩法 | [泡泡囤粮](references/bubble.md) |
| Demo5 滑块拼合与奖杯演出 | [仓鼠拼拼屋](references/jigsaw.md) |

只改选关按钮时读界面专题；改餐厅复活时读餐厅与共用系统；调整传送带手感时读仓鼠囤粮。冻结的 Demo1 发行基准位于 releases/demo-1，和当前开发版分开。

以 Cocos Creator 3.8.8 工程实际预览验收。交接时只更新发生变化的专题，新决定替换被取代的段落。探索方案留待用户决定，现有关数与配置属于实现快照，涉及修改时核对当前代码。
