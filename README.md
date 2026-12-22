# Ayakaleaf Pro 18-Theme Skin Engine & Self-Host Kit

一套针对 **Overleaf 6.x / [Ayakaleaf Pro](https://github.com/ayaka-notes/ayakaleaf-pro)** 的**零入侵 18 套皮肤切换引擎 + 中文界面排版精修补丁 + 双机安全部署模板**。

无需修改 Overleaf 源码或重新构建 Docker 镜像，只需通过 Nginx `sub_filter` 注入 `themes/skin.css` 和 `themes/skin.js`，即可在所有设备上获得开箱即用的多主题换肤与精致排版体验，上游升级零冲突。

---

## ✨ 核心特性

### 1. 18 套精选主题（10 浅色护眼 + 8 深色沉浸）
右下角悬浮 `🎨 皮肤` 按钮一键实时切换，自动保存至 `localStorage`，每套主题均配有专属 LaTeX 语法高亮色板：

- **浅色护眼（10 套）**：羊皮纸·微暖、羊皮纸·亚麻、温润纸感·朱砂、京都抹茶、落樱和纸、焦糖拿铁、薄荷海盐、莫奈丁香、北欧清透、墨水屏 E-Ink
- **深色沉浸（8 套）**：Catppuccin、Tokyo Night、Nord 冰蓝、黑曜流金、极光深海、工程蓝图、海拉鲁夜、黑客矩阵
- **PDF 预览护眼滤镜**：支持独立切换 `纯白` / `微暖` / `护眼黄` / `暗夜反色`
- **紧凑顶栏模式**：收窄顶部菜单栏至 `36px`，释放更大代码与 PDF 视野

### 2. 中文界面与视觉细节精修
- **全站字体与字号统一**：英文 / 数字 / LaTeX 代码统一采用内置 `DM Mono`（去斜体），中文统一采用 `微软雅黑 / 苹方`，全站等大 `13px`；
- **修复中文按钮折行**：修复「编辑 / 审阅」模式切换胶囊按钮在中文环境下折行的问题；
- **1px 极细优雅分隔线**：去除面板间厚重灰条与点阵，折叠 `<` 按钮改为悬停浮现；
- **Notion / Linear 风格组件**：文件标签页贯通 `2px` 点缀色底线 + 右边缘渐隐、透明柔和左侧图标栏、精致圆角主按钮、键盘快捷键弹窗立体键帽（`.hotkeys-modal .combination`）；
- **修复 CodeMirror 6 选区重影**：彻底解决代码模式与可视化模式下拖拽选区被遮挡或双层叠色的问题；
- **自动明暗同步**：切换浅/深色皮肤时自动同步 `body[data-theme]`，确保设置弹窗、滚动条、下拉框与主界面完全一致。

### 3. 双机部署方案模板（高性能本地主机 + 轻量云服务器转发）
- `toolkit/`：`ayaka-notes/toolkit` 配置模板（含沙箱 `texlive-full:2026.1`、简体中文、MiniMax-M4 AI 助手、Git-Bridge / MCP、GitHub 双向同步）
- `systemd/`：`autossh` 常驻反向 SSH 隧道服务模板
- `nginx/`：HTTPS + WebSocket 透传 + Git/MCP 放行 + 皮肤 `sub_filter` 注入模板

---

## 🚀 快速使用（仅安装 18 套皮肤）

1. 将本仓库的 `themes/skin.css` 和 `themes/skin.js` 复制到 Nginx 服务器目录：
   ```bash
   sudo mkdir -p /etc/nginx/custom-themes
   sudo cp themes/skin.css themes/skin.js /etc/nginx/custom-themes/
   ```
2. 参考 [`nginx/overleaf.conf.example`](nginx/overleaf.conf.example)，在你的 Overleaf Nginx 站点配置中加入 `/__theme/` 静态路由与 `sub_filter` 注入：
   ```nginx
   location ^~ /__theme/ {
       alias /etc/nginx/custom-themes/;
       charset utf-8;
       add_header Cache-Control "no-cache";
   }
   ```
   并在 `location /` 中加入：
   ```nginx
   proxy_set_header Accept-Encoding "";
   proxy_hide_header Content-Security-Policy;
   add_header Content-Security-Policy "script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; object-src 'none'; base-uri 'none';" always;

   sub_filter '</head>' '<link rel="stylesheet" href="/__theme/skin.css"><script defer src="/__theme/skin.js"></script></head>';
   sub_filter_once on;
   ```
3. 重载 Nginx：
   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```
4. 刷新 Overleaf 页面（`Ctrl + F5`），点击右下角 **`🎨 皮肤`** 即可开始体验！

---

## 📁 目录结构

```text
ayakaleaf-themes/
├── README.md
├── .gitignore
├── themes/
│   ├── skin.css                        # 18 套皮肤 + 全站中文排版与细节精修
│   └── skin.js                         # 数据驱动皮肤切换器引擎
├── nginx/
│   └── overleaf.conf.example           # Nginx 反代 + HTTPS + 皮肤注入模板
├── systemd/
│   └── overleaf-tunnel.service.example # autossh 反向 SSH 隧道模板
└── toolkit/
    ├── overleaf.rc.example             # Ayakaleaf Toolkit 启动配置模板
    └── variables.env.example           # 环境变量配置模板（已脱敏）
```

## 🔒 安全说明

仓库中的所有配置示例均已脱敏，不含任何真实 API Key、OAuth Secret 或服务器凭据。部署时请务必替换为自己的随机密钥。
