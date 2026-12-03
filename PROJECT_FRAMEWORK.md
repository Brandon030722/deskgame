# 私人线上桌游平台（DeskGame）项目架构与开发框架规范

> **文档版本**：`v1.0.0`  
> **立项日期**：`2026-12-01`  
> **技术栈概览**：`Node.js + TypeScript + Fastify + Socket.IO + React + Tailwind CSS + SQLite + Docker`  
> **首批目标游戏**：《宝石商人（Splendor）》、《怒海求生（Lifeboat）》  
> **文档定位**：本项目唯一基准架构宪章与研发规范。后续所有平台底座建设、游戏插件开发、联调测试与服务器部署，均严格以本文档为准绳。

---

## 第一章：项目目的与项目目标（Project Purpose & Goals）

### 1.1 项目目的（为什么做）

1. **打造熟人专属的私密线上娱乐空间**  
   面向本人与好友群体的线上桌游聚会平台。无需下载安装客户端，也无需注册繁琐的商业平台账号，好友通过浏览器点开服务器链接、输入约定口令与昵称即可快速组局开玩。
2. **国内热门与经典桌游的数字化收集**  
   解决线下桌游受限于异地聚会难、铺场洗牌发牌繁琐、复杂规则与终局计分容易出错、物理暗牌易被偷看等痛点，将国内玩家群体中口碑极佳的经典桌游逐步搬至线上，形成可持续扩充的私人桌游收藏库。
3. **自主可控与低成本长期运行**  
   整套平台面向单台轻量云服务器（如 2C2G 或 2C4G）设计，通过 Docker 容器一键托管，数据库单文件落盘可控，无第三方商业平台的广告干扰、房卡收费或房间时长限制。

### 1.2 项目目标（做到什么程度）

#### 1. 业务阶段目标

- **通用平台底座解耦**：建成一套与具体桌游规则完全解耦的通用平台底座，涵盖“口令门禁登录 + 游戏大厅 + 房间创建与 6 位短码加入 + 开局前座位与准备管理 + 断线重连 + 战绩留存”。
- **首批双范式标杆游戏闭环**：完整落地两款机制迥异的代表性桌游，以验证框架对“德式公开策略博弈”与“美式隐藏身份及多方中断互动”两类核心桌游范式的承载能力：
  - **《宝石商人》（璀璨宝石 / Splendor，2 至 4 人）**：验证公共市场卡池、牌堆暗牌保护、银行筹码与折扣资源守恒、发展卡保留与购买、贵族自动访问及多选抉择、15 分触发同轮次终局结算等机制。
  - **《怒海求生》（救生艇 / Lifeboat，4 至 6 人）**：验证动态座位排序（船头至船尾）、秘密身份底牌（挚爱卡与死敌卡）、按座次轮传挑牌（物资阶段）、请求-响应-多人站队战斗（换座与抢劫中断状态机）、航行暗选与口渴响应窗口，以及复杂终局计分（生还分、财宝分、挚爱生还、死敌死亡、自恋狂与厌世者特殊计分判定）。
- **标准化插件扩充能力**：沉淀出统一的 `IGameModule` 服务端游戏接口与 `GameClientPlugin` 前端画布契约，确保后续接入第 3、第 4 款国内流行桌游时，无需修改大厅、鉴权、持久化和 WebSocket 网关代码。

#### 2. 工程与非功能性目标

- **零作弊面（服务端绝对权威）**：所有逻辑与随机洗牌均在服务端完成，客户端即使抓包也无法获取牌堆顶顺序、其他玩家暗手牌或他人隐藏身份卡。
- **高可用断线重连**：支持手机切后台、浏览器刷新、短暂网络波动甚至服务端进程重启后的牌局无损恢复。
- **跨端响应式体验**：同一套 React + Tailwind CSS 前端同时适配 PC 桌面大屏牌桌与手机浏览器竖屏触屏操作。
- **极简运维与备份**：依托 SQLite（WAL 模式）与 Docker Compose 实现单机一键启停与单文件数据备份。

---

## 第二章：项目整体技术框架（System Architecture & Framework）

### 2.1 技术选型矩阵表

| 架构层级 | 选型方案 | 选型理由与职责定位 |
| :--- | :--- | :--- |
| **工程组织** | `npm workspaces` Monorepo | 零额外全局包管理依赖，原生兼容 Node.js 与 Docker 多阶段构建，天然支持前后端类型共享 |
| **共享契约层** (`packages/shared`) | `TypeScript 5.x` + `Zod` | 统一维护卡牌静态字典、HTTP/WS 协议信封、Zod 运行时校验 Schema、平台与游戏错误码 |
| **后端服务层** (`packages/server`) | `Node.js (v22+/v25)` + `TypeScript` + `Fastify` + `Socket.IO` + `node:sqlite (DatabaseSync)` + `pino` | Fastify 提供高性能 HTTP API 与静态资源托管；Socket.IO 提供房间广播、心跳保活与重连通道；Node.js 原生 `node:sqlite`（WAL 模式）零原生编译依赖提供同步事务落盘；pino 输出结构化日志 |
| **前端表现层** (`packages/web`) | `React 19` + `TypeScript` + `Vite` + `Tailwind CSS` + `Zustand` + `Framer Motion` | React + Tailwind 快速构建 PC 与移动端自适应牌桌；Zustand 实现清晰的状态分片管理；Framer Motion 承担抽牌、筹码移动与换座过渡动画 |
| **测试与质量保障** | `Vitest` + `ESLint` + `Prettier` | Vitest 负责游戏纯函数状态机规则全覆盖单测与整局模拟测试；ESLint 与 Prettier 统一代码风格 |
| **部署与网关层** (`deploy/`) | 多阶段 `Dockerfile` + `docker-compose.yml` + `Caddy` | 容器化隔离运行，Caddy 自动申请与续签 HTTPS 证书并提供 WebSocket（WSS）反向代理 |

