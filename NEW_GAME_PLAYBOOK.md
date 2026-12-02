# 桌游工作台 · 新增一款桌游的标准研发与验收规范（NEW_GAME_PLAYBOOK）

> **使用方式**：今后每当老大提出要新增一款桌游（例如《风声》《富饶之城》《现代艺术》等），AI 助手在动手写代码前**必须先通读本规范**，严格按以下 10 个阶段与硬性验收门禁逐项落地，避免重踩过往探讨中已经解决的所有设计与工程坑点。

---

## 一、平台全局总原则（不可违背的底线）

1. **统一品牌命名**：平台统一命名为 **「桌游工作台」**（英文代号 `DeskGame`），不添加任何冗余修饰前缀。
2. **瘦客户端 + 服务端绝对权威**：所有发牌、随机、规则校验、胜负计分、隐藏信息隔离必须由服务端纯函数状态机完成；前端只根据 `PlayerView` 与 `availableActions` 渲染画面并派发指令。
3. **无公网域名直连兼容**：保持单端口前后端一体托管（默认 `0.0.0.0:3001`）、非 HTTPS 剪贴板兼容与断线快照恢复；所有更新只需房主重新编译重启，好友端刷新浏览器即热更新，无需重装客户端。
4. **AI 娘全明星生态**：默认头像库与全部人机陪练（`BOT_PERSONAS`）统一使用 **ZipZipPipe 等社区原版 AI 娘形象**（已收录 14 位：Gemini / ChatGPT / Claude / Grok / DeepSeek / 千问 / GLM / Kimi / 豆包 / Llama / 混元 / MiniMax / Mistral / MiMo）；若引入网上已有经典形象，**优先使用合规原图并注明原作者署名与非商业协议，不擅自重画**。

---

## 二、每推一款新桌游的 10 步标准工作流

### 第 1 步：正版规则深度调研与 DLC 规划
- **明确官方完整规则**：联网或查阅官方说明书，核准以下 6 项核心机制后再建表：
  1. 支持人数范围（含扩展动态人数上限）与座次含义（固定顺时针 / 动态换座 / 队长顺延）；
  2. 公开信息 vs 隐藏信息严格边界（哪些公开摆桌面、哪些仅本人可见、哪些暗抽/暗投）；
  3. 完整阶段流转与所有**中断/响应子阶段**（如弃牌、谈判、投票、群架站队、终局刺杀）；
  4. 终局触发条件、完整算分公式与**平分决胜规则**；
  5. 玩家核心博弈动作列表（主行动 / 自由行动 / 响应动作）；
  6. 挑选 **2–4 个最经典、可自由开关的官方扩展 / 变体 DLC**，供房主建房时勾选组合。

---

### 第 2 步：共享契约与静态字典（`packages/shared/src/games/<gameId>/`）
- 建立标准模块文件：`cards.ts` / `roles.ts`（静态字典）、`dlcs.ts`（扩展元数据与配置）、`schemas.ts`（Zod 指令校验）、`types.ts`（`PlayerView`、`AvailableActions`、`DomainEvent`）、`index.ts` 并从 `packages/shared/src/index.ts` 导出。
- **关键避坑（桌面可见性）**：凡是实体桌游中**公开摆在玩家面前的牌/装备/标记/历史记录**（如《宝石商人》的 `purchasedCards`、`bonuses`、《怒海求生》的 `equippedCards`、《阿瓦隆》的 `voteHistory`），**必须在 `PlayerPublicView` 中完整下发给所有玩家**，确保前端能画出每个对手桌面上的真实物件。
- **反作弊铁律**：任何秘密身份、暗手牌、牌堆顺序、未公开暗投结果，严禁出现在他人或观战者的 `PlayerView` 中。

---

