# 当前微信交付核验

## 家园启动与按需加载

以 Creator 3.8.8 预览中的全新浏览器存储启动家园，等待 2.2 秒，主角衣帽间模板已就绪。料理台面包、餐厅工作动画及顾客模板、粮田背景、拼图引导仓鼠、小镇地图、菜地与泡泡爆裂贴图仍未进入资源缓存。随后从合集或家园依次进入料理台、小镇、拼图、粮田、装盘、泡泡、餐厅，七个页面均创建成功，浏览器异常数为 0。复跑入口为 `node tools/verify-startup-packs.mjs`。两张由主场景直接引用的餐厅预览图继续随场景导入。

家园已停用的第二套衣帽部件、旧门口底图和旧家园底图共 30 张，合计 3,902,184 字节，经 Creator 资产数据库移除。原始导出图和 UUID 元数据保存在 `art/home-social/source/retired-home-assets.zip` 与同目录 `room.png`、`room.png.meta`。运行中的衣帽间 24 张部件与动画引用仍然有效。囤粮改用公共「选关」控件后，另移除旧木牌 25,321 字节，旧图和 UUID 在 `art/illustrated-ui/source/restaurant-harvest/previous.zip`。

## 体积、文件与历史版本

`npm run verify:wechat:source` 遍历带公开路径的资源、场景和其 UUID 依赖。`-- --measure-media` 使用交付编码参数逐文件测量。2026-12-07 餐厅 46 件新版棋盘和控件、衣柜五件穿戴、25 个手绘角色动作及拼图旧演出清理合入后，共 829 项、88,944,902 源字节。其中 768 份图片和音频编码为 26,122,253 字节，占 24.91 MiB。家园 94 项的媒体占 5,334,238 字节，二合 30 项的媒体占 638,332 字节，27 段音频占 4,539,040 字节。十张候选穿戴单列为 75,093 字节的衣柜媒体组。编码测量按可改写的独立图片描述文件估算。引擎、脚本、导入清单及其他文件仍需通过本次 Creator 产物计入项目的 4 MiB 主包与 30 MiB 总包预算。最终本地复核使用 `npm run verify:wechat`。[源资源与逐组编码测量](wechat-current-source.json)

冻结的 1.0.1 目录核到主包 1,944,509 字节、整包 29,472,724 字节，1,025 个导入文件和 530 个原生文件全部通过版本哈希检查。在上述 829 项检查点，旧包缺少当前 393 项资源。1.1.2 历史上传记录为 30,887,899 字节。当前微信产物大小待下一次获准构建后测量。仓库保留音频源件与处理记录，原库来源为用户指定的本地音频库。上线商用范围仍需权利方或持有授权的运营方确认。

公共按钮、纸面、状态和导航共保留 9 张唯一正本，27 个逐字节相同的副本合计 4,015,294 源字节。Creator 先将 5 处预制体 SpriteFrame 引用换成正本 UUID，再从资源库清理副本。本检查点在公开的 `resources/art` 目录逐张核对 PNG、JPEG 的 SHA-256，内容相同的图片组数为 0。原副本及其元数据保存在 `art/illustrated-ui/source/retired-shared-ui.zip`。[公共美术迁移记录](../../art/illustrated-ui/verification/shared-art-migration.json)

餐厅复用公共加工条、返回图符、爪印与原有的步数用尽插图，撤出 5 张旧图，共 874,728 源字节。移除前逐项核对 Creator 注册 UUID，并对 61 份场景、预制体与序列化资产检查长短 UUID，引用数均为 0。压缩包保存原图片、元数据与注册号。[本轮移除记录](../../art/illustrated-ui/verification/restaurant-retired.json)

## 市场激励视频

`assets/resources/config/framework.json` 的 `wechatRewardedAdUnitId` 留空。正式微信环境具备本小游戏的激励视频广告单元后，完整播放且收到 `onClose({isEnded:true})` 才结算。预览/开发/体验支持有标记的测试领取。发奖读取当前存档并消费指定营业日小费，同一份收据重复关闭、退回并重进、重启均不能重复领取。

执行 `node --import ./tests/register.mjs --test tests/platform.test.mjs tests/wechat-delivery.test.mjs` 与 `node --import ./tests/register.mjs tools/verify-market-reward.mjs`。在隔离浏览器中分别覆盖开发预览领取和模拟正式 SDK 的取消、错误、跨日返回、重复成功回调、再次进入和重启。真实广告的启用、填充率、播放与前后台行为，待拥有该小游戏流量主权限的运营人员提供有效广告位后在微信真机验收。[腾讯广告小游戏流量主开通指南](https://training.tencentads.com/uploads/202406/p3QdnttL_FhMfKa.pdf#page=8) · [腾讯广告激励视频接口说明](https://training.tencentads.com/uploads/202406/EPLBpxYt_5dDA71.pdf#page=27)

体力页使用同一激励按钮。正式环境未配置广告位时，恢复中的体力仍显示余额与倒计时。预览显示“测试 +5”，7/10 领取后封顶到 10/10，重进保持已满。余额已满时按钮停用。[正式环境未配广告位的预览](../../art/illustrated-ui/verification/restaurant-harvest/room-energy-glass-release.json)
