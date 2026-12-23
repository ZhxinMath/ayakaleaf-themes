# Ayakaleaf Pro Theme Engine, AI History Overlay & iPad/Mobile Workbench

一套面向 **Overleaf 6.x / [Ayakaleaf Pro](https://github.com/ayaka-notes/ayakaleaf-pro)** 自建学术写作平台的**非侵入式全栈增强套件**。

无需 Fork 庞大的 Overleaf 上游仓库，也无需重新编译耗时数十分钟的 Webpack 前端工程——采用 **「`0.5 秒` 轻量 Docker Overlay + Nginx `sub_filter` 动态注入」** 双层解耦架构，即刻为自建 Overleaf 解锁 **18 套护眼/暗色/墨水屏学术皮肤、可视化模式学术轻卡片与 0ms 三级缓存、AI 助手 MongoDB 跨设备历史持久化、编译日志一键 AI 排错、iPad 弱网离线护航与手机/平板原生级触控工作台**。

---

## 目录

- [核心特性一览](#核心特性一览)
- [架构设计（零侵入双层解耦）](#架构设计零侵入双层解耦)
- [仓库目录结构](#仓库目录结构)
- [完整部署与配置指南](#完整部署与配置指南)
  - [方案一：单机全功能标准部署（推荐）](#方案一单机全功能标准部署推荐)
  - [方案二：本地算力机 + 轻量云公网网关混合部署](#方案二本地算力机--轻量云公网网关混合部署)
  - [方案三：零容器改动「纯 Nginx 前端模式」](#方案三零容器改动纯-nginx-前端模式)
- [日常运维、前端模块化构建与异地加密备份](#日常运维前端模块化构建与异地加密备份)
- [快捷键与触控手势速查](#快捷键与触控手势速查)
- [纵深安全加固与防爆破配置（公网部署必读）](#纵深安全加固与防爆破配置公网部署必读)

---

## 核心特性一览

### 1. 18 套学术护眼主题 & 精细化排版体系
- **10 套浅色护眼 + 8 套深色沉浸**：
  - **浅色系**：羊皮纸·微暖、羊皮纸·亚麻、温润纸感·朱砂、京都抹茶、落樱和纸、焦糖拿铁、薄荷海盐、莫奈丁香、北欧清透、**墨水屏 E-Ink（纯黑白零彩度电子纸风格）**；
  - **深色系**：Catppuccin、Tokyo Night、Nord 冰蓝、黑曜流金、极光深海、工程蓝图、海拉鲁夜、黑客矩阵；
  - 支持**跟随系统昼夜自动切换**，并内置独立的 **PDF 预览护眼滤镜**（`纯白` / `微暖` / `护眼黄` / `暗夜反色`）。
- **学术双字体与全站视觉统一**：UI 与正文采用 `Inter` + 苹方/微软雅黑，LaTeX 源码、文件名、行号、标签胶囊与快捷键统一采用 `DM Mono` 等宽字体；全面覆盖编辑器、项目列表（`/project`）、账户设置（`/user/settings`）与管理后台（`/admin` 及全中文界面适配）。
- **细节交互打磨**：`1px` 极细分割线配合隐形加宽拖拽热区（桌面 `11px` / 触屏 `24px`）、短文档自动隐藏多余滚动条、格式化工具栏与中缝跳转按钮静默自动收起（悬停显现 + `450ms` 移出缓冲）。

### 2. 可视化/可读模式（Visual Editor）学术增强与三级缓存
- **学术环境轻卡片化**：自动将 `theorem`、`lemma`、`proposition`、`corollary`、`definition`、`remark`、`proof` 等环境渲染为左侧带语义色带的学术轻卡片（光标点入所在行自动无闪烁退回原生源码供编辑，移出即恢复排版），自动弱化 `\FloatBarrier`、`% !TeX root` 等排版指令噪音，并将 `\label` / `\ref` / `\eqref` / `\cite` 渲染为精致微胶囊。
- **跨文件公式与文献 Hover / 触屏点按预览（Peek）**：鼠标悬停或触屏轻点任意 `\ref`、`\eqref`、`\cite` 胶囊，即刻弹出悬浮卡片实时渲染目标公式 MathJax SVG、定理正文或 `.bib`/`.bbl` 文献条目，支持一键跨文件跳转定义处。
- **内联 PDF / 矢量插图高清灯箱**：支持点击插图右上角放大镜进入全屏灯箱预览（支持鼠标滚轮/拖拽及 iPad/手机双指捏合缩放与双击切换）。
- **L1 内存 LRU + 后台空闲预热 + L2 IndexedDB 跨会话持久化缓存**：彻底解决长论文滚动时公式反复闪烁重绘的问题；即使 iPad Safari 后台内存回收重载页面，全部公式 SVG 与 PDF 矢量插图亦可从本地 IndexedDB `0ms` 瞬时恢复。

### 3. AI 助手深度二开（MongoDB 持久化 + 编译报错一键排错）
- **MongoDB 跨设备历史持久化**：自动按 `用户 + 项目` 将对话线程持久化至 MongoDB `workbench_threads` 集合，打开项目自动恢复最近一次会话，标题栏内置 `新对话` 与 `历史` 抽屉（支持全文关键词检索与高亮）。
- **刷新中断自动修复**：针对流式输出或工具调用中途刷新导致的悬空 `tool_calls` 与 BSON `null` 字段校验报错，前后端双重自动清洗修复，支持一键「恢复中断并继续」。
- **划词上下文回显 & 思考过程自动折叠 & 无损复制**：用户消息气泡清晰展示当时附带的 `文件名 · 第X行` 选区标签（点击可展开原文）；多步思考与检索完成后自动收起；每条 AI 回复底部提供原始 Markdown + LaTeX 源码一键复制。
- **编译报错日志美化 + 一键「跳转该行 / AI 排错」**：全面重构编译日志面板，提炼 `文件名 : 行号` 等宽微胶囊；每条 Error / Warning 卡片旁内置 **`跳转该行`** 与 **`AI 排错`** 按钮，一键抓取报错堆栈及对应 `.tex` 文件前后 `±8` 行源码上下文送入 AI 助手给出修复方案。
- **自动中文界面适配**：当 Overleaf 界面语言设为中文时，自动汉化 AI 面板、快捷提示词与工具调用状态卡片。

### 4. 专注全屏（Zen）与底部双区停靠
- **一键专注全屏（`Alt+Z`）**：隐藏全部外围导航与侧栏，提供宽幅沉浸写作画布，底部悬浮胶囊支持随时切换 `纯写作` / `双栏 PDF` 与直接触发重编译，打字时自动半透明隐退。
- **底部停靠工作区**：支持将 **AI 助手** 停靠至编辑器下方，或开启 **第二 `.tex` / `.bib` 对照分屏**（上下同时参考引言/符号表/参考文献并编写正文）。

### 5. iPad 弱网护航 & 手机/平板原生级触控工作台
- **高比率 Gzip + PWA 独立全屏应用 + Service Worker 离线壳**：Nginx 全类型 Gzip 压缩缩减约 `78%` 前端传输体积；Service Worker 对 `15MB+` 核心静态引擎做本地缓存，弱网 `4.5s` 超时自动回退本地应用壳秒开，支持添加至 iPadOS / iOS 主屏幕全屏运行。
- **弱网省流模式**：顶栏实时监测网络抖动与 WebSocket 重连状态；开启「弱网省流模式」后自动暂停后台高频自动编译与大体积 PDF 拉取，仅在手动点击 `重新编译` 时按需拉取。
- **断网自动草稿快照（防丢双保险）**：一旦检测到断网/离线且用户仍在输入，自动在本地 `localStorage` 静默落盘草稿快照（切后台/`pagehide` 瞬间强制刷新）；意外重载后若服务端版本滞后，标签栏下方自动温和弹出恢复提示条，支持 **`预览差异`**（行级 `- / +` 对比）、**`恢复到编辑器`**（支持 `Ctrl+Z` 撤销）与 **`复制草稿`**。
- **软键盘吸附式 LaTeX 快捷符号条（`∑`）**：在 iPad / 手机弹起虚拟键盘时自动吸附于键盘正上方（亦可点标签栏 `∑` 常驻唤出），不失焦一键输入 `\frac`、`\sum`、`\int`、`{}`、`$$`、常用希腊字母与撤销/重做。
- **多尺寸自适应触控布局**：
  - **手机窄屏（`< 768px`）**：底部固定四栏导航（`目录 | 编辑器 | PDF 预览 | AI 助手`），顶栏与编辑器工具条自动精简（`代码 | 可读`、`📄 PDF`、单色紧凑共享按钮），直至 `360px` 窄屏零裁切、零横向灰滚动条；
  - **iPad 竖屏（`768px ~ 900px`）**：升级为居中悬浮 iPadOS Dock 五栏胶囊，额外解锁 **`双栏`**（50/50 编辑器 + PDF 对照）；
  - **iPad 横屏（`901px ~ 1180px`）**：自动锁定文件树最小安全宽度与紧凑正文留白。

---

## 架构设计（零侵入双层解耦）

```mermaid
flowchart LR
    Client["桌面浏览器 / iPad PWA / 手机浏览器"]
    subgraph Gateway["Nginx 反向代理网关 (HTTPS + Gzip)"]
        SW["/sw.js & /__theme/*<br/>18 套皮肤 + 触控工作台 + 离线草稿 + 日志 AI 排错"]
        SubFilter["HTML sub_filter 动态注入<br/>skin.css / skin.js / ai-history.js + PWA Meta"]
    end
    subgraph Compute["Docker 宿主机 (Overleaf / Ayakaleaf Toolkit)"]
        Web["local/ayakaleaf-pro:6.3.4<br/>(0.5s 薄 Overlay 镜像)"]
        Patch1["Workbench MongoDB 历史路由<br/>/workbench/threads"]
        Patch2["9719-*.js 构建期补丁<br/>公式 SVG & PDF 插图 IndexedDB 缓存"]
        Mongo[("MongoDB 8.0<br/>含 workbench_threads")]
        Redis[("Redis 7.4")]
        TeX["沙箱编译容器<br/>texlive-full:2026.1"]
    end

    Client -- "HTTPS / WSS (15m 弱网长超时)" --> Gateway
    Gateway -- "HTTP / WebSocket 反代" --> Web
    SW -. "无侵入前端增强" .-> SubFilter
    Web --- Patch1
    Web --- Patch2
    Web --> Mongo
    Web --> Redis
    Web --> TeX
```

**为什么这样设计？**
1. **升级零负担**：不修改 Overleaf 核心构建链，上游发布新版本时仅需改一行 `BASE_IMAGE` 重新执行 `0.5 秒` 的 `docker build`；
2. **前端秒级热更新**：所有 UI、主题、移动端适配、编译日志排错与离线草稿均位于静态文件 `themes/` 下，修改后无需重启任何 Docker 容器，刷新网页即刻生效。

---

## 仓库目录结构

```text
ayakaleaf-themes/
├── README.md
├── .gitignore
├── src/                                        # 模块化前端源码（由 scripts/build.mjs 零依赖构建合并）
│   ├── css/
│   │   ├── 01-tokens-and-base.css              # 18 套浅色/暗色/墨水屏语义 Token、双字体体系与顶栏/标签页基础
│   │   ├── 02-ai-zen-and-dock.css              # AI 助手面板美化、Zen 专注全屏与底部双区停靠分屏
│   │   ├── 03-modals-outer-and-admin.css       # 下拉菜单、插图灯箱、设置弹窗及 /project、/user/settings、/admin
│   │   ├── 04-layout-and-ai-drawer.css         # 三栏 38px 通栏对齐、PDF 工具栏日志角标与 AI 历史抽屉
│   │   ├── 05-visual-editor-and-peek.css       # 可视化模式 :nth-child 学术轻卡片、静默自动隐藏与 Hover Peek
│   │   └── 06-mobile-logs-and-draft.css        # 弱网护航、软键盘 LaTeX 符号栏、手机/iPad 导航、编译日志美化与离线草稿横幅
│   └── js/
│       ├── 00-theme-engine.js                  # 18 套皮肤状态机、昼夜联动、PDF 滤镜与顶栏切换面板
│       ├── 01-visual-zen-lightbox.js           # 零 DOM 写入学术轻卡片、Zen 全屏、矢量图灯箱与后台汉化
│       ├── 02-hover-peek-filetree.js           # 跨文件公式/文献 Hover & 触屏点按预览、文件树增强
│       ├── 03-weaknet-touch-mobile.js          # PWA Service Worker、弱网省流、LaTeX 触屏符号栏与多端导航
│       └── 04-compile-logs-and-draft.js        # 编译日志一键跳转/AI 排错、断网自动草稿快照与差异恢复
├── scripts/
│   ├── build.mjs                               # 零依赖构建脚本（合并模块 + V8 语法校验 + 自动写入内容哈希 ?v=<hash>）
│   └── deploy.sh                               # 一键零停机同步构建产物并热重载 Nginx 脚本
├── overlay/                                    # 轻量 Docker Overlay（构建耗时 < 1 秒）
│   ├── Dockerfile                              # 基于 ghcr.io/ayaka-notes/overleaf-pro:6.3.4 增量叠加
│   ├── scripts/
│   │   └── patch-visual-cache.mjs              # 跨版本弹性 AST 括号匹配补丁：注入 MathJax/PDF 内存 + IndexedDB 缓存
│   └── modules/workbench/app/src/
│       ├── WorkbenchController.mjs             # AI 对话自动落库 + 悬空工具调用与 BSON null 修复
│       ├── WorkbenchHistoryController.mjs      # MongoDB 历史会话 CRUD 与全文关键词搜索接口
│       └── WorkbenchRouter.mjs                 # 注册 /workbench/threads REST 路由
├── themes/                                     # Nginx 静态托管与 sub_filter 注入的构建产物目录
│   ├── skin.css / skin.js                      # 由 scripts/build.mjs 自动生成的生产样式与脚本
│   ├── build-manifest.json                     # 模块清单与 SHA-256 版本指纹记录
│   ├── ai-history.js                           # AI 历史会话抽屉 + 原生状态同步 + 中文界面适配 + 底部双区停靠
│   ├── sw.js / manifest.json / icon.svg        # 全站 PWA Service Worker、独立应用清单与极简学术矢量图标
├── nginx/
│   └── overleaf.conf.example                   # Nginx 边缘缓存 (600MB) + 双连接池 + POST /login 防爆破 + 444 扫描拦截 + 安全头
├── fail2ban/
│   ├── nginx-overleaf-login.conf               # Fail2ban 登录接口高频爆破正则过滤器
│   └── overleaf-hardening.local.example        # Fail2ban SSH + Nginx /login 主动封禁策略模板
├── wireguard/
│   ├── wg-cloud.conf.example                   # 双机混合部署：云端网关内核态 WireGuard UDP 隧道模板
│   └── wg-local.conf.example                   # 双机混合部署：本地算力机 WireGuard 0ms 漫游隧道模板
├── systemd/
│   ├── overleaf-tunnel.service.example         # 通道 1：低延迟实时 WebSocket / API 专用反向隧道 (18088 lowdelay)
│   ├── overleaf-tunnel-bulk.service.example    # 通道 2：大流量 PDF / 静态资源独立反向隧道 (18089 throughput 防队头阻塞)
│   └── overleaf-port-guard.service.example     # 云端防火墙守卫：锁死 18088/18089 仅允许 lo 回环访问，彻底封堵明文绕过
└── toolkit/
    ├── overleaf.rc.example                     # Ayakaleaf / Overleaf Toolkit 核心运行配置模板
    ├── variables.env.example                   # 站点语言、TeX Live 2026、AI 接口与 GitHub 同步环境变量模板
    ├── docker-compose.override.yml.example     # Toolkit 无缝切换至本地 Overlay 镜像的覆盖文件模板
    └── backup-daily.sh                         # MongoDB + 配置 + 数据每日归档、本地 AES-256 加密与异地自动同步脚本
```

---

## 完整部署与配置指南

### 方案一：单机全功能标准部署（推荐）

适用于拥有一台云服务器（建议 `4C8G` 及以上以运行完整 `texlive-full`）或局域网 Linux 服务器的用户。

#### 第 1 步：准备基础 Ayakaleaf / Overleaf Toolkit 环境

如果你尚未部署基础环境，请先初始化 Toolkit 目录（已部署用户可直接跳至第 2 步）：

```bash
git clone https://github.com/ayaka-notes/ayakaleaf-toolkit.git ~/ayakaleaf-toolkit
git clone https://github.com/ZhxinMath/ayakaleaf-themes.git ~/ayakaleaf-themes
```

对照本仓库 `toolkit/` 下的脱敏模板配置 `~/ayakaleaf-toolkit/config/`：

1. 复制并编辑 `overleaf.rc`（参考 `toolkit/overleaf.rc.example`）：
   - 确保 `SERVER_PRO=true`、`OVERLEAF_LISTEN_IP=127.0.0.1`（单机反代推荐仅监听回环地址）、`OVERLEAF_PORT=8088`、`NGINX_ENABLED=false`（由宿主机 Nginx 统一负责 HTTPS 与前端注入）。
2. 复制并编辑 `variables.env`（参考 `toolkit/variables.env.example`）：
   - 将 `OVERLEAF_SITE_URL` 改为你的实际域名（如 `https://overleaf.yourdomain.com`）；
   - 生成随机密钥填入 `OVERLEAF_INVITE_TOKEN_SECRET`（可执行 `openssl rand -base64 32`）；
   - 配置任意 **OpenAI 兼容接口**（如 DeepSeek、Qwen、Claude 网关、OpenAI、MiniMax 等）即可激活内置 AI 助手与编译报错一键修复：
     ```dotenv
     AI_ENABLED=true
     AI_BASE_URL=https://api.your-llm-provider.com/v1
     AI_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxx
     AI_MODEL=your-model-name
     ```

#### 第 2 步：`0.5 秒` 构建轻量 Overlay 镜像并启用

将本仓库的 `overlay/` 构建为本地镜像 `local/ayakaleaf-pro:6.3.4`，并通过 `docker-compose.override.yml` 让 Toolkit 使用该镜像：

```bash
# 1. 构建轻量 Overlay 镜像（默认基于 ghcr.io/ayaka-notes/overleaf-pro:6.3.4）
cd ~/ayakaleaf-themes/overlay
docker build -t local/ayakaleaf-pro:6.3.4 .

# （可选）若你的基础镜像版本不同，可通过 --build-arg 指定：
# docker build --build-arg BASE_IMAGE=ghcr.io/ayaka-notes/overleaf-pro:6.3.4 -t local/ayakaleaf-pro:6.3.4 .

# 2. 写入 Toolkit 镜像覆盖配置
cp ~/ayakaleaf-themes/toolkit/docker-compose.override.yml.example \
   ~/ayakaleaf-toolkit/config/docker-compose.override.yml

# 3. 启动（或平滑重建）容器
cd ~/ayakaleaf-toolkit
./bin/up -d
```

#### 第 3 步：配置 Nginx 静态主题目录与 `sub_filter` 注入

1. **部署前端静态资源与边缘缓存目录**：
   ```bash
   sudo mkdir -p /etc/nginx/custom-themes /var/cache/nginx/overleaf_static
   sudo chown -R www-data:www-data /var/cache/nginx/overleaf_static
   sudo cp ~/ayakaleaf-themes/themes/* /etc/nginx/custom-themes/
   ```

2. **检查可视化模式 chunk 文件名（可选，仅在非 `6.3.4` 版本时需要）**：
   `overlay/scripts/patch-visual-cache.mjs` 采用跨版本弹性括号扫描，构建后会自动把命中的分包文件名写入 `/overleaf/services/web/public/js/patched-visual-chunk.txt`。若升级了上游大版本，可查看该文件并同步更新 Nginx 中的 `9719-*.js` 匹配名：
   ```bash
   docker exec sharelatex cat /overleaf/services/web/public/js/patched-visual-chunk.txt
   ```

3. **启用 Nginx 站点配置（自带 `600MB` 边缘静态磁盘缓存与 `keepalive` 长连接池）**：
   ```bash
   sudo cp ~/ayakaleaf-themes/nginx/overleaf.conf.example /etc/nginx/sites-available/overleaf.conf
   ```
   编辑 `/etc/nginx/sites-available/overleaf.conf`：
   - 将所有 `overleaf.example.com` 替换为你的真实域名，并配置好 SSL 证书路径；
   - **单机部署注意**：将顶部 `upstream overleaf_realtime` 与 `upstream overleaf_bulk` 中的 `127.0.0.1:18088` / `18089` 均改为 Toolkit 实际监听地址 `127.0.0.1:8088`；
   - 检查并重载 Nginx：
     ```bash
     sudo ln -sf /etc/nginx/sites-available/overleaf.conf /etc/nginx/sites-enabled/overleaf.conf
     sudo nginx -t && sudo systemctl reload nginx
     ```

现在用浏览器访问你的域名，顶栏右侧即会出现 **`皮肤`** 切换按钮，AI 助手标题栏将出现 **`新对话`** 与 **`历史`** 按钮！

---

### 方案二：本地算力机 + 轻量云公网网关混合部署

**痛点场景**：完整版 `texlive-full` 镜像体积超过 `6GB`，大型论文编译与 MongoDB 较吃 CPU 和内存；如果购买高配公网云服务器成本较高，而家里或实验室已有闲置高性能 Linux 主机/工作站（无公网 IP）。

**解决方案**：
- **本地算力机（内网）**：运行 Docker（`local/ayakaleaf-pro` + `texlive-full` + `MongoDB` + `Redis`），所有论文源码与数据库 **100% 存储在本地硬盘**；
- **轻量云服务器（如 1C1G / 2C2G 公网主机）**：运行 **Nginx 边缘节点**（开启 `600MB` 边缘 SSD `proxy_cache` 静态资源强缓存 + 双 `keepalive` 长连接池，新设备首次访问 `15MB+` 核心静态包直接从云端磁盘毫秒级直出，不再消耗本地家宽上行带宽）；
- **跨网传输层提供两种高性能反队头阻塞模式**：
  1. **模式 A（推荐，云安全组可放行 `UDP 51820` 时）**：使用 `wireguard/` 下的内核态 **WireGuard UDP 专网**（`10.66.66.1 <-> 10.66.66.2`），彻底根除 TCP-over-TCP 队头阻塞，支持家宽动态 IP `0ms` 漫游；
  2. **模式 B（云环境仅放行 `TCP 22` 时开箱即用）**：使用 `systemd/` 下的**双通道物理隔离 `autossh` 反向隧道**——通道 1（`18088`, `IPQoS=lowdelay`）独占承载实时打字 `socket.io` WebSocket 与交互请求，通道 2（`18089`, `IPQoS=throughput`）独立承载几十 MB 的编译 PDF 下载与静态回源，大文件重传绝不阻塞实时打字。

#### 配置步骤（以双通道 `autossh` 为例，WireGuard 详见 `wireguard/*.example`）：

1. **在本地算力机**按「方案一」完成第 1、2 步（确保本地 `127.0.0.1:8088` 可正常访问 Overleaf）。
2. **在本地算力机**生成专用无口令 SSH 密钥并授权到云服务器（建议在云端创建无 sudo 权限的受限隧道账号）：
   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/overleaf_tunnel_ed25519 -N ""
   ssh-copy-id -i ~/.ssh/overleaf_tunnel_ed25519.pub YOUR_CLOUD_USER@YOUR_CLOUD_IP
   ```
3. **在本地算力机**安装 `autossh` 并启用实时 + 大流量双通道反向隧道服务：
   ```bash
   sudo apt update && sudo apt install -y autossh
   sudo cp ~/ayakaleaf-themes/systemd/overleaf-tunnel.service.example /etc/systemd/system/overleaf-tunnel.service
   sudo cp ~/ayakaleaf-themes/systemd/overleaf-tunnel-bulk.service.example /etc/systemd/system/overleaf-tunnel-bulk.service
   # 编辑两个文件中的 YOUR_LOCAL_USER、YOUR_CLOUD_USER 与 YOUR_CLOUD_IP
   sudo systemctl daemon-reload
   sudo systemctl enable --now overleaf-tunnel.service overleaf-tunnel-bulk.service
   ```
4. **在轻量云服务器**创建 `/var/cache/nginx/overleaf_static`（授权 `www-data`），部署 `themes/*` 至 `/etc/nginx/custom-themes/`，启用 `nginx/overleaf.conf.example`（替换域名与证书路径）并执行 `sudo nginx -t && sudo systemctl reload nginx` 即可。

---

### 方案三：零容器改动「纯 Nginx 前端模式」

如果你已有正在稳定运行的 **Overleaf Community / Server Pro / Ayakaleaf 6.x** 实例，**完全不想构建或替换 Docker 镜像**，只需执行「方案一 · 第 3 步」：

1. 将 `themes/*` 放入 Nginx 宿主机的 `/etc/nginx/custom-themes/`；
2. 在现有 Nginx 站点的 `location /` 中加入 `nginx/overleaf.conf.example` 里的 `gzip`、`/sw.js`、`/__theme/` 与 `sub_filter` 片段（若未开启 AI 助手，可去掉 `<script defer src="/__theme/ai-history.js..."></script>` 这一段，并删除 `location ~ ^/js/9719-` 与其对应的 `sub_filter`）。

**纯前端模式下可直接获得的完整功能**：
- 全部 **18 套护眼/深色/墨水屏主题** + PDF 预览滤镜 + 全站字体统一；
- 可视化模式学术轻卡片、`Theorem`/`Proof` 美化、跨文件公式/文献 **Hover & 触屏点按预览**、插图缩放灯箱；
- 编译报错日志面板美化 + 一键 **`跳转该行`** + 一键 **`AI 排错`**（若原实例已开启 AI 面板）；
- 专注全屏（Zen）、底部第二文件对照分屏、iPad 弱网省流模式、**断网自动草稿快照与差异恢复**、软键盘 LaTeX 符号栏及手机/iPad 多端触控工作台。
- *(注：仅「AI 历史会话 MongoDB 跨设备落库」与「可视化模式 IndexedDB 构建期三级缓存补丁」两项需要 `overlay/` 镜像支持。)*

---

## 日常运维、前端模块化构建与异地加密备份

### 1. 二次开发与一键哈希构建发版（`src/` -> `themes/`）
本仓库已将前端样式与交互逻辑按职责拆分为 `src/css/*.css`（6 个模块）与 `src/js/*.js`（5 个模块）。修改任意源码模块后，无需安装任何第三方 `npm` 依赖，直接运行内置构建或一键部署脚本：

```bash
# 仅本地合并模块、执行 V8 语法检查并自动按内容生成 8 位 SHA-256 版本号 (?v=xxxxxxxx)
node scripts/build.mjs

# 一键构建 + 同步至本机或远端 Nginx + 自动更新 ?v= 版本指纹并零停机 reload（可配置 git-ignored 的 .deploy.env）
bash scripts/deploy.sh
```

### 2. 配置每日自动备份 + 客户端 AES-256 异地加密容灾（「3-2-1」闭环）
`toolkit/backup-daily.sh` 支持每日自动导出压缩版 MongoDB 全库（含用户、项目结构与 AI 历史会话）、`config/` 与 `data/` 文件；若配置了 `~/.config/ayakaleaf/backup.env`，还会在**本地先用 `openssl`（AES-256-CBC + PBKDF2 10 万次迭代）完成客户端加密**，再将 `.tar.gz.enc` 密文包自动同步至异地云主机（云端不掌握解密密钥，兼顾异地容灾与论文绝对隐私）：

```bash
# 1. 生成仅保存在本地算力机的 256 位高强度备份密钥（请额外妥善离线备份此密钥！）
mkdir -p ~/.config/ayakaleaf && chmod 700 ~/.config/ayakaleaf
openssl rand -base64 48 > ~/.config/ayakaleaf/backup.key && chmod 600 ~/.config/ayakaleaf/backup.key

# 2. （可选）配置异地加密上传目标 ~/.config/ayakaleaf/backup.env
cat > ~/.config/ayakaleaf/backup.env << 'EOF'
BACKUP_KEY_FILE="$HOME/.config/ayakaleaf/backup.key"
OFFSITE_SSH_KEY="$HOME/.ssh/overleaf_tunnel_ed25519"
OFFSITE_TARGET="YOUR_CLOUD_USER@YOUR_CLOUD_IP"
OFFSITE_DIR="/home/YOUR_CLOUD_USER/ayakaleaf-encrypted-backups"
EOF
chmod 600 ~/.config/ayakaleaf/backup.env

# 3. 添加每日凌晨 03:00 定时备份任务（如需解密恢复：openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -pass file:backup.key -in xxx.tar.gz.enc | tar -xzf -）
chmod +x ~/ayakaleaf-themes/toolkit/backup-daily.sh
(crontab -l 2>/dev/null; echo "0 3 * * * $HOME/ayakaleaf-themes/toolkit/backup-daily.sh >> $HOME/ayakaleaf-backup.log 2>&1") | crontab -
```

### 3. 宿主机长期运行护栏建议
- **Docker 容器日志防膨胀**：在算力机 `/etc/docker/daemon.json` 中加入 `"log-driver": "json-file", "log-opts": { "max-size": "50m", "max-file": "3" }` 并执行 `sudo systemctl reload docker`（热重载不中断运行中容器）；
- **轻量云网关 Swap 兜底**：若公网反代机内存 `<= 2GB`，建议挂载 `2GB` `/swapfile` 并设置 `vm.swappiness=10`。

---

## 快捷键与触控手势速查

| 场景 | 操作方式 | 功能说明 |
| :--- | :--- | :--- |
| **专注全屏（Zen）** | `Alt + Z`（或点击工具栏全屏图标） | 一键进入/退出无干扰宽幅写作；全屏下按 `Esc` 亦可快速退出 |
| **手动本地草稿快照** | `Alt + Shift + D` | 随时将当前 `.tex` 缓冲区强制写入浏览器本地防丢快照 |
| **公式与文献预览** | 鼠标悬停 / 触屏轻点 `\ref`、`\eqref`、`\cite` 胶囊 | 原地弹出悬浮卡片预览目标公式、定理或参考文献，点 `定位 →` 跨文件跳转 |
| **插图高清灯箱** | 点击可视化插图右上角放大镜（或文件预览图） | 全屏查看 PDF/图片插图；支持滚轮缩放、拖拽平移、触屏双指捏合与双击切换 |
| **编译日志 AI 排错** | 点击日志卡片 `AI 排错`（`Shift + 点击` 仅填入） | 自动提取报错详情与前后 `±8` 行源码上下文送入 AI 助手；按住 `Shift` 点击可先编辑再发送 |
| **触屏 LaTeX 符号栏** | 软键盘弹起自动浮现 / 点击标签栏右侧 `∑` | 不收起 iPad / 手机键盘一键插入常用数学命令、括号包裹与撤销/重做 |

---

## 纵深安全加固与防爆破配置（公网部署必读）

本仓库所有配置模板（`*.example`）均已彻底脱敏，不含任何真实服务器 IP、域名、数据库口令或第三方 API Key。面向公网开放自建 Overleaf 时，推荐启用本仓库内置的**四层纵深安全防御体系**（零摩擦，正常打字、编译与 iPad 弱网重连完全无感）：

1. **第一层：封锁内网/隧道端口外部明文绕过（`iptables` 回环隔离）**
   - 单机部署时，确保 `overleaf.rc` 中 `OVERLEAF_LISTEN_IP=127.0.0.1`，且宿主机防火墙未对公网裸露 `8088`、MongoDB `27017` 或 Redis `6379`。
   - 混合双机部署若云端 `sshd` 开启了 `GatewayPorts yes`，请启用 `systemd/overleaf-port-guard.service.example`：
     ```bash
     sudo cp ~/ayakaleaf-themes/systemd/overleaf-port-guard.service.example /etc/systemd/system/overleaf-port-guard.service
     sudo systemctl daemon-reload && sudo systemctl enable --now overleaf-port-guard.service
     ```
     将 `18088/18089` 严格锁死在 `lo` 回环网卡，杜绝攻击者直连 `http://云IP:18088` 绕过 HTTPS 与 Nginx 防护层。

2. **第二层：精准 `POST /login` 防爆破限流 + 漏洞扫描器静默丢弃（已内置于 `nginx/overleaf.conf.example`）**
   - **仅限流密码提交，不误伤正常浏览**：通过 `map $request_method` 仅对 `POST /login` 启用 `6r/m`（`burst=5 nodelay`）真实 IP 限流，超频立即返回 `429 Too Many Requests`，防止并发 bcrypt 哈希算力耗尽攻击（DoS）与撞库；而 `GET /login`、编辑器 WebSocket、PDF 下载完全不限速。
   - **恶意扫描器 `444` 零字节掐断**：对互联网僵尸网络高频嗅探的 `/.env`、`/.git`、`/wp-admin`、`/phpmyadmin`、`/actuator` 及非项目路径 `.php/.jsp/.cgi` 请求直接 `return 444` 掐断 TCP，零带宽消耗、绝不穿透至后端容器。
   - *(注：若云端 443 端口前端使用了本机 Nginx `stream` SNI 多站点分流，请开启 `proxy_protocol` 并在 Overleaf `server` 块启用 `set_real_ip_from 127.0.0.1; real_ip_header proxy_protocol;`，确保限流与日志识别的是访客真实公网 IP 而非 `127.0.0.1`。)*

3. **第三层：`Fail2ban` 内核级主动封禁（SSH `22` + Nginx `/login` 双重联动）**
   - 自动监控 SSH 暴力破解与 Nginx `/login` 连续 `401/403/429` 异常请求，命中阈值后直接在 `iptables` 层将该恶意 IP 封禁 `12 小时`：
     ```bash
     sudo apt update && sudo apt install -y fail2ban
     sudo cp ~/ayakaleaf-themes/fail2ban/nginx-overleaf-login.conf /etc/fail2ban/filter.d/nginx-overleaf-login.conf
     sudo cp ~/ayakaleaf-themes/fail2ban/overleaf-hardening.local.example /etc/fail2ban/jail.d/overleaf-hardening.local
     sudo systemctl enable --now fail2ban
     sudo fail2ban-client status nginx-overleaf-login
     ```

4. **第四层：全站安全响应头、指纹隐藏与高强度密钥基线**
   - `nginx/overleaf.conf.example` 已默认启用 `server_tokens off;`（隐藏 Nginx 版本号）及 `Strict-Transport-Security`（HSTS）、`X-Frame-Options: SAMEORIGIN`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin` 与 `Content-Security-Policy`；
   - 部署时请务必为 `OVERLEAF_INVITE_TOKEN_SECRET` 与 `GITHUB_TOKEN_CIPHER_PASSWORD` 生成独立随机密钥（`openssl rand -base64 32`），并开启上方 `backup-daily.sh` 客户端 AES-256 异地加密定时备份。