### 2.2 系统分层架构图

```mermaid
flowchart TD
    subgraph ClientLayer["1. 客户端层 (响应式浏览器)"]
        PC["PC 桌面浏览器"]
        Mobile["手机浏览器"]
    end

    subgraph EdgeLayer["2. 接入与传输层"]
        Caddy["Caddy 反向代理 (HTTPS / WSS)"]
        Fastify["Fastify HTTP REST 服务"]
        SocketGW["Socket.IO 实时网关"]
    end

    subgraph PlatformLayer["3. 平台核心服务层"]
        Auth["通行证鉴权服务 (邀请口令 + JWT)"]
        RoomMgr["大厅与房间管理器 (RoomManager)"]
        Dispatcher["房间串行指令调度器 (RoomDispatcher)"]
        Repo["快照与日志持久化仓储 (PersistenceRepo)"]
    end

    subgraph EngineLayer["4. 可插拔桌游引擎层"]
        Registry["游戏插件注册表 (GameRegistry)"]
        Contract["统一游戏模块契约 (IGameModule)"]
        Splendor["宝石商人插件 (splendor)"]
        Lifeboat["怒海求生插件 (lifeboat)"]
        FutureGame["后续扩展桌游插件 (...)"]
    end

    subgraph StorageLayer["5. 存储层"]
        SQLite[("SQLite WAL 单文件数据库\nusers / rooms / game_snapshots /\ngame_action_logs / match_results")]
    end

    PC --> Caddy
    Mobile --> Caddy
    Caddy --> Fastify
    Caddy --> SocketGW
    Fastify --> Auth
    Fastify --> RoomMgr
    SocketGW --> Auth
    SocketGW --> RoomMgr
    SocketGW --> Dispatcher
    RoomMgr --> Registry
    Dispatcher --> Registry
    Dispatcher --> Repo
    RoomMgr --> Repo
    Registry --> Contract
    Contract --> Splendor
    Contract --> Lifeboat
    Contract --> FutureGame
    Repo --> SQLite
```

### 2.3 Monorepo 标准目录结构树

后续所有工程初始化与代码编写必须严格遵循以下目录划分，禁止在约定之外散落业务代码：

```text
deskgame/
├── PROJECT_FRAMEWORK.md          # 本项目架构宪章与进度总表
├── package.json                  # npm workspaces 根配置与统一脚本
├── tsconfig.base.json            # 全局 TypeScript 严格模式基准配置
├── deploy/                       # 部署配置 (Dockerfile, docker-compose.yml, Caddyfile)
├── data/                         # 本地开发与容器挂载的 SQLite 数据目录 (gitignore)
└── packages/
    ├── shared/                   # 前后端共享纯类型与常量包 (@deskgame/shared)
    │   └── src/
    │       ├── protocol/         # HTTP DTO、Socket 事件信封、Zod Schema、错误码
    │       ├── platform/         # 用户、大厅、房间、座位通用模型
    │       └── games/            # 各桌游共享定义
    │           ├── splendor/     # 宝石商人卡牌表、动作类型、玩家脱敏视图类型
    │           └── lifeboat/     # 怒海求生角色/物资/航行牌表、动作类型、玩家脱敏视图类型
    ├── server/                   # 后端服务包 (@deskgame/server)
    │   └── src/
    │       ├── app.ts            # Fastify + Socket.IO 组装入口
    │       ├── config/           # 环境变量校验配置
    │       ├── auth/             # 邀请码门禁 + 轻量通行证/JWT 签发
    │       ├── db/               # SQLite 连接、Migration 与 Repository
    │       ├── platform/         # 大厅、房间生命周期、断线重连、串行执行队列
    │       ├── engine/           # IGameModule 核心接口、SeededRNG、GameRegistry
    │       └── games/            # 各桌游纯函数服务端规则实现 (含隐藏状态与单元测试)
    │           ├── splendor/     # setup, validate, reducer, viewProjector, __tests__
    │           └── lifeboat/     # setup, validate, reducer, combatResolver, viewProjector, __tests__
    └── web/                      # 前端应用包 (@deskgame/web)
        └── src/
            ├── api/              # HTTP 客户端与 Socket 单例封装
            ├── stores/           # Zustand 分片状态库 (auth, lobby, room, game, uiDraft)
            ├── shell/            # 平台通用页面与组件 (登录、大厅、房间等待室、顶栏、重连提示、快捷聊天)
            ├── games/            # 按 gameId 懒加载的游戏专属画布插件
            │   ├── registry.ts   # 前端游戏视图组件注册表
            │   ├── splendor/     # 宝石商人桌面/移动端自适应牌桌组件
            │   └── lifeboat/     # 怒海求生救生艇座位条、手牌抽屉、谈判/战斗弹窗组件
            └── utils/            # 通用前端工具函数
```

### 2.4 通信协议与实时同步机制

#### 1. 通道职责划分

| 通信通道 | 路径 / 事件名 | 职责边界 |
| :--- | :--- | :--- |
| **HTTP REST** | `/api/auth/*` | 服务器邀请口令校验、轻量通行证注册/登录、获取个人凭证 |
| **HTTP REST** | `/api/games` | 获取已注册桌游目录、支持人数区间与规则简介 |
| **HTTP REST** | `/api/rooms` | 创建房间、查询公开/好友房间列表、校验 6 位房间码 |
| **HTTP REST** | `/api/matches/*` | 历史对局战绩与结算明细查询 |
| **WebSocket** | `room:join` / `room:leave` / `room:close` / `room:ready` / `room:seat` / `room:configure` / `room:start` | 房间等待室加入离开、房主解散清退与重开、准备状态切换、开局前座次调整、房主开关 DLC 扩展配置、房主启动对局 |
| **WebSocket** | `room:state` / `room:closed` | 房间成员列表、房主归属、在线状态以及房主解散清退全员广播 |
| **WebSocket** | `room:chat` | 房间内快捷预设台词与表情互动广播 |
| **WebSocket** | `game:command` | 客户端向服务端提交游戏指令（携带 `commandId` 与 `expectedSeq`）并获取 `CommandAck` |
| **WebSocket** | `game:view_sync` | 服务端向单个玩家定向推送其专属脱敏视图 `PlayerGameView`（含最新 `seq`） |
| **WebSocket** | `game:events` | 服务端向房间内所有人推送脱敏后的公共领域动画事件 `DomainEvent[]` |

