# Ayakaleaf Pro — Wissenschaftliche LaTeX-Workbench & Theme-Suite

<p align="center">
  <a href="../README.md">简体中文</a> ·
  <a href="./README.en.md">English</a> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="./README.fr.md">Français</a> ·
  <strong>Deutsch</strong>
</p>

Eine **nicht-invasive akademische Schreibumgebung, tiefe KI-Assistenten-Erweiterung und native 120-Hz-iPad-/Mobil-Touch-Suite**, entwickelt für selbstgehostete **Overleaf 6.x / [Ayakaleaf Pro](https://github.com/ayaka-notes/ayakaleaf-pro)**-Instanzen.

Kein Fork des riesigen Overleaf-Monorepos und keine langwierigen Webpack-Builds nötig: Durch die entkoppelte Architektur aus **`< 1 s` leichtgewichtigem Docker-Overlay + dynamischer Nginx-`sub_filter`-Injektion** erhält Ihre Overleaf-Instanz sofort **8 nach WCAG/APCA kalibrierte blendfreie Augenschutz-Themes, eine akademische LaTeX-Vorlagenbibliothek (8 Standardvorlagen + MongoDB-gespeicherte eigene Vorlagen), eine vollhohe Dokumentgliederung mit Live-MathJax-Formelsatz, farbige Theorem-/Beweis-Karten und druckreife `booktabs`-Dreilinientabellen im visuellen Modus, dateiübergreifende Formel-/Literatur-Vorschau samt `Ctrl/Alt+Klick`-Direktsprung, MongoDB-Persistenz für KI-Chats mit 1M-Kontextkomprimierung & 1-Klick-Fehlerdiagnose, 120-Hz-Touch-Scroll-Choreografie für iPads ohne Tastatur-Fokussprung, Zwei-Kanal-Transport gegen Head-of-Line-Blocking sowie eine 4-stufige Sicherheits-Härtung**.

---

## Inhaltsverzeichnis

- [Kernfunktionen](#kernfunktionen)
- [Systemarchitektur](#systemarchitektur)
- [Verzeichnisstruktur](#verzeichnisstruktur)
- [Bereitstellungs- & Konfigurationsanleitung](#bereitstellungs--konfigurationsanleitung)
  - [Option 1: Vollständige Einzelserver-Installation (Empfohlen)](#option-1-vollständige-einzelserver-installation-empfohlen)
  - [Option 2: Hybrider Betrieb (Lokaler Rechenhost + Cloud-Edge-Gateway)](#option-2-hybrider-betrieb-lokaler-rechenhost--cloud-edge-gateway)
  - [Option 3: Containerfreier „Reiner Nginx-Frontend-Modus“](#option-3-containerfreier-reiner-nginx-frontend-modus)
- [Modularer Build & Clientseitig AES-256-verschlüsseltes Off-Site-Backup](#modularer-build--clientseitig-aes-256-verschlüsseltes-off-site-backup)
- [Tastenkürzel & Touch-Gesten](#tastenkürzel--touch-gesten)
- [4-Stufige Sicherheits-Härtung (Pflichtlektüre für öffentlichen Betrieb)](#4-stufige-sicherheits-härtung-pflichtlektüre-für-öffentlichen-betrieb)

---

## Kernfunktionen

### 1. 8 Wissenschaftlich kalibrierte Augenschutz-Themes & Einheitliche Typografie
Entwickelt nach **WCAG- / APCA-Kontrast- und Anti-Halations-Richtlinien** für stundenlanges mathematisches und wissenschaftliches Arbeiten (**4 Hell + 4 Dunkel**, jederzeit per Klick auf das Standard-Design zurücksetzbar):
- **Helle Augenschutz-Themes (4)**: `Parchment Ivory` (warmes Pergament), `Flexoki Paper` (warmes Buchpapier & Tinte), `Graphite Cool` (klares Schiefergrau), `E-Ink Monochrome` (farbfreies E-Paper);
- **Dunkle Anti-Halations-Themes (4)**: `Everforest Dark` (sanftes Waldgrün), `Obsidian Gold` (ruhiges Anthrazit & Gold), `Nord Ice` (arktisches Blau), `Flexoki Dark` (warme dunkle Tinte);
- **Tag/Nacht-Automatik & PDF-Papierfarbschalter**: Automatische Betriebssystem-Synchronisation, ein 1-Klick-Schalter **`Papierfarbe / Original`** in der PDF-Werkzeugleiste sowie **4 PDF-Vorschaufilter** (`Reinweiß`, `Warm`, `Sepia`, `Dunkel-Invertiert`);
- **Akademische Dual-Typografie & Multi-Tab-Komfort**: `Inter` für UI und Fließtext, `DM Mono` für LaTeX-Code, Dateinamen, Zeilennummern und Referenz-Pills (im Editor, unter `/project`, in der Versionshistorie, `/user/settings` und `/admin`); horizontales Mausrad-Scrollen mit automatischer Zentrierung aktiver Datei-Tabs sowie 1-Klick-SyncTeX in beide Richtungen (**`PDF →`** / **`← Quellcode`**).

### 2. Akademische LaTeX-Vorlagenbibliothek & Vollhohe Dokumentgliederung (Outline Pro)
- **Integrierte LaTeX-Vorlagenbibliothek**: Direkt aus der `/project`-Navigationsleiste, dem Menü *Neues Projekt* und dem Editor erreichbar — mit **8 sofort kompilierbaren wissenschaftlichen Standardvorlagen** (`arXiv Preprint`, `AMS Mathematics`, `NeurIPS / ICLR Konferenz`, `IEEEtran Zweispaltig`, `Zweisprachiges XeLaTeX-Manuskript`, `tcolorbox Vorlesungsskript`, `16:9 Modernes Beamer-Deck` und `Naturwissenschaftlicher Fachbericht`) inklusive automatischer Compiler- und Hauptdatei-Konfiguration;
- **Eigene Vorlagen in MongoDB speichern**: Jedes bestehende Projekt lässt sich per Klick als persönliche Vorlage sichern (`WorkbenchTemplateController.mjs` speichert direkt in der MongoDB-Collection `workbench_templates`, ganz ohne externe Hintergrunddienste);
- **Vollhohe Akademische Gliederung (Outline Pro)**: Zeigt Kapitelhierarchien (`\section`–`\subsubsection`), Theoreme/Beweise, Abbildungen/Tabellen und Gleichungsanker in voller Seitenleisten-Höhe — mit **echtem Inline-MathJax-Formelsatz** in Überschriften (inklusive **`Formeln`**-Schalter), Live-Cursor-Nachführung und Ein-Finger-Vorschau auf dem iPad.

### 3. Visueller Modus: Theorem-Karten, `booktabs`-Dreilinientabellen & `0 ms`-Cache
- **Semantische Theorem- & Beweis-Karten**: Keine DOM-Manipulation in CodeMirror — formatiert `theorem`, `lemma`, `proposition`, `corollary`, `definition`, `remark` und `proof` automatisch als dezente Karten mit farbigem Seitenstreifen;
- **Druckreife `booktabs`-Dreilinientabellen**: Gestaltet Tabellen im visuellen Modus als klassische wissenschaftliche Dreilinientabellen (kräftige Kopf-/Fußlinien, feine Trennlinie, ausgewogene Spaltenbreiten ohne Quetschung sowie einheitliche Latin-Modern-/MathJax-Serifenziffern) und klappt äußere Skalierungs-Makros wie `\HFfit{...}` oder `\resizebox{...}` automatisch dezent ein;
- **Formel-/Zitat-Peek & Direktsprung**: Hover/Tippen auf `\ref`, `\eqref`, `\cite` öffnet die Live-MathJax-/`.bib`-Vorschaukarte; **`Ctrl/Cmd + Klick`** (oder **`Alt + Klick`**) springt dateiübergreifend direkt zur Definition;
- **Abbildungs-Lightbox, Randnotizen (`✦ AI`-Brücke) & Persistenter L1/L2-IndexedDB-Cache**: Vollbild-Zoom für Vektorgrafiken, Buchrand-Kommentarkarten mit 1-Klick-KI-Übergabe und `0 ms`-Formelwiederherstellung selbst nach Tab-Speicherfreigabe unter iPad Safari.

### 4. Erweiterte KI-Assistenten-Workbench (MongoDB-Verlauf + 1M-Kontextkomprimierung + Log-Fix)
- **Geräteübergreifende MongoDB-Persistenz & Kontextkomprimierung**: Speichert Threads in `workbench_threads`, ergänzt **`Neuer Chat`**, **`Verlauf`** mit Volltextsuche, automatische Kontextkomprimierung langer Sitzungen (`/workbench/compact`), serverseitige Projektsuche (`ProjectServerTools.mjs`) und Stream-Selbstheilung;
- **Überarbeitete Kompilier-Logs & 1-Klick-`KI-Diagnose`**: Sendet Fehlermeldung samt `±8` Zeilen `.tex`-Quellkontext direkt an den KI-Assistenten.

### 5. Zen-Modus, Native 120-Hz-iPad-/Mobil-Touch-UX & 365-Tage-Sitzungserhalt
- **Zen-Fokusmodus (`Alt + Z`) & Unteres Split-Dock**: Ablenkungsfreies Schreiben sowie unteres Andocken von KI-Assistent oder zweiter Referenzdatei (`.tex` / `.bib`);
- **120-Hz-App-Scroll-Choreografie**: Beim vertikalen Wischen im Text oder PDF gleiten die oberen Werkzeugleisten und das untere Floating-Dock `1:1` mit dem Finger per GPU-Compositor aus dem Sichtfeld (mit magnetischem Einrasten beim Loslassen);
- **Ein-Bildschirm-Symbolleiste & Sprungfreies iPad-Tastatur-Relay**:
  - Bei geöffneter Bildschirmtastatur reduziert sich die Kopfzeile auf **`Werkzeuge | Fertig ▾`**, ergänzt durch eine **fehltippsichere Ein-Bildschirm-Symbolleiste ohne Wischzwang** (auf Wunsch als kompakte **`Kapsel`**);
  - Ein unsichtbares, oben verankertes Fokus-Relay (`#xin-ios-kb-relay` inkl. IME-Synchronisation) verhindert das typische iPad-Safari-Hochspringen beim Antippen des KI-Eingabefelds;
- **Mobile `/project`-Ordner-Badges im Dunkelmodus & 365-Tage-Auto-Login**: Kontraststarke Ordner-/Tag-Chips auf Smartphones sowie **365 Tage rollierende Sitzungspersistenz** über `OVERLEAF_COOKIE_SESSION_LENGTH` und `OVERLEAF_SESSION_SECRET`;
- **Schwachnetz-Schutz & Offline-Entwürfe**: `gzip_static` + 1-Jahres-`immutable`-Cache für `?v=<hash>` + PWA-Service-Worker + automatische `localStorage`-Snapshots mit zeilenweiser Diff-Wiederherstellung (`- / +`).

---

## Systemarchitektur

```mermaid
flowchart LR
    Client["Desktop-Browser / 120-Hz-iPad-PWA / Mobilbrowser"]

    subgraph Edge["Nginx-Edge-Gateway (Einzelserver oder Cloud-VPS)"]
        Sec["4-Stufen-Sicherheit<br/>POST /login Limit + 444 Scanner-Falle + HSTS + Fail2ban"]
        Cache["600 MB Edge-SSD-Cache + gzip_static<br/>?v=hash immutable < 1 ms"]
        Theme["/sw.js & /__theme/* + HTML sub_filter<br/>8 Themes + Vorlagen + Outline Pro + booktabs + iPad UX"]
    end

    subgraph Transport["Zwei-Kanal Anti-HoL-Transport"]
        RT["Echtzeit-Kanal (keepalive 32)<br/>WebSocket-Tippen & API / KI-Stream"]
        Bulk["Durchsatz-Kanal (keepalive 16)<br/>Große kompilierte PDFs & Statischer Ursprung"]
    end

    subgraph Compute["Docker-Rechenhost (Ayakaleaf / Overleaf Toolkit)"]
        Web["local/ayakaleaf-pro:6.3.4<br/>(< 1 s Dünnes Overlay-Image)"]
        Overlay["Overlay-Patches<br/>1. /workbench/threads & /templates MongoDB-APIs<br/>2. Kontextkomprimierung & Server-Projekttools<br/>3. 9719-*.js MathJax/PDF IndexedDB-Cache"]
        Mongo[("MongoDB 8.0<br/>workbench_threads<br/>workbench_templates")]
        Redis[("Redis 7.4<br/>365-Tage-Session")]
        TeX["texlive-full:2026.1"]
        Backup["backup-daily.sh<br/>Clientseitiges AES-256 Off-Site-Backup"]
    end

    Client -- "HTTPS / WSS" --> Sec --> Cache --> Theme
    Theme --> RT & Bulk --> Web
    Web --- Overlay
    Web --> Mongo & Redis & TeX
    Mongo -. "Täglich 03:00" .-> Backup
```

---

## Verzeichnisstruktur

- `src/css/01..08-*.css` & `src/js/00..06-*.js`: 8 CSS- und 7 JS-Module ohne externe npm-Abhängigkeiten (inkl. Vorlagenbibliothek, Outline Pro, `booktabs`-Tabellen und 120-Hz-iPad-Touch-UX)
- `scripts/build.mjs` & `scripts/deploy.sh`: Bundler mit V8-Syntaxprüfung, SHA-256-Versionshash (`?v=<hash>`) und unterbrechungsfreiem Deployment
- `overlay/`: `< 1 s` Docker-Overlay auf Basis von `ghcr.io/ayaka-notes/overleaf-pro:6.3.4` (KI-Verlauf, Kontextkomprimierung, Server-Tools, MongoDB-Vorlagenbibliothek & IndexedDB-Formelcache)
- `nginx/overleaf.conf.example`: Gehärtete Nginx-Vorlage (600 MB SSD-Cache, `immutable`-Theme-Caching, Zwei-Kanal-Keepalive, `POST /login`-Limit, `444`-Scanner-Schutz, HSTS/CSP)
- `fail2ban/`, `wireguard/`, `systemd/`, `toolkit/`: Produktionsreife Vorlagen (inkl. 365-Tage-Session) und clientseitig AES-256-verschlüsseltes Backup-Skript

---

## Bereitstellungs- & Konfigurationsanleitung

### Option 1: Vollständige Einzelserver-Installation (Empfohlen)

```bash
# 1. Repositories klonen
git clone https://github.com/ayaka-notes/ayakaleaf-toolkit.git ~/ayakaleaf-toolkit
git clone https://github.com/ZhxinMath/ayakaleaf-themes.git ~/ayakaleaf-themes

# 2. Overlay-Image bauen (< 1 s) & Toolkit starten (nach Anpassung von overleaf.rc und variables.env inkl. OVERLEAF_COOKIE_SESSION_LENGTH)
cd ~/ayakaleaf-themes/overlay && docker build -t local/ayakaleaf-pro:6.3.4 .
cp ~/ayakaleaf-themes/toolkit/docker-compose.override.yml.example ~/ayakaleaf-toolkit/config/docker-compose.override.yml
cd ~/ayakaleaf-toolkit && ./bin/up -d

# 3. Nginx-Edge-Cache & Theme-Injektion aktivieren
sudo mkdir -p /etc/nginx/custom-themes /var/cache/nginx/overleaf_static
sudo chown -R www-data:www-data /var/cache/nginx/overleaf_static
sudo cp ~/ayakaleaf-themes/themes/* /etc/nginx/custom-themes/
sudo cp ~/ayakaleaf-themes/nginx/overleaf.conf.example /etc/nginx/sites-available/overleaf.conf
# Domain, SSL-Zertifikate und Upstreams (127.0.0.1:8088 bei Einzelserver) anpassen:
sudo ln -sf /etc/nginx/sites-available/overleaf.conf /etc/nginx/sites-enabled/overleaf.conf
sudo nginx -t && sudo systemctl reload nginx
```

### Option 2: Hybrider Betrieb (Lokaler Rechenhost + Cloud-Edge-Gateway)
Betreiben Sie `texlive-full` und MongoDB auf einer leistungsstarken lokalen Linux-Workstation (100 % lokale Datenhaltung) und nutzen Sie einen günstigen `1C1G/2C2G` Cloud-VPS als öffentlichen Nginx-Edge-Cache (`600 MB` SSD), verbunden über **WireGuard UDP** (`wireguard/*.example`) oder **zwei getrennte `autossh`-Tunnel** (`18088` Echtzeit-WebSocket + `18089` PDF-Transfer, `systemd/*.example`).

### Option 3: Containerfreier „Reiner Nginx-Frontend-Modus“
Kopieren Sie lediglich `themes/*` nach `/etc/nginx/custom-themes/` und binden Sie die `sub_filter`-Regeln in Ihr bestehendes Nginx ein — alle 8 Themes, Outline Pro, Theorem-Karten, `booktabs`-Dreilinientabellen, Formel-Vorschauen mit Direktsprung, Zen-Modus, Offline-Entwürfe und das 120-Hz-iPad-/Mobil-Layout stehen sofort ohne Container-Neubau bereit.

---

## Modularer Build & Clientseitig AES-256-verschlüsseltes Off-Site-Backup

```bash
node scripts/build.mjs   # 8 CSS- + 7 JS-Module bündeln + V8-Syntaxcheck + SHA-256-Hash erzeugen
bash scripts/deploy.sh   # Lokal/remote synchronisieren + Nginx ohne Ausfallzeit neu laden
```

`toolkit/backup-daily.sh` archiviert täglich MongoDB (inkl. Projekten, KI-Verläufen und eigenen Vorlagen), `config/` und `data/` und verschlüsselt das Archiv **lokal** mittels `openssl enc -aes-256-cbc -pbkdf2 -iter 100000`, bevor die `.tar.gz.enc`-Datei auf den Remote-Host übertragen wird.

---

## Tastenkürzel & Touch-Gesten

| Funktion | Auslöser | Beschreibung |
| :--- | :--- | :--- |
| **Zen-Vollbild** | `Alt + Z` (`Esc` zum Beenden) | Ablenkungsfreie Schreibfläche ohne Seitenleisten |
| **Direktsprung zu Referenzen** | `Ctrl / Cmd + Klick` oder `Alt + Klick` auf `\ref`, `\eqref`, `\cite` | Springt dateiübergreifend direkt zur `\label`- oder `.bib`-Definition |
| **Formel- & Literatur-Peek** | Hover / Tippen auf `\ref`, `\eqref`, `\cite` | Live-MathJax-/`.bib`-Vorschaukarte mit Dateisprung |
| **Bidirektionales SyncTeX** | `PDF →` (Editor) / `← Quellcode` (PDF-Leiste) | 1-Klick-Synchronisation zwischen Quellzeile und PDF-Absatz |
| **Multi-Tab-Mausradscrollen** | Mausrad über der Datei-Tableiste | Horizontales Tab-Scrollen mit automatischer Zentrierung |
| **Manueller Entwurfs-Snapshot** | `Alt + Shift + D` | Aktuellen `.tex`-Puffer sofort lokal im Browser sichern |
| **Abbildungs-Lightbox** | Lupensymbol auf einer Abbildung | Vollbild-Zoom für PDF- und Bildgrafiken |
| **KI-Log-Diagnose** | `AI Fix` (`Shift + Klick` füllt nur ein) | Sendet TeX-Fehler + `±8` Quellcodezeilen an den KI-Assistenten |
| **120-Hz-iPad-Scroll & Symbole** | Vertikales Wischen / Bildschirmtastatur öffnen | `1:1`-Ausblenden der Kopfleisten & Ein-Bildschirm-Symbolleiste ohne Fehltippen |

---

## 4-Stufige Sicherheits-Härtung (Pflichtlektüre für öffentlichen Betrieb)

1. **Stufe 1 (Loopback-Isolierung)**: Toolkit nur an `127.0.0.1:8088` binden; auf Cloud-Gateways mit `GatewayPorts yes` sperrt `systemd/overleaf-port-guard.service.example` jeden externen Direktzugriff auf `18088/18089`.
2. **Stufe 2 (`POST /login`-Ratenbegrenzung & `444`-Scanner-Falle)**: In `nginx/overleaf.conf.example` integriert — drosselt ausschließlich `POST /login` (`6/min`, `burst=5` -> `429`), lässt `GET /login`, WebSockets und PDFs ungedrosselt und trennt Schwachstellen-Scans (`/.env`, `/.git`, `/wp-admin`, `*.php`) sofort per `return 444`.
3. **Stufe 3 (Aktive `Fail2ban`-Sperren)**: Die Vorlagen unter `fail2ban/` sperren Angreifer-IPs auf SSH und `/login` automatisch für 12 Stunden per `iptables`.
4. **Stufe 4 (Sicherheits-Header & Versionsverschleierung)**: `server_tokens off;`, HSTS, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` und `Content-Security-Policy`.
