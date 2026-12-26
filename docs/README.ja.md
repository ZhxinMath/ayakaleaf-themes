# Ayakaleaf Pro 学術執筆ワークベンチ & テーマスイート

<p align="center">
  <a href="../README.md">简体中文</a> ·
  <a href="./README.en.md">English</a> ·
  <strong>日本語</strong> ·
  <a href="./README.fr.md">Français</a> ·
  <a href="./README.de.md">Deutsch</a>
</p>

セルフホスト型 **Overleaf 6.x / [Ayakaleaf Pro](https://github.com/ayaka-notes/ayakaleaf-pro)** 向けの**非侵襲（Non-Invasive）学術 LaTeX 執筆ワークベンチ・AI アシスタント深層拡張・iPad / モバイル 120Hz ネイティブ級タッチ最適化スイート**です。

巨大な上流 Overleaf リポジトリをフォークしたり、数十分かかる Webpack ビルドをやり直す必要はありません。**「`< 1秒` の軽量 Docker Overlay + Nginx `sub_filter` 動的注入」** という二層分離アーキテクチャにより、**科学的に較正された 8 種類の防眩アイケアテーマ、8 種の標準テンプレートと MongoDB 個人テンプレート保存を備えた学術テンプレートライブラリ、MathJax 数式リアルタイム描画対応のフルハイト学術アウトライン、ビジュアルモードの定理カラーカードと出版品質の `booktabs` 三線表組版、数式・文献のファイル横断ホバープレビューと 1 クリックジャンプ、AI チャット履歴の MongoDB 永続化・1M コンテキスト圧縮・エラー 1 クリック診断、iPad 120Hz 指追従スクロールとゼロジャンプ仮想キーボード中継、HoL ブロッキングを防ぐ二系統伝送、そして 4 層の公開サーバーセキュリティ強化**を即座に導入できます。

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
- **OS 昼夜連動 & PDF 紙色アイケア切替**：OS ダークモード追従に加え、PDF ツールバーの **`紙色 / 原色`** ワンタップ切替スイッチと **4 段階 PDF フィルター**（`純白` / `微暖` / `セピア` / `ダーク反転`）を搭載；
- **学術デュアルフォント & ワークスペース洗練**：UI・本文には `Inter`、LaTeX ソース・ファイル名・行番号・参照ピルには等幅の `DM Mono` を適用（エディタ、`/project`、履歴差分、`/user/settings`、`/admin` を網羅）。複数ファイルタブのマウスホイール横スクロール＆アクティブタブ自動中央寄せ、1 タップ双方向 SyncTeX ボタン（**`PDF →`** / **`← ソース`**）を備えます。

### 2. 学術 LaTeX テンプレートライブラリ & フルハイト学術アウトライン Pro
- **8 種の厳選学術 LaTeX テンプレート**：`/project` ダッシュボード上部、「新規プロジェクト作成」メニュー、およびエディタメニューに **`テンプレート庫`** を統合。`arXiv プレプリント`、`AMS 数学論文`、`NeurIPS / ICLR 機械学習会議`、`IEEEtran 二段組論文`、`中国語 / 中英バイリンガル XeLaTeX 論文`、`tcolorbox カラー定理講義ノート`、`16:9 モダン学術 Beamer スライド`、`自然科学長文レポート` を収録し、最適なコンパイラ（`pdflatex` / `xelatex`）とルート文書を自動設定して即座にプロジェクトを生成します；
- **MongoDB 永続化カスタムテンプレート**：既存プロジェクトをワンクリックで「マイテンプレートとして保存」可能。`WorkbenchTemplateController.mjs` により外部デーモン不要で MongoDB `workbench_templates` コレクションへユーザー別に永続化されます；
- **フルハイト学術アウトライン Pro**：左サイドバーで章節階層（`\section`〜`\subsubsection`）、定理・補題・証明ブロック、図表、数式ラベルをリアルタイム解析。見出し内の**インライン数式 MathJax SVG 描画**（**`数式`** 表示切替ボタン付き）、カーソル/スクロール連動ハイライト、iPad でのワンタップ移動に対応します。

### 3. ビジュアルモード定理カード・`booktabs` 学術三線表組版 & `0ms` 三層キャッシュ
- **定理・証明のカラーアクセントカード**：CodeMirror の DOM を破壊せず、`theorem`、`lemma`、`proposition`、`corollary`、`definition`、`remark`、`proof` 環境を左端カラー帯付きの学術カードとして描画（行をクリックするとちらつきなく元の LaTeX コードに戻り、離れるとカードに復帰）；
- **出版品質の `booktabs` 学術三線表組版**：ビジュアルモードの表プレビューを刷新し、**上下太罫・見出し中細罫の本格的な学術三線表**として描画。列幅の自動均等配分で潰れを防ぎ、表内の数値・数式を Latin Modern / MathJax セリフ体で統一するとともに、`\HFfit{...}` や `\resizebox{...}` などの外側ラッパーマクロを自動で折りたたみます；
- **数式・文献のホバープレビュー & 即時定義ジャンプ**：`\ref`、`\eqref`、`\cite` ピルへのホバー（またはタップ）で数式 SVG・定理・`.bib` 書誌をその場でプレビューし、**`Ctrl / Cmd + クリック`**（または **`Alt + クリック`**）でファイルを横断して定義行へ瞬時にジャンプ可能；
- **ベクター図版ライトボックス・右余白レビューカード（`✦ AI` 連携） & L1/L2 IndexedDB 永続キャッシュ**：PDF/画像の全画面ズーム表示、右余白を活用したレビューコメント表示と AI 修正連携、さらに iPad Safari のメモリ解放後も `0ms` で数式・図版を復元する IndexedDB キャッシュを搭載。

### 4. AI アシスタント深層統合（MongoDB 履歴・1M コンテキスト圧縮・ログ 1 クリック診断）
- **MongoDB 履歴永続化 & 長文コンテキスト自動圧縮**：`ユーザー + プロジェクト` 単位で会話を `workbench_threads` に保存し、全文検索付き **`履歴`** ドロワー、長文会話の自動要約圧縮（`/workbench/compact`）、サーバー側プロジェクト横断検索ツール（`ProjectServerTools.mjs`）、中断ストリームの自動修復を提供；
- **コンパイルログ刷新 & 1 クリック「AI 診断」**：エラーカードから `ファイル名 : 行番号` を抽出し、エラー出力と前後 `±8` 行の `.tex` 文脈をワンクリックで AI に送信して修正案を提示します。

### 5. Zen 集中モード・iPad 120Hz ネイティブ級タッチ UI & 365 日ログイン維持
- **Zen 集中モード（`Alt + Z`） & 下部スプリットドック**：外周 UI を隠した没入執筆と、下部への AI アシスタント／第 2 参照ファイル（`.tex` / `.bib`）分割ドック；
- **iPad / スマホ 120Hz 指追従スクロール収納（App Scroll Choreography）**：本文や PDF の上下スクロールに連動し、上部 3 段バーと下部フローティング Dock が指の移動量 `1:1` で GPU レイヤー上を滑らかに収納・展開（指を離すとマグネットスナップ）；
- **1 画面純記号クイックバー & ゼロジャンプ仮想キーボード中継**：
  - ソフトキーボード表示時は上部に **`ツール | 完了 ▾`** バーのみを固定し、横スクロール不要・誤タップ防止の**高頻度純記号バー**（ワンタップで **`カプセル`** 最小化可能）を表示；
  - iOS / iPadOS 専用の不可視フォーカス中継（`#xin-ios-kb-relay`、IME 変換イベント完全同期）により、iPad で AI 入力欄をタップした際に画面が一度最上部へ跳ね上がる現象を完全に解消；
- **スマホ `/project` 高コントラストフォルダバッジ & 365 日セッション維持**：ダークモードでも視認性の高いフォルダ/タグピルとコンパクトなカード設計に加え、`OVERLEAF_COOKIE_SESSION_LENGTH` と固定 `OVERLEAF_SESSION_SECRET` による **365 日ローリング自動ログイン維持**に対応；
- **弱回線ガード & オフライン自動下書き差分復元**：`gzip_static` 事前圧縮 + `?v=<hash>` 1 年間 `immutable` キャッシュ + PWA Service Worker + オフライン時の自動 `localStorage` 保存と行単位差分（`- / +`）復元。

---

## システムアーキテクチャ

```mermaid
flowchart LR
    Client["デスクトップ / 120Hz iPad PWA / スマホブラウザ"]

    subgraph Edge["Nginx エッジゲートウェイ (単一ホストまたは軽量クラウド VPS)"]
        Sec["4 層セキュリティ防衛<br/>POST /login 制限 + 444 スキャナ遮断 + HSTS + Fail2ban"]
        Cache["600MB エッジ SSD キャッシュ + gzip_static<br/>?v=hash immutable 即時配信"]
        Theme["/sw.js & /__theme/* + HTML sub_filter<br/>8 種テーマ + テンプレート庫 + アウトライン + 三線表 + iPad UX"]
    end

    subgraph Transport["二系統 Anti-HoL 伝送プール"]
        RT["低遅延リアルタイム系 (keepalive 32)<br/>WebSocket 協調編集 & API / AI ストリーム"]
        Bulk["大容量スループット系 (keepalive 16)<br/>大型コンパイル PDF & 静的オリジン取得"]
    end

    subgraph Compute["Docker 計算ホスト (Ayakaleaf / Overleaf Toolkit)"]
        Web["local/ayakaleaf-pro:6.3.4<br/>(< 1秒 軽量 Overlay イメージ)"]
        Overlay["差分パッチ層<br/>1. /workbench/threads & /templates MongoDB API<br/>2. 1M コンテキスト圧縮 & サーバー検索ツール<br/>3. 9719-*.js 数式/PDF IndexedDB キャッシュ"]
        Mongo[("MongoDB 8.0<br/>workbench_threads<br/>workbench_templates")]
        Redis[("Redis 7.4<br/>365日セッション")]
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

- `src/css/01..08-*.css` & `src/js/00..06-*.js`：8 個の CSS モジュールと 7 個の JS モジュールに分割された保守性の高いフロントエンドソース（テンプレート庫・学術アウトライン Pro・`booktabs` 三線表・iPad 120Hz タッチ UI を含む）
- `scripts/build.mjs` & `scripts/deploy.sh`：依存ゼロのバンドラ（V8 構文検証 + SHA-256 ハッシュ自動付与）と無停止デプロイスクリプト
- `overlay/`：`ghcr.io/ayaka-notes/overleaf-pro:6.3.4` に `< 1秒` で重ねる薄型 Docker Overlay（AI 履歴・1M コンテキスト圧縮・サーバー検索ツール・MongoDB 学術テンプレート庫・IndexedDB 数式キャッシュ）
- `nginx/overleaf.conf.example`：`600MB` エッジキャッシュ・`?v=<hash>` `immutable` キャッシュ・二系統 keepalive・`POST /login` 防御・セキュリティヘッダー統合テンプレート
- `fail2ban/`・`wireguard/`・`systemd/`・`toolkit/`：本番運用向け設定テンプレート（365 日セッション維持を含む）および AES-256 暗号化日次バックアップスクリプト

---

## デプロイと設定ガイド

### プラン 1：単一サーバー標準デプロイ（推奨）

1. **リポジトリ取得と Toolkit 設定**：
   ```bash
   git clone https://github.com/ayaka-notes/ayakaleaf-toolkit.git ~/ayakaleaf-toolkit
   git clone https://github.com/ZhxinMath/ayakaleaf-themes.git ~/ayakaleaf-themes
   ```
   `toolkit/*.example` を参考に `overleaf.rc`（`SERVER_PRO=true`、`OVERLEAF_LISTEN_IP=127.0.0.1`、`OVERLEAF_PORT=8088`、`NGINX_ENABLED=false`）と `variables.env`（ドメイン、ランダムシークレット、365 日ログイン維持用 `OVERLEAF_COOKIE_SESSION_LENGTH=31536000000` / `OVERLEAF_SESSION_SECRET`、OpenAI 互換 API 設定）を構成します。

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
稼働中の Overleaf 6.x コンテナを一切変更せず、`themes/*` の配置と Nginx `sub_filter` の追加だけで、**8 種アイケアテーマ、フルハイト学術アウトライン Pro、定理カラーカード、`booktabs` 三線表組版、数式/文献ホバープレビューと `Ctrl/Alt+クリック` ジャンプ、図版ライトボックス、ログ AI 診断、Zen モード、オフライン下書き保護、iPad 120Hz タッチ UI** を即座に利用できます。

---

## モジュールビルドとクライアント側 AES-256 暗号化バックアップ

```bash
# モジュール結合 (CSS 8個 + JS 7個) + V8 構文チェック + SHA-256 バージョンハッシュ生成
node scripts/build.mjs

# ビルド + Nginx への同期 & 無停止リロード
bash scripts/deploy.sh
```

`toolkit/backup-daily.sh` は毎日 MongoDB（プロジェクト・AI 履歴・マイテンプレートを含む）・設定・データをアーカイブし、ローカル鍵（`~/.config/ayakaleaf/backup.key`）を用いて `openssl`（AES-256-CBC + PBKDF2 10 万回反復）で**クライアント側暗号化**した上で遠隔クラウドへ転送します。

---

## ショートカット & タッチ操作一覧

| 機能 | 操作 | 説明 |
| :--- | :--- | :--- |
| **Zen フルスクリーン** | `Alt + Z`（終了は `Esc` も可） | 周囲の UI を隠して執筆に集中 |
| **相互参照の即時ジャンプ** | `\ref` / `\eqref` / `\cite` を `Ctrl / Cmd + クリック` または `Alt + クリック` | ファイルを横断して対象の `\label` や `.bib` 定義行へ直接移動 |
| **数式・文献プレビュー** | `\ref` / `\eqref` / `\cite` にホバーまたはタップ | 数式 SVG・定理・書誌をその場で表示し 1 クリック移動 |
| **双方向 SyncTeX 同期** | エディタの `PDF →` / PDF 上部の `← ソース` | カーソル行と右側 PDF の該当箇所をワンタップで双方向同期 |
| **複数タブ横ホイールスクロール** | ファイルタブ上でマウスホイール回転 | 横スクロールでタブを滑らかに移動、選択タブは自動で中央寄せ |
| **手動下書きスナップショット** | `Alt + Shift + D` | 現在の `.tex` バッファをブラウザへ即時保存 |
| **ベクター図版ライトボックス** | 図版右上の拡大アイコン | PDF・画像の全画面ズーム＆パン表示 |
| **コンパイルログ AI 診断** | ログの `AI 排错`（`Shift + クリック` で入力のみ） | エラーと前後 `±8` 行のソースを AI に送信して修正提案 |
| **iPad 120Hz スクロール & 純記号バー** | 本文・PDF を上下スワイプ / 仮想キーボード起動 | 上部 3 段バーと下部 Dock が `1:1` で連動収納・展開し、入力時は 1 画面純記号バーを表示 |

---

## 4 層セキュリティ強化ガイド（公開運用時は必読）

1. **第 1 層（ループバック隔離）**：Toolkit は `127.0.0.1:8088` にバインド。ハイブリッド構成で `GatewayPorts yes` を使う場合は `systemd/overleaf-port-guard.service.example` で `18088/18089` の外部直アクセスを遮断します。
2. **第 2 層（`POST /login` 限定レート制限 & `444` スキャナ遮断）**：`nginx/overleaf.conf.example` に標準搭載。通常の閲覧や WebSocket には一切制限をかけず、`POST /login` のみを `6回/分`（`burst=5`、超過時 `429`）に制限し、`/.env` や `/.git`、`*.php` などの脆弱性スキャンを `return 444` で即時切断します。
3. **第 3 層（`Fail2ban` 自動 IP 遮断）**：`fail2ban/` 配下の設定を導入することで、SSH および `/login` への総当たり攻撃 IP を `iptables` レベルで 12 時間自動ブロックします。
4. **第 4 層（セキュリティヘッダーとバージョン秘匿）**：`server_tokens off;`、HSTS、`X-Frame-Options: SAMEORIGIN`、`X-Content-Type-Options: nosniff`、`Referrer-Policy`、CSP を標準適用しています。
