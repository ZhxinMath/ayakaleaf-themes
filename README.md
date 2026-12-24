# Ayakaleaf Pro Academic Workbench & Theme Suite

<p align="center">
  <strong>简体中文</strong> ·
  <a href="./docs/README.en.md">English</a> ·
  <a href="./docs/README.ja.md">日本語</a> ·
  <a href="./docs/README.fr.md">Français</a> ·
  <a href="./docs/README.de.md">Deutsch</a>
</p>

一套面向 **Overleaf 6.x / [Ayakaleaf Pro](https://github.com/ayaka-notes/ayakaleaf-pro)** 自建 LaTeX 平台的**非侵入式学术写作工作台、AI 深度增强与多端弱网套件**。

无需 Fork 庞大的 Overleaf 上游仓库，也无需重新编译动辄数十分钟的 Webpack 前端工程——采用 **「`< 1 秒` 轻量 Docker Overlay + Nginx 边缘动态注入」** 双层解耦架构，即刻为自建 Overleaf 解锁 **8 套科学校准抗眩光护眼皮肤、可视化模式学术轻卡片与 `0ms` 三级缓存、公式/文献跨文件悬停预览、AI 助手 MongoDB 历史持久化与编译报错一键排错、iPad 弱网离线防丢草稿，以及双通道防队头阻塞与四层公网安全防护**。

---

## 目录

- [核心特性一览](#核心特性一览)
- [系统架构设计](#系统架构设计)
- [仓库目录结构](#仓库目录结构)
- [完整部署与配置指南](#完整部署与配置指南)
  - [方案一：单机全功能标准部署（推荐）](#方案一单机全功能标准部署推荐)
  - [方案二：本地算力机 + 轻量云边缘网关混合部署](#方案二本地算力机--轻量云边缘网关混合部署)
  - [方案三：零容器改动「纯 Nginx 前端模式」](#方案三零容器改动纯-nginx-前端模式)
- [二次开发构建与异地加密容灾备份](#二次开发构建与异地加密容灾备份)
- [快捷键与触控手势速查](#快捷键与触控手势速查)
- [纵深安全加固与防爆破配置（公网部署必读）](#纵深安全加固与防爆破配置公网部署必读)

---

## 核心特性一览

### 1. 8 套科学抗眩光护眼皮肤 & 全站精细化排版
摒弃花哨刺眼的高饱和配色，基于 **WCAG / APCA 视觉对比度与防光晕（Anti-Halation）标准** 精选打磨 **4 浅 + 4 深** 共 8 套长时科研写作皮肤（随时可一键切回原版）：
- **浅色护眼（4 套）**：`羊皮纸·微暖`（默认纸感）、`Flexoki 纸墨`（温暖书页墨色）、`石墨冷纸`（清爽现代冷灰）、`墨水屏 E-Ink`（零彩度电子纸质感）；
- **深色防眩光（4 套）**：`Everforest 深林`（柔和低对比森林绿）、`曜石暗金`（沉稳黑金）、`Nord 冰蓝`（北极冷调）、`Flexoki 暗墨`（暖炭护眼暗色）；
- **日夜与 PDF 滤镜联动**：支持**跟随系统昼夜自动切换**（分别记忆偏好的浅色/深色主题），内置 4 档 **PDF 预览护眼滤镜**（`纯白` / `微暖` / `护眼黄` / `暗夜反色`，默认随浅深皮肤自动联动）；
- **学术双字体与全站统一**：UI 与正文采用 `Inter` + 苹方/微软雅黑，LaTeX 源码、文件名、行号、标签胶囊与快捷键统一采用 `DM Mono` 等宽字体；视觉与汉化完整覆盖编辑器、项目列表（`/project`）、个人设置（`/user/settings`）与管理后台（`/admin`）；
- **工作区细节精修**：文件树层级缩进导引线、文件类型语义着色与一键折叠；三栏 `38px` 像素级通栏对齐；`1px` 极细分割线配合隐形加宽拖拽热区（桌面 `11px` / 触屏 `24px`）；格式化工具栏与中缝同步箭头平时静默收起、悬停丝滑浮现。

### 2. 可视化/可读模式（Visual Editor）学术轻卡片与 `0ms` 三级缓存
- **定理/证明彩色语义轻卡片**：零 DOM 入侵，自动将 `theorem`、`lemma`、`proposition`、`corollary`、`definition`、`remark`、`proof` 等环境渲染为左侧带语义色带的学术轻卡片（光标点入所在行即刻无闪烁退回原生 LaTeX 源码编辑，移出自动恢复卡片），同时弱化 `% !TeX root`、`\FloatBarrier` 等排版指令干扰，将 `\label`、`\ref`、`\eqref`、`\cite` 收敛为精致等宽微胶囊（可在皮肤面板一键开关「可视化纯净轻卡片」）；
- **跨文件公式与文献悬停/点按预览（Hover & Tap Peek）**：鼠标悬停或触屏轻点任意 `\ref`、`\eqref`、`\cite` 胶囊，原地弹出悬浮卡片实时渲染目标公式 MathJax SVG、定理原文或 `.bib`/`.bbl` 文献详情，支持一键跨文件定位跳转；
- **内联矢量插图高清灯箱**：支持一键打开 PDF / 图片插图全屏灯箱预览（支持滚轮缩放、拖拽平移及 iPad/手机双指捏合与双击缩放）；
- **右侧书页边注卡片 ×「✦ AI 改」一键联动**：在可视化模式下使用 AI 助手（或文件树）时，自动利用正文右侧闲置空白常驻展示温润的**书页边注批注/修订卡片**（窄视口自动退化为防遮挡微角标），顶栏标签右侧配备 **`💬 批注 N ▴ ▾`** 待办定位胶囊，每张边注卡片内置 **`✦ AI 改`** 按钮一键选中原文并将行号、批注意见与片段带入 AI 输入框；
- **L1 内存 LRU + 空闲预热 + L2 IndexedDB 持久化缓存（含 MathJax 竞态自愈）**：通过构建期弹性 AST 补丁接管 MathJax SVG 与 PDF 矢量插图渲染结果，串行化 MathJax 渲染并开启 `ignoreDuplicateLabels` 根治原版 `multiply defined` 并发假报错，启动时自动清洗自愈本地异常缓存，即便 iPad Safari 后台回收内存重载页面，公式与插图亦可从本地 IndexedDB `0ms` 瞬时恢复。

### 3. AI 助手深度工作台（MongoDB 持久化 + 编译报错一键排错）
- **MongoDB 跨设备历史持久化**：自动按 `用户 + 项目` 将对话线程落库至 MongoDB `workbench_threads` 集合；进入项目自动无缝恢复最近一次会话，面板顶栏内置 **`新对话`** 与 **`历史`** 抽屉（支持全文关键词实时检索与高亮切换）；
- **流式中断自动自愈**：针对工具调用或流式输出中途刷新页面导致的悬空 `tool_calls` 与 BSON `null` 校验报错，前后端双重自动清洗修复，支持一键继续中断对话；
- **划词行号回显 & 思考折叠 & 源码复制**：用户消息气泡顶部自动提炼 `文件名 · 第X行` 选区胶囊（点击可展开所选源码）；多步工具检索与思考完成后自动折叠为紧凑状态条；每条回复底部提供原始 Markdown + LaTeX 一键复制；
- **编译日志重构 + 一键「跳转该行 / AI 排错」**：重塑编译日志面板与 PDF 顶栏角标，清晰提取 `文件名 : 行号` 等宽胶囊；每条报错/警告卡片内置 **`跳转该行`** 与 **`AI 排错`** 按钮，一键抓取报错堆栈及对应 `.tex` 前后 `±8` 行上下文送入 AI 助手诊断（按住 `Shift` 点击可仅填入输入框供补充说明）；
- **界面语言自动适配**：当 Overleaf 语言设为中文时，自动汉化 AI 面板、快捷提示词与工具调用状态。

### 4. 专注全屏（Zen）与底部双区停靠工作区
- **专注全屏模式（`Alt + Z`）**：一键隐去外围导航与侧栏，展开宽幅沉浸写作画布；底部悬浮控制胶囊支持随时切换 `纯写作` / `双栏 PDF` 与重编译，持续打字时自动半透明隐退；
- **底部停靠分屏**：支持将 **AI 助手** 停靠至编辑器正下方，或开启 **底部第二文件对照面板**（上下分屏同时对照引言、符号表或 `.bib` 参考文献编写正文）。

### 5. iPad 弱网护航 & 手机/平板原生级触控工作台
- **高比率 Gzip + PWA 独立应用 + Service Worker 离线壳**：全类型 Gzip 压缩缩减约 `78%` 前端静态传输体积；Service Worker 本地缓存核心静态引擎，弱网超时自动回退本地应用壳秒开，支持添加至 iPadOS / iOS 主屏幕全屏运行；
- **弱网省流模式**：顶栏实时指示网络抖动与离线重连状态；开启「弱网省流模式」后自动抑制后台高频自动编译与大体积 PDF 拉取，仅在手动点击 `重新编译` 时按需传输；
- **断网自动草稿快照与差异恢复**：检测到离线且用户仍在编辑时，自动向本地 `localStorage` 静默落盘草稿快照（切后台/`pagehide` 瞬间强制刷盘，亦支持 `Alt + Shift + D` 手动快照）；重连重载后若云端版本滞后，标签栏下方温和弹出恢复横幅，支持 **`预览差异`**（行级 `- / +` 对比）、**`恢复到编辑器`**（保留 `Ctrl + Z` 撤销栈）与 **`复制草稿`**；
- **软键盘吸附式 LaTeX 快捷符号栏（`∑`）**：iPad / 手机弹起虚拟键盘时自动吸附在键盘上方（或点标签栏 `∑` 常驻），不失焦一键插入 `\frac`、`\sum`、`\int`、`{}`、`$$`、常用希腊字母及撤销/重做；
- **三档响应式触控导航**：
  - **手机端（`< 768px`）**：底部固定四栏导航（`目录 | 编辑器 | PDF 预览 | AI 助手`），顶栏与工具条自适应精简（`代码 | 可读`、`📄 PDF`），直至 `360px` 窄屏零裁切、零横向滚动条；
  - **iPad 竖屏（`768px ~ 900px`）**：居中悬浮 iPadOS Dock 五栏胶囊，额外解锁 **`双栏`**（50/50 编辑器 + PDF 同屏对照）；
  - **iPad 横屏（`901px ~ 1180px`）**：自动约束文件树安全宽度与紧凑正文边距。

---

## 系统架构设计

```mermaid
flowchart LR
    Client["桌面浏览器 / iPad PWA / 手机浏览器"]

    subgraph Edge["Nginx 边缘反代网关 (单机或轻量云主机)"]
        Sec["四层安全防线<br/>POST /login 限流 + 444 扫描掐断 + HSTS + Fail2ban"]
        Cache["600MB 边缘 SSD 缓存<br/>核心静态包毫秒级直出 + 全类型 Gzip"]
        Theme["/sw.js & /__theme/* + HTML sub_filter<br/>8 套护眼皮肤 + 轻卡片 + 日志排错 + 离线草稿"]
    end

    subgraph Transport["双通道防队头阻塞传输 (单机回环 / 混合跨网)"]
        RT["实时低延迟通道 (keepalive 32)<br/>WebSocket 协同打字 & API / AI 流"]
        Bulk["大流量吞吐通道 (keepalive 16)<br/>几十 MB 编译 PDF & 静态回源"]
    end

    subgraph Compute["Docker 算力宿主机 (Ayakaleaf / Overleaf Toolkit)"]
        Web["local/ayakaleaf-pro:6.3.4<br/>(< 1s 薄 Overlay 镜像)"]
        Overlay["增量补丁层<br/>1. /workbench/threads MongoDB 历史路由<br/>2. 9719-*.js 公式/PDF IndexedDB 缓存"]
        Mongo[("MongoDB 8.0<br/>含 workbench_threads")]
        Redis[("Redis 7.4")]
        TeX["沙箱编译容器<br/>texlive-full:2026.1"]
        Backup["backup-daily.sh<br/>本地 AES-256 加密异地容灾"]
    end

    Client -- "HTTPS / WSS (15m 弱网长保活)" --> Sec
    Sec --> Cache --> Theme
    Theme --> RT & Bulk
    RT & Bulk --> Web
    Web --- Overlay
    Web --> Mongo & Redis & TeX
    Mongo -. "每日 03:00 归档" .-> Backup
```

**核心工程优势：**
1. **上游升级零负担**：不侵入 Overleaf 源码树与 Webpack 构建流；上游发布新镜像时仅需改一行 `BASE_IMAGE`，执行 `< 1 秒` 的 `docker build` 即可平滑跟进（`patch-visual-cache.mjs` 采用跨版本括号平衡扫描，自动适配分包哈希变化）；
2. **前端模块化秒级热发版**：所有 UI、主题、移动端工作台与离线草稿均模块化维护于 `src/css/` 与 `src/js/`，由零依赖脚本 `scripts/build.mjs` 合并校验并生成内容哈希 `?v=<hash>`，热重载 Nginx 即刻生效，无需重启任何容器；
3. **物理隔离防队头阻塞（Anti-HoL Blocking）**：双机混合部署下，将实时打字 WebSocket 与几十 MB 的编译 PDF 下载拆分至独立隧道/连接池，辅以云端 `600MB` SSD 静态缓存，家庭宽带低上行亦可获得丝滑协同体验。

---

## 仓库目录结构

```text
ayakaleaf-themes/
├── README.md                                   # 主文档（简体中文）
├── docs/                                       # 多国语言完整文档（English / 日本語 / Français / Deutsch）
├── .gitignore
├── src/                                        # 模块化前端源码（修改后运行 node scripts/build.mjs 构建）
│   ├── css/
│   │   ├── 01-tokens-and-base.css              # 8 套浅/深护眼皮肤设计 Token、双字体体系与顶栏/标签基础样式
│   │   ├── 02-ai-zen-and-dock.css              # AI 助手面板美化、Zen 专注全屏与底部双区停靠分屏
│   │   ├── 03-modals-outer-and-admin.css       # 下拉菜单、插图灯箱、设置弹窗及 /project、/user/settings、/admin
│   │   ├── 04-layout-and-ai-drawer.css         # 三栏 38px 通栏对齐、PDF 工具栏日志角标与 AI 历史抽屉
│   │   ├── 05-visual-editor-and-peek.css       # 可视化模式学术轻卡片、工具栏静默自动隐藏与 Hover Peek 卡片
│   │   └── 06-mobile-logs-and-draft.css        # 弱网护航、软键盘 LaTeX 符号栏、手机/iPad 导航、日志美化与离线草稿横幅
│   └── js/
│       ├── 00-theme-engine.js                  # 8 套护眼皮肤状态机、系统日夜联动、PDF 滤镜、弱网省流与面板控制
│       ├── 01-visual-zen-lightbox.js           # 零 DOM 入侵学术轻卡片、Zen 全屏、矢量图缩放灯箱与后台汉化
│       ├── 02-hover-peek-filetree.js           # 跨文件公式/文献 Hover & 触屏点按预览、文件树导引线与着色增强
│       ├── 03-weaknet-touch-mobile.js          # PWA Service Worker 注册、弱网省流、LaTeX 触屏符号栏与多端导航
│       └── 04-compile-logs-and-draft.js        # 编译日志一键跳转/AI 排错、断网自动草稿快照与行级差异恢复
├── scripts/
│   ├── build.mjs                               # 零依赖构建器（合并源码 + V8 语法检查 + 生成 SHA-256 版本号 ?v=<hash>）
│   └── deploy.sh                               # 一键零停机同步构建产物、自动更新 Nginx 版本号并 reload
├── overlay/                                    # 轻量 Docker Overlay（构建耗时 < 1 秒）
│   ├── Dockerfile                              # 基于 ghcr.io/ayaka-notes/overleaf-pro:6.3.4 增量叠加
│   ├── scripts/
│   │   └── patch-visual-cache.mjs              # 跨版本弹性括号匹配补丁：注入 MathJax SVG / PDF 内存 + IndexedDB 缓存
│   └── modules/workbench/app/src/
│       ├── WorkbenchController.mjs             # AI 对话自动落库 + 悬空工具调用与 BSON null 自动修复
│       ├── WorkbenchHistoryController.mjs      # MongoDB 历史会话 CRUD 与全文关键词检索接口
│       └── WorkbenchRouter.mjs                 # 注册 /workbench/threads REST 路由
├── themes/                                     # Nginx 静态托管与 sub_filter 注入的生产构建产物
│   ├── skin.css / skin.js                      # 由 scripts/build.mjs 自动生成的合并样式与脚本
│   ├── build-manifest.json                     # 模块清单与当前构建 SHA-256 版本指纹
│   ├── ai-history.js                           # AI 历史会话抽屉 + 原生状态同步 + 中文适配 + 底部双区停靠
│   └── sw.js / manifest.json / icon.svg        # 全站 PWA Service Worker、独立应用清单与学术矢量图标
├── nginx/
│   └── overleaf.conf.example                   # Nginx 边缘缓存 (600MB) + 双连接池 + POST /login 防爆破 + 444 拦截 + 安全头
├── fail2ban/
│   ├── nginx-overleaf-login.conf               # Fail2ban 登录接口高频爆破正则过滤器
│   └── overleaf-hardening.local.example        # Fail2ban SSH + Nginx /login 内核级主动封禁策略模板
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
    ├── docker-compose.override.yml.example     # Toolkit 无缝切换至本地 Overlay 镜像的覆盖配置模板
    └── backup-daily.sh                         # MongoDB + 配置 + 数据每日归档、本地 AES-256 加密与异地自动同步脚本
```

---

## 完整部署与配置指南

### 方案一：单机全功能标准部署（推荐）

适用于拥有一台云服务器（建议 `4C8G` 及以上以流畅运行完整 `texlive-full`）或实验室/局域网 Linux 主机的场景。

#### 第 1 步：准备基础 Ayakaleaf / Overleaf Toolkit 环境

若尚未初始化 Toolkit 目录，先克隆仓库（已有运行中环境可直接跳至第 2 步）：

```bash
git clone https://github.com/ayaka-notes/ayakaleaf-toolkit.git ~/ayakaleaf-toolkit
git clone https://github.com/ZhxinMath/ayakaleaf-themes.git ~/ayakaleaf-themes
```

对照本仓库 `toolkit/` 下的脱敏模板编辑 `~/ayakaleaf-toolkit/config/`：

1. **`overleaf.rc`**（参考 `toolkit/overleaf.rc.example`）：
   - 保持 `SERVER_PRO=true`、`OVERLEAF_LISTEN_IP=127.0.0.1`（仅监听本地回环，禁止直接对公网裸露容器端口）、`OVERLEAF_PORT=8088`、`NGINX_ENABLED=false`（由宿主机 Nginx 统一承载 HTTPS、边缘缓存与前端注入）。
2. **`variables.env`**（参考 `toolkit/variables.env.example`）：
   - 设置 `OVERLEAF_SITE_URL=https://overleaf.yourdomain.com`；
   - 使用 `openssl rand -base64 32` 生成高强度随机密钥填入 `OVERLEAF_INVITE_TOKEN_SECRET`；
   - 接入任意 **OpenAI 兼容接口**（OpenAI、Claude 网关、DeepSeek、Qwen、MiniMax 等）即可启用内置 AI 助手与编译日志一键排错：
     ```dotenv
     AI_ENABLED=true
     AI_BASE_URL=https://api.your-llm-provider.com/v1
     AI_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxx
     AI_MODEL=your-model-name
     ```

#### 第 2 步：`< 1 秒` 构建轻量 Overlay 镜像并启动

```bash
# 1. 构建轻量 Overlay 镜像（默认基于 ghcr.io/ayaka-notes/overleaf-pro:6.3.4，如需指定基础镜像可加 --build-arg BASE_IMAGE=...）
cd ~/ayakaleaf-themes/overlay
docker build -t local/ayakaleaf-pro:6.3.4 .

# 2. 挂载 Toolkit 镜像覆盖文件
cp ~/ayakaleaf-themes/toolkit/docker-compose.override.yml.example \
   ~/ayakaleaf-toolkit/config/docker-compose.override.yml

# 3. 启动或平滑更新容器
cd ~/ayakaleaf-toolkit
./bin/up -d
```

#### 第 3 步：配置 Nginx 边缘缓存与 `sub_filter` 主题注入

1. **创建静态主题目录与 `600MB` 边缘缓存目录**：
   ```bash
   sudo mkdir -p /etc/nginx/custom-themes /var/cache/nginx/overleaf_static
   sudo chown -R www-data:www-data /var/cache/nginx/overleaf_static
   sudo cp ~/ayakaleaf-themes/themes/* /etc/nginx/custom-themes/
   ```
2. **（仅在升级非 `6.3.4` 上游版本时）确认可视化分包文件名**：
   构建补丁会自动将命中的可视化分包名记录在容器内，若上游更换了分包哈希，可查看并同步修改 Nginx 配置中的 `9719-*.js`：
   ```bash
   docker exec sharelatex cat /overleaf/services/web/public/js/patched-visual-chunk.txt
   ```
3. **启用 Nginx 站点配置**：
   ```bash
   sudo cp ~/ayakaleaf-themes/nginx/overleaf.conf.example /etc/nginx/sites-available/overleaf.conf
   ```
   编辑 `/etc/nginx/sites-available/overleaf.conf`：
   - 将 `overleaf.example.com` 替换为你的域名并填入 SSL 证书路径；
   - **单机部署**：将顶部 `upstream overleaf_realtime` 与 `upstream overleaf_bulk` 中的 `127.0.0.1:18088` / `18089` 均改为本机 Toolkit 端口 `127.0.0.1:8088`；
   - 校验并热重载：
     ```bash
     sudo ln -sf /etc/nginx/sites-available/overleaf.conf /etc/nginx/sites-enabled/overleaf.conf
     sudo nginx -t && sudo systemctl reload nginx
     ```

打开浏览器访问站点，顶栏右侧即会出现 **`皮肤`** 面板按钮（内置 8 套精选护眼主题、PDF 滤镜、纯净轻卡片与弱网省流开关），AI 助手顶栏自动挂载 **`新对话`** 与 **`历史`** 按钮。

---

### 方案二：本地算力机 + 轻量云边缘网关混合部署

**适用场景**：完整 `texlive-full` 镜像逾 `6GB`，大型多图论文编译与 MongoDB 较吃多核 CPU 与内存；通过「**内网闲置工作站跑编译与存储 + 低成本轻量云（1C1G/2C2G）做公网边缘网关**」，兼顾顶级编译算力、极低云成本与论文数据 100% 本地物理落盘。

- **云端边缘加速**：云端 Nginx 开启 `600MB` 本地 SSD `proxy_cache`，首次加载的 `15MB+` 核心静态包直接由云端磁盘毫秒级直出，彻底解放家庭宽带上行带宽；
- **两种跨网防队头阻塞传输模式**：
  1. **WireGuard 内核态 UDP 专网（云安全组可放行 `UDP 51820` 时首选，配置见 `wireguard/*.example`）**：`10.66.66.1 <-> 10.66.66.2` 点对点加密直连，根除 TCP-over-TCP 队头阻塞，支持家宽重拨动态 IP `0ms` 无感漫游；
  2. **双通道物理隔离 `autossh` 反向隧道（云端仅放行 `TCP 22` 时开箱即用，配置见 `systemd/*.example`）**：通道 1（`18088`, `IPQoS=lowdelay`）专供实时协同打字 WebSocket 与交互 API，通道 2（`18089`, `IPQoS=throughput`）独立承载大体积编译 PDF 下载与静态回源，附带 `18088` 自动故障热备切换。

#### 双通道 `autossh` 快速配置步骤：

1. **在本地算力机**按「方案一」完成第 1、2 步（确认本地 `curl -I http://127.0.0.1:8088/login` 返回 `200`）。
2. **在本地算力机**生成隧道专用 SSH 密钥并授权至云服务器：
   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/overleaf_tunnel_ed25519 -N ""
   ssh-copy-id -i ~/.ssh/overleaf_tunnel_ed25519.pub YOUR_CLOUD_USER@YOUR_CLOUD_IP
   ```
3. **在本地算力机**启用实时 + 大流量双守护服务：
   ```bash
   sudo apt update && sudo apt install -y autossh
   sudo cp ~/ayakaleaf-themes/systemd/overleaf-tunnel.service.example /etc/systemd/system/overleaf-tunnel.service
   sudo cp ~/ayakaleaf-themes/systemd/overleaf-tunnel-bulk.service.example /etc/systemd/system/overleaf-tunnel-bulk.service
   # 将两个文件中的 YOUR_LOCAL_USER、YOUR_CLOUD_USER 与 YOUR_CLOUD_IP 替换为实际值
   sudo systemctl daemon-reload
   sudo systemctl enable --now overleaf-tunnel.service overleaf-tunnel-bulk.service
   ```
4. **在轻量云服务器**创建 `/var/cache/nginx/overleaf_static`（属主 `www-data`），将 `themes/*` 放入 `/etc/nginx/custom-themes/`，启用 `nginx/overleaf.conf.example`（默认已对齐 `18088` / `18089` 双上游连接池）并 `sudo nginx -t && sudo systemctl reload nginx`。

---

### 方案三：零容器改动「纯 Nginx 前端模式」

如果你已有正在稳定运行的 **Overleaf Community / Server Pro / Ayakaleaf 6.x**，**不想替换或构建任何 Docker 镜像**，只需将 `themes/*` 拷入 `/etc/nginx/custom-themes/` 并在现有 Nginx 配置中引入 `nginx/overleaf.conf.example` 的 `/sw.js`、`/__theme/` 与 `sub_filter` 注入规则（若原实例未开启 AI 面板，去掉 `ai-history.js` 标签与 `/js/9719-` 规则即可）。

**纯前端模式即可直接获得的完整能力**：
- 全部 **8 套精选抗眩光护眼皮肤** + 4 档 PDF 护眼滤镜 + 系统日夜自动切换 + 全站双字体排版；
- 可视化模式定理/证明彩色轻卡片、跨文件公式/文献 **Hover & 触屏点按预览**、插图高清缩放灯箱；
- 编译日志面板美化 + 一键 **`跳转该行`** + 一键 **`AI 排错`**（原实例已开启 AI 面板时）；
- 专注全屏（`Alt + Z`）、底部第二文件对照分屏、iPad 弱网省流模式、**断网自动草稿快照与行级差异恢复**、软键盘 LaTeX 符号栏及手机/iPad 多端触控工作台。
- *(注：仅「AI 历史会话 MongoDB 跨设备落库」与「可视化模式 IndexedDB 构建期三级缓存补丁」两项依赖 `overlay/` 薄镜像。)*

---

## 二次开发构建与异地加密容灾备份

### 1. 模块化前端构建与一键零停机发版（`src/` -> `themes/`）
前端样式与脚本按职责拆分在 `src/css/*.css`（6 个模块）与 `src/js/*.js`（5 个模块）中，**零第三方 `npm` 依赖**，仅需系统内置 Node.js：

```bash
# 本地合并模块、执行 V8 语法校验，并自动计算 8 位 SHA-256 内容哈希写入 themes/build-manifest.json
node scripts/build.mjs

# 一键构建 + 同步至本机或远端 Nginx + 自动替换站点配置中的 ?v=<hash> 并平滑 reload
# （可在项目根目录创建已加入 .gitignore 的 .deploy.env 配置 DEPLOY_TARGET / NGINX_SITE_CONF）
bash scripts/deploy.sh
```

### 2. 每日自动备份 + 客户端 AES-256 异地加密同步（「3-2-1」零信任容灾）
`toolkit/backup-daily.sh` 支持每日自动归档 MongoDB 全库（含用户、项目文档树与 AI 历史会话）、`config/` 与 `data/`；配置 `~/.config/ayakaleaf/backup.env` 后，会先在**本地算力机使用 `openssl`（AES-256-CBC + PBKDF2 10 万次迭代）完成客户端加密**，再将 `.tar.gz.enc` 密文上传至异地云主机（云端不持有密钥，兼顾异地防灾与未发表手稿绝对隐私）：

```bash
# 1. 生成仅保存在本地算力机的 256 位随机密钥（请务必在离线介质额外留存一份！）
mkdir -p ~/.config/ayakaleaf && chmod 700 ~/.config/ayakaleaf
openssl rand -base64 48 > ~/.config/ayakaleaf/backup.key && chmod 600 ~/.config/ayakaleaf/backup.key

# 2. （可选）配置异地密文上传目标 ~/.config/ayakaleaf/backup.env
cat > ~/.config/ayakaleaf/backup.env << 'EOF'
BACKUP_KEY_FILE="$HOME/.config/ayakaleaf/backup.key"
OFFSITE_SSH_KEY="$HOME/.ssh/overleaf_tunnel_ed25519"
OFFSITE_TARGET="YOUR_CLOUD_USER@YOUR_CLOUD_IP"
OFFSITE_DIR="/home/YOUR_CLOUD_USER/ayakaleaf-encrypted-backups"
EOF
chmod 600 ~/.config/ayakaleaf/backup.env

# 3. 注册每日凌晨 03:00 定时备份（解密命令：openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -pass file:backup.key -in xxx.tar.gz.enc | tar -xzf -）
chmod +x ~/ayakaleaf-themes/toolkit/backup-daily.sh
(crontab -l 2>/dev/null; echo "0 3 * * * $HOME/ayakaleaf-themes/toolkit/backup-daily.sh >> $HOME/ayakaleaf-backup.log 2>&1") | crontab -
```

### 3. 宿主机长期稳态运行建议
- **Docker 容器日志防膨胀**：在算力机 `/etc/docker/daemon.json` 中配置 `"log-driver": "json-file", "log-opts": { "max-size": "50m", "max-file": "3" }` 后执行 `sudo systemctl reload docker`；
- **小内存云网关 Swap 护栏**：若轻量云反代主机内存 `<= 2GB`，建议挂载 `2GB` `/swapfile` 并设 `vm.swappiness=10`。

---

## 快捷键与触控手势速查

| 场景 | 操作方式 | 功能说明 |
| :--- | :--- | :--- |
| **专注全屏（Zen）** | `Alt + Z`（或点工具栏全屏图标） | 一键进入/退出无干扰宽幅写作；全屏下按 `Esc` 亦可快速退出 |
| **手动本地草稿快照** | `Alt + Shift + D` | 随时将当前 `.tex` 缓冲区强制写入浏览器本地防丢快照 |
| **公式与文献悬浮预览** | 鼠标悬停 / 触屏轻点 `\ref`、`\eqref`、`\cite` 胶囊 | 原地弹出悬浮卡片实时渲染目标公式、定理或文献，点 `定位 →` 跨文件跳转 |
| **矢量插图高清灯箱** | 点击可视化插图右上角放大镜（或文件预览图） | 全屏查看 PDF / 图片插图；支持滚轮缩放、拖拽平移、双指捏合与双击缩放 |
| **编译日志 AI 排错** | 点击日志卡片 `AI 排错`（`Shift + 点击` 仅填入） | 自动提取报错堆栈与对应 `.tex` 前后 `±8` 行上下文送入 AI 助手诊断 |
| **触屏 LaTeX 符号栏** | 软键盘弹起自动吸附 / 点击标签栏右侧 `∑` | 不收起 iPad / 手机软键盘一键插入数学结构、希腊字母、括号包裹与撤销/重做 |

---

## 纵深安全加固与防爆破配置（公网部署必读）

本仓库所有配置模板（`*.example`）均已彻底脱敏，不含任何真实服务器 IP、域名、口令或 API Key。将自建 Overleaf 暴露于公网时，推荐启用本仓库内置的**四层零摩擦纵深安全体系**（正常浏览、协同打字、高频重编译与 iPad 弱网重连完全无感）：

1. **第一层：封锁内网/隧道端口外部明文绕过（`iptables` 回环隔离）**
   - 单机部署请确保 `overleaf.rc` 中 `OVERLEAF_LISTEN_IP=127.0.0.1`，且宿主机防火墙绝不对公网开放 `8088`、MongoDB `27017` 或 Redis `6379`。
   - 双机混合部署若云端 `sshd` 开启了 `GatewayPorts yes`，请启用 `systemd/overleaf-port-guard.service.example`，将 `18088/18089` 严格锁死在 `lo` 回环接口，杜绝扫描器直连 `http://云IP:18088` 绕过 HTTPS 与 Nginx 防护：
     ```bash
     sudo cp ~/ayakaleaf-themes/systemd/overleaf-port-guard.service.example /etc/systemd/system/overleaf-port-guard.service
     sudo systemctl daemon-reload && sudo systemctl enable --now overleaf-port-guard.service
     ```

2. **第二层：精准 `POST /login` 防爆破限流 + 漏洞扫描器静默丢弃（已内置于 `nginx/overleaf.conf.example`）**
   - **仅限流密码提交，不误伤正常访问**：通过 `map $request_method` 仅对 `POST /login` 启用 `6r/m`（`burst=5 nodelay`）真实 IP 限流，超频立即在边缘层返回 `429 Too Many Requests`，阻断并发哈希算力耗尽攻击（DoS）与密码撞库；而 `GET /login`、WebSocket 协同与 PDF 下载 100% 不限速。
   - **恶意扫描器 `444` 零字节掐断**：对全网僵尸网络高频嗅探的 `/.env`、`/.git`、`/wp-admin`、`/phpmyadmin`、`/actuator` 及非项目路径 `.php/.jsp/.cgi` 请求直接 `return 444` 关闭 TCP 连接，零带宽响应、零内网穿透。
   - *(注：若云端 `443` 端口前端经过本机 Nginx `stream` SNI 多站点分流，请开启 `proxy_protocol` 并在 Overleaf `server` 块启用 `set_real_ip_from 127.0.0.1; real_ip_header proxy_protocol;`，确保限流与日志识别的是访客真实公网 IP 而非 `127.0.0.1`。)*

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
   - 部署时请务必为 `OVERLEAF_INVITE_TOKEN_SECRET` 与 `GITHUB_TOKEN_CIPHER_PASSWORD` 生成高强度独立随机密钥，并启用 `backup-daily.sh` 客户端加密异地备份。