#### 2. 指令执行与视图隔离推送时序图

```mermaid
sequenceDiagram
    actor PlayerA as "玩家 A (客户端)"
    actor PlayerB as "玩家 B (客户端)"
    participant GW as "Socket.IO 网关"
    participant Queue as "房间串行调度器"
    participant Module as "IGameModule 插件"
    participant DB as "SQLite (WAL 事务)"

    PlayerA->>GW: game:command (commandId, expectedSeq, payload)
    GW->>GW: 1. Zod Schema 校验 + Session 提取 actorId
    GW->>Queue: 入队串行处理
    Queue->>Queue: 2. 幂等查重 + expectedSeq 与 expectedActors 门禁校验
    Queue->>Module: 3. validateCommand(fullState, actorId, command)
    Module-->>Queue: 校验通过
    Queue->>Module: 4. applyCommand(fullState, actorId, command, rng)
    Module-->>Queue: 返回 nextState (seq + 1) 与 events
    Queue->>DB: 5. 单事务写入 game_snapshots 与 game_action_logs
    DB-->>Queue: 落盘成功
    Queue-->>GW: 返回 CommandAck (ok: true, seq)
    GW-->>PlayerA: Ack 响应

    par 按玩家独立投影并定向推送
        GW->>Module: projectViewForPlayer(nextState, PlayerA)
        Module-->>GW: PlayerA 专属脱敏视图
        GW-->>PlayerA: game:view_sync (viewA) + game:events
    and
        GW->>Module: projectViewForPlayer(nextState, PlayerB)
        Module-->>GW: PlayerB 专属脱敏视图
        GW-->>PlayerB: game:view_sync (viewB) + game:events
    end
```

### 2.5 首批两款桌游在统一引擎下的核心建模设计

两款游戏机制差异巨大，但通过统一的状态机抽象模型即可在同一引擎下平滑运行。

#### 1. 统一交互焦点模型（`PendingInteraction`）

系统**不采用**简单的单指针 `currentTurnPlayerId`，而是由 `FullGameState` 统一暴露结构化的等待交互描述符：

```typescript
export interface PendingInteraction {
  /** 当前所处游戏阶段标识，如 "SUPPLY_DRAFT" | "COMBAT_SUPPORT" | "DISCARD_GEMS" */
  phase: string;
  /** 本步骤允许/等待做出响应的玩家集合（支持单人回合、顺序响应或多人同时表态） */
  expectedActors: string[];
  /** 交互类型：单人常规行动 | 谈判请求响应 | 多人站队表态 | 强制弃牌/选贵族 */
  kind: 'TURN_ACTION' | 'DIRECT_RESPONSE' | 'MULTI_VOTE' | 'FORCED_CHOICE';
  /** 供前端弹窗与提示语渲染的上下文摘要（如发起抢劫者、目标玩家、受击物资等） */
  context: Record<string, unknown>;
}
```

#### 2. 两款桌游核心机制对照表

| 建模维度 | 《宝石商人（Splendor）》 | 《怒海求生（Lifeboat）》 |
| :--- | :--- | :--- |
| **支持人数** | 2 至 4 人 | 4 至 6 人 |
| **座次含义** | 固定顺时针出牌顺序，决定同轮次末位补齐 | **核心资源与行动权**：船头到船尾动态排位，决定物资挑牌优先权与行动先后顺序，可被换座技能动态改写 |
| **隐藏信息** | 三级发展卡牌堆剩余序列；玩家盲保的牌堆顶发展卡（仅本人可见详情） | 每位玩家的“挚爱卡”与“死敌卡”；手牌物资卡；划船者抽 2 选 1 放回或弃置的航行卡内容 |
| **阶段流转** | 主回合四选一 ->（条件分支：筹码超 10 弃置 / 满足多贵族选一）-> 下一位玩家 -> 15 分末轮补齐结算 | 物资阶段（船头至船尾逐一挑牌传牌）-> 行动阶段（船头至船尾每人 1 行动，触发换座/抢劫拒绝则插入战斗中断子状态机）-> 航行阶段（结算翻牌、落水、口渴喝水响应窗口）-> 累计 4 只海鸥终局计分 |
| **中断状态机** | 轻量分支（仅在自身行动后触发弃筹码或选贵族） | **多层嵌套中断**：行动 -> 发起换座/抢劫 -> 目标同意或拒绝 -> 拒绝则进入战斗声明 -> 全船清醒玩家逐一表态支持攻方/守方/中立 -> 双方打出手牌武器/补强结算伤害与换座/夺牌 -> 回到原行动序列 |
| **终局与算分** | 任一玩家达到 15 分触发末轮，完成后按声望分、发展卡数量决胜 | 4 只海鸥出现立即结算：生还分 + 身上财宝分 + 挚爱生还加分 + 死敌死亡加分（含自恋狂翻倍、厌世者按死亡人数计分、船长/大副/美女等角色修正） |

---

## 第三章：项目前端开发范式（Frontend Paradigm）

后续所有前端页面、通用壳层组件以及每一款新桌游的前端画布，必须严格遵守以下 6 条研发范式：

### 3.1 核心铁律：瘦客户端与纯投影驱动（Thin Client & Server-Driven UI）

