# Ayakaleaf Pro Academic Workbench & Theme Suite

<p align="center">
  <strong>简体中文</strong> ·
  <a href="./docs/README.en.md">English</a> ·
  <a href="./docs/README.ja.md">日本語</a> ·
  <a href="./docs/README.fr.md">Français</a> ·
  <a href="./docs/README.de.md">Deutsch</a>
</p>

一套面向 **Overleaf 6.x / [Ayakaleaf Pro](https://github.com/ayaka-notes/ayakaleaf-pro)** 自建 LaTeX 平台的**非侵入式学术写作工作台、AI 深度增强与 iPad / 移动端原生级触屏套件**。

<img width="3827" height="1889" alt="image" src="https://github.com/user-attachments/assets/8781b77e-b265-4935-ad85-f8dfd9fbc272" />


无需 Fork 庞大的 Overleaf 上游仓库，也无需重新编译动辄数十分钟的 Webpack 前端工程——采用 **「`< 1 秒` 轻量 Docker Overlay + Nginx 边缘动态注入」** 双层解耦架构，即刻为自建 Overleaf 解锁 **8 套科学校准抗眩光护眼皮肤、内置 8 套标准模板与 MongoDB 个人模板持久化的学术模板库、带 MathJax 实时公式渲染的全高文件大纲、可视化模式定理轻卡片与 `booktabs` 学术三线表排版、跨文件公式/文献悬停预览与一键跳转、AI 助手 MongoDB 历史持久化与 1M 上下文压缩、iPad 120Hz 跟手沉浸式触屏体验与弱网离线草稿，以及双通道防队头阻塞与四层公网安全防护**。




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
- **日夜与 PDF 纸墨柔光联动**：支持**跟随系统昼夜自动切换**（分别记忆偏好的浅色/深色主题）；PDF 顶栏内置一键 **`纸色 / 原色`** 柔光切换开关与 4 档 **PDF 预览护眼滤镜**（浅色模式自动调和当前皮肤纸色、暗色皮肤智能反色保真，校对插图色彩时可瞬时切回纯白印刷原色）；
- **学术双字体与全站统一**：UI 与正文采用 `Inter` + 苹方/微软雅黑，LaTeX 源码、文件名、行号、标签胶囊与快捷键统一采用 `DM Mono` 等宽字体；视觉与汉化完整覆盖编辑器、项目仪表盘（`/project`）、历史版本（History Diff）、个人设置（`/user/settings`）与管理后台（`/admin`）；
- **工作区与多标签页精修**：多文件标签栏支持鼠标滚轮横向顺滑滚动与当前激活标签自动居中；编辑器与 PDF 顶栏配备一键双向 SyncTeX 定位按钮（**`PDF →`** / **`← 源码`**）；三栏 `38px` 像素级通栏对齐，`1px` 极细分割线配合隐形加宽拖拽热区（桌面 `11px` / 触屏 `24px`）。

### 2. 学术 LaTeX 模板库（`模板库`）& 全高学术大纲 Pro（`文件大纲`）
- **开箱即用的学术 LaTeX 模板库**：在 `/project` 项目仪表盘顶栏、原生「创建新项目」下拉菜单及编辑器菜单中无缝集成 **`模板库`**，内置 **8 套精选学术标准模板**：
  - `arXiv 预印本标准手稿`、`AMS 数学学会期刊论文`、`NeurIPS / ICLR 机器学习会议风格`、`IEEEtran 双栏期刊/会议论文`、`中文 / 中英双语 XeLaTeX 学术论文`、`tcolorbox 彩色定理科研笔记与讲义`、`16:9 现代学术汇报 Beamer 幻灯片`、`自然科学长文报告`；
  - 一键创建项目并自动完成多章节目录初始化、根文档绑定与推荐编译器（`pdflatex` / `xelatex`）预设；
- **个人自定义模板 MongoDB 持久化**：支持将任意正在编写的 Overleaf 项目一键**「保存为我的模板」**，由 `WorkbenchTemplateController.mjs` 原生落库至 MongoDB `workbench_templates` 集合（按用户隔离存储，无需任何外部守护进程）；
- **全高学术大纲 Pro（`文件大纲`）**：在左侧栏提供全高沉浸式大纲视图，实时解析章节层级（`\section` ~ `\subsubsection`）、定理/引理/命题/证明环境、图表标题与编号锚点；原生支持大纲标题内**行内数学公式 MathJax SVG 实时排版**（配顶栏 **`公式`** 一键显隐开关），随编辑器光标与滚动实时高亮当前章节，并针对 iPad 触屏优化单指点按定位。

### 3. 可视化模式学术轻卡片、`booktabs` 三线表排版 & `0ms` 三级缓存
- **定理/证明彩色语义轻卡片**：零 DOM 入侵，自动将 `theorem`、`lemma`、`proposition`、`corollary`、`definition`、`remark`、`proof` 等环境渲染为左侧带语义色带的学术轻卡片（光标点入所在行即刻无闪烁退回原生 LaTeX 源码编辑，移出自动恢复卡片），同时弱化 `% !TeX root`、`\FloatBarrier` 等排版指令干扰，将 `\label`、`\ref`、`\eqref`、`\cite` 收敛为精致等宽微胶囊；
- **`booktabs` 标准学术三线表排版**：深度重塑可视化模式表格渲染，呈现出版级**上粗、中细、下粗学术三线表**（自动均衡列宽防止窄列挤压变形，表内数字与公式统一采用 Latin Modern / MathJax 学术衬线字形），并自动静音折叠 `\HFfit{...}`、`\resizebox{...}` 等外层缩放包裹宏，让复杂宽表在可视化模式下依然清爽可读；
- **跨文件公式/文献悬停预览与快捷键瞬时跳转**：鼠标悬停或触屏轻点任意 `\ref`、`\eqref`、`\cite` 胶囊，原地弹出悬浮卡片实时渲染目标公式 MathJax SVG、定理原文或 `.bib`/`.bbl` 文献详情；按住 **`Ctrl / Cmd + 点击`**（或 **`Alt + 点击`**）胶囊即可直接跨文件瞬时跳转至定义行；
- **内联矢量插图高清灯箱 & 右侧书页边注 ×「✦ AI 改」联动**：支持 PDF / 图片插图全屏缩放灯箱；在可视化模式下智能利用正文右侧余白常驻展示**书页边注批注卡片**，顶栏配备 **`批注 N ▴ ▾`** 导航，每张批注卡片内置 **`✦ AI`** 按钮一键将行号、审稿意见与原文片段送入 AI 助手；
- **L1 内存 LRU + 空闲预热 + L2 IndexedDB 持久化缓存（含 MathJax 竞态自愈）**：构建期弹性 AST 补丁接管 MathJax SVG 与 PDF 插图缓存，串行化 `tex2svgPromise` 并开启 `ignoreDuplicateLabels` 根治并发假报错，即便 iPad Safari 后台回收内存，重载后公式与插图亦可 `0ms` 瞬时恢复。

### 4. AI 助手深度工作台（MongoDB 持久化 + 1M 上下文压缩 + 编译报错一键排错）
- **MongoDB 跨设备历史持久化 & 1M 长上下文智能压缩**：自动按 `用户 + 项目` 将对话线程落库至 MongoDB `workbench_threads` 集合；进入项目无缝恢复最近会话，内置 **`新对话`**、全文检索 **`历史`** 抽屉及长对话上下文自动压缩（`/workbench/compact`）与配额状态接口；
- **服务端全项目检索工具与流式中断自愈**：注入服务端项目文件树与跨文件源码检索工具（`ProjectServerTools.mjs`），并对页面中途刷新导致的悬空 `tool_calls` 与 BSON `null` 字段执行前后端双重自动自愈；
- **划词行号回显 & 思考折叠 & 编译日志一键「AI 排错」**：用户提问顶部自动提炼 `文件名 · 第X行` 选区胶囊；重塑编译日志面板，每条报错/警告卡片内置 **`跳转该行`** 与 **`AI 排错`** 按钮，一键抓取报错堆栈及对应 `.tex` 前后 `±8` 行上下文送入 AI 诊断。

### 5. 专注全屏（Zen）、iPad 120Hz 原生级触屏体验 & 365 天免重复登录
- **专注全屏（`Alt + Z`）与底部双区停靠**：一键隐去外围导航展开沉浸写作画布；支持将 **AI 助手** 或 **第二参考文件（`.tex` / `.bib`）** 停靠至编辑器正下方上下分屏对照；
- **iPad / 手机 120Hz 跟手滑动沉浸收起（App Scroll Choreography）**：在触屏设备上上下滑动正文或 PDF 时，顶部三行工具栏与底部悬浮 Dock 按手指位移 `1:1` 走 GPU 合成器层丝滑收起或展开（松手磁吸归位，滚动期间自动暂停高开销毛玻璃采样，满帧不掉帧）；
- **单屏防误触纯符号快捷栏 & 零跳动软键盘焦点中继**：
  - 软键盘弹起时顶栏自动收敛为单行置顶的 **`工具 | 完成 ▾`** 控制条与**单屏免横滑的高频纯符号快捷栏**（专注高频界定符与数学符号，彻底告别横滑看更多选项时的误触输入，并支持一键切回 **`胶囊`** 浮标）；
  - 内置 iOS / iPadOS 顶锚隐形输入中继（`#xin-ios-kb-relay`，完整镜像输入法特征与中文 IME 组合事件），彻底解决 iPad Safari 点击底部 AI 输入框时画面先跳回页顶再落回的视口抖动；
- **移动端 `/project` 深色高对比文件夹徽章 & 365 天长效免登录**：针对手机窄屏优化紧凑型项目卡片与暗色高对比度文件夹/标签胶囊；支持通过 `OVERLEAF_COOKIE_SESSION_LENGTH` 与固定 `OVERLEAF_SESSION_SECRET` 开启 **365 天滚动续期免重复登录**（容器升级或重启均不掉线）；
- **弱网省流 & 断网自动草稿差异恢复**：高比率静态 Gzip（含 `gzip_static` 预压缩与 `?v=<hash>` 一年 `immutable` 缓存）+ PWA Service Worker 离线壳 + 断网 `localStorage` 自动快照与重连行级差异（`- / +`）一键恢复。

---

## 系统架构设计

```mermaid
flowchart LR
    Client["桌面浏览器 / iPad 120Hz PWA / 手机浏览器"]

    subgraph Edge["Nginx 边缘反代网关 (单机或轻量云主机)"]
        Sec["四层安全防线<br/>POST /login 限流 + 444 扫描掐断 + HSTS + Fail2ban"]
        Cache["600MB 边缘 SSD 缓存 + gzip_static<br/>?v=hash immutable 零回源直出"]
        Theme["/sw.js & /__theme/* + HTML sub_filter<br/>8 套皮肤 + 模板库 + 大纲 Pro + 三线表 + iPad 触屏"]
    end

    subgraph Transport["双通道防队头阻塞传输 (单机回环 / 混合跨网)"]
        RT["实时低延迟通道 (keepalive 32)<br/>WebSocket 协同打字 & API / AI 流"]
        Bulk["大流量吞吐通道 (keepalive 16)<br/>几十 MB 编译 PDF & 静态回源"]
    end

    subgraph Compute["Docker 算力宿主机 (Ayakaleaf / Overleaf Toolkit)"]
        Web["local/ayakaleaf-pro:6.3.4<br/>(< 1s 薄 Overlay 镜像)"]
        Overlay["增量补丁层<br/>1. /workbench/threads & /templates MongoDB 路由<br/>2. 1M 上下文压缩 & 服务端项目工具<br/>3. 9719-*.js 公式/PDF IndexedDB 缓存"]
        Mongo[("MongoDB 8.0<br/>workbench_threads<br/>workbench_templates")]
        Redis[("Redis 7.4<br/>365d 持久化会话")]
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
1. **上游升级零负担**：不侵入 Overleaf 源码树与 Webpack 构建流；上游发布新镜像时仅需改一行 `BASE_IMAGE`，执行 `< 1 秒` 的 `docker build` 即可平滑跟进；
2. **主线程零卡顿与秒级热发版**：全局 DOM 监听总线严格隔离 `.cm-gutters`、`.cm-cursorLayer`、`.pdfViewer` 高频重绘层；前端模块化维护于 `src/css/`（8 个模块）与 `src/js/`（7 个模块），运行 `node scripts/build.mjs` 秒级合成并写入内容哈希 `?v=<hash>`，配合 Nginx `immutable` 缓存实现二次访问 `0ms` 内存命中；
3. **物理隔离防队头阻塞（Anti-HoL Blocking）**：双机混合部署下，将实时打字 WebSocket 与大体积编译 PDF 下载拆分至独立隧道/连接池，辅以云端 `600MB` SSD 静态缓存，家庭宽带低上行亦可获得丝滑协同体验。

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
│   │   ├── 06-mobile-logs-and-draft.css        # 弱网护航、软键盘 LaTeX 符号栏、手机/iPad 导航、日志美化与离线草稿横幅
│   │   ├── 07-reviews-dashboard-history.css    # 书页边注批注卡片、移动端 /project 深色高对比文件夹徽章、历史版本与模板库弹窗
│   │   └── 08-ipad-touch-outline-tables.css    # iPad 120Hz 跟手滑动收起、零跳动键盘中继、全高学术大纲 Pro 与 booktabs 三线表排版
│   └── js/
│       ├── 00-theme-engine.js                  # 8 套护眼皮肤状态机、系统日夜联动、PDF 滤镜、弱网省流与面板控制
│       ├── 01-visual-zen-lightbox.js           # 零 DOM 入侵定理轻卡片、表格包裹宏折叠、Zen 全屏与矢量图缩放灯箱
│       ├── 02-hover-peek-filetree.js           # 跨文件公式/文献 Hover 预览、Ctrl/Alt+点击瞬时跳转与文件树语义增强
│       ├── 03-weaknet-touch-mobile.js          # PWA Service Worker 注册、弱网省流、触屏导航与键盘中继协同
│       ├── 04-compile-logs-and-draft.js        # 编译日志一键跳转/AI 排错、断网自动草稿快照与行级差异恢复
│       ├── 05-workbench-pro-outline-touch.js   # 多标签滚轮居中、双向 SyncTeX、PDF 纸色开关、120Hz 触屏滑动编排、纯符号栏与学术大纲 Pro
│       └── 06-template-hub.js                  # 学术 LaTeX 模板库弹窗、项目仪表盘集成与自定义模板保存管理
├── scripts/
│   ├── build.mjs                               # 零依赖构建器（合并源码 + V8 语法检查 + 生成 SHA-256 版本号 ?v=<hash>）
│   └── deploy.sh                               # 一键零停机同步构建产物、自动更新 Nginx 版本号并 reload
├── overlay/                                    # 轻量 Docker Overlay（构建耗时 < 1 秒）
│   ├── Dockerfile                              # 基于 ghcr.io/ayaka-notes/overleaf-pro:6.3.4 增量叠加
│   ├── scripts/
│   │   └── patch-visual-cache.mjs              # 跨版本弹性括号匹配补丁：注入 MathJax SVG / PDF 内存 + IndexedDB 缓存
│   └── modules/workbench/app/src/
│       ├── ContextCompaction.mjs               # 超长 AI 对话上下文智能摘要压缩与 Token 预算控制
│       ├── ProjectServerTools.mjs              # 服务端项目文件树读取与跨文件源码检索工具集
│       ├── WorkbenchController.mjs             # AI 对话自动落库、配额接口 + 悬空工具调用与 BSON null 自动修复
│       ├── WorkbenchHistoryController.mjs      # MongoDB 历史会话 CRUD 与全文关键词检索接口
│       ├── WorkbenchTemplateController.mjs     # 8 套内置学术 LaTeX 模板 + MongoDB 个人自定义模板 CRUD 接口
│       └── WorkbenchRouter.mjs                 # 注册 /workbench/threads、/compact、/quota 与 /workbench/templates 路由
├── themes/                                     # Nginx 静态托管与 sub_filter 注入的生产构建产物
│   ├── skin.css / skin.js                      # 由 scripts/build.mjs 自动生成的合并样式与脚本
│   ├── build-manifest.json                     # 模块清单与当前构建 SHA-256 版本指纹
│   ├── ai-history.js                           # AI 历史会话抽屉 + iPad 顶锚零抖动键盘焦点中继 + 底部双区停靠
│   └── sw.js / manifest.json / icon.svg        # 全站 PWA Service Worker、独立应用清单与学术矢量图标
├── nginx/
│   └── overleaf.conf.example                   # Nginx 边缘缓存 (600MB) + immutable 版本缓存 + 双连接池 + POST /login 防爆破 + 444 拦截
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
    ├── variables.env.example                   # 站点语言、365 天免登录会话、TeX Live 2026、AI 接口与 GitHub 同步模板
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
   - 使用 `openssl rand -base64 32` 生成高强度随机密钥填入 `OVERLEAF_INVITE_TOKEN_SECRET` 与 `OVERLEAF_SESSION_SECRET`，并可配置 `OVERLEAF_COOKIE_SESSION_LENGTH=31536000000` 开启 **365 天滚动免重复登录**；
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

打开浏览器访问站点：项目仪表盘顶栏即会出现 **`模板库`** 与 **`皮肤`** 按钮，编辑器内自动解锁**全高学术大纲 Pro**、**可视化三线表与定理轻卡片**、**双向 SyncTeX（`PDF →` / `← 源码`）**及 **AI 助手历史抽屉**。

---

### 方案二：本地算力机 + 轻量云边缘网关混合部署

**适用场景**：完整 `texlive-full` 镜像逾 `6GB`，大型多图论文编译与 MongoDB 较吃多核 CPU 与内存；通过「**内网闲置工作站跑编译与存储 + 低成本轻量云（1C1G/2C2G）做公网边缘网关**」，兼顾顶级编译算力、极低云成本与论文数据 100% 本地物理落盘。

- **云端边缘加速**：云端 Nginx 开启 `600MB` 本地 SSD `proxy_cache` 与 `?v=<hash>` 1 年 `immutable` 缓存，首次加载的 `15MB+` 核心静态包直接由云端磁盘毫秒级直出，彻底解放家庭宽带上行带宽；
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
- 全部 **8 套精选抗眩光护眼皮肤** + PDF `纸色 / 原色` 柔光开关与 4 档滤镜 + 系统日夜自动切换 + 全站双字体排版；
- **全高学术大纲 Pro（含行内公式实时渲染）**、多标签滚轮居中、一键双向 SyncTeX（`PDF →` / `← 源码`）；
- 可视化模式定理/证明彩色轻卡片、**`booktabs` 学术三线表排版**、跨文件公式/文献 **Hover 预览与 `Ctrl/Alt+点击` 瞬时跳转**、插图高清缩放灯箱；
- 编译日志面板美化 + 一键 **`跳转该行`** + 一键 **`AI 排错`**（原实例已开启 AI 面板时）；
- 专注全屏（`Alt + Z`）、底部双区停靠、**iPad 120Hz 跟手滑动沉浸收起、纯符号防误触快捷栏、零抖动键盘中继**及断网自动草稿差异恢复。
- *(注：仅「学术 LaTeX 模板库后端创建与 MongoDB 自定义模板保存」、「AI 历史会话 MongoDB 跨设备落库」与「可视化模式 IndexedDB 构建期三级缓存补丁」依赖 `overlay/` 薄镜像。)*

---

## 二次开发构建与异地加密容灾备份

### 1. 模块化前端构建与一键零停机发版（`src/` -> `themes/`）
前端样式与脚本按职责拆分在 `src/css/*.css`（8 个模块）与 `src/js/*.js`（7 个模块）中，**零第三方 `npm` 依赖**，仅需系统内置 Node.js：

```bash
# 本地合并模块、执行 V8 语法校验，并自动计算 8 位 SHA-256 内容哈希写入 themes/build-manifest.json
node scripts/build.mjs

# 一键构建 + 同步至本机或远端 Nginx + 自动替换站点配置中的 ?v=<hash> 并平滑 reload
# （可在项目根目录创建已加入 .gitignore 的 .deploy.env 配置 DEPLOY_TARGET / NGINX_SITE_CONF）
bash scripts/deploy.sh
```

### 2. 每日自动备份 + 客户端 AES-256 异地加密同步（「3-2-1」零信任容灾）
`toolkit/backup-daily.sh` 支持每日自动归档 MongoDB 全库（含用户、项目文档树、AI 历史会话与个人自定义模板）、`config/` 与 `data/`；配置 `~/.config/ayakaleaf/backup.env` 后，会先在**本地算力机使用 `openssl`（AES-256-CBC + PBKDF2 10 万次迭代）完成客户端加密**，再将 `.tar.gz.enc` 密文上传至异地云主机（云端不持有密钥，兼顾异地防灾与未发表手稿绝对隐私）：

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
| **交叉引用瞬时跳转** | `Ctrl / Cmd + 点击` 或 `Alt + 点击` `\ref` / `\eqref` / `\cite` | 直接跨文件定位跳转至对应公式、定理 `\label` 或 `.bib` 文献定义处 |
| **公式与文献悬浮预览** | 鼠标悬停 / 触屏轻点 `\ref`、`\eqref`、`\cite` 胶囊 | 原地弹出悬浮卡片实时渲染目标公式、定理或文献，点 `定位 →` 跨文件跳转 |
| **双向 SyncTeX 定位** | 点击编辑器顶栏 `PDF →` / PDF 顶栏 `← 源码` | 一键在当前光标源码行与右侧 PDF 对应段落之间双向精准同步 |
| **多标签页横向滚动** | 在文件标签栏上下滚动鼠标滚轮 / 切换文件 | 无需触控板即可横向顺滑浏览多标签，激活标签自动居中对齐 |
| **手动本地草稿快照** | `Alt + Shift + D` | 随时将当前 `.tex` 缓冲区强制写入浏览器本地防丢快照 |
| **矢量插图高清灯箱** | 点击可视化插图右上角放大镜（或文件预览图） | 全屏查看 PDF / 图片插图；支持滚轮缩放、拖拽平移、双指捏合与双击缩放 |
| **编译日志 AI 排错** | 点击日志卡片 `AI 排错`（`Shift + 点击` 仅填入） | 自动提取报错堆栈与对应 `.tex` 前后 `±8` 行上下文送入 AI 助手诊断 |
| **iPad 120Hz 沉浸滑动** | 触屏上滑正文或 PDF / 下滑回拉 | 顶部三栏与底部悬浮 Dock `1:1` 跟手丝滑收起或展开，软键盘弹起自动切换单屏纯符号栏 |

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
   - 部署时请务必为 `OVERLEAF_INVITE_TOKEN_SECRET`、`OVERLEAF_SESSION_SECRET` 与 `GITHUB_TOKEN_CIPHER_PASSWORD` 生成高强度独立随机密钥，并启用 `backup-daily.sh` 客户端加密异地备份。
