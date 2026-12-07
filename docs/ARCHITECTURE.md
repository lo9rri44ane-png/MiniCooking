# 当前工程地图

| 内容 | 路径/入口 |
|---|---|
| 启动与真实资源进度 | assets/scripts/app/Application.ts |
| 规则、动作事件与求解 | assets/scripts/features/kitchen/Rules.ts、Solver.ts |
| 会话、道具与体力扣除 | Session.ts、Energy.ts |
| 关卡与版本成绩 | CampaignData.ts、CampaignPresentation.ts、CampaignStore.ts |
| 场景演出/订单/客人 | KitchenPages.ts、KitchenActors.ts、CustomerLifecycle.ts |
| Demo4泡泡龙 | features/bubble/BubbleRules.ts、BubblePage.ts；复用harvest/HarvestTransport.ts、HarvestJars.ts |
| 本地存档统一读取 | framework/core/SaveStore.ts 的 readStoredValue |
| 原生模板路径 | framework/cocos/PrefabPaths.ts |
| 2D场景 | assets/scene/main.scene |
| 当前图片与动画 | assets/resources/art/latest |
| 音频 | assets/resources/audio/breakfast |
| 原件、导出、哈希审计 | art/breakfast各版本的source/exports/manifests；audio/breakfast |
| 已确认Demo | releases/demo-1；build/wechatgame-1.0.1 |

表中未写全的TS文件均在features/kitchen目录。玩法/存档是纯逻辑，Cocos适配负责显示与输入。不要将动态注册的资源凭静态搜索判作未用。

## 常用工具

- 源码校验使用 `npm test`、`npm run typecheck` 和 `npm run verify:wechat:source`。最后一项统计 resources、场景及它们在目录外引用的衣帽间部件、动画，并校验 UUID、纹理子资源和引用。可加 `-- --measure-media` 在内存中逐张试算发布压缩体积。
- 当前编辑器构建桥：tools/web-build-editor-v18.mjs；先assertProject，任务完成删除临时桥节点。
- 获得本次构建授权后，由现有 Creator 3.8.8 编辑器生成 `build/wechatgame`。依次执行 `node tools/package-wechat-local.mjs`、`python tools/optimize-wechat-audio.py` 和 `node tools/finalize-wechat-local.mjs`。第一步检查本版资源 UUID 和可加载路径，准备 `build/wechatgame-dev`。最后一步在独立副本完成分包、预算和引用检查，合格目录为 `build/wechatgame-local`。三个命令分别支持传入「原始目录 准备目录」「准备目录」「准备目录 最终目录」，目录位于 build 下。报告按产物命名并放在其旁边。历史包保留原处。
- 图片副本保留原尺寸。逐张比较量化 PNG、无损重编码，对于完全不透明且有独立格式说明的图片也比较 JPEG。选择像素加权 PSNR 达到 36 dB 的较小文件。PCM 音频副本最高 22.05 kHz。配置中的原生文件和导入文件版本、入口脚本及 settings 引用同步更新。
- 家园首屏使用公共图、已选装修和主角衣帽间预制体。进入具体玩法后再加载所需模板和动画。微信副本将料理台、人物帧、五款小游戏、小镇地图及地点的大图和音频按用途放进微信托管的媒体分包，Creator 请求文件时等待对应的 `wx.loadSubpackage`。两个挂在主场景上的餐厅预览底图继续随场景加载。
- `npm run verify:wechat` 核对本版微信副本，逐一匹配源码、导入清单、磁盘文件、分包路由与 MD5，检查项目主包 4 MiB、总包 30 MiB 预算。复核冻结包可显式执行 `node tools/verify-wechat-package.mjs build/wechatgame-1.0.1 --historical`，会列出相对当前源码缺少的资源数量。正式大小仍以微信开发者工具校验为准。上传、设体验版、正式审核按当次授权操作。
- 图像脚本用sharp（ART_SHARP_MODULE可指向本机依赖）；微信音频副本处理用Python/numpy；旧动画/标定生成器归档，新增美术遵循ART规范。
- 历史author/迁移脚本不得直接重跑；备份ZIP含其原相对路径，需要复现时按历史索引选择性恢复。

不删除正在使用的Creator library/temp，也不把它们提交版本库。默认不重新生成已确认关卡；若需调整，保留前40关及版本隔离，并证明每个机关有效。

## 微信激励视频

由这个小游戏的管理员在微信公众平台开通流量主，在广告位管理中新建小游戏「激励广告」，将平台下发的广告单元 ID 填入 `assets/resources/config/framework.json` 的 `wechatRewardedAdUnitId`，随下一次获准构建导入。当前配置为空。平台账号授权、广告位状态与真实填充需由该账号确认。[微信广告小游戏流量主开通指南](https://training.tencentads.com/uploads/202406/p3QdnttL_FhMfKa.pdf#page=8)

Creator 预览、微信开发版与体验版沿用显式测试免广告。正式渠道经 `wx.createRewardedVideoAd` 加载并展示，收到 `onClose` 的 `isEnded === true` 后才向发起方返回完成。取消、加载失败、展示失败都保留原收益。已交付的集市预订篮在读档后可继续领追加小费，回执日期和付款一起写入本地存档。[微信广告激励视频操作指引](https://training.tencentads.com/uploads/202406/EPLBpxYt_5dDA71.pdf#page=27)

本地回归用 `node --import ./tests/register.mjs tools/verify-market-reward.mjs`。脚本在独立浏览器上下文运行，模拟 SDK 的配置只注入该次请求。真机填充、播放、取消、前后台切换和开发者工具包体检查另行验收。
