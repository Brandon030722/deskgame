# 桌游工作台 (DeskGame)

专为好友圈打造的私密线上多端桌游平台：**无需公网域名、无需备案、内置 Tailscale 跨平台一键部署**，支持 Windows / Mac / 手机浏览器无缝同桌开黑！

### 已收录全栈桌游（均含 AI 陪练 + 官方 DLC 自由开关 + 开局发牌/身份仪式）

| 桌游 | 人数 | 核心亮点 | 已实装官方 DLC |
| :--- | :---: | :--- | :--- |
| **《宝石商人 (Splendor)》** | 2–4 人 | 八角宝石筹码、贵族造访、末轮补齐计分 | 繁华之城、贸易之路、东方商路、城堡要塞 |
| **《怒海求生 (Lifeboat)》** | 4–8 人 | 独立角色抽卡、挚爱/死敌按住防窥怀表、抢劫/换座群架中断状态机 | 食人扩展、借酒壮胆、风云莫测天气、嗜血狂鲨 |
| **《阿瓦隆 (Avalon)》** | 5–10 人 | 卡美洛圆桌、暗夜视野防窥隔离、组队投票记录与刺杀梅林 | 派西维尔与莫甘娜、莫德雷德与奥伯伦、湖上夫人、王者之剑 |
| **《UNO! 优诺》** | 2–8 人 | 108 张官方牌库、四角环绕图形牌桌、喊 UNO 与抓漏 +2、+4 官方质疑与 2 人反转特规 | 火力叠加 (+2/+4)、7-0 换牌风暴、极速抢打、无情摸到底 (25张爆牌) |
| **《卡坦岛 (Catan)》** | 3–4 人 | 19 格随机六角岛屿、蛇形开荒、修路建村升城、港口/好友交易、25 张发展卡与强盗博弈 | 友善强盗、港口霸主 (+2分)、卡坦福利 (非酋保底金币) |
| **《风声 (The Message)》** | 4–8 人 | 红蓝潜伏与绿方独狼三方谍战、暗传/直达/明文三轨密电、8 位特工专属技能与 7 大功能牌、防窥秘密档案 | 加急电报（暗杀奖励）、潜伏角色（暗置技能）、双面密令（4人独狼变体） |

- **全平台质感体验**：实木大书架大厅、14 位原作 AI 娘默认头像与陪练机器人、首次进桌聚光灯气泡导览、右下角精装图文规则书、全按钮悬停教学提示、房主一键解散重开、断线重连恢复与书架右上角**实时在线人数 + 多网卡联机雷达**。

---

## 一键安装指令（含 Tailscale，复制一条命令即用）

### 1. macOS 一键部署（打开「终端」粘贴回车）

- **交互式引导（自选好友客户端 / 房主主机）**：
  ```bash
  curl -fsSL https://raw.githubusercontent.com/Brandon030722/deskgame/main/install-mac.sh | bash
  ```
- **好友客户端直装（仅装 Tailscale + 桌面图标，免装 Node.js）**：
  ```bash
  curl -fsSL https://raw.githubusercontent.com/Brandon030722/deskgame/main/install-mac.sh | bash -s -- --client
  ```
- **房主主机直装（自动装 Tailscale + 拉取编译 + 一键开服）**：
  ```bash
  curl -fsSL https://raw.githubusercontent.com/Brandon030722/deskgame/main/install-mac.sh | bash -s -- --host
  ```

### 2. Windows 一键部署（打开「PowerShell」粘贴回车）

- **交互式引导（自选好友客户端 / 房主主机）**：
  ```powershell
  irm https://raw.githubusercontent.com/Brandon030722/deskgame/main/install-windows.ps1 | iex
  ```
- **好友客户端直装（自动通过 winget 装 Tailscale + 生成桌面图标，免装 Node.js）**：
  ```powershell
  $env:DESKGAME_MODE='client'; irm https://raw.githubusercontent.com/Brandon030722/deskgame/main/install-windows.ps1 | iex
  ```
- **房主主机直装（自动通过 winget 装 Git / Node 22 / Tailscale + 编译开服）**：
  ```powershell
  $env:DESKGAME_MODE='host'; irm https://raw.githubusercontent.com/Brandon030722/deskgame/main/install-windows.ps1 | iex
  ```

> **Windows 防火墙提示**：如果房主在 Windows 上开服后好友无法连入 `3001` 端口，只需**右键桌面的 `启动星屑桌游主机.bat` → 以管理员身份运行**一次，脚本会自动添加防火墙放行规则。