- **前端零规则判断**：前端**禁止**编写任何胜负判定、扣费结算、资源折扣计算、摸牌随机、战斗伤害结算等业务规则逻辑。前端唯一职责是将服务端推送的 `PlayerGameView` 渲染成画面，并将玩家操作封装为类型安全的 `GameCommand` 提交给服务端。
- **可执行动作由服务端显式下发（Action Mask）**：界面上哪些按钮可点击、哪张发展卡满足购买条件、哪些座位允许发起交换、战斗期间手牌中哪些牌属于合法出牌，**全部依据 `PlayerGameView.availableActions` 渲染**，从根源上杜绝前后端规则理解偏差导致的操作卡死或报错。

### 3.2 平台壳层（Platform Shell）与游戏画布（Game Stage）严格解耦

- **平台壳层统一接管**：口令登录、昵称设置、游戏大厅、房间链接分享直达（如 `/room/:roomCode`）、开局前准备与座位调整、玩家在线/离线指示灯、断线重连全屏遮罩、顶部对局信息栏、快捷台词与表情互动（服务于《怒海求生》等口头谈判博弈游戏）、赛后战绩弹窗，全部由 `packages/web/src/shell/` 统一提供。
- **游戏画布标准注入 Props**：具体游戏组件仅关注游戏本身，不直接操作 Socket 或房间全局状态，统一接收标准属性：

```typescript
export interface GameStageProps<TPlayerView, TCommand, TDomainEvent> {
  /** 服务端下发的当前玩家专属脱敏视图 */
  view: TPlayerView;
  /** 当前登录用户的玩家 ID */
  myPlayerId: string;
  /** 是否处于观战模式 */
  isSpectator: boolean;
  /** 向服务端提交游戏指令并等待权威回执 */
  dispatchCommand: (command: TCommand) => Promise<CommandAck>;
  /** 待播放的公共领域事件队列 */
  recentEvents: TDomainEvent[];
}
```

### 3.3 状态分层管理范式（Zustand 五大片区严格隔离）

禁止将所有状态堆砌在单一 Store 或散落在组件 `useState` 中，必须按职责拆分为以下 5 个 Store：

1. `useAuthStore`：持久化保存 JWT 通行证、用户 ID、昵称与头像标识。
2. `useRoomStore`：维护房间元信息、房主 ID、房间状态、成员列表与在线/准备态。
3. `useGameViewStore`：仅存放服务端返回的最新权威 `seq` 与 `PlayerGameView`，只允许通过 `game:view_sync` 回调整体替换。
4. `useEventQueueStore`：缓冲接收到的 `DomainEvent[]`，驱动拿宝石、飞牌、换座、扣血等轻量动画与播报提示，防止画面瞬间跳变导致朋友看漏关键操作。
5. `useUiDraftStore`：纯本地临时交互草稿态（例如《宝石商人》中点击第 1 颗、第 2 颗待拿取筹码但尚未点击“确认拿取”）。**强制规则**：每当 `useGameViewStore` 中的 `seq` 发生递增或阶段切换，自动重置 `useUiDraftStore`。

### 3.4 PC 与移动端响应式牌桌布局规范

1. **PC 桌面端（`>= 1024px`）**：采用全景牌桌布局。中央放置核心公共区域（《宝石商人》的三级发展卡矩阵与宝石银行 / 《怒海求生》的船头至船尾救生艇座位条与航行进度）；四周或顶部展示对手公开状态面板；底部常驻本人手牌与主要操作台；右侧设置可折叠的事件日志与快捷聊天栏。
2. **移动浏览器端（`< 1024px`）**：采用单屏无横向滚动条的触控友好设计。顶部为紧凑型对手状态胶囊条（点击可展开浮层查看该对手明牌与宝石数量）；中部为核心公共牌桌区；底部为固定操作栏与可上拉抽屉式的“我的手牌与底牌舱”。
3. **聚会同室防窥交互组件**：考虑到朋友可能线下聚会时围坐在一起用手机联机，针对《怒海求生》的“挚爱卡/死敌卡”及暗手牌，必须提供“默认背面扣置、按住翻转查看、松手自动扣回”的防窥容器组件。

### 3.5 交互反馈与防误触规范

- **指令防连点**：任何游戏指令发起后，按钮立即进入 `pending` 态直至收到服务端 `CommandAck` 或超时提示；每条指令自动生成唯一 `commandId`（UUID/NanoID）。
- **高风险操作二次确认**：对于不可逆或高代价操作（如《宝石商人》弃置多余筹码、盲保牌堆顶牌；《怒海求生》向其他玩家宣战抢劫、使用关键医疗包或结束本回合行动），必须通过本地草稿确认栏或轻量二次确认弹窗防误触。

### 3.6 新桌游前端插件接入标准契约

每新增一款桌游，须在 `packages/web/src/games/<gameId>/` 导出符合以下契约的插件对象并注册至 `packages/web/src/games/registry.ts`：

```typescript
import type { ComponentType } from 'react';
import type { GameStageProps } from './types';

export interface GameClientPlugin<
  TPlayerView = unknown,
  TCommand = unknown,
  TDomainEvent = unknown,
> {
  gameId: string;
  displayName: string;
  /** 游戏画布主组件（支持 React.lazy 按需懒加载） */
  StageComponent: ComponentType<GameStageProps<TPlayerView, TCommand, TDomainEvent>>;
  /** 可选的赛后专属战绩明细渲染器 */
  ResultSummaryComponent?: ComponentType<{ summary: unknown }>;
  /** 供快捷聊天栏使用的游戏专属预设台词（如怒海求生的谈判常用语） */
  quickPhrases?: string[];
}
```

---

## 第四章：后端核心研发与安全规则（Backend Engineering Rules）

后端每一行代码均须严格遵守以下 7 条工程铁律：

### 规则一：服务端绝对权威与四重输入校验流水线

