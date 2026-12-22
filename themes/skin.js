(function () {
  const KEYS = { skin: 'xin_ol_skin', pdf: 'xin_ol_pdf', compact: 'xin_ol_compact' };

  const THEMES = {
    'parchment-ivory': { name: '羊皮纸·微暖', mode: 'light', swatches: ['#fbfaf6','#2d6a4f','#9a5b25'], bg:'#fbfaf6', side:'#f3efe6', bar:'#f4f1ea', rail:'#ebe5d8', pdf:'#e7e1d5', border:'#e2dcd0', text:'#1a1816', muted:'#6b6358', accent:'#2d6a4f', accentHover:'#24553f', accentSoft:'rgba(45,106,79,0.12)', activeLine:'rgba(138,114,78,0.10)', tokCmd:'#1f5c73', tokEnv:'#9a5b25', tokMath:'#7c3a67', tokStr:'#2d6a4f', tokCom:'#8a8175' },
    'editorial':       { name: '温润纸感·朱砂', mode: 'light', swatches: ['#F6F3EC','#D94F2A','#2E6F95'], bg:'#FAF8F4', side:'#F3EFE6', bar:'#ECE7DC', rail:'#E5DFD2', pdf:'#E6E0D3', border:'#DDD6C7', text:'#1A1816', muted:'#6C655B', accent:'#D94F2A', accentHover:'#B93E1E', accentSoft:'rgba(217,79,42,0.12)', activeLine:'rgba(217,79,42,0.08)', tokCmd:'#2E6F95', tokEnv:'#D94F2A', tokMath:'#8E44AD', tokStr:'#1E8E5A', tokCom:'#8C8478' },
    'matcha':          { name: '京都抹茶', mode: 'light', swatches: ['#F2F5EE','#2F7A4D','#B97A18'], bg:'#F7FAF4', side:'#EFF4EA', bar:'#E8EFE2', rail:'#E0E9D8', pdf:'#DFE7D8', border:'#D3DEC9', text:'#1F2E23', muted:'#5B6D5F', accent:'#2F7A4D', accentHover:'#24603C', accentSoft:'rgba(47,122,77,0.13)', activeLine:'rgba(47,122,77,0.09)', tokCmd:'#2B6E7D', tokEnv:'#B97A18', tokMath:'#6B4C9A', tokStr:'#2F7A4D', tokCom:'#748778' },
    'sakura':          { name: '落樱和纸', mode: 'light', swatches: ['#FDF5F7','#D64572','#7B5CD6'], bg:'#FFF9FA', side:'#FDF2F5', bar:'#F9E8EE', rail:'#F4DCE4', pdf:'#F1E1E7', border:'#EAD4DC', text:'#381A27', muted:'#7D5B69', accent:'#D64572', accentHover:'#B5335C', accentSoft:'rgba(214,69,114,0.12)', activeLine:'rgba(214,69,114,0.08)', tokCmd:'#7B5CD6', tokEnv:'#D64572', tokMath:'#B85D19', tokStr:'#1E8E68', tokCom:'#9A7987' },
    'latte':           { name: '焦糖拿铁', mode: 'light', swatches: ['#F7F1E8','#B85A1E','#3E6B7E'], bg:'#FAF5EE', side:'#F3EBDF', bar:'#ECE2D3', rail:'#E5D8C5', pdf:'#E4D8C7', border:'#DACBB7', text:'#2F2218', muted:'#786454', accent:'#B85A1E', accentHover:'#964714', accentSoft:'rgba(184,90,30,0.13)', activeLine:'rgba(184,90,30,0.09)', tokCmd:'#3E6B7E', tokEnv:'#B85A1E', tokMath:'#7C4372', tokStr:'#3B7D54', tokCom:'#947F6E' },
    'mint':            { name: '薄荷海盐', mode: 'light', swatches: ['#EDF7F6','#0D8A7B','#0284C7'], bg:'#F4FAFA', side:'#EBF5F4', bar:'#E2F0EE', rail:'#D7EAE7', pdf:'#D9EAE8', border:'#C9E0DD', text:'#0F2D2B', muted:'#4F706D', accent:'#0D8A7B', accentHover:'#096E62', accentSoft:'rgba(13,138,123,0.13)', activeLine:'rgba(13,138,123,0.09)', tokCmd:'#0284C7', tokEnv:'#B45309', tokMath:'#6D28D9', tokStr:'#0D8A7B', tokCom:'#668784' },
    'lavender':        { name: '莫奈丁香', mode: 'light', swatches: ['#F4F1FA','#7348D8','#3B6FE0'], bg:'#F8F6FC', side:'#F1ECF9', bar:'#E9E2F5', rail:'#E1D7F2', pdf:'#E4DCF0', border:'#D7CCE8', text:'#251A42', muted:'#695E84', accent:'#7348D8', accentHover:'#5B34B8', accentSoft:'rgba(115,72,216,0.12)', activeLine:'rgba(115,72,216,0.08)', tokCmd:'#3B6FE0', tokEnv:'#7348D8', tokMath:'#C0487B', tokStr:'#1E8E62', tokCom:'#8378A0' },
    'nordic':          { name: '北欧清透', mode: 'light', swatches: ['#EEF2F8','#2563EB','#7C3AED'], bg:'#F6F8FC', side:'#EDF1F8', bar:'#E5EBF5', rail:'#DCE4F2', pdf:'#E0E7F1', border:'#CFD9E8', text:'#0F172A', muted:'#64748B', accent:'#2563EB', accentHover:'#1D4ED8', accentSoft:'rgba(37,99,235,0.12)', activeLine:'rgba(37,99,235,0.08)', tokCmd:'#2563EB', tokEnv:'#7C3AED', tokMath:'#B45309', tokStr:'#059669', tokCom:'#7C8BA1' },
    'eink':            { name: '墨水屏 E-Ink', mode: 'light', swatches: ['#F7F7F5','#111110','#76756F'], bg:'#F9F9F7', side:'#F2F2EE', bar:'#EBEBE6', rail:'#E4E4DE', pdf:'#E6E6E0', border:'#D4D4CC', text:'#111110', muted:'#666660', accent:'#1F1F1D', accentHover:'#000000', accentSoft:'rgba(17,17,16,0.10)', activeLine:'rgba(17,17,16,0.06)', tokCmd:'#2B4C6F', tokEnv:'#7C3A1D', tokMath:'#4A3B6B', tokStr:'#1E5E3E', tokCom:'#76756F' },
    'parchment-linen': { name: '羊皮纸·亚麻', mode: 'light', swatches: ['#f8f3e7','#2d6a4f','#9a5b25'], bg:'#f8f3e7', side:'#ede6d6', bar:'#efe9db', rail:'#e4dbc7', pdf:'#e1d8c5', border:'#d5cab6', text:'#1d1914', muted:'#6d6255', accent:'#2d6a4f', accentHover:'#24553f', accentSoft:'rgba(45,106,79,0.13)', activeLine:'rgba(138,114,78,0.11)', tokCmd:'#1f5c73', tokEnv:'#9a5b25', tokMath:'#7c3a67', tokStr:'#2d6a4f', tokCom:'#8a8175' },
    'catppuccin':      { name: 'Catppuccin', mode: 'dark', swatches: ['#1e1e2e','#cba6f7','#a6e3a1'], bg:'#1e1e2e', side:'#181825', bar:'#181825', rail:'#11111b', pdf:'#11111b', border:'#313244', text:'#e4e9fb', muted:'#a6adc8', accent:'#8839ef', accentHover:'#722bd1', accentSoft:'rgba(203,166,247,0.18)', activeLine:'rgba(255,255,255,0.07)', tokCmd:'#89b4fa', tokEnv:'#f9e2af', tokMath:'#f5c2e7', tokStr:'#a6e3a1', tokCom:'#7f849c' },
    'tokyo':           { name: 'Tokyo Night', mode: 'dark', swatches: ['#131624','#7DCFFF','#BB9AF7'], bg:'#1a1b26', side:'#16161e', bar:'#131624', rail:'#10121c', pdf:'#10121c', border:'#29304A', text:'#E6ECFF', muted:'#8C96BA', accent:'#7aa2f7', accentHover:'#5d87e6', accentSoft:'rgba(122,162,247,0.18)', activeLine:'rgba(255,255,255,0.06)', tokCmd:'#7DCFFF', tokEnv:'#E0AF68', tokMath:'#BB9AF7', tokStr:'#9ECE6A', tokCom:'#687399' },
    'nord':            { name: 'Nord 冰蓝', mode: 'dark', swatches: ['#2e3440','#88c0d0','#a3be8c'], bg:'#2e3440', side:'#252a34', bar:'#242933', rail:'#1e222a', pdf:'#20242c', border:'#3b4252', text:'#f2f5fa', muted:'#a9b4c7', accent:'#5e81ac', accentHover:'#4c6d96', accentSoft:'rgba(136,192,208,0.18)', activeLine:'rgba(255,255,255,0.07)', tokCmd:'#88c0d0', tokEnv:'#ebcb8b', tokMath:'#b48ead', tokStr:'#a3be8c', tokCom:'#7b88a1' },
    'obsidian':        { name: '黑曜流金', mode: 'dark', swatches: ['#090908','#E5B85C','#6EE7B7'], bg:'#12110F', side:'#0D0C0A', bar:'#090908', rail:'#060605', pdf:'#090908', border:'#2A2620', text:'#F9F5EC', muted:'#9C9384', accent:'#C6953B', accentHover:'#A87C2C', accentSoft:'rgba(229,184,92,0.18)', activeLine:'rgba(229,184,92,0.08)', tokCmd:'#93C5FD', tokEnv:'#E5B85C', tokMath:'#F87171', tokStr:'#6EE7B7', tokCom:'#7D7567' },
    'aurora':          { name: '极光深海', mode: 'dark', swatches: ['#060D14','#2EE6A6','#38BDF8'], bg:'#0C1622', side:'#09121C', bar:'#060D14', rail:'#04090F', pdf:'#060D14', border:'#1B2E42', text:'#EDF8F7', muted:'#82A1B2', accent:'#10B981', accentHover:'#059669', accentSoft:'rgba(46,230,166,0.16)', activeLine:'rgba(56,189,248,0.08)', tokCmd:'#38BDF8', tokEnv:'#FBBF24', tokMath:'#FB7185', tokStr:'#2EE6A6', tokCom:'#628091' },
    'blueprint':       { name: '工程蓝图', mode: 'dark', swatches: ['#0B1B36','#5CE1FF','#FACC15'], bg:'#0E2244', side:'#0B1B36', bar:'#08152B', rail:'#061022', pdf:'#08152B', border:'#1E3A66', text:'#EBF4FF', muted:'#86A8D6', accent:'#0284C7', accentHover:'#0369A1', accentSoft:'rgba(92,225,255,0.18)', activeLine:'rgba(92,225,255,0.09)', tokCmd:'#5CE1FF', tokEnv:'#FACC15', tokMath:'#FB7185', tokStr:'#6EE7B7', tokCom:'#6D8FBA' },
    'zelda':           { name: '海拉鲁夜', mode: 'dark', swatches: ['#101B3D','#3CD3FC','#F4DF91'], bg:'#111A36', side:'#0C1329', bar:'#090F22', rail:'#070C1B', pdf:'#090F22', border:'#243259', text:'#E9E1D1', muted:'#9AA3B8', accent:'#2596BE', accentHover:'#1D7A9C', accentSoft:'rgba(60,211,252,0.16)', activeLine:'rgba(244,223,145,0.08)', tokCmd:'#3CD3FC', tokEnv:'#F4DF91', tokMath:'#9EE8FF', tokStr:'#6FD49C', tokCom:'#7C87A1' },
    'matrix':          { name: '黑客矩阵', mode: 'dark', swatches: ['#040905','#22FF66','#00D4AA'], bg:'#09120B', side:'#060D08', bar:'#040905', rail:'#020603', pdf:'#040905', border:'#17301C', text:'#E6FFEC', muted:'#6CA87C', accent:'#16A34A', accentHover:'#15803D', accentSoft:'rgba(34,255,102,0.16)', activeLine:'rgba(34,255,102,0.08)', tokCmd:'#00D4AA', tokEnv:'#EAB308', tokMath:'#22FF66', tokStr:'#86EFAC', tokCom:'#4E825C' }
  };

  function getState() {
    return {
      skin: localStorage.getItem(KEYS.skin) || 'default',
      pdf: localStorage.getItem(KEYS.pdf) || 'paper',
      compact: localStorage.getItem(KEYS.compact) === 'true'
    };
  }
  function syncBodyTheme(mode) {
    if (!document.body || !mode) return;
    if (document.body.getAttribute('data-theme') !== mode) document.body.setAttribute('data-theme', mode);
    if (mode === 'light') document.body.classList.remove('ds-theme-dark');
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
       '--xs-accent','--xs-accent-hover','--xs-accent-soft','--xs-active-line','--xs-tok-cmd',
       '--xs-tok-env','--xs-tok-math','--xs-tok-str','--xs-tok-com'].forEach(k => root.style.removeProperty(k));
    }
    if (st.pdf && st.pdf !== 'paper') root.setAttribute('data-xin-pdf', st.pdf); else root.removeAttribute('data-xin-pdf');
    if (st.compact) root.setAttribute('data-xin-compact', 'true'); else root.removeAttribute('data-xin-compact');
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
        <span>主题皮肤（18 套）</span>
        <div style="display:flex;gap:8px;align-items:center;">
          <button id="xs-default" class="xs-chip" data-skin="default" type="button">恢复原版</button>
          <button id="xs-close" type="button" style="border:none;background:none;cursor:pointer;font-size:14px;color:var(--xs-muted,#6e6559);">✕</button>
        </div>
      </div>
      <div class="xs-label">浅色护眼（10）</div>
      <div class="xs-grid">${renderSkinButtons('light')}</div>
      <div class="xs-label">深色沉浸（8）</div>
      <div class="xs-grid">${renderSkinButtons('dark')}</div>
      <div class="xs-label">PDF 预览护眼滤镜</div>
      <div class="xs-row">
        <button class="xs-chip" data-pdf="paper">纯白</button>
        <button class="xs-chip" data-pdf="warm">微暖</button>
        <button class="xs-chip" data-pdf="sepia">护眼黄</button>
        <button class="xs-chip" data-pdf="dark">暗夜反色</button>
      </div>
      <div class="xs-switch">
        <span>紧凑顶栏模式</span>
        <input id="xs-compact" type="checkbox" style="cursor:pointer;" />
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
    }
    fab.addEventListener('click', (e) => { e.stopPropagation(); panel.classList.toggle('open'); syncActive(); });
    panel.querySelector('#xs-close').addEventListener('click', () => panel.classList.remove('open'));
    panel.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', (e) => { if (!panel.contains(e.target) && !fab.contains(e.target)) panel.classList.remove('open'); });
    panel.querySelectorAll('[data-skin]').forEach(b => b.addEventListener('click', () => {
      const prev = localStorage.getItem(KEYS.skin), next = b.dataset.skin;
      localStorage.setItem(KEYS.skin, next);
      if (next === 'default' && prev && prev !== 'default') { location.reload(); return; }
      applyState(getState()); syncActive();
    }));
    panel.querySelectorAll('[data-pdf]').forEach(b => b.addEventListener('click', () => { localStorage.setItem(KEYS.pdf, b.dataset.pdf); applyState(getState()); syncActive(); }));
    panel.querySelector('#xs-compact').addEventListener('change', (e) => { localStorage.setItem(KEYS.compact, e.target.checked ? 'true' : 'false'); applyState(getState()); });
    syncActive();
    mountZenFullscreen();
    mountFigureLightbox();
    mountAdminI18n();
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