---

## 仓库内双击启动脚本一览

克隆或下载本项目后，根目录下提供全部开箱即用的双端入口：

| 文件名 | 适用系统 | 适用角色 | 功能说明 |
| :--- | :---: | :---: | :--- |
| `客户端一键加入_Mac.command` | macOS | 好友客户端 | 检测/安装 Tailscale、记住房主地址、测通后直开浏览器 |
| `客户端一键加入_Windows.bat` | Windows | 好友客户端 | 检测/安装 Tailscale、记住房主地址、测通后直开浏览器 |
| `启动桌游主机_Tailscale_Mac.command` | macOS | 房主主机 | 检测/安装 Tailscale、列举在线节点、全链路自检并开服 |
| `启动桌游主机_Tailscale_Windows.bat` | Windows | 房主主机 | 自动放行防火墙、检测/安装 Tailscale、自检并开服 |
| `启动桌游主机_Mac.command` | macOS | 房主主机 | 通用多网卡启动器（支持同 Wi-Fi / Tailscale） |
| `启动桌游主机_Windows.bat` | Windows | 房主主机 | 通用多网卡启动器（支持同 Wi-Fi / Radmin / Tailscale） |

---

## Tailscale 异地联机极简 3 步

1. **房主开服**：运行房主主机一键脚本，登录 Tailscale 后窗口会自动打印并复制 `http://100.x.x.x:3001`（默认入场口令：`deskgame2026`）。
2. **分享主机给好友（不同账号免费直连）**：房主打开 [Tailscale 控制台](https://login.tailscale.com/admin/machines)，点击自己主机右侧 `... -> Share...` 生成分享链接发给朋友（朋友点开接受一次即可永久直连，无需共用账号）。
3. **好友入座**：好友运行客户端一键脚本（或直接打开浏览器访问 `http://100.x.x.x:3001`），输入口令即可选头像、进房开黑！

> **代理软件共存小贴士**：
> - 电脑端若同时开启规则代理软件，请关闭 TUN 增强模式，或在分流规则顶部放行 `IP-CIDR,100.64.0.0/10,DIRECT` 与 `DOMAIN-SUFFIX,ts.net,DIRECT`；
> - 手机端（iOS/Android）同一时间只能开启 1 个 VPN，玩桌游时直接只开 Tailscale 即可（Tailscale 不接管常规上网流量，且支持 P2P 低延迟直连）。

---

## 云服务器 / Docker 单端口部署（可选）

如果后续希望部署到带公网 IP 的 Linux 云服务器（24 小时在线、好友免装任何软件）：

```bash
cd deploy
SERVER_INVITE_CODE=deskgame2026 JWT_SECRET=replace-with-your-secret docker compose up -d --build
```

在云服务器安全组放行 `3001/TCP` 后，所有好友直接浏览器访问 `http://<公网IP>:3001` 即可。

---

## 本地开发与测试

需要 **Node.js 22.5+**（使用内置 `node:sqlite`）：

```bash
npm install
npm run build && npm run build:web
npm test                # 运行全套服务端规则引擎与全栈 E2E 测试
npm run start:tailscale # 启动带 Tailscale 体检的主机服务
```

更多架构设计与新增桌游全套工作流请见 [PROJECT_FRAMEWORK.md](./PROJECT_FRAMEWORK.md) 与 [NEW_GAME_PLAYBOOK.md](./NEW_GAME_PLAYBOOK.md)。

---

## 美术素材致谢与非商业声明

本项目中使用的 14 位 AI 娘默认头像及人机陪练头像均取自开源社区整理的原作形象（仅作好友圈非商业学习与娱乐交流使用，版权归各原作者所有）：

- **Gemini 娘、ChatGPT 娘、Claude 娘、Grok 娘、千问娘、GLM 娘、Kimi 娘、豆包 (Seedance) 娘、Llama 娘、混元娘、MiniMax 娘、Mistral 娘**：原作者 **ZipZipPipe（胖次狐）**（Pixiv `148186519` / `150718881` & Bilibili `BV1tE9XBbErS` 《大AI和小AI们》）。
- **DeepSeek 娘**：原始鲸鱼娘设计 **上善无形** × 女仆版二次设计 **ZipZipPipe**（遵循 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans) 非商业署名共享）。
- **MiMo 娘**：原作者 **甶丶**（CC BY-NC 非商业）。
- **社区素材归档来源**：[shuaizenge/ai-girls](https://github.com/shuaizenge/ai-girls)。
