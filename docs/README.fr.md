# Ayakaleaf Pro — Atelier d’Écriture Académique & Suite de Thèmes

<p align="center">
  <a href="../README.md">简体中文</a> ·
  <a href="./README.en.md">English</a> ·
  <a href="./README.ja.md">日本語</a> ·
  <strong>Français</strong> ·
  <a href="./README.de.md">Deutsch</a>
</p>

Un **atelier de rédaction LaTeX non invasif, enrichi par l’IA et optimisé pour iPad/mobile sous réseau faible**, conçu pour les instances auto-hébergées **Overleaf 6.x / [Ayakaleaf Pro](https://github.com/ayaka-notes/ayakaleaf-pro)**.

Inutile de forker le gigantesque dépôt Overleaf ou de relancer de longs builds Webpack : grâce à une architecture découplée **« Overlay Docker léger (`< 1 s`) + injection dynamique Nginx `sub_filter` »**, votre instance Overleaf bénéficie immédiatement de **8 thèmes anti-éblouissement calibrés WCAG/APCA, de cartes sémantiques colorées pour théorèmes/démonstrations avec cache 3 niveaux à `0 ms`, d’un aperçu flottant inter-fichiers des équations et citations, de la persistance MongoDB de l’assistant IA avec diagnostic d’erreurs de compilation en 1 clic, de sauvegardes hors-ligne automatiques sur iPad, d’un transport double canal sans blocage HoL et d’un durcissement sécurité à 4 niveaux**.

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
- **Synchronisation Jour/Nuit & Filtres PDF** : Bascule automatique selon le thème système, accompagnée de **4 filtres de lecture PDF** (`Papier pur`, `Chaud`, `Sépia`, `Mode nuit inversé`) ;
- **Double typographie académique** : `Inter` pour l’interface et la prose ; `DM Mono` pour le code LaTeX, les noms de fichiers, numéros de ligne, pastilles de référence et raccourcis — sur l’éditeur, `/project`, `/user/settings` et `/admin`.

### 2. Cartes académiques en mode Visuel & Cache 3 niveaux à `0 ms`
- **Cartes légères Théorème / Démonstration** : Aucune mutation DOM dans CodeMirror — met automatiquement en forme les environnements `theorem`, `lemma`, `proposition`, `corollary`, `definition`, `remark` et `proof` sous forme de cartes académiques à liseré coloré (un clic sur la ligne affiche instantanément le code LaTeX brut sans scintillement), atténue `% !TeX root` / `\FloatBarrier` et transforme `\label`, `\ref`, `\eqref`, `\cite` en micro-pastilles ;
- **Aperçu flottant inter-fichiers (Hover & Tap Peek)** : Survolez ou touchez n’importe quelle pastille `\ref`, `\eqref` ou `\cite` pour prévisualiser l’équation MathJax SVG, l’énoncé du théorème ou l’entrée `.bib`/`.bbl` avec saut direct vers le fichier source ;
- **Visionneuse plein écran des figures vectorielles** : Lightbox zoomable pour figures PDF et images (molette, glisser-déposer, pincement tactile) ;
- **Cache L1 LRU mémoire + Préchauffage + L2 IndexedDB persistant** : Élimine tout scintillement des formules lors du défilement et restaure les SVG MathJax et figures PDF en `0 ms`, même après éviction mémoire sur iPad Safari.

### 3. Assistant IA approfondi (Historique MongoDB + Diagnostic de logs en 1 clic)
- **Persistance MongoDB multi-appareils** : Sauvegarde automatique des conversations par `utilisateur + projet` dans `workbench_threads`, restauration automatique de la dernière session, bouton **`Nouvelle discussion`** et tiroir **`Historique`** avec recherche plein texte ;
- **Auto-réparation des flux interrompus** : Nettoie automatiquement les `tool_calls` orphelins et champs BSON `null` après un rafraîchissement en cours de génération ;
- **Pastille de sélection, réflexion repliable & copie brute** : Affiche `fichier · Ligne X` au-dessus du message, replie automatiquement les étapes de recherche terminées et permet de copier le code Markdown + LaTeX brut ;
- **Journaux de compilation repensés & bouton `Diagnostic IA`** : Extrait des pastilles `fichier : ligne` et ajoute **`Aller à la ligne`** et **`Diagnostic IA`** sur chaque erreur pour envoyer la trace TeX et `±8` lignes de contexte `.tex` à l’assistant IA.

### 4. Mode Zen plein écran (`Alt + Z`) & Panneau inférieur divisé
- **Mode Zen (`Alt + Z`)** : Masque barres et panneaux latéraux pour offrir une large toile d’écriture sans distraction ;
- **Ancrage inférieur** : Placez l’**Assistant IA** sous l’éditeur ou ouvrez un **second fichier `.tex` / `.bib` en vue divisée verticale**.

### 5. Protection réseau faible sur iPad & Interface tactile mobile/tablette
- **Compression Gzip (~78 % de gain) + PWA autonome + Service Worker hors-ligne** ;
- **Mode économie de données & Brouillons hors-ligne automatiques** : Enregistre silencieusement vos frappes dans `localStorage` en cas de coupure réseau (`Alt + Shift + D` pour un instantané manuel) et propose au retour un **aperçu des différences ligne par ligne (`- / +`)** et une **restauration en 1 clic** (conservant `Ctrl + Z`) ;
- **Barre de symboles LaTeX (`∑`) ancrée au-dessus du clavier virtuel** & navigation tactile adaptative sur 3 formats (Smartphone `< 768px`, iPad Portrait `768–900px` avec Dock 50/50, iPad Paysage `901–1180px`).

---

## Architecture du système

```mermaid
flowchart LR
    Client["Navigateur Bureau / PWA iPad / Mobile"]

    subgraph Edge["Passerelle Nginx Edge (Serveur unique ou VPS Cloud)"]
        Sec["Sécurité 4 niveaux<br/>Limite POST /login + Piège 444 + HSTS + Fail2ban"]
        Cache["Cache SSD Edge 600 Mo<br/>Livraison statique < 1 ms + Gzip"]
        Theme["/sw.js & /__theme/* + HTML sub_filter<br/>8 Thèmes + Cartes Théorèmes + Diagnostic IA + Brouillons"]
    end

    subgraph Transport["Transport double canal Anti-HoL"]
        RT["Canal Temps Réel (keepalive 32)<br/>WebSocket frappe collaborative & API / IA"]
        Bulk["Canal Haut Débit (keepalive 16)<br/>Gros PDF compilés & Ressources statiques"]
    end

    subgraph Compute["Hôte Docker de Calcul (Ayakaleaf / Overleaf Toolkit)"]
        Web["local/ayakaleaf-pro:6.3.4<br/>(Overlay léger < 1 s)"]
        Overlay["Correctifs Overlay<br/>1. API MongoDB /workbench/threads<br/>2. Cache IndexedDB 9719-*.js"]
        Mongo[("MongoDB 8.0")]
        Redis[("Redis 7.4")]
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

- `src/css/01..06-*.css` & `src/js/00..04-*.js` : Code source frontend modulaire sans dépendance externe
- `scripts/build.mjs` & `scripts/deploy.sh` : Bundler avec vérification syntaxique V8, empreinte SHA-256 (`?v=<hash>`) et déploiement sans coupure
- `overlay/` : Image Docker Overlay ultra-rapide (`< 1 s`) basée sur `ghcr.io/ayaka-notes/overleaf-pro:6.3.4`
- `nginx/overleaf.conf.example` : Configuration Nginx durcie (cache SSD 600 Mo, double pool keepalive, anti-bruteforce `POST /login`, piège `444`, en-têtes HSTS/CSP)
- `fail2ban/`, `wireguard/`, `systemd/`, `toolkit/` : Modèles prêts pour la production et script de sauvegarde chiffrée AES-256

---

## Guide de déploiement et de configuration

### Option 1 : Déploiement complet sur serveur unique (Recommandé)

```bash
# 1. Cloner les dépôts
git clone https://github.com/ayaka-notes/ayakaleaf-toolkit.git ~/ayakaleaf-toolkit
git clone https://github.com/ZhxinMath/ayakaleaf-themes.git ~/ayakaleaf-themes

# 2. Construire l’image Overlay (< 1 s) et démarrer Toolkit (après configuration de overleaf.rc et variables.env)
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
Copiez simplement `themes/*` dans `/etc/nginx/custom-themes/` et ajoutez les règles `sub_filter` sur une instance Overleaf 6.x existante pour profiter immédiatement des 8 thèmes, des cartes de théorèmes, de l’aperçu flottant des formules, du mode Zen, des brouillons hors-ligne et de l’interface iPad/mobile.

---

## Build modulaire & Sauvegarde distante chiffrée AES-256

```bash
node scripts/build.mjs   # Compilation modulaire + validation V8 + hash SHA-256
bash scripts/deploy.sh   # Déploiement local/distant + rechargement Nginx sans coupure
```

`toolkit/backup-daily.sh` chiffre chaque nuit l’archive complète (MongoDB + `config/` + `data/`) **localement** via `openssl enc -aes-256-cbc -pbkdf2 -iter 100000` avant transfert distant, garantissant que le serveur cloud ne détient jamais la clé de déchiffrement.

---

## Raccourcis clavier & Gestes tactiles

| Fonction | Action | Description |
| :--- | :--- | :--- |
| **Plein écran Zen** | `Alt + Z` (`Esc` pour quitter) | Toile d’écriture immersive sans barres latérales |
| **Brouillon local manuel** | `Alt + Shift + D` | Sauvegarde immédiate du tampon `.tex` dans le navigateur |
| **Aperçu équation / citation** | Survol ou appui sur `\ref`, `\eqref`, `\cite` | Aperçu MathJax / `.bib` en direct + saut inter-fichiers |
| **Lightbox figures** | Icône loupe sur une figure | Zoom plein écran pour figures PDF et images |
| **Diagnostic IA des logs** | Bouton `AI Fix` (`Shift + Clic` pré-remplit) | Envoie l’erreur TeX et `±8` lignes de code à l’assistant IA |
| **Barre LaTeX tactile** | Au-dessus du clavier virtuel / bouton `∑` | Insertion rapide de macros mathématiques sans perte de focus |

---

## Durcissement sécurité à 4 niveaux (Recommandé en accès public)

1. **Niveau 1 (Isolation Loopback)** : Écoute locale `127.0.0.1:8088` ; en mode hybride avec `GatewayPorts yes`, activez `systemd/overleaf-port-guard.service.example` pour bloquer tout accès externe direct aux ports `18088/18089`.
2. **Niveau 2 (Limitation `POST /login` & Piège `444`)** : Intégré à `nginx/overleaf.conf.example` — limite uniquement `POST /login` (`6 req/min`, `burst=5` -> `429`) sans jamais brider `GET /login` ni les WebSockets, et coupe instantanément (`return 444`) les scans `/.env`, `/.git`, `/wp-admin`, `*.php`.
3. **Niveau 3 (Bannissement actif `Fail2ban`)** : Les modèles sous `fail2ban/` bannissent pendant 12 h via `iptables` les IP attaquant SSH ou `/login`.
4. **Niveau 4 (En-têtes de sécurité & masquage de version)** : `server_tokens off;`, HSTS, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` et `Content-Security-Policy`.