任何来自客户端的 WebSocket `game:command` 请求，必须按顺序通过以下四道校验关卡，任一环节失败立即返回结构化 `GameError`，绝不允许产生半截状态变更：

1. **Schema 语法校验**：使用 `@deskgame/shared` 中定义的 `Zod` Schema 校验载荷结构、类型与数值边界。
2. **会话与身份校验**：从服务端已鉴权的 Socket Session 提取 `actorId`。**严禁信任客户端载荷中传入的任何身份字段**；同时校验该用户为当前对局有效玩家（非观战者）。
3. **时序与交互门禁校验**：校验客户端上传的 `expectedSeq === currentState.seq`（防止过期页面盲操作），并验证 `actorId` 位于当前 `currentState.pendingInteraction.expectedActors` 列表中。
4. **游戏插件业务校验**：调用对应插件的 `IGameModule.validateCommand(currentState, actorId, command)` 验证具体游戏规则合法性。

### 规则二：全量状态与玩家视图物理隔离（Anti-Cheat）

- 服务端内存与 SQLite 数据库保存完整权威的 `FullGameState`，但网络传输层在 TypeScript 类型约束上**严禁**直接下发 `FullGameState`。
- 网关广播循环必须对房间内的每位玩家独立调用 `module.projectViewForPlayer(fullState, playerId)`，对观战席调用 `module.projectViewForSpectator(fullState)`。
- **强制隐私裁剪清单**：
  - 未知牌堆数组必须裁剪为仅包含 `remainingCount: number`；
  - 他人暗手牌数组必须裁剪为仅包含 `handCount: number`；
  - 《怒海求生》的 `loveCard` 与 `hateCard` 在 `phase !== 'FINISHED'` 时仅向对应持有人本人下发，对其他玩家与观战者置为 `null`；
  - 《怒海求生》划船行动中摸取、选留与弃置的航行卡详情对其他玩家隐藏。

### 规则三：游戏引擎纯函数化与零副作用铁律

`packages/server/src/games/` 下的所有桌游模块必须实现统一的 `IGameModule` 契约，且在代码层面**严禁**出现：`import db`、文件或网络 I/O、`Math.random()`、`new Date()`、`setTimeout` 或 `setInterval`。

所有随机洗牌与盲抽必须使用引擎上下文注入的确定性伪随机数生成器 `SeededRNG`（在 `FullGameState` 中记录初始 `seed` 与调用游标 `rngCursor`），从而确保**初始种子 + 历史指令序列 = 100% 可确定性复现任意牌局现场**。

```typescript
export interface SeededRNG {
  /** 返回 [0, 1) 区间浮点数并推进内部游标 */
  nextFloat(): number;
  /** 返回 [min, max] 闭区间整数 */
  nextInt(min: number, max: number): number;
  /** Fisher-Yates 确定性洗牌，返回新数组不修改原数组 */
  shuffle<T>(items: readonly T[]): T[];
  /** 获取当前游标值，用于持久化至 FullGameState */
  getCursor(): number;
}

export interface ValidationResult {
  valid: boolean;
  errorCode?: string;
  errorMessage?: string;
}

export interface ApplyResult<TFullState, TDomainEvent> {
  nextState: TFullState;
  events: TDomainEvent[];
}

export interface GameMetadata {
  gameId: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  estimatedMinutes: number;
  description: string;
}

export interface IGameModule<
  TFullState extends { seq: number; phase: string; pendingInteraction: PendingInteraction },
  TCommand,
  TPlayerView,
  TDomainEvent = unknown,
  TSetupOptions = Record<string, unknown>,
> {
  readonly metadata: GameMetadata;
  readonly commandSchema: ZodType<TCommand>;

  /** 根据参战玩家列表与确定性 RNG 生成 seq = 0 的初始全量状态 */
  setupGame(
    players: Array<{ id: string; name: string; seatIndex: number }>,
    options: TSetupOptions,
    rng: SeededRNG,
  ): TFullState;

  /** 纯函数合法性校验，禁止修改 state */
  validateCommand(state: Readonly<TFullState>, actorId: string, command: TCommand): ValidationResult;

  /** 纯函数状态演进，返回全新 nextState（seq + 1）与公共动画事件列表 */
  applyCommand(
    state: Readonly<TFullState>,
    actorId: string,
    command: TCommand,
    rng: SeededRNG,
  ): ApplyResult<TFullState, TDomainEvent>;

  /** 面向指定玩家的视角投影（严格裁剪他人隐私与牌堆底细） */
  projectViewForPlayer(state: Readonly<TFullState>, playerId: string): TPlayerView;

  /** 面向观战席的脱敏视角投影 */
  projectViewForSpectator(state: Readonly<TFullState>): TPlayerView;

  /** 若游戏已进入终局，提取标准化战绩榜单供平台归档 */
  extractMatchResult?(state: Readonly<TFullState>): MatchSummary | null;
}
```

### 规则四：房间级单写者串行队列与幂等保护

- 每个活跃房间实例必须维护一个独立的异步串行执行队列（`RoomExecutionQueue`）。即使《怒海求生》中多位玩家在同一毫秒提交站队表态指令，服务端也严格按队列顺序逐条原子执行，彻底消除竞态条件与状态覆盖。
- 房间内存维护最近 `N` 条（如最近 100 条）已执行 `commandId` 的 ACK 缓存；若因弱网重传导致客户端重复发送相同 `commandId`，服务端直接返回缓存的 ACK 结果，保证幂等性，绝不重复扣减筹码或重复打出手牌。

### 规则五：SQLite 持久化、快照恢复与断线重连规范

- **数据库初始化参数**：连接打开后立即执行：
  ```sql
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
  ```
