# Ayakaleaf Pro 学術執筆ワークベンチ & テーマスイート

<p align="center">
  <a href="../README.md">简体中文</a> ·
  <a href="./README.en.md">English</a> ·
  <strong>日本語</strong> ·
  <a href="./README.fr.md">Français</a> ·
  <a href="./README.de.md">Deutsch</a>
</p>

セルフホスト型 **Overleaf 6.x / [Ayakaleaf Pro](https://github.com/ayaka-notes/ayakaleaf-pro)** 向けの**非侵襲（Non-Invasive）学術 LaTeX 執筆ワークベンチ・AI アシスタント拡張・iPad/モバイル弱回線最適化スイート**です。

巨大な上流 Overleaf リポジトリをフォークしたり、数十分かかる Webpack ビルドをやり直す必要はありません。**「`< 1秒` の軽量 Docker Overlay + Nginx `sub_filter` 動的注入」** という二層分離アーキテクチャにより、**科学的に較正された 8 種類の防眩アイケアテーマ、ビジュアルモードの定理/証明カラーカードと `0ms` 三層キャッシュ、数式・文献のファイル横断ホバープレビュー、AI チャット履歴の MongoDB 永続化とコンパイルエラー 1 クリック AI 診断、iPad 弱回線時の自動下書き保護、HoL ブロッキングを防ぐ二系統伝送、そして 4 層の公開サーバーセキュリティ強化**を即座に導入できます。

---

## 目次

- [主な機能](#主な機能)
- [システムアーキテクチャ](#システムアーキテクチャ)
- [ディレクトリ構成](#ディレクトリ構成)
- [デプロイと設定ガイド](#デプロイと設定ガイド)
  - [プラン 1：単一サーバー標準デプロイ（推奨）](#プラン-1単一サーバー標準デプロイ推奨)
  - [プラン 2：ローカル計算機 + 軽量クラウドエッジのハイブリッド構成](#プラン-2ローカル計算機--軽量クラウドエッジのハイブリッド構成)
  - [プラン 3：コンテナ変更ゼロの「純 Nginx フロントエンドモード」](#プラン-3コンテナ変更ゼロの純-nginx-フロントエンドモード)
- [モジュールビルドとクライアント側 AES-256 暗号化バックアップ](#モジュールビルドとクライアント側-aes-256-暗号化バックアップ)
- [ショートカット & タッチ操作一覧](#ショートカット--タッチ操作一覧)
- [4 層セキュリティ強化ガイド（公開運用時は必読）](#4-層セキュリティ強化ガイド公開運用時は必読)

---

## 主な機能

### 1. 科学的に較正された 8 種類の防眩アイケアテーマ & 統一タイポグラフィ
**WCAG / APCA コントラスト基準およびハレーション防止（Anti-Halation）設計**に基づき、長時間の数式・論文執筆でも目が疲れにくい **ライト 4 種 + ダーク 4 種** を厳選収録（ワンクリックで標準デザインへ復帰可能）：
- **ライト・アイケア（4 種）**：`Parchment Ivory`（微暖色の羊皮紙）、`Flexoki Paper`（温かみのある書籍紙と墨色）、`Graphite Cool`（モダンな冷灰紙）、`E-Ink Monochrome`（彩度ゼロの電子ペーパー風）；
- **ダーク・防眩（4 種）**：`Everforest Dark`（目に優しい深い森の緑）、`Obsidian Gold`（落ち着いた黒曜石と暗金）、`Nord Ice`（北欧の氷青色）、`Flexoki Dark`（暖炭ダーク）；
- **OS 昼夜連動 & 4 段階 PDF フィルター**：システムのダークモード自動追従に加え、**PDF プレビュー用アイケアフィルター**（`純白` / `微暖` / `セピア` / `ダーク反転`、テーマ連動対応）を搭載；
- **学術デュアルフォント設計**：UI・本文には `Inter`、LaTeX ソース・ファイル名・行番号・ラベルピル・ショートカットには等幅の `DM Mono` を適用し、エディタから `/project`、`/user/settings`、`/admin` 管理画面まで一貫した美しさを提供します。

### 2. ビジュアル（可読）モードの定理ライトカード & `0ms` 三層キャッシュ
- **定理・証明のカラーアクセントカード**：CodeMirror の DOM を破壊せず、`theorem`、`lemma`、`proposition`、`corollary`、`definition`、`remark`、`proof` 環境を左端に意味別カラー帯を持つ学術カードとして描画（行をクリックするとちらつきなく元の LaTeX コードに戻り、カーソルが離れると自動でカード表示に復帰）。`% !TeX root` や `\FloatBarrier` などの制御コマンドを控えめに表示し、`\label` / `\ref` / `\eqref` / `\cite` を洗練されたピルに統合します；
- **数式・文献のファイル横断ホバー / タッププレビュー（Peek）**：`\ref`、`\eqref`、`\cite` ピルにマウスを重ねる（またはタップする）だけで、別ファイルにある対象数式の MathJax SVG、定理本文、`.bib`/`.bbl` 書誌情報をその場でポップアップ表示し、1 クリックで定義箇所へジャンプ可能；
- **ベクター図版の高精細ライトボックス**：PDF・画像図版を全画面拡大プレビュー（ホイールズーム、ドラッグ移動、ピンチズーム対応）；
- **L1 メモリ LRU + アイドル先読み + L2 IndexedDB 永続キャッシュ**：ビルド時の弾力的な AST パッチにより MathJax SVG と PDF 図版をローカルキャッシュ。長大な論文スクロール時の再描画ちらつきを解消し、iPad Safari のメモリ解放後も `0ms` で瞬時に復元します。

### 3. AI アシスタント深層統合（MongoDB 履歴永続化 + エラー 1 クリック診断）
- **MongoDB によるデバイス横断の履歴保存**：`ユーザー + プロジェクト` 単位で会話を MongoDB（`workbench_threads`）へ自動保存。プロジェクトを開くと直近の会話を自動復元し、全文キーワード検索付きの **`履歴`** ドロワーと **`新規チャット`** ボタンを提供します；
- **ストリーミング中断からの自動修復**：応答やツール呼び出し途中のリロードで生じる未完了 `tool_calls` や BSON `null` エラーを前後端で自動クレンジング；
- **選択行バッジ・思考プロセスの自動折りたたみ・生ソースコピー**：質問時に選択していた `ファイル名 · X行目` を明示し、完了した推論ステップを自動で折りたたみ、Markdown + LaTeX 原文の 1 クリックコピーに対応；
- **コンパイルログ刷新 & 1 クリック「AI 診断」**：ログパネルから `ファイル名 : 行番号` ピルを抽出し、各エラーカードに **`該当行へ移動`** と **`AI 診断`** ボタンを追加。エラー内容と該当 `.tex` ファイルの前後 `±8` 行の文脈を自動で AI に渡し修正案を提示します。

### 4. Zen フルスクリーン集中モード（`Alt + Z`）& 下部二分割ドック
- **Zen 集中モード（`Alt + Z`）**：周囲のメニューやサイドバーをすべて隠し、執筆に没頭できる広いキャンバスを展開（タイピング中は下部フローティング操作ピルが半透明化）；
- **下部スプリットドック**：**AI アシスタント**をエディタ下部に配置したり、**第 2 ファイル参照ペイン**（序論・記号表・`.bib` 文献を下に並べながら本文を執筆）を開けます。

### 5. iPad 弱回線ガード & モバイル/タブレット最適タッチ UI
- **高圧縮 Gzip + PWA スタンドアロン + Service Worker オフラインシェル**：フロントエンド転送量を約 `78%` 削減し、`15MB+` の静的エンジンをローカルキャッシュ；
- **弱回線データセーバー & オフライン自動下書きスナップショット**：回線切断中に編集を続けても `localStorage` へ即座に自動退避（`pagehide` 強制保存および `Alt + Shift + D` 手動保存対応）。再接続時にサーバー側が古い場合、**行単位の差分プレビュー（`- / +`）** と **1 クリック復元（`Ctrl + Z` 対応）** バナーを表示します；
- **ソフトキーボード吸着型 LaTeX 記号バー（`∑`） & 3 段階レスポンシブナビゲーション**：スマートフォン（`< 768px` 下部 4 タブ）、iPad 縦画面（`768–900px` 50/50 分割対応 iPadOS Dock）、iPad 横画面（`901–1180px`）に完全対応。

---

## システムアーキテクチャ

```mermaid
flowchart LR
    Client["デスクトップ / iPad PWA / スマホブラウザ"]

    subgraph Edge["Nginx エッジゲートウェイ (単一ホストまたは軽量クラウド VPS)"]
        Sec["4 層セキュリティ防衛<br/>POST /login 制限 + 444 スキャナ遮断 + HSTS + Fail2ban"]
        Cache["600MB エッジ SSD キャッシュ<br/>コア静的バンドル即時配信 + Gzip"]
        Theme["/sw.js & /__theme/* + HTML sub_filter<br/>8 種アイケアテーマ + 定理カード + ログ AI 診断 + 下書き保護"]
    end

    subgraph Transport["二系統 Anti-HoL 伝送プール"]
        RT["低遅延リアルタイム系 (keepalive 32)<br/>WebSocket 協調編集 & API / AI ストリーム"]
        Bulk["大容量スループット系 (keepalive 16)<br/>大型コンパイル PDF & 静的オリジン取得"]
    end

    subgraph Compute["Docker 計算ホスト (Ayakaleaf / Overleaf Toolkit)"]
        Web["local/ayakaleaf-pro:6.3.4<br/>(< 1秒 軽量 Overlay イメージ)"]
        Overlay["差分パッチ層<br/>1. /workbench/threads MongoDB 履歴 API<br/>2. 9719-*.js 数式/PDF IndexedDB キャッシュ"]
        Mongo[("MongoDB 8.0")]
        Redis[("Redis 7.4")]
        TeX["texlive-full:2026.1"]
        Backup["backup-daily.sh<br/>ローカル AES-256 暗号化遠隔バックアップ"]
    end

    Client -- "HTTPS / WSS" --> Sec --> Cache --> Theme
    Theme --> RT & Bulk --> Web
    Web --- Overlay
    Web --> Mongo & Redis & TeX
    Mongo -. "毎日 03:00" .-> Backup
```

---

## ディレクトリ構成

- `src/css/01..06-*.css` & `src/js/00..04-*.js`：保守性に優れたモジュール分割フロントエンドソース
- `scripts/build.mjs` & `scripts/deploy.sh`：依存ゼロのバンドラ（V8 構文検証 + SHA-256 ハッシュ自動付与）と無停止デプロイスクリプト
- `overlay/`：`ghcr.io/ayaka-notes/overleaf-pro:6.3.4` に `< 1秒` で重ねる薄型 Docker Overlay
- `nginx/overleaf.conf.example`：`600MB` エッジキャッシュ・二系統 keepalive・`POST /login` 防御・セキュリティヘッダー統合テンプレート
- `fail2ban/`・`wireguard/`・`systemd/`・`toolkit/`：本番運用向けの各種テンプレートおよび AES-256 暗号化日次バックアップスクリプト

---

## デプロイと設定ガイド

### プラン 1：単一サーバー標準デプロイ（推奨）

1. **リポジトリ取得と Toolkit 設定**：
   ```bash
   git clone https://github.com/ayaka-notes/ayakaleaf-toolkit.git ~/ayakaleaf-toolkit
   git clone https://github.com/ZhxinMath/ayakaleaf-themes.git ~/ayakaleaf-themes
   ```
   `toolkit/*.example` を参考に `overleaf.rc`（`SERVER_PRO=true`、`OVERLEAF_LISTEN_IP=127.0.0.1`、`OVERLEAF_PORT=8088`、`NGINX_ENABLED=false`）と `variables.env`（ドメイン、ランダムシークレット、OpenAI 互換 API 設定）を構成します。

2. **Overlay イメージのビルド（`< 1秒`）と起動**：
   ```bash
   cd ~/ayakaleaf-themes/overlay && docker build -t local/ayakaleaf-pro:6.3.4 .
   cp ~/ayakaleaf-themes/toolkit/docker-compose.override.yml.example ~/ayakaleaf-toolkit/config/docker-compose.override.yml
   cd ~/ayakaleaf-toolkit && ./bin/up -d
   ```

3. **Nginx エッジキャッシュとテーマ注入の有効化**：
   ```bash
   sudo mkdir -p /etc/nginx/custom-themes /var/cache/nginx/overleaf_static
   sudo chown -R www-data:www-data /var/cache/nginx/overleaf_static
   sudo cp ~/ayakaleaf-themes/themes/* /etc/nginx/custom-themes/
   sudo cp ~/ayakaleaf-themes/nginx/overleaf.conf.example /etc/nginx/sites-available/overleaf.conf
   ```
   `overleaf.conf` 内のドメイン名・SSL 証明書パスを変更し（単一サーバー構成では `overleaf_realtime` / `overleaf_bulk` の接続先を `127.0.0.1:8088` に変更）、有効化します：
   ```bash
   sudo ln -sf /etc/nginx/sites-available/overleaf.conf /etc/nginx/sites-enabled/overleaf.conf
   sudo nginx -t && sudo systemctl reload nginx
   ```

### プラン 2：ローカル計算機 + 軽量クラウドエッジのハイブリッド構成
重い `texlive-full` コンパイルと MongoDB を自宅・研究室の高性能 Linux マシンに置き（原稿データは 100% ローカル保存）、安価な `1C1G/2C2G` クラウド VPS を公開 Nginx エッジキャッシュとして運用できます。通信路には **WireGuard UDP VPN**（`wireguard/*.example`）または **二系統分離 `autossh` トンネル**（`18088` 低遅延 WebSocket 用 + `18089` 大容量 PDF 用、`systemd/*.example`）を選択でき、大容量 PDF ダウンロード時もタイピングの遅延が発生しません。

### プラン 3：コンテナ変更ゼロの「純 Nginx フロントエンドモード」
稼働中の Overleaf 6.x コンテナを一切変更せず、`themes/*` の配置と Nginx `sub_filter` の追加だけで、**8 種アイケアテーマ、定理カラーカード、数式/文献ホバープレビュー、図版ライトボックス、ログ AI 診断、Zen モード、オフライン下書き保護、iPad/スマホ UI** を即座に利用できます。

---

## モジュールビルドとクライアント側 AES-256 暗号化バックアップ

```bash
# モジュール結合 + V8 構文チェック + SHA-256 バージョンハッシュ生成
node scripts/build.mjs

# ビルド + Nginx への同期 & 無停止リロード
bash scripts/deploy.sh
```

`toolkit/backup-daily.sh` は毎日 MongoDB・設定・プロジェクトファイルをアーカイブし、ローカル鍵（`~/.config/ayakaleaf/backup.key`）を用いて `openssl`（AES-256-CBC + PBKDF2 10 万回反復）で**クライアント側暗号化**した上で遠隔クラウドへ転送します。

---

## ショートカット & タッチ操作一覧

| 機能 | 操作 | 説明 |
| :--- | :--- | :--- |
| **Zen フルスクリーン** | `Alt + Z`（終了は `Esc` も可） | 周囲の UI を隠して執筆に集中 |
| **手動下書きスナップショット** | `Alt + Shift + D` | 現在の `.tex` バッファをブラウザへ即時保存 |
| **数式・文献プレビュー** | `\ref` / `\eqref` / `\cite` にホバーまたはタップ | 数式 SVG・定理・書誌をその場で表示し 1 クリック移動 |
| **ベクター図版ライトボックス** | 図版右上の拡大アイコン | PDF・画像の全画面ズーム＆パン表示 |
| **コンパイルログ AI 診断** | ログの `AI 排错`（`Shift + クリック` で入力のみ） | エラーと前後 `±8` 行のソースを AI に送信して修正提案 |
| **タッチ用 LaTeX 記号バー** | ソフトキーボード上部 / タブバーの `∑` | フォーカスを維持したまま数式コマンドやギリシャ文字を入力 |

---

## 4 層セキュリティ強化ガイド（公開運用時は必読）

1. **第 1 層（ループバック隔離）**：Toolkit は `127.0.0.1:8088` にバインド。ハイブリッド構成で `GatewayPorts yes` を使う場合は `systemd/overleaf-port-guard.service.example` で `18088/18089` の外部直アクセスを遮断します。
2. **第 2 層（`POST /login` 限定レート制限 & `444` スキャナ遮断）**：`nginx/overleaf.conf.example` に標準搭載。通常の閲覧や WebSocket には一切制限をかけず、`POST /login` のみを `6回/分`（`burst=5`、超過時 `429`）に制限し、`/.env` や `/.git`、`*.php` などの脆弱性スキャンを `return 444` で即時切断します。
3. **第 3 層（`Fail2ban` 自動 IP 遮断）**：`fail2ban/` 配下の設定を導入することで、SSH および `/login` への総当たり攻撃 IP を `iptables` レベルで 12 時間自動ブロックします。
4. **第 4 層（セキュリティヘッダーとバージョン秘匿）**：`server_tokens off;`、HSTS、`X-Frame-Options: SAMEORIGIN`、`X-Content-Type-Options: nosniff`、`Referrer-Policy`、CSP を標準適用しています。
