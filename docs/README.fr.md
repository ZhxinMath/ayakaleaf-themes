# Ayakaleaf Pro — Atelier d’Écriture Académique & Suite de Thèmes

<p align="center">
  <a href="../README.md">简体中文</a> ·
  <a href="./README.en.md">English</a> ·
  <a href="./README.ja.md">日本語</a> ·
  <strong>Français</strong> ·
  <a href="./README.de.md">Deutsch</a>
</p>

Un **atelier de rédaction LaTeX non invasif, profondément enrichi par l’IA et doté d’une expérience tactile native 120 Hz sur iPad/mobile**, conçu pour les instances auto-hébergées **Overleaf 6.x / [Ayakaleaf Pro](https://github.com/ayaka-notes/ayakaleaf-pro)**.

Inutile de forker le gigantesque dépôt Overleaf ou de relancer de longs builds Webpack : grâce à une architecture découplée **« Overlay Docker léger (`< 1 s`) + injection dynamique Nginx `sub_filter` »**, votre instance Overleaf bénéficie immédiatement de **8 thèmes anti-éblouissement calibrés WCAG/APCA, d’une bibliothèque de modèles académiques LaTeX (8 modèles standards + modèles personnels persistés dans MongoDB), d’un plan de document pleine hauteur avec rendu MathJax en direct, de cartes théorèmes/démonstrations et de tableaux scientifiques `booktabs` à trois filets en mode Visuel, d’un aperçu flottant inter-fichiers avec saut direct `Ctrl/Alt+Clic`, de la persistance MongoDB de l’assistant IA avec compression de contexte 1M et diagnostic de compilation en 1 clic, d’une chorégraphie tactile 120 Hz sur iPad sans saut de focus clavier, d’un transport double canal sans blocage HoL et d’un durcissement sécurité à 4 niveaux**.

---

## Sommaire

- [Fonctionnalités principales](#fonctionnalités-principales)
- [Architecture du système](#architecture-du-système)
- [Structure du dépôt](#structure-du-dépôt)
- [Guide de déploiement et de configuration](#guide-de-déploiement-et-de-configuration)
  - [Option 1 : Déploiement complet sur serveur unique (Recommandé)](#option-1--déploiement-complet-sur-serveur-unique-recommandé)
  - [Option 2 : Déploiement hybride Calcul Local + Passerelle Cloud](#option-2--déploiement-hybride-calcul-local--passerelle-cloud)
  - [Option 3 : Mode « Pur Frontend Nginx » sans modifier les conteneurs](#option-3--mode--pur-frontend-nginx--sans-modifier-les-conteneurs)
- [Build modulaire & Sauvegarde distante chiffrée AES-256](#build-modulaire--sauvegarde-distante-chiffrée-aes-256)
- [Raccourcis clavier & Gestes tactiles](#raccourcis-clavier--gestes-tactiles)
- [Durcissement sécurité à 4 niveaux (Recommandé en accès public)](#durcissement-sécurité-à-4-niveaux-recommandé-en-accès-public)

---

## Fonctionnalités principales

### 1. 8 Thèmes de confort visuel calibrés scientifiquement & Typographie unifiée
Conçus selon les normes de contraste **WCAG / APCA et anti-halation** pour de longues séances de rédaction mathématique (**4 clairs + 4 sombres**, avec retour au thème natif en 1 clic) :
- **Thèmes clairs (4)** : `Parchment Ivory` (parchemin chaud), `Flexoki Paper` (papier livre & encre), `Graphite Cool` (ardoise moderne), `E-Ink Monochrome` (liseuse zéro saturation) ;
- **Thèmes sombres anti-éblouissement (4)** : `Everforest Dark` (forêt douce), `Obsidian Gold` (obsidienne & or mat), `Nord Ice` (bleu arctique), `Flexoki Dark` (encre chaude sombre) ;
- **Synchronisation Jour/Nuit & Teinte papier PDF** : Bascule automatique selon l’OS, bouton rapide **`Teinte papier / Original`** dans la barre PDF et **4 filtres de lecture PDF** (`Papier pur`, `Chaud`, `Sépia`, `Mode nuit inversé`) ;
- **Double typographie académique & Navigation multi-onglets** : `Inter` pour l’interface et la prose ; `DM Mono` pour le code LaTeX, les noms de fichiers, numéros de ligne et pastilles de référence (sur l’éditeur, `/project`, l’historique des versions, `/user/settings` et `/admin`). Inclut le défilement horizontal des onglets à la molette avec centrage automatique et la synchronisation SyncTeX bidirectionnelle en 1 clic (**`PDF →`** / **`← Source`**).

### 2. Bibliothèque de modèles LaTeX & Plan académique pleine hauteur (Outline Pro)
- **Bibliothèque de modèles LaTeX intégrée** : Accessible depuis le tableau de bord `/project`, le menu *Nouveau projet* et l’éditeur, avec **8 modèles académiques prêts à compiler** (`Prépublication arXiv`, `Mathématiques AMS`, `Conférence ML NeurIPS / ICLR`, `IEEEtran double colonne`, `Article bilingue XeLaTeX`, `Notes de cours tcolorbox`, `Présentation Beamer 16:9` et `Rapport scientifique long`), configurant automatiquement le compilateur (`pdflatex` / `xelatex`) et le fichier racine ;
- **Sauvegarde de modèles personnels dans MongoDB** : Enregistrez n’importe quel projet existant comme modèle réutilisable en 1 clic via `WorkbenchTemplateController.mjs` (persisté nativement dans la collection MongoDB `workbench_templates`, sans démon externe) ;
- **Plan académique pleine hauteur (Outline Pro)** : Analyse en temps réel la hiérarchie `\section`–`\subsubsection`, les théorèmes/démonstrations, figures/tableaux et équations — avec **rendu MathJax SVG en direct des formules dans les titres** (bouton **`Formules`**), suivi automatique du curseur et navigation tactile directe sur iPad.

### 3. Mode Visuel : Cartes de théorèmes, Tableaux `booktabs` à trois filets & Cache `0 ms`
- **Cartes légères Théorème / Démonstration** : Aucune mutation DOM dans CodeMirror — met automatiquement en forme `theorem`, `lemma`, `proposition`, `corollary`, `definition`, `remark` et `proof` en cartes académiques à liseré coloré ;
- **Tableaux scientifiques `booktabs` de qualité éditoriale** : Restyle les tableaux du mode Visuel selon la norme académique à trois filets (filets supérieur/inférieur appuyés, filet d’en-tête fin, largeurs de colonnes équilibrées sans déformation et chiffres sérif Latin Modern / MathJax unifiés), tout en repliant discrètement les macros d’ajustement telles que `\HFfit{...}` ou `\resizebox{...}` ;
- **Aperçu flottant & Saut instantané aux définitions** : Survolez ou touchez `\ref`, `\eqref` ou `\cite` pour prévisualiser l’équation MathJax ou l’entrée `.bib` ; **`Ctrl/Cmd + Clic`** (ou **`Alt + Clic`**) saute instantanément à la définition dans le fichier cible ;
- **Lightbox vectorielle, Notes de marge (`✦ AI`) & Cache L1/L2 IndexedDB** : Zoom plein écran sur les figures, cartes de révision en marge reliées à l’IA en 1 clic et restauration en `0 ms` des formules sur iPad Safari.

### 4. Assistant IA approfondi (Historique MongoDB + Compression 1M + Diagnostic de logs)
- **Persistance MongoDB & Compression intelligente du contexte** : Sauvegarde des conversations dans `workbench_threads`, bouton **`Nouvelle discussion`**, tiroir **`Historique`** avec recherche plein texte, compression automatique des longues discussions (`/workbench/compact`), outils serveur d’exploration du projet (`ProjectServerTools.mjs`) et auto-réparation des flux interrompus ;
- **Journaux de compilation & `Diagnostic IA` en 1 clic** : Envoie l’erreur TeX accompagnée de `±8` lignes de contexte `.tex` à l’assistant IA.

### 5. Mode Zen, Expérience tactile 120 Hz sur iPad/Mobile & Session longue 365 jours
- **Mode Zen (`Alt + Z`) & Panneau inférieur divisé** : Toile d’écriture sans distraction et ancrage inférieur de l’Assistant IA ou d’un second fichier de référence (`.tex` / `.bib`) ;
- **Chorégraphie de défilement 120 Hz couplée au doigt** : Sur iPad et smartphone, le défilement vertical masque ou révèle les barres supérieures et le Dock flottant en proportion `1:1` sur le compositeur GPU (avec aimantation fluide au relâchement) ;
- **Barre de symboles purs mono-écran & Relais clavier iPad zéro rebond** :
  - À l’ouverture du clavier virtuel, l’en-tête se réduit à **`Outils | Terminé ▾`** accompagné d’une **barre de symboles mathématiques mono-écran sans balayage horizontal** (évitant toute frappe accidentelle, repliable en **`Capsule`**) ;
  - Un relais de focus invisible ancré en haut (`#xin-ios-kb-relay`, synchronisant les événements IME) élimine totalement le saut vers le haut de page lors du toucher de la zone de saisie IA sur iPad Safari ;
- **Badges de dossiers haute lisibilité sur `/project` mobile & Connexion 365 jours** : Pastilles de dossiers contrastées en mode sombre sur mobile et **session glissante de 365 jours** (`OVERLEAF_COOKIE_SESSION_LENGTH` + `OVERLEAF_SESSION_SECRET`) ;
- **Protection réseau faible & Brouillons hors-ligne** : Pré-compression `gzip_static` + cache `immutable` 1 an (`?v=<hash>`) + PWA Service Worker + instantanés `localStorage` hors-ligne avec restauration différentielle (`- / +`).

---

## Architecture du système

```mermaid
flowchart LR
    Client["Navigateur Bureau / PWA iPad 120 Hz / Mobile"]

    subgraph Edge["Passerelle Nginx Edge (Serveur unique ou VPS Cloud)"]
        Sec["Sécurité 4 niveaux<br/>Limite POST /login + Piège 444 + HSTS + Fail2ban"]
        Cache["Cache SSD Edge 600 Mo + gzip_static<br/>?v=hash immutable < 1 ms"]
        Theme["/sw.js & /__theme/* + HTML sub_filter<br/>8 Thèmes + Modèles + Outline Pro + booktabs + UX iPad"]
    end

    subgraph Transport["Transport double canal Anti-HoL"]
        RT["Canal Temps Réel (keepalive 32)<br/>WebSocket frappe collaborative & API / IA"]
        Bulk["Canal Haut Débit (keepalive 16)<br/>Gros PDF compilés & Ressources statiques"]
    end

    subgraph Compute["Hôte Docker de Calcul (Ayakaleaf / Overleaf Toolkit)"]
        Web["local/ayakaleaf-pro:6.3.4<br/>(Overlay léger < 1 s)"]
        Overlay["Correctifs Overlay<br/>1. APIs MongoDB /workbench/threads & /templates<br/>2. Compression de contexte & Outils projet<br/>3. Cache IndexedDB 9719-*.js"]
        Mongo[("MongoDB 8.0<br/>workbench_threads<br/>workbench_templates")]
        Redis[("Redis 7.4<br/>Session 365 j")]
        TeX["texlive-full:2026.1"]
        Backup["backup-daily.sh<br/>Sauvegarde chiffrée AES-256 côté client"]
    end

    Client -- "HTTPS / WSS" --> Sec --> Cache --> Theme
    Theme --> RT & Bulk --> Web
    Web --- Overlay
    Web --> Mongo & Redis & TeX
    Mongo -. "Archive 03:00" .-> Backup
```

---

## Structure du dépôt

- `src/css/01..08-*.css` & `src/js/00..06-*.js` : 8 modules CSS et 7 modules JS sans dépendance externe (incluant la bibliothèque de modèles, Outline Pro, les tableaux `booktabs` et l’interface tactile iPad 120 Hz)
- `scripts/build.mjs` & `scripts/deploy.sh` : Bundler avec vérification syntaxique V8, empreinte SHA-256 (`?v=<hash>`) et déploiement sans coupure
- `overlay/` : Image Docker Overlay ultra-rapide (`< 1 s`) basée sur `ghcr.io/ayaka-notes/overleaf-pro:6.3.4` (historique IA, compression de contexte, outils projet, bibliothèque MongoDB de modèles et cache IndexedDB)
- `nginx/overleaf.conf.example` : Configuration Nginx durcie (cache SSD 600 Mo, cache `immutable` `?v=<hash>`, double pool keepalive, anti-bruteforce `POST /login`, piège `444`, en-têtes HSTS/CSP)
- `fail2ban/`, `wireguard/`, `systemd/`, `toolkit/` : Modèles prêts pour la production (incluant la session 365 jours) et script de sauvegarde chiffrée AES-256

---

## Guide de déploiement et de configuration

### Option 1 : Déploiement complet sur serveur unique (Recommandé)

```bash
# 1. Cloner les dépôts
git clone https://github.com/ayaka-notes/ayakaleaf-toolkit.git ~/ayakaleaf-toolkit
git clone https://github.com/ZhxinMath/ayakaleaf-themes.git ~/ayakaleaf-themes

# 2. Construire l’image Overlay (< 1 s) et démarrer Toolkit (après configuration de overleaf.rc et variables.env, dont OVERLEAF_COOKIE_SESSION_LENGTH)
cd ~/ayakaleaf-themes/overlay && docker build -t local/ayakaleaf-pro:6.3.4 .
cp ~/ayakaleaf-themes/toolkit/docker-compose.override.yml.example ~/ayakaleaf-toolkit/config/docker-compose.override.yml
cd ~/ayakaleaf-toolkit && ./bin/up -d

# 3. Activer le cache Nginx et l’injection des thèmes
sudo mkdir -p /etc/nginx/custom-themes /var/cache/nginx/overleaf_static
sudo chown -R www-data:www-data /var/cache/nginx/overleaf_static
sudo cp ~/ayakaleaf-themes/themes/* /etc/nginx/custom-themes/
sudo cp ~/ayakaleaf-themes/nginx/overleaf.conf.example /etc/nginx/sites-available/overleaf.conf
# Remplacez overleaf.example.com, les certificats SSL et pointez les upstreams vers 127.0.0.1:8088 :
sudo ln -sf /etc/nginx/sites-available/overleaf.conf /etc/nginx/sites-enabled/overleaf.conf
sudo nginx -t && sudo systemctl reload nginx
```

### Option 2 : Déploiement hybride Calcul Local + Passerelle Cloud
Exécutez `texlive-full` et MongoDB sur une station de travail locale (manuscrits 100 % stockés localement) et utilisez un petit VPS Cloud (`1C1G/2C2G`) comme cache SSD Edge Nginx (`600 Mo`), reliés soit par **WireGuard UDP** (`wireguard/*.example`), soit par **double tunnel `autossh` séparé** (`18088` faible latence WebSocket + `18089` téléchargement PDF volumineux, `systemd/*.example`).

### Option 3 : Mode « Pur Frontend Nginx » sans modifier les conteneurs
Copiez simplement `themes/*` dans `/etc/nginx/custom-themes/` et ajoutez les règles `sub_filter` sur une instance Overleaf 6.x existante pour profiter immédiatement des 8 thèmes, du plan Outline Pro, des cartes de théorèmes, des tableaux `booktabs` à trois filets, de l’aperçu flottant et du saut direct aux formules, du mode Zen, des brouillons hors-ligne et de l’interface tactile 120 Hz iPad/mobile.

---

## Build modulaire & Sauvegarde distante chiffrée AES-256

```bash
node scripts/build.mjs   # Compilation modulaire (8 CSS + 7 JS) + validation V8 + hash SHA-256
bash scripts/deploy.sh   # Déploiement local/distant + rechargement Nginx sans coupure
```

`toolkit/backup-daily.sh` chiffre chaque nuit l’archive complète (MongoDB incluant projets, historique IA et modèles personnels + `config/` + `data/`) **localement** via `openssl enc -aes-256-cbc -pbkdf2 -iter 100000` avant transfert distant, garantissant que le serveur cloud ne détient jamais la clé de déchiffrement.

---

## Raccourcis clavier & Gestes tactiles

| Fonction | Action | Description |
| :--- | :--- | :--- |
| **Plein écran Zen** | `Alt + Z` (`Esc` pour quitter) | Toile d’écriture immersive sans barres latérales |
| **Saut direct aux références** | `Ctrl / Cmd + Clic` ou `Alt + Clic` sur `\ref`, `\eqref`, `\cite` | Saute directement au `\label` ou à l’entrée `.bib` dans un autre fichier |
| **Aperçu équation / citation** | Survol ou appui sur `\ref`, `\eqref`, `\cite` | Aperçu MathJax / `.bib` en direct + saut inter-fichiers |
| **SyncTeX bidirectionnel** | Bouton `PDF →` (éditeur) / `← Source` (barre PDF) | Synchronisation directe en 1 clic entre le code source et le PDF |
| **Défilement molette des onglets** | Molette souris sur la barre d’onglets | Défilement horizontal fluide avec centrage automatique de l’onglet actif |
| **Brouillon local manuel** | `Alt + Shift + D` | Sauvegarde immédiate du tampon `.tex` dans le navigateur |
| **Lightbox figures** | Icône loupe sur une figure | Zoom plein écran pour figures PDF et images |
| **Diagnostic IA des logs** | Bouton `AI Fix` (`Shift + Clic` pré-remplit) | Envoie l’erreur TeX et `±8` lignes de code à l’assistant IA |
| **Défilement iPad 120 Hz & Symboles** | Glissement vertical / Ouverture du clavier virtuel | Masquage `1:1` des barres d’outils & barre de symboles mono-écran sans fausse frappe |

---

## Durcissement sécurité à 4 niveaux (Recommandé en accès public)

1. **Niveau 1 (Isolation Loopback)** : Écoute locale `127.0.0.1:8088` ; en mode hybride avec `GatewayPorts yes`, activez `systemd/overleaf-port-guard.service.example` pour bloquer tout accès externe direct aux ports `18088/18089`.
2. **Niveau 2 (Limitation `POST /login` & Piège `444`)** : Intégré à `nginx/overleaf.conf.example` — limite uniquement `POST /login` (`6 req/min`, `burst=5` -> `429`) sans jamais brider `GET /login` ni les WebSockets, et coupe instantanément (`return 444`) les scans `/.env`, `/.git`, `/wp-admin`, `*.php`.
3. **Niveau 3 (Bannissement actif `Fail2ban`)** : Les modèles sous `fail2ban/` bannissent pendant 12 h via `iptables` les IP attaquant SSH ou `/login`.
4. **Niveau 4 (En-têtes de sécurité & masquage de version)** : `server_tokens off;`, HSTS, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` et `Content-Security-Policy`.