- **核心表结构设计**：
  - `users`：用户 ID、昵称、头像标识、密码哈希/恢复口令、创建时间。
  - `rooms`：房间 UUID、6 位短房间码、所属 `game_id`、房主 ID、游戏配置 JSON、状态（`WAITING | PLAYING | FINISHED | CLOSED`）、创建时间。
  - `game_snapshots`：房间 ID（主键）、当前权威序列号 `seq`、全量状态 `full_state_json`、更新时间。每次成功执行指令时，在同一个 SQLite 事务内更新快照并写入动作日志。
  - `game_action_logs`：自增主键、房间 ID、`seq`、`actor_id`、`command_id`、`command_json`、`events_json`、创建时间。用于全流程审计、Bug 复现与战局复盘。
  - `match_results`：归档 ID、房间 ID、`game_id`、参战玩家排名及得分明细 JSON、对局时长、结算时间。
- **断线重连标准流程**：
  - 玩家断开 WebSocket 连接时，平台**不踢出玩家、不中止牌局**，仅广播更新 `room:state` 中的 `online: false`。
  - 玩家刷新页面或切回网络重连时，凭 JWT 重新加入房间频道；若该房间因服务进程重启尚未加载到内存，平台自动从 `game_snapshots` 表懒加载恢复 `FullGameState` 至内存，随后立即调用 `projectViewForPlayer` 向该玩家推送最新权威视图。

### 规则六：通行证安全与私密服务器防护

- **邀请口令门禁**：通过环境变量 `SERVER_INVITE_CODE` 配置好友圈共享入驻口令。新用户首次注册/生成通行证时必须校验该口令，阻挡公网自动化扫描器或无关访客消耗服务器资源。
- **鉴权与限流**：用户身份凭证采用带签名有效期的 JWT，同时用于 HTTP `Authorization: Bearer <token>` 请求头与 Socket.IO `auth.token` 握手校验；配置基础 HTTP 限流（Rate Limit）以及服务器全局最大活跃房间数上限保护。

### 规则七：自动化测试准入门槛（Testing Gate）

任何一款新桌游插件在接入 WebSocket 网关与开发前端界面之前，**必须**先在 `packages/server/src/games/<gameId>/__tests__/` 编写完整的 Vitest 单元测试套件并全部通过，测试必须覆盖：

1. 开局初始化参数与人数边界校验；
2. 游戏内所有合法指令路径与资源守恒断言；
3. 非法越权操作、非当前行动者抢跑、资源不足、错误阶段指令拦截；
4. 终局判定及各类特殊计分边界条件；
5. `projectViewForPlayer` 隐私隔离断言（确认输出 JSON 中不包含牌堆序列、他人暗手牌或秘密身份）；
6. 至少 1 局完整的确定性 RNG 模拟对局全流程跑通（从 `setupGame` 至终局 `extractMatchResult`）。

---

## 第五章：项目进度规划与完成度对照表（Project Roadmap & Master Checklist）

### 5.1 研发阶段路线图（M0 至 M7）

1. **M0（架构立项）**：完成并确认本架构规范文档，锁定前后端范式、引擎契约与目录结构。
2. **M1（工程与契约底座）**：搭建 `npm workspaces` 三包结构，打通 TypeScript 编译、ESLint 规范与 Vitest 测试链，完成平台通用通信协议定义。
3. **M2（后端平台底座）**：完成 SQLite WAL 存储、邀请码鉴权、核心插件引擎 `IGameModule` 调度器与 Socket.IO 房间重连网关。
4. **M3（前端平台壳层）**：完成 Vite + React + Tailwind + Zustand 骨架，交付登录、大厅、等待室链接直达、断线重连遮罩与聊天等平台通用外壳。
5. **M4（首款游戏：《宝石商人》）**：实现规则严谨的德式策略全栈闭环，验证引擎契约、动作掩码（Action Mask）与双端响应式牌桌体验。
6. **M5（第二款游戏：《怒海求生》）**：攻克动态座次、秘密身份防窥、多层嵌套抢劫/换座战斗中断状态机与复杂终局计分，验证框架对高交互聚会桌游的支撑能力。
7. **M6（容器化上线与联调）**：编写 Docker Compose 与 Caddy HTTPS/WSS 部署编排，在多终端环境下完成断网重连与进程重启恢复验收。
8. **M7（长期演进扩展）**：按附录 SOP 持续收集接入更多国内热门桌游。

### 5.2 项目完成度对照总表（Master Progress Checklist）

> **进度更新约定**：本表为项目唯一官方进度追踪表。后续每完成一个子任务并通过对应验收标准（DoD），必须在代码提交时同步将对应条目状态更新为 `[x] 已完成` 并记录完成日期。

