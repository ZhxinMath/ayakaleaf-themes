(function () {
  const KEYS = {
    skin: 'xin_ol_skin',
    pdf: 'xin_ol_pdf',
    compact: 'xin_ol_compact',
    autoPdf: 'xin_ol_auto_pdf',
    autoDayNight: 'xin_ol_auto_dn',
    lastLight: 'xin_ol_last_light',
    lastDark: 'xin_ol_last_dark',
    veClean: 'xin_ol_ve_clean'
  };

  // Scientific Eye-Care Palette Table (22 calibrated themes: anti-halation, low-glare, APCA-balanced)
  const THEMES = {
    // --- Light Eye-Care (12, top 4 are ergonomic reading benchmarks) ---
    'parchment-ivory':  { name: '羊皮纸·微暖',   mode: 'light', swatches: ['#fbf8f1','#2d6a4f','#9a5b25'], bg:'#fbf8f1', side:'#f2ede2', bar:'#f4efe5', rail:'#e9e3d5', pdf:'#e6dfd1', border:'#dfd8c9', text:'#28241e', muted:'#686055', accent:'#2d6a4f', accentHover:'#24553f', accentSoft:'rgba(45,106,79,0.12)', activeLine:'rgba(138,114,78,0.10)', tokCmd:'#245d72', tokEnv:'#965924', tokMath:'#783c66', tokStr:'#2d6a4f', tokCom:'#857c70' },
    'flexoki-light':    { name: 'Flexoki 纸墨',  mode: 'light', swatches: ['#FFFCF0','#66800B','#205EA6'], bg:'#FFFCF0', side:'#F2F0E5', bar:'#F4F2E8', rail:'#E6E4D9', pdf:'#EAE7DC', border:'#DAD8CE', text:'#282726', muted:'#6F6E69', accent:'#24837B', accentHover:'#1D6A64', accentSoft:'rgba(36,131,123,0.12)', activeLine:'rgba(111,110,105,0.09)', tokCmd:'#205EA6', tokEnv:'#BC5215', tokMath:'#5E409D', tokStr:'#66800B', tokCom:'#878580' },
    'everforest-light': { name: 'Everforest 晨露', mode: 'light', swatches: ['#FDF6E3','#5B7D44','#3A94C5'], bg:'#FDF6E3', side:'#F4F0D9', bar:'#F5F1DC', rail:'#EAE4CC', pdf:'#EBE5CE', border:'#DDD6BE', text:'#3B474E', muted:'#707D82', accent:'#4F7739', accentHover:'#3F602D', accentSoft:'rgba(79,119,57,0.12)', activeLine:'rgba(112,125,130,0.09)', tokCmd:'#2F789E', tokEnv:'#B36A22', tokMath:'#9B507A', tokStr:'#4F7739', tokCom:'#768074' },
    'solarized-light':  { name: 'Solarized 暖纸', mode: 'light', swatches: ['#FDF6E3','#2AA198','#268BD2'], bg:'#FDF6E3', side:'#EEE8D5', bar:'#F2ECD9', rail:'#E5DFCC', pdf:'#E7E1CE', border:'#D8D1BD', text:'#3D5158', muted:'#6C7E84', accent:'#1B7D75', accentHover:'#156660', accentSoft:'rgba(27,125,117,0.12)', activeLine:'rgba(108,126,132,0.09)', tokCmd:'#2276B5', tokEnv:'#B84919', tokMath:'#6C5B9E', tokStr:'#6A8214', tokCom:'#73858A' },
    'parchment-linen':  { name: '羊皮纸·亚麻',   mode: 'light', swatches: ['#f6f0e3','#2d6a4f','#9a5b25'], bg:'#f6f0e3', side:'#ebe3d2', bar:'#ede6d6', rail:'#e2d9c5', pdf:'#dfd5c1', border:'#d3c7b2', text:'#29241d', muted:'#6a6053', accent:'#2d6a4f', accentHover:'#24553f', accentSoft:'rgba(45,106,79,0.13)', activeLine:'rgba(138,114,78,0.11)', tokCmd:'#245d72', tokEnv:'#965924', tokMath:'#783c66', tokStr:'#2d6a4f', tokCom:'#847b6f' },
    'editorial':        { name: '温润纸感·朱砂', mode: 'light', swatches: ['#FAF7F0','#C64928','#2E6F95'], bg:'#FAF7F0', side:'#F2EDE3', bar:'#ECE6DA', rail:'#E4DDD0', pdf:'#E5DFD2', border:'#DBD3C4', text:'#26231E', muted:'#6A6359', accent:'#C64928', accentHover:'#A83C1F', accentSoft:'rgba(198,73,40,0.12)', activeLine:'rgba(198,73,40,0.08)', tokCmd:'#2B678A', tokEnv:'#B84727', tokMath:'#7F4299', tokStr:'#277E54', tokCom:'#877F73' },
    'matcha':           { name: '京都抹茶',      mode: 'light', swatches: ['#F5F8F1','#2F7A4D','#A87018'], bg:'#F5F8F1', side:'#ECF2E6', bar:'#E7EFE0', rail:'#DFE8D6', pdf:'#DEE6D6', border:'#D1DCC6', text:'#233026', muted:'#5C6D60', accent:'#2F7A4D', accentHover:'#24603C', accentSoft:'rgba(47,122,77,0.13)', activeLine:'rgba(47,122,77,0.09)', tokCmd:'#2B6A78', tokEnv:'#A86D18', tokMath:'#694C94', tokStr:'#2F7A4D', tokCom:'#728576' },
    'sakura':           { name: '落樱和纸',      mode: 'light', swatches: ['#FDF7F8','#C2436B','#6E53C2'], bg:'#FDF7F8', side:'#F8EEF1', bar:'#F5E6EB', rail:'#EEDAE1', pdf:'#EDE0E5', border:'#E4CFD7', text:'#3A212C', muted:'#785A66', accent:'#C2436B', accentHover:'#A33457', accentSoft:'rgba(194,67,107,0.12)', activeLine:'rgba(194,67,107,0.08)', tokCmd:'#6A50BA', tokEnv:'#B84267', tokMath:'#A6591E', tokStr:'#247D5E', tokCom:'#927581' },
    'latte':            { name: '焦糖拿铁',      mode: 'light', swatches: ['#F9F4EC','#A8551E','#3E6B7E'], bg:'#F9F4EC', side:'#F1E8DC', bar:'#EAE0D1', rail:'#E3D6C3', pdf:'#E2D6C5', border:'#D7C8B4', text:'#31251B', muted:'#756252', accent:'#A8551E', accentHover:'#8A4416', accentSoft:'rgba(168,85,30,0.13)', activeLine:'rgba(168,85,30,0.09)', tokCmd:'#3B6678', tokEnv:'#A8551E', tokMath:'#78446E', tokStr:'#3A7550', tokCom:'#8F7B6A' },
    'mint':             { name: '薄荷海盐',      mode: 'light', swatches: ['#F3F8F8','#0F7D70','#1E74A8'], bg:'#F3F8F8', side:'#E9F2F1', bar:'#E1EDEC', rail:'#D6E6E4', pdf:'#D8E7E5', border:'#C8DCDA', text:'#18312F', muted:'#526E6B', accent:'#0F7D70', accentHover:'#0B6359', accentSoft:'rgba(15,125,112,0.13)', activeLine:'rgba(15,125,112,0.09)', tokCmd:'#1E70A0', tokEnv:'#A15316', tokMath:'#6636B0', tokStr:'#0F7D70', tokCom:'#688582' },
    'lavender':         { name: '莫奈丁香',      mode: 'light', swatches: ['#F7F5FB','#6A44C4','#3A67C8'], bg:'#F7F5FB', side:'#EFEAF7', bar:'#E8E1F3', rail:'#E0D7EE', pdf:'#E2DBED', border:'#D5CBE5', text:'#2A2042', muted:'#685E80', accent:'#6A44C4', accentHover:'#5433A3', accentSoft:'rgba(106,68,196,0.12)', activeLine:'rgba(106,68,196,0.08)', tokCmd:'#3A65C2', tokEnv:'#6A44C4', tokMath:'#AD4573', tokStr:'#227D5A', tokCom:'#81779B' },
    'eink':             { name: '墨水屏 E-Ink',  mode: 'light', swatches: ['#F6F6F2','#262624','#74736D'], bg:'#F6F6F2', side:'#EEEEEA', bar:'#E8E8E2', rail:'#E0E0DA', pdf:'#E3E3DC', border:'#D1D1C8', text:'#222220', muted:'#63635D', accent:'#2C2C29', accentHover:'#141412', accentSoft:'rgba(34,34,32,0.10)', activeLine:'rgba(34,34,32,0.06)', tokCmd:'#2E4D6E', tokEnv:'#783C20', tokMath:'#4B3D6B', tokStr:'#235C3F', tokCom:'#75756E' },

    // --- Dark Eye-Care (10, top 3 are anti-halation ergonomic benchmarks; all lifted to safe dark luminance) ---
    'everforest-dark':  { name: 'Everforest 深林', mode: 'dark', swatches: ['#2D353B','#A7C080','#D3C6AA'], bg:'#2D353B', side:'#272E33', bar:'#232A2E', rail:'#1E2428', pdf:'#232A2E', border:'#414B50', text:'#D3C6AA', muted:'#9DA9A0', accent:'#83A868', accentHover:'#709457', accentSoft:'rgba(167,192,128,0.16)', activeLine:'rgba(211,198,170,0.07)', tokCmd:'#7FBBB3', tokEnv:'#DBBC7F', tokMath:'#D699B6', tokStr:'#A7C080', tokCom:'#859289' },
    'gruvbox-dark':     { name: 'Gruvbox 暖炭',  mode: 'dark', swatches: ['#282828','#B8BB26','#EBDBB2'], bg:'#282828', side:'#222222', bar:'#1E1E1E', rail:'#1A1A1A', pdf:'#1E1E1E', border:'#3C3836', text:'#EBDBB2', muted:'#A89984', accent:'#98971A', accentHover:'#7F7E15', accentSoft:'rgba(184,187,38,0.16)', activeLine:'rgba(235,219,178,0.07)', tokCmd:'#83A598', tokEnv:'#FABD2F', tokMath:'#D3869B', tokStr:'#B8BB26', tokCom:'#928374' },
    'flexoki-dark':     { name: 'Flexoki 暗墨',  mode: 'dark', swatches: ['#1C1B1A','#3AA99F','#CECDC3'], bg:'#1C1B1A', side:'#171615', bar:'#141312', rail:'#100F0F', pdf:'#141312', border:'#343331', text:'#CECDC3', muted:'#878580', accent:'#3AA99F', accentHover:'#2D8E85', accentSoft:'rgba(58,169,159,0.16)', activeLine:'rgba(206,205,195,0.06)', tokCmd:'#4385BE', tokEnv:'#DA702C', tokMath:'#8B7EC8', tokStr:'#879A39', tokCom:'#7C7A74' },
    'catppuccin':       { name: 'Catppuccin',    mode: 'dark', swatches: ['#1E1E2E','#CBA6F7','#A6E3A1'], bg:'#1E1E2E', side:'#191927', bar:'#161622', rail:'#13131E', pdf:'#161622', border:'#333447', text:'#D9E0EE', muted:'#9DA4BD', accent:'#B48EFE', accentHover:'#9F76F0', accentSoft:'rgba(180,142,254,0.17)', activeLine:'rgba(217,224,238,0.06)', tokCmd:'#89B4FA', tokEnv:'#EED49F', tokMath:'#E5B4D8', tokStr:'#A6D89E', tokCom:'#7F849C' },
    'tokyo':            { name: 'Tokyo Night',   mode: 'dark', swatches: ['#1D202F','#7AA2F7','#BB9AF7'], bg:'#1D202F', side:'#181B28', bar:'#151824', rail:'#12141F', pdf:'#151824', border:'#2E344D', text:'#D5DCF0', muted:'#8F99BC', accent:'#6E93E0', accentHover:'#5A7FC9', accentSoft:'rgba(122,162,247,0.17)', activeLine:'rgba(213,220,240,0.06)', tokCmd:'#7DC3E8', tokEnv:'#D8AE70', tokMath:'#B596EB', tokStr:'#9BC472', tokCom:'#6E799C' },
    'nord':             { name: 'Nord 冰蓝',     mode: 'dark', swatches: ['#2E3440','#88C0D0','#A3BE8C'], bg:'#2E3440', side:'#272C36', bar:'#242933', rail:'#1F242D', pdf:'#242933', border:'#404859', text:'#E2E7F0', muted:'#A3AEC2', accent:'#6792B5', accentHover:'#557E9E', accentSoft:'rgba(136,192,208,0.17)', activeLine:'rgba(226,231,240,0.07)', tokCmd:'#88C0D0', tokEnv:'#E2C78E', tokMath:'#B48EAD', tokStr:'#A3BE8C', tokCom:'#7E8B9E' },
    'obsidian':         { name: '黑曜流金',      mode: 'dark', swatches: ['#1E1C19','#D4A94E','#79C9A5'], bg:'#1E1C19', side:'#191714', bar:'#151311', rail:'#12100E', pdf:'#151311', border:'#35302A', text:'#E5DEC9', muted:'#9E9587', accent:'#BD923E', accentHover:'#A37C31', accentSoft:'rgba(212,169,78,0.16)', activeLine:'rgba(229,222,201,0.07)', tokCmd:'#8DB6E0', tokEnv:'#D4A94E', tokMath:'#D98888', tokStr:'#7AC4A2', tokCom:'#847C6E' },
    'aurora':           { name: '极光深海',      mode: 'dark', swatches: ['#1A2430','#4CC9A0','#6CBCE0'], bg:'#1A2430', side:'#151E29', bar:'#121A24', rail:'#0F161F', pdf:'#121A24', border:'#2C3D50', text:'#DCE7EC', muted:'#8AA3B2', accent:'#2FA883', accentHover:'#248C6C', accentSoft:'rgba(76,201,160,0.16)', activeLine:'rgba(220,231,236,0.07)', tokCmd:'#6CBCE0', tokEnv:'#DFB86B', tokMath:'#DF8C9B', tokStr:'#5EC4A0', tokCom:'#6F8897' },
    'blueprint':        { name: '工程蓝图',      mode: 'dark', swatches: ['#1A2B45','#72C8E8','#DFC268'], bg:'#1A2B45', side:'#15243B', bar:'#111E33', rail:'#0E192B', pdf:'#111E33', border:'#2C456B', text:'#DEE8F5', muted:'#8FA9CC', accent:'#3B8EC2', accentHover:'#2E77A6', accentSoft:'rgba(114,200,232,0.16)', activeLine:'rgba(222,232,245,0.07)', tokCmd:'#72C8E8', tokEnv:'#DFC268', tokMath:'#DF91A0', tokStr:'#7CC9A6', tokCom:'#7894BA' },
    'matrix':           { name: '森雾护眼',      mode: 'dark', swatches: ['#1B241E','#6CCB8A','#5CBFB0'], bg:'#1B241E', side:'#161E19', bar:'#131A15', rail:'#101612', pdf:'#131A15', border:'#2E3E33', text:'#D5E3D8', muted:'#849E8B', accent:'#3E9E62', accentHover:'#328250', accentSoft:'rgba(108,203,138,0.16)', activeLine:'rgba(213,227,216,0.07)', tokCmd:'#5CBFB0', tokEnv:'#CEB865', tokMath:'#82C99A', tokStr:'#92CF9E', tokCom:'#6D8775' }
  };

  const darkMedia = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');

  function getState() {
    const autoDayNight = localStorage.getItem(KEYS.autoDayNight) === 'true';
    const autoPdf = localStorage.getItem(KEYS.autoPdf) !== 'false'; // default ON
    let skin = localStorage.getItem(KEYS.skin) || 'parchment-ivory';
    if (autoDayNight && darkMedia) {
      skin = darkMedia.matches
        ? (localStorage.getItem(KEYS.lastDark) || 'everforest-dark')
        : (localStorage.getItem(KEYS.lastLight) || 'parchment-ivory');
    }
    let pdf = localStorage.getItem(KEYS.pdf) || 'warm';
    const theme = THEMES[skin];
    if (autoPdf && theme) {
      pdf = theme.mode === 'dark' ? 'dark' : 'warm';
    }
    return {
      skin,
      pdf,
      compact: localStorage.getItem(KEYS.compact) === 'true',
      autoPdf,
      autoDayNight,
      veClean: localStorage.getItem(KEYS.veClean) !== 'false'
    };
  }
  function syncBodyTheme(mode) {
    if (!document.body || !mode) return;
    if (document.body.getAttribute('data-theme') !== mode) document.body.setAttribute('data-theme', mode);
    if (mode === 'light') document.body.classList.remove('ds-theme-dark');
  }
  function pickOnAccent(hex) {
    const h = (hex || '').replace('#', '');
    if (h.length !== 6) return '#ffffff';
    const [r, g, b] = [0, 2, 4].map(i => {
      const v = parseInt(h.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return L > 0.23 ? '#181816' : '#ffffff';
  }
  function applyState(st) {
    const root = document.documentElement;
    // Clean up any previous font override attributes
    root.removeAttribute('data-xin-font');
    root.removeAttribute('data-xin-fontsize');
    const theme = THEMES[st.skin];
    if (theme) {
      root.setAttribute('data-xin-skin', st.skin);
      root.setAttribute('data-xin-mode', theme.mode);
      const map = {
        '--xs-bg': theme.bg, '--xs-side': theme.side, '--xs-bar': theme.bar, '--xs-rail': theme.rail,
        '--xs-pdf': theme.pdf, '--xs-border': theme.border, '--xs-text': theme.text, '--xs-muted': theme.muted,
        '--xs-on-accent': pickOnAccent(theme.accent),
        '--xs-accent': theme.accent, '--xs-accent-hover': theme.accentHover, '--xs-accent-soft': theme.accentSoft,
        '--xs-active-line': theme.activeLine, '--xs-tok-cmd': theme.tokCmd, '--xs-tok-env': theme.tokEnv,
        '--xs-tok-math': theme.tokMath, '--xs-tok-str': theme.tokStr, '--xs-tok-com': theme.tokCom
      };
      Object.entries(map).forEach(([k, v]) => root.style.setProperty(k, v));
      syncBodyTheme(theme.mode);
    } else {
      root.removeAttribute('data-xin-skin');
      root.removeAttribute('data-xin-mode');
      ['--xs-bg','--xs-side','--xs-bar','--xs-rail','--xs-pdf','--xs-border','--xs-text','--xs-muted',
       '--xs-on-accent','--xs-accent','--xs-accent-hover','--xs-accent-soft','--xs-active-line','--xs-tok-cmd',
       '--xs-tok-env','--xs-tok-math','--xs-tok-str','--xs-tok-com'].forEach(k => root.style.removeProperty(k));
    }
    if (st.pdf && st.pdf !== 'paper') root.setAttribute('data-xin-pdf', st.pdf); else root.removeAttribute('data-xin-pdf');
    if (st.compact) root.setAttribute('data-xin-compact', 'true'); else root.removeAttribute('data-xin-compact');
    if (st.veClean) root.setAttribute('data-xin-ve-clean', 'true'); else root.removeAttribute('data-xin-ve-clean');
  }
  applyState(getState());

  function renderSkinButtons(mode) {
    return Object.entries(THEMES).filter(([, t]) => t.mode === mode).map(([id, t]) => {
      const dots = t.swatches.map(c => `<span class="xs-dot" style="background:${c}"></span>`).join('');
      return `<button class="xs-btn" data-skin="${id}"><span>${t.name}</span><span class="xs-swatches">${dots}</span></button>`;
    }).join('');
  }

  function mountUI() {
    if (document.getElementById('xin-skin-fab') || !document.querySelector('meta[name="ol-ExposedSettings"]')) return;
    const initTheme = THEMES[getState().skin];
    if (initTheme) syncBodyTheme(initTheme.mode);
    const obs = new MutationObserver(() => { const t = THEMES[getState().skin]; if (t) syncBodyTheme(t.mode); });
    obs.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });

    const fab = document.createElement('button');
    fab.id = 'xin-skin-fab'; fab.type = 'button'; fab.title = '切换 Overleaf 皮肤 (18套主题)';
    fab.innerHTML = '<svg style="width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0;" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><path d="M8 2v12M8 8h6"/></svg><span>皮肤</span>';

    const panel = document.createElement('div');
    panel.id = 'xin-skin-panel';
    panel.innerHTML = `
      <div class="xs-title">
        <span>护眼皮肤（22 套）</span>
        <div style="display:flex;gap:8px;align-items:center;">
          <button id="xs-default" class="xs-chip" data-skin="default" type="button">恢复原版</button>
          <button id="xs-close" type="button" style="border:none;background:none;cursor:pointer;font-size:14px;color:var(--xs-muted);">✕</button>
        </div>
      </div>
      <div class="xs-label">浅色护眼（12 · 前4套为工效学标杆）</div>
      <div class="xs-grid">${renderSkinButtons('light')}</div>
      <div class="xs-label">深色护眼（10 · 前3套为防光晕标杆）</div>
      <div class="xs-grid">${renderSkinButtons('dark')}</div>
      <div class="xs-label">PDF 预览护眼滤镜</div>
      <div class="xs-row">
        <button class="xs-chip" data-pdf="paper">纯白</button>
        <button class="xs-chip" data-pdf="warm">微暖</button>
        <button class="xs-chip" data-pdf="sepia">护眼黄</button>
        <button class="xs-chip" data-pdf="dark">暗夜反色</button>
      </div>
      <div class="xs-switch">
        <span>皮肤自动联动 PDF 滤镜</span>
        <input id="xs-autopdf" type="checkbox" style="cursor:pointer;" />
      </div>
      <div class="xs-switch" style="margin-top:6px;padding-top:6px;">
        <span>跟随系统日夜自动切换</span>
        <input id="xs-autodn" type="checkbox" style="cursor:pointer;" />
      </div>
      <div class="xs-switch" style="margin-top:6px;padding-top:6px;">
        <span>紧凑顶栏模式</span>
        <input id="xs-compact" type="checkbox" style="cursor:pointer;" />
      </div>
      <div class="xs-switch" style="margin-top:6px;padding-top:6px;">
        <span>可视化纯净轻卡片</span>
        <input id="xs-veclean" type="checkbox" style="cursor:pointer;" />
      </div>`;

        function dockButton(btn, panelEl) {
      const tryDock = () => {
        const bar = document.querySelector('.ide-redesign-toolbar');
        if (!bar) return false;
        let box = bar.querySelector('.xin-topbar-tools');
        if (!box) {
          box = document.createElement('div');
          box.className = 'xin-topbar-tools';
          const rightGroup = bar.lastElementChild;
          if (rightGroup && rightGroup !== bar.firstElementChild) {
            rightGroup.insertBefore(box, rightGroup.firstChild);
          } else {
            bar.appendChild(box);
          }
        }
        box.appendChild(btn);
        panelEl.classList.add('docked-top');
        return true;
      };
      if (!tryDock()) {
        document.body.appendChild(btn);
        const t = setInterval(() => { if (tryDock()) clearInterval(t); }, 400);
        setTimeout(() => clearInterval(t), 12000);
      }
    }
    dockButton(fab, panel); document.body.appendChild(panel);
    function syncActive() {
      const st = getState();
      panel.querySelectorAll('[data-skin]').forEach(b => b.classList.toggle('active', b.dataset.skin === st.skin));
      panel.querySelectorAll('[data-pdf]').forEach(b => b.classList.toggle('active', b.dataset.pdf === st.pdf));
      panel.querySelector('#xs-compact').checked = st.compact;
      panel.querySelector('#xs-autopdf').checked = st.autoPdf;
      panel.querySelector('#xs-autodn').checked = st.autoDayNight;
      const veEl = panel.querySelector('#xs-veclean');
      if (veEl) veEl.checked = st.veClean;
    }
    fab.addEventListener('click', (e) => { e.stopPropagation(); panel.classList.toggle('open'); syncActive(); });
    panel.querySelector('#xs-close').addEventListener('click', () => panel.classList.remove('open'));
    panel.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', (e) => { if (!panel.contains(e.target) && !fab.contains(e.target)) panel.classList.remove('open'); });
    panel.querySelectorAll('[data-skin]').forEach(b => b.addEventListener('click', () => {
      const prev = localStorage.getItem(KEYS.skin), next = b.dataset.skin;
      localStorage.setItem(KEYS.skin, next);
      const t = THEMES[next];
      if (t) {
        if (t.mode === 'light') localStorage.setItem(KEYS.lastLight, next);
        else localStorage.setItem(KEYS.lastDark, next);
      }
      if (next === 'default' && prev && prev !== 'default') { location.reload(); return; }
      applyState(getState()); syncActive();
    }));
    panel.querySelectorAll('[data-pdf]').forEach(b => b.addEventListener('click', () => {
      localStorage.setItem(KEYS.autoPdf, 'false');
      localStorage.setItem(KEYS.pdf, b.dataset.pdf);
      applyState(getState()); syncActive();
    }));
    panel.querySelector('#xs-autopdf').addEventListener('change', (e) => {
      localStorage.setItem(KEYS.autoPdf, e.target.checked ? 'true' : 'false');
      applyState(getState()); syncActive();
    });
    panel.querySelector('#xs-autodn').addEventListener('change', (e) => {
      localStorage.setItem(KEYS.autoDayNight, e.target.checked ? 'true' : 'false');
      applyState(getState()); syncActive();
    });
    panel.querySelector('#xs-compact').addEventListener('change', (e) => { localStorage.setItem(KEYS.compact, e.target.checked ? 'true' : 'false'); applyState(getState()); });
    const veCleanInput = panel.querySelector('#xs-veclean');
    if (veCleanInput) {
      veCleanInput.addEventListener('change', (e) => {
        localStorage.setItem(KEYS.veClean, e.target.checked ? 'true' : 'false');
        applyState(getState());
        window.dispatchEvent(new Event('xin-ve-refresh'));
      });
    }
    if (darkMedia && darkMedia.addEventListener) {
      darkMedia.addEventListener('change', () => {
        if (localStorage.getItem(KEYS.autoDayNight) === 'true') {
          applyState(getState()); syncActive();
        }
      });
    }
    syncActive();
    mountZenFullscreen();
    mountFigureLightbox();
    mountAdminI18n();
    mountVisualEditorEnhancer();
  }

  function mountVisualEditorEnhancer() {
    if (window.__xinVeMounted || !/^\/project\/[a-f0-9]{24}/i.test(location.pathname)) return;
    window.__xinVeMounted = true;

    const LAYOUT_MACRO_RE = /^\\(FloatBarrier|clearpage|cleardoublepage|newpage|pagebreak|nopagebreak|noindent|smallskip|medskip|bigskip|vfill|hfill|vspace\*?\{[^}]*\}|hspace\*?\{[^}]*\}|setlength\{[^}]*\}\{[^}]*\}|addtolength\{[^}]*\}\{[^}]*\}|allowdisplaybreaks(\[[^\]]*\])?|phantomsection|thispagestyle\{[^}]*\}|pagestyle\{[^}]*\})\s*$/;
    const VE_CLASSES = [
      'xin-ve-comment', 'xin-ve-macro',
      'xin-ve-thm-start', 'xin-ve-thm-body', 'xin-ve-thm-end',
      'xin-ve-proof-start', 'xin-ve-proof-body', 'xin-ve-proof-end'
    ];

    function setLineClass(line, target) {
      for (let i = 0; i < VE_CLASSES.length; i++) {
        const cls = VE_CLASSES[i];
        const want = cls === target;
        if (line.classList.contains(cls) !== want) line.classList.toggle(cls, want);
      }
    }

    let rafId = 0;
    function scheduleScan() {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        scan();
      });
    }

    function scan() {
      const enabled = document.documentElement.getAttribute('data-xin-ve-clean') === 'true';
      const content = document.querySelector('.cm-editor.ol-cm-parsed .cm-content');
      if (!content) return;
      const lines = content.children;
      if (!enabled) {
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].classList && lines[i].classList.contains('cm-line')) setLineClass(lines[i], null);
        }
        return;
      }

      const stack = [];
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.classList || !line.classList.contains('cm-line')) continue;

        const beginEl = line.querySelector('.ol-cm-begin');
        const endEl = line.querySelector('.ol-cm-end');

        if (beginEl) {
          if (beginEl.classList.contains('ol-cm-begin-proof')) {
            stack.push('proof');
            setLineClass(line, 'xin-ve-proof-start');
          } else if (
            beginEl.classList.contains('ol-cm-begin-theorem') ||
            beginEl.classList.contains('ol-cm-begin-abstract')
          ) {
            stack.push('thm');
            setLineClass(line, 'xin-ve-thm-start');
          } else {
            stack.push('other');
            setLineClass(line, null);
          }
          continue;
        }

        if (endEl) {
          const popped = stack.pop();
          if (popped === 'proof') setLineClass(line, 'xin-ve-proof-end');
          else if (popped === 'thm') setLineClass(line, 'xin-ve-thm-end');
          else setLineClass(line, null);
          continue;
        }

        const top = stack[stack.length - 1];
        if (top === 'proof') {
          setLineClass(line, 'xin-ve-proof-body');
          continue;
        }
        if (top === 'thm' || /\bol-cm-environment-theorem-/.test(line.className)) {
          setLineClass(line, 'xin-ve-thm-body');
          continue;
        }

        // Outside theorem/proof: detect comment-only lines and standalone layout macros
        const txt = (line.textContent || '').trim();
        if (txt && txt.charCodeAt(0) === 37 /* % */ && !line.querySelector('.ol-cm-math, .ol-cm-graphics')) {
          setLineClass(line, 'xin-ve-comment');
        } else if (txt && txt.charCodeAt(0) === 92 /* \ */ && LAYOUT_MACRO_RE.test(txt)) {
          setLineClass(line, 'xin-ve-macro');
        } else {
          setLineClass(line, null);
        }
      }
    }

    let observedContent = null;
    const contentObserver = new MutationObserver(scheduleScan);
    function ensureObserved() {
      const content = document.querySelector('.cm-editor.ol-cm-parsed .cm-content');
      if (content && content !== observedContent) {
        contentObserver.disconnect();
        observedContent = content;
        contentObserver.observe(content, { childList: true });
        scheduleScan();
      } else if (!content && observedContent) {
        contentObserver.disconnect();
        observedContent = null;
      }
    }

    const rootObserver = new MutationObserver(ensureObserved);
    rootObserver.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('xin-ve-refresh', scheduleScan);
    document.addEventListener('keyup', scheduleScan, true);
    document.addEventListener('mouseup', scheduleScan, true);
    ensureObserved();
    setTimeout(scheduleScan, 600);
  }

  function mountAdminI18n() {
    const isZh = () => {
      const m = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
      const lang = ((m && m.getAttribute('content')) || document.documentElement.lang || '').toLowerCase();
      if (lang.startsWith('zh')) return true;
      if (lang && !lang.startsWith('zh')) return false;
      // Fallback: check if navbar is already rendered in Chinese (e.g. "项目" / "账户")
      const navText = document.querySelector('.navbar-main')?.textContent || '';
      return navText.includes('项目') || navText.includes('账户');
    };
    if (!isZh()) return;

    const DICT = {
      'Manage Site': '站点管理',
      'Manage Users': '用户管理',
      'Project/Object Lookup': '项目与对象查询',
      'Admin Panel': '站点管理后台',
      'System Messages': '系统公告',
      'Open Sockets': '活跃连接',
      'Open/Close Editor': '编辑器开关',
      'Message': '公告内容',
      'Post Message': '发布公告',
      'Clear all messages': '清空所有公告',
      'Close Editor': '关闭编辑器',
      'Will stop anyone opening the editor. Will NOT disconnect already connected users.': '禁止新用户打开编辑器（不会断开当前已在线用户的连接）。',
      'Disconnect all users': '断开所有用户连接',
      'Will force disconnect all users with the editor open. Make sure to close the editor first to avoid them reconnecting.': '强制断开所有正在使用编辑器的用户。建议先「关闭编辑器」，避免断开后自动重连。',
      'Reopen Editor': '重新开放编辑器',
      'Will reopen the editor after closing.': '在关闭维护后重新恢复编辑器访问。',
    };

    function translateRoot(root) {
      if (!root) return;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        const p = n.parentElement;
        if (!p || p.closest('script, style, input, textarea, code, pre')) continue;
        const t = (n.nodeValue || '').trim();
        if (t && Object.prototype.hasOwnProperty.call(DICT, t)) {
          n.nodeValue = n.nodeValue.replace(t, DICT[t]);
        }
      }
    }

    const run = () => {
      translateRoot(document.querySelector('.navbar-main'));
      if (/^\/admin\/?$/.test(location.pathname)) {
        translateRoot(document.getElementById('main-content'));
        if (document.title && document.title.includes('Admin Panel')) {
          document.title = document.title.replace('Admin Panel', '站点管理后台');
        }
      }
    };
    run();
    const mo = new MutationObserver(run);
    mo.observe(document.body, { childList: true, subtree: true });
  }

  function mountFigureLightbox() {
    if (document.getElementById('xin-fig-lightbox') || !/^\/project\/[a-f0-9]{24}/i.test(location.pathname)) return;
    const isZh = () => {
      const m = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
      return ((m && m.getAttribute('content')) || document.documentElement.lang || '').toLowerCase().startsWith('zh');
    };
    const zh = isZh();

    // 1. Fullscreen interactive Lightbox (wheel zoom + drag pan + double-click toggle + Esc)
    const lb = document.createElement('div');
    lb.id = 'xin-fig-lightbox';
    lb.innerHTML = `
      <div class="xfl-bar">
        <span class="xfl-title" id="xfl-title"></span>
        <div class="xfl-actions">
          <button type="button" class="xfl-btn" id="xfl-out">−</button>
          <button type="button" class="xfl-btn" id="xfl-pct">100%</button>
          <button type="button" class="xfl-btn" id="xfl-in">+</button>
          <button type="button" class="xfl-btn" id="xfl-fit">${zh ? '适应屏幕' : 'Fit'}</button>
          <button type="button" class="xfl-btn" id="xfl-close">${zh ? '关闭 (Esc)' : 'Close (Esc)'}</button>
        </div>
      </div>
      <div class="xfl-stage" id="xfl-stage">
        <img class="xfl-img" id="xfl-img" alt="" />
      </div>
      <div class="xfl-hint">${zh ? '滚轮缩放 · 拖动平移 · 双击切换 100%/200% · Esc 关闭' : 'Scroll to zoom · Drag to pan · Double-click to toggle · Esc to close'}</div>
    `;
    document.body.appendChild(lb);

    const stage = lb.querySelector('#xfl-stage');
    const lbImg = lb.querySelector('#xfl-img');
    const titleEl = lb.querySelector('#xfl-title');
    const pctEl = lb.querySelector('#xfl-pct');

    let lbScale = 1, lbX = 0, lbY = 0;
    let baseW = 0, baseH = 0;
    let dragging = false, dragSX = 0, dragSY = 0, origX = 0, origY = 0;

    function renderLb() {
      lbImg.style.transform = `translate(${lbX}px, ${lbY}px) scale(${lbScale})`;
      pctEl.textContent = Math.round(lbScale * 100) + '%';
    }
    function fitLb() {
      if (!baseW || !baseH) { lbScale = 1; lbX = 0; lbY = 0; renderLb(); return; }
      const rect = stage.getBoundingClientRect();
      const pad = 48;
      const sx = (rect.width - pad) / baseW;
      const sy = (rect.height - pad) / baseH;
      lbScale = Math.max(0.25, Math.min(3.5, Math.min(sx, sy)));
      lbX = 0; lbY = 0;
      renderLb();
    }
    function openLightbox(src, title) {
      titleEl.textContent = title || (zh ? '图片预览' : 'Figure Preview');
      baseW = 0;
      baseH = 0;
      lb.classList.add('open');
      lbImg.onload = () => {
        baseW = lbImg.naturalWidth || 800;
        baseH = lbImg.naturalHeight || 600;
        fitLb();
      };
      lbImg.src = src;
      if (lbImg.complete && lbImg.naturalWidth > 0) {
        baseW = lbImg.naturalWidth;
        baseH = lbImg.naturalHeight;
        fitLb();
      }
    }
    function closeLightbox() {
      lb.classList.remove('open');
      lbImg.src = '';
    }

    lb.querySelector('#xfl-in').onclick = () => { lbScale = Math.min(6, lbScale * 1.25); renderLb(); };
    lb.querySelector('#xfl-out').onclick = () => { lbScale = Math.max(0.2, lbScale / 1.25); renderLb(); };
    lb.querySelector('#xfl-pct').onclick = () => { lbScale = 1; lbX = 0; lbY = 0; renderLb(); };
    lb.querySelector('#xfl-fit').onclick = fitLb;
    lb.querySelector('#xfl-close').onclick = closeLightbox;

    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      lbScale = Math.max(0.2, Math.min(6, lbScale * factor));
      renderLb();
    }, { passive: false });
    stage.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      dragging = true;
      dragSX = e.clientX; dragSY = e.clientY;
      origX = lbX; origY = lbY;
      stage.classList.add('grabbing');
    });
    document.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      lbX = origX + (e.clientX - dragSX);
      lbY = origY + (e.clientY - dragSY);
      renderLb();
    });
    document.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      stage.classList.remove('grabbing');
    });
    stage.addEventListener('dblclick', () => {
      lbScale = lbScale > 1.6 ? 1 : 2;
      lbX = 0; lbY = 0;
      renderLb();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && lb.classList.contains('open')) {
        e.stopPropagation();
        closeLightbox();
      }
    }, true);

    // 2. Inline Zoom Toolbar + Click-to-Lightbox on .file-view-pdf & .file-view img
    let inlineScale = 1;
    function getActiveFigureTitle() {
      const tab = document.querySelector('.editor-file-tab.tab-selected');
      if (tab) {
        const clone = tab.cloneNode(true);
        clone.querySelectorAll('.material-symbols, .material-icons, svg, button').forEach(n => n.remove());
        const name = (clone.textContent || '').trim();
        if (name) return name;
      }
      return zh ? '图表预览' : 'Figure';
    }

    function applyInlineScale(viewRoot, scale) {
      inlineScale = Math.max(0.4, Math.min(4, scale));
      const pctBtn = viewRoot.querySelector('#xin-fig-toolbar .xft-pct');
      if (pctBtn) pctBtn.textContent = Math.round(inlineScale * 100) + '%';

      viewRoot.querySelectorAll('.file-view-pdf canvas.pdf-page').forEach(cv => {
        if (!cv.dataset.xinBaseW) {
          const w = parseFloat(cv.style.width) || cv.getBoundingClientRect().width || cv.width;
          const h = parseFloat(cv.style.height) || cv.getBoundingClientRect().height || cv.height;
          if (w > 10 && h > 10) {
            cv.dataset.xinBaseW = String(w);
            cv.dataset.xinBaseH = String(h);
          }
        }
        const bw = parseFloat(cv.dataset.xinBaseW);
        const bh = parseFloat(cv.dataset.xinBaseH);
        if (bw && bh) {
          cv.style.width = Math.round(bw * inlineScale) + 'px';
          cv.style.height = Math.round(bh * inlineScale) + 'px';
        }
      });

      viewRoot.querySelectorAll('img').forEach(im => {
        if (!im.dataset.xinBaseW && im.naturalWidth) {
          im.dataset.xinBaseW = String(im.naturalWidth);
        }
        const bw = parseFloat(im.dataset.xinBaseW);
        if (bw) {
          im.style.width = Math.round(bw * inlineScale) + 'px';
          im.style.maxWidth = 'none';
          im.style.height = 'auto';
        }
      });
    }

    function openTargetInLightbox(target) {
      if (target.tagName === 'CANVAS') {
        try {
          const url = target.toDataURL('image/png');
          openLightbox(url, getActiveFigureTitle());
        } catch (_) {}
      } else if (target.tagName === 'IMG' && target.src) {
        openLightbox(target.src, target.alt || getActiveFigureTitle());
      }
    }

    function enhanceFileView() {
      const pdfBox = document.querySelector('.file-view-pdf');
      const imgEl = document.querySelector('.file-view img, .ide-redesign-editor-content img[src*="/blob/"]');
      const media = (pdfBox && pdfBox.querySelector('canvas.pdf-page')) || imgEl;
      if (!media) return;
      const viewRoot = media.closest('.file-view') || media.closest('.ide-redesign-editor-content') || media.parentElement;
      if (!viewRoot) return;

      // Bind click-to-lightbox on every canvas/img inside viewRoot
      viewRoot.querySelectorAll('.file-view-pdf canvas.pdf-page, img').forEach(el => {
        if (el.dataset.xinLbBound) return;
        el.dataset.xinLbBound = '1';
        el.title = zh ? '点击全屏放大预览（支持滚轮缩放与拖动）' : 'Click to open fullscreen zoom preview';
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          openTargetInLightbox(el);
        });
      });

      if (viewRoot.querySelector('#xin-fig-toolbar')) return;
      inlineScale = 1;
      const tb = document.createElement('div');
      tb.id = 'xin-fig-toolbar';
      tb.innerHTML = `
        <button type="button" data-act="out" title="${zh ? '缩小' : 'Zoom out'}">−</button>
        <button type="button" class="xft-pct" data-act="reset" title="${zh ? '重置 100%' : 'Reset 100%'}">100%</button>
        <button type="button" data-act="in" title="${zh ? '放大' : 'Zoom in'}">+</button>
        <span class="xft-sep"></span>
        <button type="button" data-act="fit">${zh ? '适应宽度' : 'Fit width'}</button>
        <button type="button" data-act="lb">${zh ? '全屏放大' : 'Lightbox'}</button>
      `;
      tb.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const act = btn.dataset.act;
        if (act === 'in') applyInlineScale(viewRoot, inlineScale * 1.25);
        else if (act === 'out') applyInlineScale(viewRoot, inlineScale / 1.25);
        else if (act === 'reset') applyInlineScale(viewRoot, 1);
        else if (act === 'fit') {
          const target = viewRoot.querySelector('.file-view-pdf canvas.pdf-page, img');
          if (!target) return;
          const bw = parseFloat(target.dataset.xinBaseW) || parseFloat(target.style.width) || target.getBoundingClientRect().width;
          const avail = viewRoot.getBoundingClientRect().width - 48;
          if (bw > 10 && avail > 100) applyInlineScale(viewRoot, avail / bw);
        } else if (act === 'lb') {
          const target = viewRoot.querySelector('.file-view-pdf canvas.pdf-page, img');
          if (target) openTargetInLightbox(target);
        }
      });

      // Place right next to the native "下载" button if present
      const dlBtn = viewRoot.querySelector('a[download], button[aria-label*="下载"], a[href*="/file/"], a[href*="/blob/"]');
      if (dlBtn && dlBtn.parentElement) {
        dlBtn.insertAdjacentElement('afterend', tb);
      } else {
        viewRoot.insertBefore(tb, viewRoot.firstChild);
      }
    }

    enhanceFileView();
    const mo = new MutationObserver(() => enhanceFileView());
    mo.observe(document.body, { childList: true, subtree: true });
  }

  function mountZenFullscreen() {
    if (document.getElementById('xin-zen-bar') || !/^\/project\/[a-f0-9]{24}/i.test(location.pathname)) return;
    const isZh = () => {
      const m = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
      return ((m && m.getAttribute('content')) || document.documentElement.lang || '').toLowerCase().startsWith('zh');
    };
    const zh = isZh();

    const bar = document.createElement('div');
    bar.id = 'xin-zen-bar';
    bar.innerHTML = `
      <button type="button" data-zen-mode="1" class="active">${zh ? '纯写作' : 'Focus'}</button>
      <button type="button" data-zen-mode="split">${zh ? '双栏 PDF' : 'Split PDF'}</button>
      <span class="xz-sep"></span>
      <button type="button" id="xin-zen-native">${zh ? '浏览器全屏' : 'Fullscreen'}</button>
      <span class="xz-sep"></span>
      <button type="button" id="xin-zen-exit">${zh ? '退出全屏 (Esc)' : 'Exit (Esc)'}</button>
    `;
    document.body.appendChild(bar);

    function setZen(mode) {
      if (!mode) {
        document.documentElement.removeAttribute('data-xin-zen');
        document.documentElement.classList.remove('xin-zen-typing');
        if (document.fullscreenElement) {
          try { document.exitFullscreen(); } catch (_) {}
        }
      } else {
        document.documentElement.setAttribute('data-xin-zen', mode);
        bar.querySelectorAll('[data-zen-mode]').forEach(b => b.classList.toggle('active', b.dataset.zenMode === mode));
      }
      setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
    }

    bar.querySelectorAll('[data-zen-mode]').forEach(b => {
      b.addEventListener('click', () => setZen(b.dataset.zenMode));
    });
    bar.querySelector('#xin-zen-native').addEventListener('click', () => {
      if (!document.fullscreenElement) {
        try { document.documentElement.requestFullscreen(); } catch (_) {}
      } else {
        try { document.exitFullscreen(); } catch (_) {}
      }
    });
    bar.querySelector('#xin-zen-exit').addEventListener('click', () => setZen(null));

    // Auto-fade floating bar while typing
    let typingTimer = null;
    document.addEventListener('keydown', (e) => {
      if (e.altKey && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        setZen(document.documentElement.hasAttribute('data-xin-zen') ? null : '1');
        return;
      }
      if (e.key === 'Escape' && document.documentElement.hasAttribute('data-xin-zen') && !document.querySelector('.modal.show')) {
        setZen(null);
        return;
      }
      if (document.documentElement.hasAttribute('data-xin-zen') && !e.altKey && !e.ctrlKey && !e.metaKey) {
        document.documentElement.classList.add('xin-zen-typing');
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => document.documentElement.classList.remove('xin-zen-typing'), 1800);
      }
    });

    // Inject crisp monochrome fullscreen icon button right next to the search button in .ol-cm-toolbar
    const FULLSCREEN_SVG = '<svg viewBox="0 0 16 16"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/></svg>';
    function injectZenBtn() {
      const toolbar = document.querySelector('.ol-cm-toolbar');
      if (!toolbar || toolbar.querySelector('#xin-zen-btn')) return;
      const searchBtn = toolbar.querySelector('button[aria-label*="搜索"], button[aria-label*="查找"], button[aria-label*="Search" i], button[aria-label*="Find" i]');
      const host = (searchBtn && searchBtn.parentElement) || toolbar.lastElementChild || toolbar;
      const btn = document.createElement('button');
      btn.id = 'xin-zen-btn';
      btn.type = 'button';
      btn.title = zh ? '专注全屏 (Alt+Z)' : 'Zen Fullscreen (Alt+Z)';
      btn.setAttribute('aria-label', btn.title);
      btn.innerHTML = FULLSCREEN_SVG;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setZen('1');
      });
      if (searchBtn && searchBtn.parentElement === host) {
        searchBtn.insertAdjacentElement('afterend', btn);
      } else {
        host.appendChild(btn);
      }
    }
    injectZenBtn();
    const mo = new MutationObserver(() => injectZenBtn());
    mo.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountUI); else mountUI();
})();