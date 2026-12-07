# 手绘界面跨页终检

截图来自 Cocos Creator 3.8.8 浏览器预览。每次测试使用独立浏览器上下文，默认从实际走完七章的角色进入。标准画幅为 720 × 1280，长屏为 393 × 852，平板为 820 × 1050。菜单专项另在 390 × 844 上核对触点。

| 玩家实际操作 | 实景与结果 |
| --- | --- |
| 从家园外出，在地图打开街坊差事牌 | 五张卡分别带玩家到菜园、夜厨房、钓场或集市。到场后点击对应的作物、炉灶、鱼漂、餐盒或修补物件，才进入选关。差事牌的齿轮打开设置，返回回到地图。[差事牌与五个选关页](games-contact.jpg) |
| 进入五种差事并返回 | 早餐实际按向右、向上两次滑动完成首关，出现通关纸和奖杯。餐盒分装切换两章后开局。谷仓清点从第一关返回菜园。河面打捞恢复暂停后再次暂停，可直接回钓场。旧物修补完成后回到集市，重进只点亮实际完成的第一关。[各玩法现场](workshops-contact.jpg) · [菜单往返记录](../../../../docs/verification/menu/routes.json) |
| 打开设置、体力、暂停与结算 | 拼图胜利后体力仍满，另进一局主动退出使体力变为 9/10。点击预览奖励恢复到 10/10，画面明确显示测试版免广告。[设置、体力与弹窗](controls-contact.jpg) · [领奖反馈](reward-response.jpg) |
| 选装盘章节或用魔法棒选拼图 | 两章名称及分页提示均落在对应卷轴内。魔法棒的短提示按实际纸面宽度排版。[装盘章节实拍](section-detail.jpg) · [修补选择](jigsaw-wand.jpg) · [调整前](before/wand-title-wide.jpg) |
| 从河岸地图到地点经营 | 实际开业存档依次到菜园、钓场、集市和夜厨房。给绵绵端出清汤小面并看到当晚开席记录。手机长屏和平板均实拍钓场水面和浮漂。[地点经营截图](town-contact.jpg) |
| 在菜园选种、在夜厨房点菜 | 依次点选三种种子及三道菜。六个状态按原画面截取，测量同组的三个点击范围，核对菜名和选中标记。[六次点选](choice-detail.jpg) · [调整前的菜牌](before/night-menu-selection.jpg) · [调整前的种子签](before/garden-seed-selection.jpg) |
| 首日新档查看尚未开放的工作 | 首日可从差事牌到谷仓清点，集市仍提示条件。首周后补测五处路线。[分期开放验证](../town-work/routes.json) |

[总检查](latest-check.json)、[玩法和弹窗测量](games-metrics.json)、[地点测量](town-metrics.json) 和 [独立钓场暂停检查](bubble-metrics.json) 保留各次实际画幅、按钮边界、文字与原图比例。可见的单行控件文字按渲染字号估算字形范围，并结合原尺寸截图检查。谷仓底部露出的瓶肩属于候补队列。

运行 `node tools/verify-banner-menu.mjs` 检查差事牌、滚动和实体触点。运行 `node tools/verify-illustrated-cross-pages.mjs` 检查五种玩法，加 `--town` 检查四个地点，加 `--bubble` 独立检查打捞。最后运行 `python art/illustrated-ui/verify-cross-pages.py` 重建对照图。