| 编号 | 阶段/模块 | 任务名称 | 核心交付物与验收标准（DoD） | 状态 | 完成日期 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `M0-01` | M0 架构立项 | 编写项目架构与开发框架规范 | 完成 `PROJECT_FRAMEWORK.md`，明确目的、目标、系统框架、前端范式、后端规则与验收清单 | `[x] 已完成` | `2026-12-01` |
| `M1-01` | M1 工程底座 | 初始化 Monorepo 工具链 | 完成 `package.json` workspaces、`tsconfig.base.json`、`shared`/`server` 骨架及 Vitest 配置，构建通过（`web` 包待前端阶段初始化） | `[x] 已完成` | `2026-12-01` |
| `M1-02` | M1 共享契约 | 定义平台通用协议与 Zod Schema | 在 `@deskgame/shared` 完成 Auth/Lobby/Room/WS 信封模型、ErrorCodes 与类型导出 | `[x] 已完成` | `2026-12-01` |
| `M2-01` | M2 后端平台 | SQLite 存储与迁移层 | 初始化 `node:sqlite`（`DatabaseSync`, WAL 模式）、建表脚本（`users`/`rooms`/`game_snapshots`/`game_action_logs`/`match_results`）及 Repository | `[x] 已完成` | `2026-12-01` |
| `M2-02` | M2 后端平台 | 邀请码门禁与 JWT 鉴权 | 实现 `SERVER_INVITE_CODE` 口令校验、通行证注册登录 API 与 HTTP/Socket 双端 JWT 中间件 | `[x] 已完成` | `2026-12-01` |
| `M2-03` | M2 后端平台 | 插件引擎内核与串行调度器 | 实现 `IGameModule`、`GameRegistry`、`DeterministicRNG`、`RoomExecutionQueue` 及 `commandId` 幂等缓存 | `[x] 已完成` | `2026-12-01` |
| `M2-04` | M2 后端平台 | 房间管理与 Socket.IO 网关 | 完成建房/6 位短码加入/准备/开局、四重校验流水线、玩家独立视图广播、快捷聊天及进程重启快照懒恢复 | `[x] 已完成` | `2026-12-01` |
| `M3-01` | M3 前端壳层 | 前端基础架构与状态分片 | 完成 Vite + React + Tailwind + Zustand 五大分片 Store、HTTP 封装与 Socket 自动重连管理 | `[x] 已完成` | `2026-12-01` |
| `M3-02` | M3 前端壳层 | 平台通用 UI 页面与组件 | 交付邀请码登录页、实木大书架大厅、等待室（URL 直达）、快捷喊话与日志、断线遮罩与战绩通用弹窗 | `[x] 已完成` | `2026-12-01` |
| `M4-01` | M4 宝石商人 | 共享卡牌字典与协议定义 | 在 `@deskgame/shared` 录入 90 张发展卡与 10 张贵族卡标准静态数据，定义命令与脱敏视图 Schema | `[x] 已完成` | `2026-12-01` |
| `M4-02` | M4 宝石商人 | 服务端状态机与规则单测 | 实现 `IGameModule` 纯函数（拿取/购买/保牌/弃筹码/贵族/末轮结算）、脱敏投影器与全覆盖 Vitest 测试套件 | `[x] 已完成` | `2026-12-01` |
| `M4-04` | M4 宝石商人 | 四大官方 DLC 扩展服务端（可开关） | 接入繁华之城（14 城市版图）、贸易之路（5 公会特权）、东方商路（30 张东方卡）与城堡要塞模块，支持自由组合勾选 | `[x] 已完成` | `2026-12-01` |
| `M4-03` | M4 宝石商人 | 前端响应式牌桌 UI | 完成深褐宝石八角筹码、斜切徽记发展卡矩阵、贵族/城市板、全子阶段弹窗与 Socket.IO 权威同步对接 | `[x] 已完成` | `2026-12-01` |
| `M5-01` | M5 怒海求生 | 共享牌库字典与交互协议 | 在 `@deskgame/shared` 录入 6 名角色、挚爱/死敌、物资牌与航行牌完整数据，定义多阶段命令与脱敏视图 Schema | `[x] 已完成` | `2026-12-01` |
| `M5-02` | M5 怒海求生 | 服务端状态机与战斗结算 | 实现轮传挑牌、换座/抢劫谈判、多人站队战斗子状态机、航行口渴响应与特殊计分，通过防作弊与整局模拟单测 | `[x] 已完成` | `2026-12-01` |
| `M5-04` | M5 怒海求生 | 四大官方 DLC 与 8 人局扩展（可开关） | 接入食人扩展（哈特医生+人吃人）、借酒壮胆（黄夫人+3 烈酒）、10 张天气甲板与嗜血狂鲨变体，最高支持 8 人动态上限 | `[x] 已完成` | `2026-12-01` |
| `M5-03` | M5 怒海求生 | 前端救生艇与博弈交互 UI | 完成异形木质救生艇座次、按住防窥怀表、八耳铜罗盘操作台、抢劫/换座谈判及群架站队、落水/口渴全栈联调 | `[x] 已完成` | `2026-12-01` |
| `M6-01` | M6 部署上线 | Docker 化与 HTTPS 反代编排 | 完成多阶段 `Dockerfile`、`docker-compose.yml`、`Caddyfile`、生产静态托管与 SQLite 数据卷备份脚本 | `[x] 已完成` | `2026-12-01` |
| `M6-02` | M6 联调验收 | 多端联机与容灾验收 | 完成全栈真实联机验收（30 项 Vitest 单测 + E2E 浏览器实时验证口令登录、房间密码、AI 陪练与断线刷新恢复） | `[x] 已完成` | `2026-12-01` |
| `M7-01` | M7 扩展池 | 第 3 款桌游：《阿瓦隆 (Avalon)》全栈接入 | 按 5 步 SOP 完成共享字典、服务端规则状态机与 4 大 DLC（派西维尔/莫甘娜、莫德雷德/奥伯伦、湖上夫人、王者之剑）、暗夜防窥隔离、AI 陪练、单测与卡美洛圆桌 UI | `[x] 已完成` | `2026-12-01` |
| `M7-02` | M7 扩展池 | 第 4 款桌游：《UNO! 优诺》全栈接入 | 严格按 `NEW_GAME_PLAYBOOK.md` 10 步规范交付 108 张官方完整牌库、服务端纯状态机与 4 大派对 DLC（火力叠加/7-0换牌/极速抢打/无情摸到底）、+4 质疑与 2 人反转特规、AI 娘陪练、四角环绕图形化牌桌、开局发牌仪式、气泡导览与图文规则书 | `[x] 已完成` | `2026-12-02` |
| `M7-03` | M7 扩展池 | 第 5 款桌游：《卡坦岛 (Catan)》全栈接入 | 按 `NEW_GAME_PLAYBOOK.md` 10 步规范交付 19 格六角岛精确拓扑（54 顶点/72 边/9 港口）、服务端纯状态机（蛇形开荒/最长道路 DFS/最大骑士军/港口与玩家交易/25 张发展卡/7 点强盗）与 3 大官方扩展（友善强盗/港口霸主/卡坦福利）、AI 娘陪练、图形化交互岛屿牌桌、开局登岛仪式、气泡导览与图文规则书 | `[x] 已完成` | `2026-12-02` |
| `M7-04` | M7 扩展池 | 第 6 款桌游：《风声 (The Message)》全栈接入与 3+3 书架重排 | 按 `NEW_GAME_PLAYBOOK.md` 10 步规范交付 72 张谍战密电牌库、8 位传奇特工、暗传/直达/明文三轨传密电与 7 大功能牌纯函数引擎、3 大扩展（加急电报/潜伏角色/双面密令）、AI 娘陪练、3D 翻转亮阵营开局仪式、按住防窥阵营档案与图文规则书，并移除 3 个筹备锁盒重排为对称 3+3 六大桌游书架 | `[x] 已完成` | `2026-12-03` |
| `M7-05` | M7 扩展池 | 后续国内热门桌游接入 | 按 `NEW_GAME_PLAYBOOK.md` 持续接入后续选定的国内桌游 | `[ ] 待开始` | `-` |