### 第 3 步：服务端权威状态机、注册与 AI 娘陪练（`packages/server`）
1. **纯函数引擎**：在 `packages/server/src/games/<gameId>/` 实现 `IGameModule`（`setupGame`、`validateCommand`、`applyCommand`、`projectViewForPlayer`、`projectViewForSpectator`、`extractMatchResult`），所有随机必须走 `DeterministicRNG`。
2. **注册到平台**：在 `packages/server/src/app.ts` 的 `createDefaultRegistry()` 中注册新模块（自动接入游戏目录、建房、断线恢复、房主一键关闭/清退重开与 SQLite 战绩归档）。
3. **补齐 AI 娘陪练策略**：在 `packages/server/src/platform/bot-runner.ts` 为新游戏编写 `choose<Game>Command` 决策逻辑，使任意人数不足的房间都能一键添加 **AI 娘** 陪练并跑通完整对局（含所有子阶段与 DLC）。
4. **开局仪式暂停门禁**：确保新游戏遵循 `ceremonyPendingUsers` 机制——在人类玩家看完开局动画/发牌/身份抽签之前，AI 娘陪练**严禁抢先出招**。

---

### 第 4 步：自动化测试门禁（Vitest Gate）
- 在 `packages/server/src/games/<gameId>/__tests__/` 至少编写两套测试：
  1. `<gameId>.test.ts`：覆盖正常流程、非法操作拦截、隐藏信息防作弊断言、平分/终局算分边界，以及至少 1 局完整对局跑通；
  2. `<gameId>-dlcs.test.ts`：覆盖各个官方 DLC 开关组合与特殊规则分支。
- 同步更新 `packages/server/src/__tests__/platform-e2e.test.ts` 中的游戏目录断言。

---

### 第 5 步：定制高质感视觉原画资产（`packages/web/public/assets/`）
- 为新游戏配置一整套视觉风格统一的美术资源：
  - 书架 3D 立体盒装封面：`packages/web/public/assets/shelf/box_<gameId>.jpg`
  - 牌桌主背景图：`packages/web/public/assets/<gameId>/table_bg.jpg`
  - 核心角色立绘 / 卡牌底画 / 关键物件插画：`packages/web/public/assets/<gameId>/*.jpg`
- **美术生成铁律**：
  - 所有 AI 生成原画 Prompt 必须明确要求 **ZERO text, ZERO letters, ZERO numbers, ZERO watermarks**，文字与数字全部由前端代码叠加渲染；
  - 所有图片上线前统一压缩缩放为合适尺寸（封面/背景 ~100KB 内、头像/立绘 ~30–50KB 内），保障局域网与 Tailscale 异地联机秒开。
- 配套绘制该游戏专属的 **主题色系**（在 `GameTooltip.tsx`、`OjoControls.tsx`、`TactilePrimitives.tsx` 注册 `<gameId>` 主题）与专属 **SVG 矢量组件图标**（`packages/web/src/design/<Game>Icons.tsx`）。

---

### 第 6 步：UNO / 斗地主式图形化牌桌 UI（核心体验红线！）
在 `packages/web/src/games/<gameId>/<Game>Stage.tsx` 实现前端画布时，必须逐条满足以下 **7 条硬性设计规范**：

1. **四角 / 环绕大桌面布局（参考 UNO / 斗地主 / 实体桌游）**：
   - 自己（当前玩家）永远旋转锚定在 **正下方主位**；
   - 其他玩家根据实际人数（2–10 人）自适应放大分布在 **顶部、左上、右上、左翼、右翼** 角落或圆桌环绕位，把公共牌区/版图围在正中央；
   - **对手桌面清晰可见**：对手买下的卡牌、叠层加成、装备、手牌数、血量、积分等公开信息直接大面积摆出来，不必逐个悬停才看得到。
2. **极简少字、图形优先**：
   - 禁止在主牌桌上堆砌大段说明文字或冗长纯文字标签；
   - 优先使用 **迷你实体卡排、彩色宝石/筹码、红心血条、战力盾牌、火漆印、装备图标、角色头像** 表达状态，按钮尽量用「大图标 + 2–4 字短动词」，所有详细规则与数值拆解统一放进悬停 Tooltip。
