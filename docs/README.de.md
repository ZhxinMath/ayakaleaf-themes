# Ayakaleaf Pro — Wissenschaftliche LaTeX-Workbench & Theme-Suite

<p align="center">
  <a href="../README.md">简体中文</a> ·
  <a href="./README.en.md">English</a> ·
  <a href="./README.ja.md">日本語</a> ·
  <a href="./README.fr.md">Français</a> ·
  <strong>Deutsch</strong>
</p>

Eine **nicht-invasive akademische Schreibumgebung, tiefe KI-Assistenten-Erweiterung und iPad-/Mobil-Suite für schwache Netzwerke**, entwickelt für selbstgehostete **Overleaf 6.x / [Ayakaleaf Pro](https://github.com/ayaka-notes/ayakaleaf-pro)**-Instanzen.

Kein Fork des riesigen Overleaf-Monorepos und keine langwierigen Webpack-Builds nötig: Durch die entkoppelte Architektur aus **`< 1 s` leichtgewichtigem Docker-Overlay + dynamischer Nginx-`sub_filter`-Injektion** erhält Ihre Overleaf-Instanz sofort **8 nach WCAG/APCA kalibrierte blendfreie Augenschutz-Themes, farbige Theorem-/Beweis-Karten mit `0 ms` 3-Stufen-Cache im visuellen Modus, dateiübergreifende Formel- und Literatur-Vorschau (Hover/Tap Peek), MongoDB-Persistenz für KI-Chats samt 1-Klick-Kompilierfehler-Diagnose, automatische Offline-Entwurfssicherung für iPads, Zwei-Kanal-Transport gegen Head-of-Line-Blocking sowie eine 4-stufige Sicherheits-Härtung**.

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
- **Tag/Nacht-Automatik & 4 PDF-Filter**: Automatische Synchronisation mit dem Betriebssystem sowie **4 PDF-Vorschaufilter** (`Reinweiß`, `Warm`, `Sepia`, `Dunkel-Invertiert`);
- **Akademische Dual-Typografie**: `Inter` für UI und Fließtext, `DM Mono` für LaTeX-Quellcode, Dateinamen, Zeilennummern, Referenz-Pills und Tastenkürzel — konsistent im Editor, unter `/project`, `/user/settings` und `/admin`.

### 2. Akademische Karten im Visuellen Modus & `0 ms` 3-Stufen-Cache
- **Semantische Theorem- & Beweis-Karten**: Keine DOM-Manipulation in CodeMirror — formatiert `theorem`, `lemma`, `proposition`, `corollary`, `definition`, `remark` und `proof` automatisch als dezente Karten mit farbigem Seitenstreifen (Klick in die Zeile zeigt flackerfrei den rohen LaTeX-Code zur Bearbeitung), blendet `% !TeX root` / `\FloatBarrier` optisch zurück und fasst `\label`, `\ref`, `\eqref`, `\cite` als kompakte Pills zusammen;
- **Dateiübergreifende Formel- & Zitat-Vorschau (Hover & Tap Peek)**: Beim Überfahren oder Antippen von `\ref`, `\eqref` oder `\cite` erscheint sofort eine Karte mit gerendertem MathJax-SVG, Theoremtext oder `.bib`/`.bbl`-Eintrag inklusive 1-Klick-Sprung zur Quelldatei;
- **Vollbild-Lightbox für Vektorgrafiken**: Zoom- und schwenkbare Vollbildansicht für PDF- und Bildabbildungen (Mausrad, Drag, Pinch-to-Zoom);
- **L1-Speicher-LRU + Leerlauf-Prewarm + Persistenter L2-IndexedDB-Cache**: Beseitigt Flackern beim Scrollen langer Manuskripte und stellt Formeln sowie PDF-Abbildungen selbst nach Speicherbereinigung in iPad Safari in `0 ms` wieder her.

### 3. Erweiterte KI-Assistenten-Workbench (MongoDB-Verlauf + 1-Klick-Log-Diagnose)
- **Geräteübergreifende MongoDB-Speicherung**: Speichert Konversationen pro `Nutzer + Projekt` in `workbench_threads`, lädt beim Öffnen automatisch den letzten Verlauf und ergänzt **`Neuer Chat`** sowie eine **`Verlauf`**-Schublade mit Volltextsuche;
- **Selbstheilung abgebrochener Streams**: Bereinigt verwaiste `tool_calls` und BSON-`null`-Felder nach einem Seiten-Reload während laufender Antworten automatisch;
- **Zeilenkontext-Badges, einklappbare Denkschritte & Rohkopie**: Zeigt `Dateiname · Zeile X` über Nutzerfragen an, klappt abgeschlossene Recherche-Schritte automatisch ein und erlaubt das Kopieren von reinem Markdown + LaTeX;
- **Überarbeitete Kompilier-Logs & 1-Klick-`KI-Fehlerbehebung`**: Extrahiert `Datei : Zeile`-Pills und bietet bei jedem Fehler **`Zur Zeile springen`** sowie **`KI-Diagnose`** (sendet Fehlermeldung + `±8` Zeilen `.tex`-Kontext direkt an den KI-Assistenten).

### 4. Zen-Vollbildmodus (`Alt + Z`) & Geteiltes Unteres Dock
- **Zen-Fokusmodus (`Alt + Z`)**: Blendet alle Menüs und Seitenleisten für konzentriertes Schreiben aus;
- **Unteres Split-Dock**: Docken Sie den **KI-Assistenten** unter den Editor oder öffnen Sie eine **zweite Referenzdatei** (z. B. Einleitung, Symboltabelle oder `.bib`-Datei parallel unter dem aktuellen Kapitel).

### 5. iPad-Schwachnetz-Schutz & Mobile Touch-Workbench
- **Hohe Gzip-Kompression (~78 % Ersparnis) + Standalone-PWA + Offline-Service-Worker**;
- **Datensparmodus & Automatische Offline-Entwürfe**: Sichert aktive Eingaben bei Verbindungsabbruch sofort in `localStorage` (`Alt + Shift + D` für manuelle Snapshots) und bietet nach Wiederverbindung eine **zeilenweise Diff-Vorschau (`- / +`)** sowie **1-Klick-Wiederherstellung** (mit `Ctrl + Z`-Undo);
- **An die Bildschirmtastatur angedockte LaTeX-Symbolleiste (`∑`)** & dreistufiges Touch-Layout (Smartphone `< 768px`, iPad Hochformat `768–900px` mit 50/50-Split-Dock, iPad Querformat `901–1180px`).

---

## Systemarchitektur

```mermaid
flowchart LR
    Client["Desktop-Browser / iPad-PWA / Mobilbrowser"]

    subgraph Edge["Nginx-Edge-Gateway (Einzelserver oder Cloud-VPS)"]
        Sec["4-Stufen-Sicherheit<br/>POST /login Limit + 444 Scanner-Falle + HSTS + Fail2ban"]
        Cache["600 MB Edge-SSD-Cache<br/>Statische Pakete in < 1 ms + Gzip"]
        Theme["/sw.js & /__theme/* + HTML sub_filter<br/>8 Themes + Theorem-Karten + KI-Log-Fix + Offline-Entwürfe"]
    end

    subgraph Transport["Zwei-Kanal Anti-HoL-Transport"]
        RT["Echtzeit-Kanal (keepalive 32)<br/>WebSocket-Tippen & API / KI-Stream"]
        Bulk["Durchsatz-Kanal (keepalive 16)<br/>Große kompilierte PDFs & Statischer Ursprung"]
    end

    subgraph Compute["Docker-Rechenhost (Ayakaleaf / Overleaf Toolkit)"]
        Web["local/ayakaleaf-pro:6.3.4<br/>(< 1 s Dünnes Overlay-Image)"]
        Overlay["Overlay-Patches<br/>1. /workbench/threads MongoDB-API<br/>2. 9719-*.js MathJax/PDF IndexedDB-Cache"]
        Mongo[("MongoDB 8.0")]
        Redis[("Redis 7.4")]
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

- `src/css/01..06-*.css` & `src/js/00..04-*.js`: Modularer Frontend-Quellcode ohne externe npm-Abhängigkeiten
- `scripts/build.mjs` & `scripts/deploy.sh`: Bundler mit V8-Syntaxprüfung, SHA-256-Versionshash (`?v=<hash>`) und unterbrechungsfreiem Deployment
- `overlay/`: `< 1 s` Docker-Overlay auf Basis von `ghcr.io/ayaka-notes/overleaf-pro:6.3.4`
- `nginx/overleaf.conf.example`: Gehärtete Nginx-Vorlage (600 MB SSD-Cache, Zwei-Kanal-Keepalive, `POST /login`-Ratenbegrenzung, `444`-Scanner-Schutz, HSTS/CSP)
- `fail2ban/`, `wireguard/`, `systemd/`, `toolkit/`: Produktionsreife Vorlagen und clientseitig AES-256-verschlüsseltes Backup-Skript

---

## Bereitstellungs- & Konfigurationsanleitung

### Option 1: Vollständige Einzelserver-Installation (Empfohlen)

```bash
# 1. Repositories klonen
git clone https://github.com/ayaka-notes/ayakaleaf-toolkit.git ~/ayakaleaf-toolkit
git clone https://github.com/ZhxinMath/ayakaleaf-themes.git ~/ayakaleaf-themes

# 2. Overlay-Image bauen (< 1 s) & Toolkit starten (nach Anpassung von overleaf.rc und variables.env)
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
Kopieren Sie lediglich `themes/*` nach `/etc/nginx/custom-themes/` und binden Sie die `sub_filter`-Regeln in Ihr bestehendes Nginx ein — alle 8 Themes, Theorem-Karten, Formel-Vorschauen, Zen-Modus, Offline-Entwürfe und das iPad-/Mobil-Layout stehen sofort ohne Container-Neubau bereit.

---

## Modularer Build & Clientseitig AES-256-verschlüsseltes Off-Site-Backup

```bash
node scripts/build.mjs   # Module bündeln + V8-Syntaxcheck + SHA-256-Hash erzeugen
bash scripts/deploy.sh   # Lokal/remote synchronisieren + Nginx ohne Ausfallzeit neu laden
```

`toolkit/backup-daily.sh` archiviert täglich MongoDB, `config/` und `data/` und verschlüsselt das Archiv **lokal** mittels `openssl enc -aes-256-cbc -pbkdf2 -iter 100000`, bevor die `.tar.gz.enc`-Datei auf den Remote-Host übertragen wird.

---

## Tastenkürzel & Touch-Gesten

| Funktion | Auslöser | Beschreibung |
| :--- | :--- | :--- |
| **Zen-Vollbild** | `Alt + Z` (`Esc` zum Beenden) | Ablenkungsfreie Schreibfläche ohne Seitenleisten |
| **Manueller Entwurfs-Snapshot** | `Alt + Shift + D` | Aktuellen `.tex`-Puffer sofort lokal im Browser sichern |
| **Formel- & Literatur-Peek** | Hover / Tippen auf `\ref`, `\eqref`, `\cite` | Live-MathJax-/`.bib`-Vorschaukarte mit Dateisprung |
| **Abbildungs-Lightbox** | Lupensymbol auf einer Abbildung | Vollbild-Zoom für PDF- und Bildgrafiken |
| **KI-Log-Diagnose** | `AI Fix` (`Shift + Klick` füllt nur ein) | Sendet TeX-Fehler + `±8` Quellcodezeilen an den KI-Assistenten |
| **Touch-LaTeX-Leiste** | Über virtueller Tastatur / Symbol `∑` | Mathematische Befehle & Klammern ohne Fokusverlust einfügen |

---

## 4-Stufige Sicherheits-Härtung (Pflichtlektüre für öffentlichen Betrieb)

1. **Stufe 1 (Loopback-Isolierung)**: Toolkit nur an `127.0.0.1:8088` binden; auf Cloud-Gateways mit `GatewayPorts yes` sperrt `systemd/overleaf-port-guard.service.example` jeden externen Direktzugriff auf `18088/18089`.
2. **Stufe 2 (`POST /login`-Ratenbegrenzung & `444`-Scanner-Falle)**: In `nginx/overleaf.conf.example` integriert — drosselt ausschließlich `POST /login` (`6/min`, `burst=5` -> `429`), lässt `GET /login`, WebSockets und PDFs ungedrosselt und trennt Schwachstellen-Scans (`/.env`, `/.git`, `/wp-admin`, `*.php`) sofort per `return 444`.
3. **Stufe 3 (Aktive `Fail2ban`-Sperren)**: Die Vorlagen unter `fail2ban/` sperren Angreifer-IPs auf SSH und `/login` automatisch für 12 Stunden per `iptables`.
4. **Stufe 4 (Sicherheits-Header & Versionsverschleierung)**: `server_tokens off;`, HSTS, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` und `Content-Security-Policy`.