---

## 第六章：无公网域名（纯服务器 IP + 端口直连）生产部署指南

针对个人云服务器或局域网主机**不绑定公网域名与 HTTPS** 的直接联机场景，平台已完成单端口静态托管（Fastify 直接响应前后端全部 HTTP API、WebSocket 与 SPA 静态资源）、`http://IP:端口` 无安全上下文剪贴板兼容与长连接保活：

1. **桌面主机一键启动（Windows / Mac 个人电脑开服最简方案，推荐）**：
   - **Windows 电脑**：双击根目录 [启动桌游主机_Windows.bat](启动桌游主机_Windows.bat)（右键“以管理员身份运行”可顺便自动放行防火墙 `TCP 3001` 端口）；
   - **Mac 电脑**：双击根目录 [启动桌游主机_Mac.command](启动桌游主机_Mac.command) 或命令行执行 `npm run start:host`；
   - 启动器会自动校验依赖与构建产物、扫描并打印本机全部可用入口（本机 `127.0.0.1`、同 Wi-Fi 局域网 `192.168.x.x`、Radmin VPN `26.x.x.x`、Tailscale `100.x.x.x`），自动复制分享地址并打开浏览器。
   - **Windows 主机 + Mac 好友互联指南**：
     - **同一 Wi-Fi / 路由器下**：无需任何额外软件，Mac 好友直接用 Safari/Chrome 访问脚本打印的局域网地址（`http://192.168.x.x:3001`）。
     - **异地跨网联机**：Radmin VPN 目前仅支持 Windows；Windows 主机可在开启 Radmin 的同时安装并登录免费的 **Tailscale**（监听 `0.0.0.0:3001` 时两张虚拟网卡互不冲突）。Windows 好友继续走 Radmin `26.x.x.x`，Mac / iPad / iPhone 好友安装 Tailscale 后访问 `http://100.x.x.x:3001`，所有人进入同一房间同桌游玩。
2. **Docker Compose 一键单端口部署**：
   ```bash
   cd deploy
   SERVER_INVITE_CODE=deskgame2026 JWT_SECRET=your-random-secret docker compose up -d --build
   ```
   服务将在服务器 `0.0.0.0:3001` 暴露全部前后端接口（已在云服务器安全组/防火墙放行 `3001/TCP` 即可），好友浏览器直接访问 `http://<服务器公网IP>:3001` 即可开局。
3. **直接 Node.js 原生运行**：
   ```bash
   npm run build && npm run build:web
   PORT=3001 HOST=0.0.0.0 SERVER_INVITE_CODE=deskgame2026 npm run start -w @deskgame/server
   ```

---

## 附录：新增一款国内桌游的标准开发 SOP（详见 [NEW_GAME_PLAYBOOK.md](./NEW_GAME_PLAYBOOK.md)）

> **强制入口**：后续每新增一款桌游，必须优先完整阅读根目录的 [NEW_GAME_PLAYBOOK.md](./NEW_GAME_PLAYBOOK.md)（沉淀了规则调研、四角图形化牌桌、强回合/队长高亮、开局发牌/身份仪式、聚光灯气泡 UI 教程、右下角精装图文规则书、AI 娘陪练与全链路实机验收 10 步规范）。

未来每次为平台新增一款国内桌游（记作 `<newGame>`）时，无需修改平台核心网关与数据库结构，严格遵循以下核心工程接入骨架：

1. **定义共享字典与协议（`@deskgame/shared`）**  
   在 `packages/shared/src/games/<newGame>/` 录入静态卡牌/版图字典，使用 Zod 定义 `Command`、`PlayerGameView` 与 `DomainEvent` 类型。
2. **实现服务端纯函数规则（`@deskgame/server`）**  
   在 `packages/server/src/games/<newGame>/` 实现 `IGameModule` 接口（含 `setupGame`、`validateCommand`、`applyCommand`、`projectViewForPlayer`、`projectViewForSpectator` 及可选 `extractMatchResult`），严禁引入任何 I/O 或非确定性随机。
3. **编写规则与隐私自动化测试（Vitest Gate）**  
   在 `packages/server/src/games/<newGame>/__tests__/` 补齐合法路径、非法拦截、终局边界计分、隐私脱敏断言与至少 1 局完整对局模拟测试，确保全部通过。
4. **注册至服务端引擎（`GameRegistry`）**  
   将新模块注册进 `packages/server/src/engine/registry.ts`。注册完成后，平台游戏目录接口、房间创建与人数校验、断线重连和战绩归档将自动支持该新游戏。
5. **实现并注册前端牌桌画布（`@deskgame/web`）**  
   在 `packages/web/src/games/<newGame>/` 基于 `GameStageProps` 与 `PlayerGameView.availableActions` 实现 PC/移动端自适应画布，并在 `packages/web/src/games/registry.ts` 完成懒加载注册。