3. **强烈的「当前回合 / 队长 / 待响应者」聚光灯高亮**：
   - 只要 `view.pendingInteraction.expectedActors.includes(playerId)`，该玩家对应的角落席位必须亮起 **明显脉冲发光边框（`.turn-spotlight-gold` / `.turn-spotlight-ocean`）+ 悬浮跳动行动徽标（如 `⚡ 你的回合 / 行动中`）**；
   - 若游戏存在「队长 / 庄家 / 领航员」等核心身份，必须给予 **超大悬浮金冠徽章（`.leader-crown-float`）+ 强发光边框 + 中央桌面同步指示**，扫一眼 0.1 秒即识别。
4. **大字号护眼可读（禁止蚂蚁字）**：
   - 遵守 `packages/web/src/index.css` 的大屏响应式根字号体系（`16px → 17.5px → 18.5px → 20px`）；
   - 严禁在昵称、点数、费用、按钮、关键状态上使用 `9px–10px` 蚂蚁字，确保桌面大屏（`1440×900` / `1920×1080`）一眼看清不费眼。
5. **异形实体质感 + 100% 全按钮悬停解释**：
   - 使用切角票券（`.ticket-notch`）、金属护盾（`HeaterShieldBadge`）、雕花角饰（`OrnateCornerBrackets`）、燕尾返回键（`SwallowtailButton`）等立体质感部件，不只做廉价发光细边框；
   - **硬性验收红线**：页面（含所有弹窗、工具栏、卡牌、头像）上**每一个 `<button>` 必须挂载 `{...tip(title, desc, badge, theme)}`**，确保 `document.querySelectorAll('button:not([data-tip-title])').length === 0`。
6. **玩家头像 & 防偷窥机制**：
   - 全桌座位、聊天日志、结算榜单均通过 `resolveUserAvatar(playerAvatars?.[id], id)` 统一展示玩家的 AI 娘 / Q 版头像；
   - 含秘密身份/底牌的游戏，必须实现 **「按住查看、松手加密合盖」防偷窥控件**（如防窥怀表 / 暗夜秘卷）。
7. **底栏零遮挡安全间距**：
   - 底部个人主位需为右下角悬浮工具栏（关闭房间 / 界面教程 / 开局仪式 / 喊话日志 / 规则书）留足水平或底部呼吸空间，绝不相互遮挡。

---

### 第 7 步：仪式感开局动画（`<Game>OpeningCeremony.tsx`）
- 在 `packages/web/src/games/<gameId>/<Game>OpeningCeremony.tsx` 实现多阶段开局仪式，并在 `GameTableShell.tsx` 挂载：
  1. **阶段 1（视觉玩法导览）**：图文速览本局核心目标与已开启的 DLC；
  2. **阶段 2（独立角色/身份抽签界面，如适用）**：含隐藏角色/职业的桌游，**必须设计独立的角色抽取与 3D 翻牌揭示界面**，让玩家清楚感受到自己抽到了哪个身份/角色，绝不草率跳过直接开局；
  3. **阶段 3（舒缓发牌/布阵动画）**：采用多拍清晰节奏的发牌/发物资/落座动画，同时右上角保留随时可点的「跳过动画」按钮；结束时触发 `onComplete()` 通知服务端解除人机暂停门禁。

---

### 第 8 步：打开游戏自动触发「聚光灯高亮 + 气泡指引」UI 教程
1. 在 `<Game>Stage.tsx` 的 4–6 个核心功能区打上 `data-tour="<gameId>-<section>"` 锚点（至少涵盖：对手桌面区、中央核心牌桌/银行区、你的主操作区、防窥/特殊区，以及公用的右下角 `table-rulebook-btn`）。
2. 在 `packages/web/src/shell/GameSpotlightTour.tsx` 的 `GAME_TOUR_STEPS[<gameId>]` 补全每一步的高亮标题、徽章与通俗气泡讲解。
3. 确认首次进入该游戏、结束开局仪式后会自动启动聚光灯镂空 + 指向气泡教程，并支持右下角 `?` 图标随时重播。

