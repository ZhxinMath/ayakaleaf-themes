# Ayakaleaf Pro Academic Workbench & Theme Suite

<p align="center">
  <a href="../README.md">简体中文</a> ·
  <strong>English</strong> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="./README.fr.md">Français</a> ·
  <a href="./README.de.md">Deutsch</a>
</p>

A **non-invasive academic writing workbench, deep AI Assistant enhancement, and weak-network iPad/mobile suite** built for self-hosted **Overleaf 6.x / [Ayakaleaf Pro](https://github.com/ayaka-notes/ayakaleaf-pro)**.

No need to fork the massive upstream Overleaf monorepo or re-run 30-minute Webpack builds. Powered by a decoupled **`< 1s` lightweight Docker Overlay + Nginx `sub_filter` edge injection** architecture, it upgrades your self-hosted Overleaf instance with **8 WCAG/APCA-calibrated anti-halation eye-care skins, semantic theorem/proof light-cards & `0ms` 3-tier caching in Visual Mode, cross-file equation/citation Hover & Tap Peek, MongoDB-persisted AI chat history & 1-click compile error debugging, offline auto-draft snapshots for iPad on weak networks, dual-channel anti-head-of-line-blocking transport, and 4-layer public security hardening**.

---

## Table of Contents

- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [Repository Structure](#repository-structure)
- [Deployment & Configuration Guide](#deployment--configuration-guide)
  - [Option 1: Single-Host Full Deployment (Recommended)](#option-1-single-host-full-deployment-recommended)
  - [Option 2: Hybrid Local Compute + Cloud Edge Gateway](#option-2-hybrid-local-compute--cloud-edge-gateway)
  - [Option 3: Zero-Container "Pure Nginx Frontend Mode"](#option-3-zero-container-pure-nginx-frontend-mode)
- [Modular Development Build & Encrypted Off-Site Backup](#modular-development-build--encrypted-off-site-backup)
- [Keyboard Shortcuts & Touch Gestures](#keyboard-shortcuts--touch-gestures)
- [4-Layer Security Hardening (Recommended for Public Access)](#4-layer-security-hardening-recommended-for-public-access)

---

## Key Features

### 1. 8 Scientifically Calibrated Eye-Care Skins & Unified Typography
Designed around **WCAG / APCA contrast and anti-halation standards** for multi-hour mathematical and scientific writing (**4 Light + 4 Dark**, with 1-click restore to default Overleaf):
- **Light Eye-Care (4)**: `Parchment Ivory` (warm default paper), `Flexoki Paper` (warm book ink), `Graphite Cool` (crisp modern slate), `E-Ink Monochrome` (zero-chroma electronic paper);
- **Dark Anti-Halation (4)**: `Everforest Dark` (low-glare forest green), `Obsidian Gold` (muted charcoal & gold), `Nord Ice` (arctic slate), `Flexoki Dark` (warm ink dark);
- **Day/Night & PDF Filter Sync**: Automatic OS `prefers-color-scheme` switching (remembers your preferred light and dark skins separately) paired with **4 PDF Preview Filters** (`Pure Paper`, `Warm`, `Sepia`, `Dark Invert`, auto-linked to skin mode by default);
- **Dual Academic Typography**: `Inter` + system UI sans-serif for prose and menus; `DM Mono` across LaTeX code, file names, line numbers, reference pills, and hotkeys — covering the IDE, project dashboard (`/project`), user settings (`/user/settings`), and admin console (`/admin`);
- **Workspace Refinements**: File tree indentation guides, semantic file-type color badges, and 1-click collapse-all; pixel-aligned `38px` top bars across all 3 panes; `1px` hairline dividers with invisible wide drag hit-zones (`11px` desktop / `24px` touch); auto-hiding formatting toolbar and SyncTeX arrows on idle.

### 2. Visual Editor Light-Cards & `0ms` 3-Tier Render Cache
- **Semantic Theorem & Proof Light-Cards**: Zero DOM mutation inside CodeMirror — automatically styles `theorem`, `lemma`, `proposition`, `corollary`, `definition`, `remark`, and `proof` blocks into color-accented academic cards (clicking into a line smoothly reveals raw LaTeX for flicker-free editing and restores card styling on blur), mutes `% !TeX root` / `\FloatBarrier` boilerplate, and consolidates `\label`, `\ref`, `\eqref`, and `\cite` into clean monospace micro-pills;
- **Cross-File Equation & Citation Peek**: Hover (desktop) or tap (touch) any `\ref`, `\eqref`, or `\cite` pill to preview live-rendered MathJax SVG equations, theorem statements, or `.bib`/`.bbl` bibliography entries in place, with 1-click cross-file jump;
- **Vector Figure Lightbox**: Fullscreen zoomable lightbox for inline PDF / vector figures (mouse wheel zoom, drag pan, pinch-to-zoom, and double-tap zoom);
- **Right-Margin Review Notes & 1-Click `✦ AI` Revision Bridge**: Reclaims empty right-hand margin space in Visual Mode while the AI Assistant (or File Tree) is open on the left — surfacing review comments and tracked changes as book-margin cards (auto-collapsing to compact edge badges on narrow viewports), complete with a tab-bar **`Comments N ▴ ▾`** navigator and a **`✦ AI`** button on every card that selects the passage and pre-fills the AI composer with line number, review feedback, and excerpt;
- **L1 Memory LRU + Idle Prewarm + L2 IndexedDB Persistent Cache (with MathJax Race Self-Healing)**: Build-time AST patch caches rendered MathJax SVGs and PDF figure previews across sessions, serializes `tex2svgPromise` with `ignoreDuplicateLabels` to eliminate upstream `Label multiply defined` async race errors, auto-purges any stale error nodes from IndexedDB, and restores formulas in `0ms` even after iPad Safari background tab eviction.

### 3. Deep AI Assistant Workbench (MongoDB History + 1-Click Log Debugging)
- **Cross-Device MongoDB Persistence**: Persists conversation threads per `user + project` in MongoDB (`workbench_threads`), auto-restores your latest thread on project load, and adds **`New Chat`** and **`History`** (with full-text keyword search) right inside the AI header;
- **Interrupted Stream Self-Healing**: Automatically sanitizes dangling `tool_calls` and BSON `null` fields caused by page refreshes mid-stream;
- **Selection Line Chips, Collapsible Thinking & Raw Copy**: Displays `filename · Line X` context chips above user prompts (expandable on click), auto-collapses multi-step reasoning/tool traces once finished, and offers 1-click raw Markdown + LaTeX copy;
- **Redesigned Compile Logs & 1-Click `Ask AI to Fix`**: Extracts clean LTR `file : line` pills and adds **`Jump to Line`** and **`AI Fix`** buttons to every error/warning card — automatically sending the TeX traceback plus `±8` lines of surrounding `.tex` source context to the AI Assistant (`Shift + Click` pre-fills without auto-sending).

### 4. Zen Fullscreen (`Alt + Z`) & Bottom Dual-Pane Dock
- **Zen Focus Mode (`Alt + Z`)**: Hides outer toolbars and sidebars for distraction-free writing, with a floating translucent pill (fades out while typing) to toggle `Editor Only` / `Split PDF` and trigger recompiles;
- **Bottom Split Workspace**: Dock the **AI Assistant** underneath the editor or open a **secondary reference file split** (view your introduction, notation table, or `.bib` file right below your active chapter).

### 5. Weak-Network iPad Guard & Native-Class Mobile/Tablet Workbench
- **High-Ratio Gzip + Standalone PWA + Service Worker Shell**: Cuts frontend asset transfer size by `~78%`, caches the `15MB+` core static engine locally, and falls back to the cached app shell on cellular/weak Wi-Fi timeouts;
- **Weak-Network Data Saver**: Live network jitter/offline indicator in the top bar; enabling Data Saver suppresses background auto-compiles and heavy PDF fetches until manually triggered;
- **Offline Auto-Draft Snapshots & Diff Recovery**: Silently snapshots active `.tex` edits to `localStorage` whenever offline (with instant flush on `pagehide`, plus manual `Alt + Shift + D` checkpoints). If the server copy lags after reconnecting, a gentle banner offers **Line-by-Line Diff Preview (`- / +`)**, **1-Click Restore** (preserving `Ctrl + Z` undo history), or **Copy Draft**;
- **Keyboard-Docked LaTeX Symbol Bar (`∑`)**: Attaches right above the iPad/mobile virtual keyboard without stealing cursor focus for 1-tap `\frac`, `\sum`, `\int`, `{}`, `$$`, Greek letters, and undo/redo;
- **3-Tier Responsive Touch Layout**:
  - **Phone (`< 768px`)**: Fixed 4-tab bottom bar (`Files | Editor | PDF | AI`), compact top controls, zero clipping or horizontal scrollbars down to `360px`;
  - **iPad Portrait (`768px – 900px`)**: Floating 5-pill iPadOS Dock unlocking **`Split`** (50/50 Editor + PDF);
  - **iPad Landscape (`901px – 1180px`)**: Safe file-tree width constraints and balanced margins.

---

## System Architecture

```mermaid
flowchart LR
    Client["Desktop Browser / iPad PWA / Mobile Browser"]

    subgraph Edge["Nginx Edge Gateway (Single Host or Cloud VPS)"]
        Sec["4-Layer Security<br/>POST /login Rate Limit + 444 Scanner Trap + HSTS + Fail2ban"]
        Cache["600MB Edge SSD Cache<br/>Sub-ms Static Asset Delivery + Full Gzip"]
        Theme["/sw.js & /__theme/* + HTML sub_filter<br/>8 Eye-Care Skins + Light-Cards + Log AI Fix + Drafts"]
    end

    subgraph Transport["Dual-Channel Anti-HoL Transport"]
        RT["Realtime Low-Latency Pool (keepalive 32)<br/>WebSocket Typing & API / AI Stream"]
        Bulk["Bulk Throughput Pool (keepalive 16)<br/>Large Compiled PDFs & Static Origin"]
    end

    subgraph Compute["Docker Compute Host (Ayakaleaf / Overleaf Toolkit)"]
        Web["local/ayakaleaf-pro:6.3.4<br/>(< 1s Thin Overlay Image)"]
        Overlay["Overlay Patches<br/>1. /workbench/threads MongoDB History API<br/>2. 9719-*.js MathJax/PDF IndexedDB Cache"]
        Mongo[("MongoDB 8.0<br/>with workbench_threads")]
        Redis[("Redis 7.4")]
        TeX["Sandboxed TeX Runner<br/>texlive-full:2026.1"]
        Backup["backup-daily.sh<br/>Client-Side AES-256 Off-Site Backup"]
    end

    Client -- "HTTPS / WSS (15m weak-net keepalive)" --> Sec
    Sec --> Cache --> Theme
    Theme --> RT & Bulk
    RT & Bulk --> Web
    Web --- Overlay
    Web --> Mongo & Redis & TeX
    Mongo -. "Daily 03:00 Archive" .-> Backup
```

---

## Repository Structure

```text
ayakaleaf-themes/
├── README.md                                   # Primary documentation (Simplified Chinese)
├── docs/                                       # Multi-language documentation (EN / JA / FR / DE)
├── src/                                        # Modular frontend source (built via scripts/build.mjs)
│   ├── css/01..06-*.css                        # 6 modular CSS layers (tokens, AI/Zen, modals, layout, visual cards, mobile/logs)
│   └── js/00..04-*.js                          # 5 modular JS engines (themes, visual/Zen, peek/filetree, mobile/PWA, logs/drafts)
├── scripts/
│   ├── build.mjs                               # Zero-dependency bundler + V8 syntax check + SHA-256 content hash (?v=<hash>)
│   └── deploy.sh                               # Zero-downtime local/remote deployment & Nginx reload script
├── overlay/                                    # Sub-second Docker Overlay on ghcr.io/ayaka-notes/overleaf-pro:6.3.4
│   ├── Dockerfile
│   ├── scripts/patch-visual-cache.mjs          # Version-resilient brace-balanced AST patcher for MathJax/PDF IndexedDB cache
│   └── modules/workbench/app/src/*.mjs         # MongoDB AI thread persistence, search & interrupted tool-call sanitizer
├── themes/                                     # Production static assets served & injected by Nginx
├── nginx/overleaf.conf.example                 # Hardened Nginx template (600MB cache, dual pools, POST /login limit, 444 trap)
├── fail2ban/                                   # Fail2ban filter & jail templates for SSH + Overleaf /login protection
├── wireguard/                                  # Kernel WireGuard UDP tunnel templates for hybrid cloud + local deployments
├── systemd/                                    # Dual autossh tunnel units (18088 lowdelay / 18089 throughput) & port guard
└── toolkit/                                    # Sanitized Overleaf Toolkit configs & client-side AES-256 daily backup script
```

---

## Deployment & Configuration Guide

### Option 1: Single-Host Full Deployment (Recommended)

Best for a dedicated cloud server (`4 vCPU / 8 GB RAM+` recommended for `texlive-full`) or lab workstation.

1. **Clone Repositories & Configure Toolkit**:
   ```bash
   git clone https://github.com/ayaka-notes/ayakaleaf-toolkit.git ~/ayakaleaf-toolkit
   git clone https://github.com/ZhxinMath/ayakaleaf-themes.git ~/ayakaleaf-themes
   ```
   Configure `~/ayakaleaf-toolkit/config/overleaf.rc` (`SERVER_PRO=true`, `OVERLEAF_LISTEN_IP=127.0.0.1`, `OVERLEAF_PORT=8088`, `NGINX_ENABLED=false`) and `variables.env` (`OVERLEAF_SITE_URL`, random `OVERLEAF_INVITE_TOKEN_SECRET`, and any OpenAI-compatible `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL` — see `toolkit/*.example`).

2. **Build the `< 1s` Overlay Image & Start Containers**:
   ```bash
   cd ~/ayakaleaf-themes/overlay
   docker build -t local/ayakaleaf-pro:6.3.4 .

   cp ~/ayakaleaf-themes/toolkit/docker-compose.override.yml.example \
      ~/ayakaleaf-toolkit/config/docker-compose.override.yml

   cd ~/ayakaleaf-toolkit && ./bin/up -d
   ```

3. **Configure Nginx Edge Cache & `sub_filter` Injection**:
   ```bash
   sudo mkdir -p /etc/nginx/custom-themes /var/cache/nginx/overleaf_static
   sudo chown -R www-data:www-data /var/cache/nginx/overleaf_static
   sudo cp ~/ayakaleaf-themes/themes/* /etc/nginx/custom-themes/
   sudo cp ~/ayakaleaf-themes/nginx/overleaf.conf.example /etc/nginx/sites-available/overleaf.conf
   ```
   Edit `/etc/nginx/sites-available/overleaf.conf`: replace `overleaf.example.com` and SSL certificate paths, point both `overleaf_realtime` and `overleaf_bulk` upstreams to `127.0.0.1:8088` (for single-host deployment), then enable and reload:
   ```bash
   sudo ln -sf /etc/nginx/sites-available/overleaf.conf /etc/nginx/sites-enabled/overleaf.conf
   sudo nginx -t && sudo systemctl reload nginx
   ```

---

### Option 2: Hybrid Local Compute + Cloud Edge Gateway

Run heavy `texlive-full` builds and MongoDB on a powerful **home/lab Linux workstation** (100% local manuscript storage, no public IP required) paired with a lightweight **1C1G/2C2G cloud VPS** acting as the public HTTPS edge cache:
- **600MB Cloud SSD Cache** serves the `15MB+` core frontend bundle directly from the cloud VPS, saving local upload bandwidth;
- **Anti-HoL-Blocking Transport**: Choose **WireGuard UDP** (`wireguard/*.example` when `UDP 51820` is open) or **Dual Separated `autossh` Tunnels** (`systemd/overleaf-tunnel.service.example` on `18088` with `IPQoS=lowdelay` for WebSockets/API + `overleaf-tunnel-bulk.service.example` on `18089` with `IPQoS=throughput` for large PDFs, when only `TCP 22` is open).

---

### Option 3: Zero-Container "Pure Nginx Frontend Mode"

Already running a production Overleaf 6.x / Ayakaleaf container you don't want to rebuild? Simply copy `themes/*` to `/etc/nginx/custom-themes/` and add the `/sw.js`, `/__theme/`, and `sub_filter` snippet from `nginx/overleaf.conf.example`. You immediately get all **8 eye-care skins, Visual Mode light-cards, equation/citation Hover Peek, figure lightbox, compile log jump/AI fix, Zen mode, offline auto-draft recovery, and the full iPad/mobile workbench** (only MongoDB cross-device AI thread storage and build-time IndexedDB formula caching require `overlay/`).

---

## Modular Development Build & Encrypted Off-Site Backup

```bash
# Bundle src/css/* and src/js/* -> themes/ with V8 syntax validation & content hash (?v=<hash>)
node scripts/build.mjs

# Build + sync to local/remote Nginx + auto-update ?v=<hash> and zero-downtime reload
bash scripts/deploy.sh
```

**Client-Side AES-256 Daily Backup (`toolkit/backup-daily.sh`)**: Dumps MongoDB + `config/` + `data/` daily, encrypts locally via `openssl enc -aes-256-cbc -pbkdf2 -iter 100000` using a local-only key (`~/.config/ayakaleaf/backup.key`), and syncs the `.tar.gz.enc` ciphertext to an off-site host so the cloud server never holds your decryption key.

---

## Keyboard Shortcuts & Touch Gestures

| Feature | Trigger | Description |
| :--- | :--- | :--- |
| **Zen Fullscreen** | `Alt + Z` (or toolbar icon) | Distraction-free wide canvas; press `Esc` to exit |
| **Manual Draft Checkpoint** | `Alt + Shift + D` | Force-save current `.tex` buffer into local browser snapshot |
| **Equation & Citation Peek** | Hover / Tap `\ref`, `\eqref`, `\cite` pill | Live MathJax / `.bib` preview card with 1-click cross-file jump |
| **Vector Figure Lightbox** | Click zoom icon on inline figure | Fullscreen zoom/pan/pinch preview for PDF and image figures |
| **Compile Log AI Fix** | Click `AI Fix` (`Shift + Click` to pre-fill) | Sends TeX error + `±8` lines of `.tex` context to AI Assistant |
| **Touch LaTeX Bar** | Auto-docks above keyboard / tap `∑` | Insert math macros, Greek letters, braces & undo/redo without blur |

---

## 4-Layer Security Hardening (Recommended for Public Access)

1. **Layer 1 — Loopback Tunnel/Container Isolation**: Bind Toolkit to `127.0.0.1:8088`; on hybrid cloud gateways with `GatewayPorts yes`, enable `systemd/overleaf-port-guard.service.example` to lock `18088/18089` strictly to `lo`.
2. **Layer 2 — `POST /login` Brute-Force Rate Limiting & `444` Scanner Trap**: Built into `nginx/overleaf.conf.example` — throttles only `POST /login` (`6r/m`, `burst=5 nodelay` -> `429`) while leaving `GET /login`, WebSockets, and PDFs completely unthrottled, and drops `.env`/`.git`/`wp-admin`/`*.php` probes with `return 444`.
3. **Layer 3 — Kernel-Level `Fail2ban` Active Banning**: Install `fail2ban/nginx-overleaf-login.conf` and `fail2ban/overleaf-hardening.local.example` to automatically ban abusive SSH and `/login` brute-force IPs for 12 hours via `iptables`.
4. **Layer 4 — Security Headers & Fingerprint Hiding**: Enforces `server_tokens off;`, `Strict-Transport-Security` (HSTS), `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Content-Security-Policy`.
