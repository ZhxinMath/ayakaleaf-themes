# Ayakaleaf Pro 18-Theme Skin Engine & AI Overlay Kit

一套针对 **Overleaf 6.x / [Ayakaleaf Pro](https://github.com/ayaka-notes/ayakaleaf-pro)** 的**轻量 Overlay 二开扩展 + 18 套皮肤切换引擎 + 专注全屏 / 上下分屏 + 双机安全部署模板**。

无需 Fork 整个庞大的 Overleaf 源码仓库或重新打包 Webpack：
- **后端 Overlay（`overlay/`）**：基于官方镜像 `0.5s` 增量叠加 3 个 `.mjs` 文件，实现 **AI 助手 MongoDB 跨设备历史持久化、全文搜索、中断自动修复**；
- **前端样式与交互（`themes/`）**：通过 Nginx `sub_filter` 注入，实现 **18 套护眼/暗色皮肤、AI 界面全中文自适应、内嵌历史抽屉、一键复制原始 LaTeX、专注全屏（Zen）、AI 底部停靠与第二 `.tex` 文件上下对照分屏**。

---

## 核心特性

### 1. 18 套精选主题 & 极简学术视觉
- **10 浅色护眼 + 8 深色沉浸**：羊皮纸·微暖、羊皮纸·亚麻、温润纸感·朱砂、京都抹茶、落樱和纸、焦糖拿铁、薄荷海盐、莫奈丁香、北欧清透、墨水屏 E-Ink；Catppuccin、Tokyo Night、Nord 冰蓝、黑曜流金、极光深海、工程蓝图、海拉鲁夜、黑客矩阵。
- **PDF 预览护眼滤镜**：独立切换 `纯白` / `微暖` / `护眼黄` / `暗夜反色`。
- **全站字体统一**：英文 / 数字 / LaTeX 代码统一 `DM Mono`（去斜体），中文统一 `微软雅黑 / 苹方`，全站等大 `13px`。
- **细节精修**：1px 极细分隔线 + 11px 隐形拖拽热区、Notion/Linear 风格活动标签页、短文件自动隐藏多余滚动条、修复深色主题文件树选中对比度与 CodeMirror 6 选区重影。

### 2. AI 助手深度二开（MongoDB 持久化 + 原生状态联动）
- **MongoDB 跨设备持久化**：自动按用户 + 项目保存所有对话线程至 `workbench_threads` 集合；
- **打开即自动恢复最近会话**：刷新或换设备打开项目自动载入最近一条对话，点击标题栏 `新对话` 干净开启全新会话；
- **内嵌式历史抽屉 & 全文搜索**：`历史` 按钮原生嵌入 AI 面板标题栏，支持实时搜索会话标题与聊天正文并高亮命中片段；
- **中断自动修复与一键续聊**：刷新页面中断工具调用后，自动剥离 BSON `null` 元数据并修复悬空 `tool_calls`，一键「恢复中断并继续」无报错续写；
- **划词上下文回显**：在已发送的用户气泡顶部显示 `文件名 · 第X行` 单行标签，点击即可原地展开/收起当时划选的原文；
- **多步思考一键折叠 & 无损复制**：回复完成后自动折叠多步思考与文件读取卡片；每条 AI 回复下方带极简单色 `复制回复` 按钮，直接读取原始 Markdown + LaTeX 公式源码；
- **网页语言自动适配中文**：检测到 Overleaf 为中文界面时自动汉化全部 AI 面板、工具卡片与快捷指令（切回英文自动静默）。

### 3. 写作布局增强
- **专注全屏（Zen Fullscreen）**：在标签栏与顶部工具栏一键进入无干扰居中宽幅全屏写作（快捷键 `Alt+Z` / `Esc`），支持 `纯写作`、`双栏 PDF` 与全屏内一键编译，打字时悬浮条自动淡出；
- **可视化模式（Visual Editor）学术轻卡片与极速缓存**：`Theorem` / `Proof` / `Proposition` 学术轻卡片排版、跨文件公式与文献 **Hover Peek / 触屏点按悬浮预览**、内联矢量图放大灯箱（支持触屏双指捏合缩放）、**内存 + 后台预热 + IndexedDB 跨会话持久化三级渲染缓存**（公式 SVG 与插图滚动/重载 0ms 瞬开）；
- **iPad 弱网加速 & 手机/平板全触控适配**：
  - **全站高比率 Gzip + PWA 独立全屏应用 + Service Worker 本地秒开**（前端静态资源传输体积缩减 ~78%，4.5s 弱网超时自动回退本地壳）；
  - **弱网连接状态胶囊 & 省流模式**：实时监测离线/WebSocket 抖动重连，一键开启「弱网省流模式」暂停后台自动编译与大体积 PDF 拉取（保留手动重编译）；
  - **触屏软键盘 LaTeX 快捷符号条**：基于 `visualViewport` 自动吸附于 iPad/iPhone 软键盘上方（或由标签栏 `∑` 按钮唤出），不收起键盘一键输入 `\frac`、`\sum`、`{}`、`$$`、希腊字母与撤销/重做；
  - **手机窄屏（`< 768px`）单栏四标签布局**：底部 `目录 | 编辑器 | PDF 预览 | AI 助手` 丝滑切换，点选目录文件自动跳回编辑器；
- **AI 助手底部停靠 & 第二 `.tex` 文件参考分屏**：支持将 AI 助手或项目内任意 `.tex`/`.bib` 对照文件停靠至编辑区下方，实现四区高效协同。

---

## 目录结构

```text
ayakaleaf-themes/
├── README.md
├── .gitignore
├── overlay/                                    # 0.5s 增量构建的后端与前端包补丁 Overlay 镜像
│   ├── Dockerfile
│   ├── scripts/
│   │   └── patch-visual-cache.mjs              # 可视化模式公式 SVG / PDF 矢量图内存 + IndexedDB 三级缓存补丁
│   └── modules/workbench/app/src/
│       ├── WorkbenchController.mjs             # AI 对话落库 + 悬空工具调用与 BSON null 修复
│       ├── WorkbenchHistoryController.mjs      # MongoDB 历史增删改查与全文搜索 API
│       └── WorkbenchRouter.mjs                 # 注册 /workbench/threads 路由
├── themes/
│   ├── skin.css                                # 18 套皮肤 + 学术轻卡片 + Zen 全屏 + 移动端/PWA 触控样式
│   ├── skin.js                                 # 皮肤引擎 + 轻卡片 + Hover Peek + 弱网省流 + LaTeX 键盘条 + 手机导航
│   ├── ai-history.js                           # AI 历史抽屉、原生状态注入、中文适配、底部停靠与对照分屏
│   ├── sw.js                                   # 全站 PWA Service Worker（静态包本地缓存 + 弱网离线壳回退）
│   ├── manifest.json                           # iPadOS / iOS / Android PWA 独立全屏应用配置
│   └── icon.svg                                # 极简学术单色 PWA 应用图标
├── nginx/
│   └── overleaf.conf.example                   # Nginx 反代 + HTTPS + 静态资源注入模板
├── systemd/
│   └── overleaf-tunnel.service.example         # autossh 反向 SSH 隧道模板
└── toolkit/
    ├── overleaf.rc.example                     # Ayakaleaf Toolkit 启动配置模板
    └── variables.env.example                   # 环境变量配置模板（已脱敏）
```

## 安全说明

仓库中的所有配置示例均已脱敏，不含任何真实 API Key、OAuth Secret 或服务器凭据。部署时请务必替换为自己的随机密钥。