---

### 第 9 步：右下角「精装带图规则书」（`GameRulebookModal.tsx`）
- 在 `packages/web/src/shell/GameRulebookModal.tsx` 为新游戏编写 **4 个图文并茂的书签章节**：
  1. **01 封面与胜负目标**：高清横幅原画 + 人数/定位标签 + 清晰终局与平分规则；
  2. **02 核心回合流程**：用真实游戏组件 SVG 图标拆解每回合怎么玩；
  3. **03 卡牌/机制拆解图解**：可视化展示卡牌数字/图标含义或关键博弈（如谈判/投票/群架/计分）；
  4. **04 角色/图鉴与官方 DLC 百科**：嵌入全部角色/特殊牌高清插画与每个官方 DLC 的图文说明。
- 确认点击牌桌右下角金色 **「规则书」** 按钮可随时优雅翻阅，且内部所有书签与关闭按钮均带悬停提示。

---

### 第 10 步：上架「桌游工作台」书架、全链路验收与同步发布（DoD 清单）
1. **前端注册与上架**：
   - 在 `packages/web/src/games/registry.ts` 注册新游戏懒加载画布、主题与快捷喊话台词；
   - 在 `packages/web/src/views/BookshelfHome.tsx` 上层书架上架 3D 立体游戏盒（如原在下层“馆藏筹备中”，将其升格至上层正式开玩）；
   - 更新 `PROJECT_FRAMEWORK.md` 完成度总表与 `README.md` 已收录桌游清单。
2. **自动化构建与单测门禁**：
   - 执行 `npm run build && npm run build:web && npm test`，必须 **0 编译错误、100% Vitest 测试全绿**。
3. **浏览器实机全流程验收（`1440×900` 桌面端，重启 `3001` 主机后实测）**：
   - 书架页点开新游戏盒 → 勾选 DLC → 添加 AI 娘陪练至目标人数 → 真实开局；
   - 验证 **开局仪式**（含独立身份翻牌/发牌）完整无误；
   - 验证 **自动聚光灯气泡 UI 教程** 每一步高亮定位准确、气泡不裁切；
   - 验证 **右下角精装图文规则书** 4 个章节切换正常、所有插画加载无破图；
   - 验证 **实际走完至少 1–2 个回合交互**（含 AI 娘自动出招、当前回合/队长强高亮、房主关闭房间清退回桌游工作台）；
   - 硬性控制台检查：**0 Console Errors、0 Failed Network Requests、0 Broken Images、`document.querySelectorAll('button:not([data-tip-title])').length === 0`、底栏与右下角工具栏 0 像素重叠**。
4. **同步公开 GitHub 仓库**：
   - 核查 `git status` 无数据库/密钥残留后提交并 `git push origin main`，重启本地 `3001` 主机使新游戏即刻上线可玩！

---

## 三、快速自检清单（交付前逐项打勾）

- [ ] 官方基础规则 + 2–4 个可开关 DLC 已在服务端纯函数实现并注册
- [ ] AI 娘陪练策略（`bot-runner.ts`）已补齐且遵守开局仪式暂停门禁
- [ ] 基础单测 + DLC 单测 + 完整 E2E 测试全部通过
- [ ] 无文字高清原画（书架盒面 + 牌桌背景 + 角色/卡牌插画）已压缩入库
- [ ] 四角/环绕大桌面 + 少字多图 + 强回合/队长高亮 + 大屏清晰字号已落实
- [ ] 独立开局仪式（含角色翻牌/舒缓发牌）已接入 `GameTableShell`
- [ ] `data-tour` 锚点 + 聚光灯气泡教程已接入 `GameSpotlightTour`
- [ ] 右下角精装 4 章节图文规则书已接入 `GameRulebookModal`
- [ ] 全页面 `button:not([data-tip-title]) === 0` 且底栏与右下角按钮零遮挡
- [ ] 浏览器 `1440×900` 实机开局验通、无报错破图，已同步推送至 GitHub
