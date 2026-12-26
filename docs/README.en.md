# Ayakaleaf Pro Academic Workbench & Theme Suite

<p align="center">
  <a href="../README.md">简体中文</a> ·
  <strong>English</strong> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="./README.fr.md">Français</a> ·
  <a href="./README.de.md">Deutsch</a>
</p>

A **non-invasive academic writing workbench, deep AI Assistant enhancement, and 120Hz native-class iPad/mobile touch suite** built for self-hosted **Overleaf 6.x / [Ayakaleaf Pro](https://github.com/ayaka-notes/ayakaleaf-pro)**.

No need to fork the massive upstream Overleaf monorepo or re-run 30-minute Webpack builds. Powered by a decoupled **`< 1s` lightweight Docker Overlay + Nginx `sub_filter` edge injection** architecture, it upgrades your self-hosted Overleaf instance with **8 WCAG/APCA-calibrated anti-halation eye-care skins, an Academic LaTeX Template Hub (8 curated templates + MongoDB-persisted personal templates), a Full-Height Academic Outline Pro with live MathJax formula rendering, semantic theorem/proof light-cards & publication-grade `booktabs` three-line tables in Visual Mode, cross-file equation/citation Hover Peek & `Ctrl/Alt+Click` instant jump, MongoDB-persisted AI chat history with 1M context compaction & 1-click compile error debugging, 120Hz finger-coupled iPad touch choreography with zero-jump keyboard focus relay, dual-channel anti-head-of-line-blocking transport, and 4-layer public security hardening**.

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
- **Day/Night & Paper-PDF Tint Sync**: Automatic OS `prefers-color-scheme` switching paired with a 1-tap **`Paper / Pure`** PDF toolbar toggle and **4 PDF Preview Filters** (`Pure Paper`, `Warm`, `Sepia`, `Dark Invert`) that tint PDF pages to match your active paper skin or invert cleanly in dark mode;
- **Dual Academic Typography & Workspace Polish**: `Inter` + system UI sans-serif for prose and menus; `DM Mono` across LaTeX code, file names, line numbers, reference pills, and hotkeys — covering the IDE, project dashboard (`/project`), History Diff, user settings (`/user/settings`), and admin console (`/admin`). Includes horizontal mouse-wheel scrolling & auto-centering on multi-file tab bars, 1-tap bidirectional SyncTeX buttons (**`PDF →`** / **`← Source`**), and `38px` pixel-aligned top bars across all 3 panes.

### 2. Academic LaTeX Template Hub & Full-Height Academic Outline Pro
- **Curated Academic LaTeX Template Hub**: Accessible directly from the `/project` dashboard navbar, the native *New Project* dropdown, and the IDE menu, featuring **8 ready-to-compile academic templates**:
  - `arXiv Preprint`, `AMS Mathematics`, `NeurIPS / ICLR ML Conference`, `IEEEtran Journal & Conference`, `Chinese / Bilingual XeLaTeX Paper`, `tcolorbox Colored Theorem Lecture Notes`, `16:9 Modern Academic Beamer`, and `Natural Sciences Long-Form Report`;
  - Automatically scaffolds multi-file directory structures, sets the root document, and pre-selects the optimal compiler (`pdflatex` / `xelatex`);
- **MongoDB-Persisted Personal Templates**: Save any existing Overleaf project as a reusable personal template in 1 click via `WorkbenchTemplateController.mjs` (stored natively in MongoDB `workbench_templates`, scoped per user with zero external daemon dependencies);
- **Full-Height Academic Outline Pro**: Full-height left-rail document outline parsing `\section`–`\subsubsection` hierarchies, theorems/lemmas/proofs, figures/tables, and labeled equations — featuring **live inline MathJax SVG rendering** inside outline headings (with a 1-tap **`Math`** toggle), live cursor/scroll tracking, and single-tap jump preview on iPad.

### 3. Visual Editor Light-Cards, `booktabs` Three-Line Tables & `0ms` 3-Tier Cache
- **Semantic Theorem & Proof Light-Cards**: Zero DOM mutation inside CodeMirror — styles `theorem`, `lemma`, `proposition`, `corollary`, `definition`, `remark`, and `proof` blocks into color-accented academic cards (clicking into a line reveals raw LaTeX for flicker-free editing and restores card styling on blur), mutes `% !TeX root` / `\FloatBarrier` boilerplate, and consolidates `\label`, `\ref`, `\eqref`, and `\cite` into clean monospace micro-pills;
- **Publication-Grade `booktabs` Three-Line Visual Tables**: Re-engineers Visual Mode tables with authentic academic three-line rules (heavy top/bottom rules, crisp header mid-rule, auto-balanced non-deformed column widths, and unified Latin Modern / MathJax serif numerals), while automatically folding outer scaling wrappers such as `\HFfit{...}` and `\resizebox{...}`;
- **Cross-File Equation/Citation Peek & Instant Jump**: Hover (desktop) or tap (touch) any `\ref`, `\eqref`, or `\cite` pill to preview live-rendered MathJax SVG equations, theorem statements, or `.bib`/`.bbl` entries; **`Ctrl/Cmd + Click`** (or **`Alt + Click`**) jumps straight to the target definition across files;
- **Vector Figure Lightbox & Right-Margin Review Notes (`✦ AI` Bridge)**: Fullscreen zoom/pan/pinch lightbox for PDF & image figures; book-margin review cards in Visual Mode with a tab-bar **`Comments N ▴ ▾`** navigator and 1-click **`✦ AI`** revision handoff;
- **L1 Memory LRU + Idle Prewarm + L2 IndexedDB Persistent Cache**: Build-time AST patch serializes MathJax `tex2svgPromise` with `ignoreDuplicateLabels` and restores formulas & PDF figures in `0ms` even after iPad Safari background tab eviction.

### 4. Deep AI Assistant Workbench (MongoDB History + 1M Context Compaction + Log Fix)
- **Cross-Device MongoDB Persistence & Long-Context Compaction**: Persists conversation threads per `user + project` in MongoDB (`workbench_threads`), auto-restores your latest thread, and adds **`New Chat`**, full-text **`History`** search, smart context compaction (`/workbench/compact`), server-side project search tools (`ProjectServerTools.mjs`), and interrupted tool-call self-healing;
- **Redesigned Compile Logs & 1-Click `Ask AI to Fix`**: Extracts clean `file : line` pills and adds **`Jump to Line`** and **`AI Fix`** buttons to every error/warning card — sending the TeX traceback plus `±8` lines of `.tex` context to the AI Assistant.

### 5. Zen Mode, 120Hz iPad/Mobile Native-App Touch UX & 365-Day Session Keep-Alive
- **Zen Focus Mode (`Alt + Z`) & Bottom Split Workspace**: Distraction-free wide canvas plus bottom split docking for the **AI Assistant** or a **secondary reference file** (`.tex` / `.bib`);
- **120Hz Continuous Finger-Coupled Scroll Choreography**: Scrolling down in the editor or PDF on iPad/phone smoothly tucks all top bars and the bottom floating dock at `1:1` GPU compositor frame rates (with magnetic snap on finger release and automatic `backdrop-filter` suspension during momentum scroll);
- **Single-Screen Pure-Symbol Quick Bar & Zero-Jump iPad Keyboard Relay**:
  - When the virtual keyboard opens, top bars collapse into a single pinned **`Tools | Done ▾`** strip paired with a **non-scrolling single-screen pure-symbol quick bar** (eliminating horizontal swipe mis-taps, with 1-tap collapse to a floating **`Capsule`**);
  - Built-in top-anchored iOS/iPadOS focus relay (`#xin-ios-kb-relay`, mirroring `UITextInputTraits` and CJK IME composition events) completely eliminates viewport scroll-to-top bounce when tapping the AI chat input on iPad;
- **Mobile `/project` Dark-Mode Folder Chips & 365-Day Rolling Login**: High-contrast dark-mode folder/tag badges and compact mobile project cards on `/project`, paired with **365-day rolling session persistence** (`OVERLEAF_COOKIE_SESSION_LENGTH` + `OVERLEAF_SESSION_SECRET`);
- **Weak-Network Guard & Offline Auto-Draft Recovery**: Pre-compressed `gzip_static` + 1-year `immutable` `?v=<hash>` edge caching + PWA Service Worker shell + silent `localStorage` offline draft snapshots with line-by-line diff (`- / +`) recovery.

---

## System Architecture

```mermaid
flowchart LR
    Client["Desktop Browser / 120Hz iPad PWA / Mobile Browser"]

    subgraph Edge["Nginx Edge Gateway (Single Host or Cloud VPS)"]
        Sec["4-Layer Security<br/>POST /login Rate Limit + 444 Scanner Trap + HSTS + Fail2ban"]
        Cache["600MB Edge SSD Cache + gzip_static<br/>?v=hash immutable 0ms Delivery"]
        Theme["/sw.js & /__theme/* + HTML sub_filter<br/>8 Skins + Template Hub + Outline Pro + booktabs + iPad UX"]
    end

    subgraph Transport["Dual-Channel Anti-HoL Transport"]
        RT["Realtime Low-Latency Pool (keepalive 32)<br/>WebSocket Typing & API / AI Stream"]
        Bulk["Bulk Throughput Pool (keepalive 16)<br/>Large Compiled PDFs & Static Origin"]
    end

    subgraph Compute["Docker Compute Host (Ayakaleaf / Overleaf Toolkit)"]
        Web["local/ayakaleaf-pro:6.3.4<br/>(< 1s Thin Overlay Image)"]
        Overlay["Overlay Patches<br/>1. /workbench/threads & /templates MongoDB APIs<br/>2. Context Compaction & Server Project Tools<br/>3. 9719-*.js MathJax/PDF IndexedDB Cache"]
        Mongo[("MongoDB 8.0<br/>workbench_threads<br/>workbench_templates")]
        Redis[("Redis 7.4<br/>365d Rolling Session")]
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
│   ├── css/01..08-*.css                        # 8 modular CSS layers (tokens, AI/Zen, modals, layout, visual cards, mobile, dashboard/templates, iPad/outline/booktabs)
│   └── js/00..06-*.js                          # 7 modular JS engines (themes, visual/Zen, peek/jump, mobile/PWA, logs/drafts, Outline Pro & 120Hz touch, Template Hub)
├── scripts/
│   ├── build.mjs                               # Zero-dependency bundler + V8 syntax check + SHA-256 content hash (?v=<hash>)
│   └── deploy.sh                               # Zero-downtime local/remote deployment & Nginx reload script
├── overlay/                                    # Sub-second Docker Overlay on ghcr.io/ayaka-notes/overleaf-pro:6.3.4
│   ├── Dockerfile
│   ├── scripts/patch-visual-cache.mjs          # Version-resilient brace-balanced AST patcher for MathJax/PDF IndexedDB cache
│   └── modules/workbench/app/src/*.mjs         # MongoDB AI threads, 1M context compaction, server tools & MongoDB Academic Template Hub
├── themes/                                     # Production static assets served & injected by Nginx
├── nginx/overleaf.conf.example                 # Hardened Nginx template (600MB cache, immutable ?v=hash, dual pools, POST /login limit, 444 trap)
├── fail2ban/                                   # Fail2ban filter & jail templates for SSH + Overleaf /login protection
├── wireguard/                                  # Kernel WireGuard UDP tunnel templates for hybrid cloud + local deployments
├── systemd/                                    # Dual autossh tunnel units (18088 lowdelay / 18089 throughput) & port guard
└── toolkit/                                    # Sanitized Overleaf Toolkit configs (incl. 365d session) & AES-256 daily backup script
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
   Configure `~/ayakaleaf-toolkit/config/overleaf.rc` (`SERVER_PRO=true`, `OVERLEAF_LISTEN_IP=127.0.0.1`, `OVERLEAF_PORT=8088`, `NGINX_ENABLED=false`) and `variables.env` (`OVERLEAF_SITE_URL`, random `OVERLEAF_INVITE_TOKEN_SECRET`, `OVERLEAF_SESSION_SECRET`, `OVERLEAF_COOKIE_SESSION_LENGTH=31536000000` for 365-day login persistence, and any OpenAI-compatible `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL` — see `toolkit/*.example`).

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
- **600MB Cloud SSD Cache + `immutable` Versioned Theme Assets** serve the `15MB+` core frontend bundle directly from the cloud VPS;
- **Anti-HoL-Blocking Transport**: Choose **WireGuard UDP** (`wireguard/*.example` when `UDP 51820` is open) or **Dual Separated `autossh` Tunnels** (`systemd/overleaf-tunnel.service.example` on `18088` with `IPQoS=lowdelay` for WebSockets/API + `overleaf-tunnel-bulk.service.example` on `18089` with `IPQoS=throughput` for large PDFs, when only `TCP 22` is open).

---

### Option 3: Zero-Container "Pure Nginx Frontend Mode"

Already running a production Overleaf 6.x / Ayakaleaf container you don't want to rebuild? Simply copy `themes/*` to `/etc/nginx/custom-themes/` and add the `/sw.js`, `/__theme/`, and `sub_filter` snippet from `nginx/overleaf.conf.example`. You immediately get all **8 eye-care skins, Full-Height Academic Outline Pro, Visual Mode theorem cards & `booktabs` three-line tables, equation/citation Hover Peek & `Ctrl/Alt+Click` jump, figure lightbox, compile log jump/AI fix, Zen mode, offline auto-draft recovery, and the full 120Hz iPad/mobile touch workbench** (only the Academic Template Hub backend, MongoDB AI thread persistence, and build-time IndexedDB formula cache patch require `overlay/`).

---

## Modular Development Build & Encrypted Off-Site Backup

```bash
# Bundle src/css/* (8 modules) and src/js/* (7 modules) -> themes/ with V8 syntax validation & ?v=<hash>
node scripts/build.mjs

# Build + sync to local/remote Nginx + auto-update ?v=<hash> and zero-downtime reload
bash scripts/deploy.sh
```

**Client-Side AES-256 Daily Backup (`toolkit/backup-daily.sh`)**: Dumps MongoDB (including projects, AI threads, and personal templates) + `config/` + `data/` daily, encrypts locally via `openssl enc -aes-256-cbc -pbkdf2 -iter 100000` using a local-only key (`~/.config/ayakaleaf/backup.key`), and syncs the `.tar.gz.enc` ciphertext to an off-site host so the cloud server never holds your decryption key.

---

## Keyboard Shortcuts & Touch Gestures

| Feature | Trigger | Description |
| :--- | :--- | :--- |
| **Zen Fullscreen** | `Alt + Z` (or toolbar icon) | Distraction-free wide canvas; press `Esc` to exit |
| **Cross-Ref Instant Jump** | `Ctrl / Cmd + Click` or `Alt + Click` on `\ref`, `\eqref`, `\cite` | Jump directly across files to the target `\label` or `.bib` entry |
| **Equation & Citation Peek** | Hover / Tap `\ref`, `\eqref`, `\cite` pill | Live MathJax / `.bib` preview card with 1-click cross-file jump |
| **Bidirectional SyncTeX** | Click `PDF →` (editor bar) / `← Source` (PDF bar) | 1-tap forward and backward SyncTeX synchronization |
| **Multi-Tab Wheel Scroll** | Mouse wheel over file tab bar | Smooth horizontal tab scrolling with auto-centering active tab |
| **Manual Draft Checkpoint** | `Alt + Shift + D` | Force-save current `.tex` buffer into local browser snapshot |
| **Vector Figure Lightbox** | Click zoom icon on inline figure | Fullscreen zoom/pan/pinch preview for PDF and image figures |
| **Compile Log AI Fix** | Click `AI Fix` (`Shift + Click` to pre-fill) | Sends TeX error + `±8` lines of `.tex` context to AI Assistant |
| **iPad 120Hz Scroll & Bar** | Swipe up/down in editor or PDF | `1:1` finger-coupled hide/reveal of top bars & Dock; single-screen pure-symbol bar above soft keyboard |

---

## 4-Layer Security Hardening (Recommended for Public Access)

1. **Layer 1 — Loopback Tunnel/Container Isolation**: Bind Toolkit to `127.0.0.1:8088`; on hybrid cloud gateways with `GatewayPorts yes`, enable `systemd/overleaf-port-guard.service.example` to lock `18088/18089` strictly to `lo`.
2. **Layer 2 — `POST /login` Brute-Force Rate Limiting & `444` Scanner Trap**: Built into `nginx/overleaf.conf.example` — throttles only `POST /login` (`6r/m`, `burst=5 nodelay` -> `429`) while leaving `GET /login`, WebSockets, and PDFs completely unthrottled, and drops `.env`/`.git`/`wp-admin`/`*.php` probes with `return 444`.
3. **Layer 3 — Kernel-Level `Fail2ban` Active Banning**: Install `fail2ban/nginx-overleaf-login.conf` and `fail2ban/overleaf-hardening.local.example` to automatically ban abusive SSH and `/login` brute-force IPs for 12 hours via `iptables`.
4. **Layer 4 — Security Headers & Fingerprint Hiding**: Enforces `server_tokens off;`, `Strict-Transport-Security` (HSTS), `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Content-Security-Policy`.
