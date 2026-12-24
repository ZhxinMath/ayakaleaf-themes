(function () {
  // Bust 1-year browser immutable disk cache for our Overlay-patched Visual Editor chunk (/js/9719-*.js)
  const VE_CHUNK_VER = 'v=xin4';
  function rewritePatchedChunk(node) {
    if (node && node.tagName === 'SCRIPT' && typeof node.src === 'string' && /\/js\/9719-[a-f0-9]+\.js$/.test(node.src)) {
      node.src = node.src + '?' + VE_CHUNK_VER;
    }
    return node;
  }
  const origAppend = Element.prototype.appendChild;
  Element.prototype.appendChild = function (child) { return origAppend.call(this, rewritePatchedChunk(child)); };
  const origInsert = Element.prototype.insertBefore;
  Element.prototype.insertBefore = function (child, ref) { return origInsert.call(this, rewritePatchedChunk(child), ref); };

  const KEYS = {
    skin: 'xin_ol_skin',
    pdf: 'xin_ol_pdf',
    compact: 'xin_ol_compact',
    autoPdf: 'xin_ol_auto_pdf',
    autoDayNight: 'xin_ol_auto_dn',
    lastLight: 'xin_ol_last_light',
    lastDark: 'xin_ol_last_dark',
    veClean: 'xin_ol_ve_clean',
    dataSaver: 'xin_ol_datasaver'
  };

  // Curated Scientific Eye-Care Palette Table (8 themes: 4 Light + 4 Dark, zero glare, anti-halation, WCAG/APCA calibrated)
  const THEMES = {
    // --- Light Eye-Care (4 distinct tones) ---
    'parchment-ivory':  { name: '羊皮纸·微暖',     mode: 'light', swatches: ['#fbf8f1','#2d6a4f','#9a5b25'], bg:'#fbf8f1', side:'#f2ede2', bar:'#f4efe5', rail:'#e9e3d5', pdf:'#e6dfd1', border:'#dfd8c9', text:'#28241e', muted:'#686055', accent:'#2d6a4f', accentHover:'#24553f', accentSoft:'rgba(45,106,79,0.12)', activeLine:'rgba(138,114,78,0.10)', tokCmd:'#245d72', tokEnv:'#965924', tokMath:'#783c66', tokStr:'#2d6a4f', tokCom:'#857c70' },
    'flexoki-light':    { name: 'Flexoki 纸墨',    mode: 'light', swatches: ['#FFFCF0','#24837B','#BC5215'], bg:'#FFFCF0', side:'#F2F0E5', bar:'#F4F2E8', rail:'#E6E4D9', pdf:'#EAE7DC', border:'#DAD8CE', text:'#282726', muted:'#6F6E69', accent:'#24837B', accentHover:'#1D6A64', accentSoft:'rgba(36,131,123,0.12)', activeLine:'rgba(111,110,105,0.09)', tokCmd:'#205EA6', tokEnv:'#BC5215', tokMath:'#5E409D', tokStr:'#66800B', tokCom:'#878580' },
    'graphite-light':   { name: '石墨冷纸',        mode: 'light', swatches: ['#F5F6F8','#3B5B8C','#20242C'], bg:'#F5F6F8', side:'#ECEEF2', bar:'#EFF1F5', rail:'#E5E8EE', pdf:'#E3E6EC', border:'#D8DCE3', text:'#20242C', muted:'#5F6776', accent:'#3B5B8C', accentHover:'#2F4A73', accentSoft:'rgba(59,91,140,0.12)', activeLine:'rgba(59,91,140,0.07)', tokCmd:'#2F5D99', tokEnv:'#9C5124', tokMath:'#724596', tokStr:'#2C6E4E', tokCom:'#727A8A' },
    'eink':             { name: '墨水屏 E-Ink',    mode: 'light', swatches: ['#F6F6F2','#2C2C29','#75756E'], bg:'#F6F6F2', side:'#EEEEEA', bar:'#E8E8E2', rail:'#E0E0DA', pdf:'#E3E3DC', border:'#D1D1C8', text:'#222220', muted:'#63635D', accent:'#2C2C29', accentHover:'#141412', accentSoft:'rgba(34,34,32,0.10)', activeLine:'rgba(34,34,32,0.06)', tokCmd:'#2E4D6E', tokEnv:'#783C20', tokMath:'#4B3D6B', tokStr:'#235C3F', tokCom:'#75756E' },

    // --- Dark Eye-Care (4 distinct anti-halation tones) ---
    'everforest-dark':  { name: 'Everforest 深林', mode: 'dark', swatches: ['#2D353B','#83A868','#D3C6AA'], bg:'#2D353B', side:'#272E33', bar:'#232A2E', rail:'#1E2428', pdf:'#232A2E', border:'#414B50', text:'#D3C6AA', muted:'#9DA9A0', accent:'#83A868', accentHover:'#709457', accentSoft:'rgba(167,192,128,0.16)', activeLine:'rgba(211,198,170,0.07)', tokCmd:'#7FBBB3', tokEnv:'#DBBC7F', tokMath:'#D699B6', tokStr:'#A7C080', tokCom:'#859289' },
    'obsidian-gold':    { name: '曜石暗金',        mode: 'dark',  swatches: ['#1E2023','#B89F72','#DCE0E6'], bg:'#1E2023', side:'#191B1E', bar:'#15171A', rail:'#121417', pdf:'#15171A', border:'#32363C', text:'#DCE0E6', muted:'#8E95A0', accent:'#B89F72', accentHover:'#A28A5F', accentSoft:'rgba(184,159,114,0.16)', activeLine:'rgba(220,224,230,0.06)', tokCmd:'#82AADC', tokEnv:'#C7B18A', tokMath:'#D08E9C', tokStr:'#82BFA2', tokCom:'#7B8390' },
    'nord':             { name: 'Nord 冰蓝',       mode: 'dark', swatches: ['#2E3440','#6792B5','#E2E7F0'], bg:'#2E3440', side:'#272C36', bar:'#242933', rail:'#1F242D', pdf:'#242933', border:'#404859', text:'#E2E7F0', muted:'#A3AEC2', accent:'#6792B5', accentHover:'#557E9E', accentSoft:'rgba(136,192,208,0.17)', activeLine:'rgba(226,231,240,0.07)', tokCmd:'#88C0D0', tokEnv:'#E2C78E', tokMath:'#B48EAD', tokStr:'#A3BE8C', tokCom:'#7E8B9E' },
    'flexoki-dark':     { name: 'Flexoki 暗墨',    mode: 'dark', swatches: ['#1C1B1A','#3AA99F','#CECDC3'], bg:'#1C1B1A', side:'#171615', bar:'#141312', rail:'#100F0F', pdf:'#141312', border:'#343331', text:'#CECDC3', muted:'#878580', accent:'#3AA99F', accentHover:'#2D8E85', accentSoft:'rgba(58,169,159,0.16)', activeLine:'rgba(206,205,195,0.06)', tokCmd:'#4385BE', tokEnv:'#DA702C', tokMath:'#8B7EC8', tokStr:'#879A39', tokCom:'#7C7A74' }
  };

  const darkMedia = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');

  function getState() {
    const autoDayNight = localStorage.getItem(KEYS.autoDayNight) === 'true';
    const autoPdf = localStorage.getItem(KEYS.autoPdf) !== 'false'; // default ON
    let skin = localStorage.getItem(KEYS.skin) || 'parchment-ivory';
    if (autoDayNight && darkMedia) {
      const savedDark = localStorage.getItem(KEYS.lastDark);
      const savedLight = localStorage.getItem(KEYS.lastLight);
      skin = darkMedia.matches
        ? (THEMES[savedDark] ? savedDark : 'everforest-dark')
        : (THEMES[savedLight] ? savedLight : 'parchment-ivory');
    }
    if (skin !== 'default' && !THEMES[skin]) skin = 'parchment-ivory';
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
      veClean: localStorage.getItem(KEYS.veClean) !== 'false',
      dataSaver: localStorage.getItem(KEYS.dataSaver) === 'true'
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
    if (st.dataSaver) root.setAttribute('data-xin-datasaver', 'true'); else root.removeAttribute('data-xin-datasaver');
    // Sync PWA status-bar theme-color meta tag for iPadOS / iOS standalone mode
    let tcMeta = document.querySelector('meta[name="theme-color"]');
    if (!tcMeta && document.head) {
      tcMeta = document.createElement('meta');
      tcMeta.name = 'theme-color';
      document.head.appendChild(tcMeta);
    }
    if (tcMeta) tcMeta.content = theme ? theme.bar : '#f4efe5';
  }
  applyState(getState());

  // Root-cause fix & self-healer for Visual Editor MathJax race condition ("Label '...' multiply defined")
  // 1. Enables ignoreDuplicateLabels on MathJax TeX config AND live ParserConfiguration (parseOptions.options)
  // 2. Serializes tex2svgPromise and resets tag/label tables before each formula render
  // 3. Purges any previously poisoned <mjx-merror> entries from IndexedDB (xin_ve_idb_v1) and live-heals DOM widgets
  (function installMathJaxRaceFix() {
    let queue = Promise.resolve();
    const poisonedByLabel = new Map();

    function patchRuntime(mj) {
      if (!mj || typeof mj !== 'object') return false;
      if (mj.tex && typeof mj.tex === 'object') {
        mj.tex.ignoreDuplicateLabels = true;
      }
      try {
        const inputs = (mj.startup && (mj.startup.input || (mj.startup.document && mj.startup.document.inputJax))) || [];
        const list = Array.isArray(inputs) ? inputs : Array.from(inputs || []);
        list.forEach(j => {
          if (!j) return;
          if (j.options) j.options.ignoreDuplicateLabels = true;
          if (j.parseOptions && j.parseOptions.options) j.parseOptions.options.ignoreDuplicateLabels = true;
          if (j._parseOptions && j._parseOptions.options) j._parseOptions.options.ignoreDuplicateLabels = true;
        });
      } catch (_) {}
      if (typeof mj.tex2svgPromise === 'function' && !mj.__xinPatched) {
        const orig = mj.tex2svgPromise;
        mj.tex2svgPromise = function (tex, opts) {
          const task = () => {
            try {
              patchRuntime(mj);
              if (opts !== undefined && typeof mj.texReset === 'function') {
                mj.texReset([0]);
              }
            } catch (_) {}
            return orig.call(mj, tex, opts);
          };
          const next = queue.then(task, task);
          queue = next.catch(() => {});
          return next;
        };
        mj.__xinPatched = true;
      }
      return !!mj.__xinPatched;
    }

    function hookConfig(mj) {
      if (!mj || typeof mj !== 'object') return;
      patchRuntime(mj);
      if (mj.startup && !mj.startup.__xinHooked) {
        mj.startup.__xinHooked = true;
        const origReady = mj.startup.ready;
        mj.startup.ready = async function () {
          const res = origReady ? await origReady.apply(this, arguments) : await mj.startup.defaultReady();
          patchRuntime(window.MathJax || mj);
          healLiveDomErrors();
          return res;
        };
      }
      if (mj.startup && mj.startup.promise && typeof mj.startup.promise.then === 'function') {
        mj.startup.promise.then(() => {
          patchRuntime(window.MathJax || mj);
          healLiveDomErrors();
        }).catch(() => {});
      }
    }

    try {
      let currentMj = window.MathJax;
      if (currentMj) hookConfig(currentMj);
      const desc = Object.getOwnPropertyDescriptor(window, 'MathJax');
      if (!desc || desc.configurable) {
        Object.defineProperty(window, 'MathJax', {
          configurable: true,
          enumerable: true,
          get() { return currentMj; },
          set(val) {
            currentMj = val;
            hookConfig(val);
          }
        });
      }
    } catch (_) {}

    const MERR_SEL = '[data-mjx-error], [data-mml-node="merror"], mjx-merror';
    function hasMathErrStr(s) {
      return typeof s === 'string' && (
        s.includes('data-mjx-error') ||
        s.includes('data-mml-node="merror"') ||
        s.includes('mjx-merror') ||
        s.includes('multiply defined')
      );
    }

    async function healSingleErrorNode(mathWrap) {
      if (!mathWrap || mathWrap.__xinHealing) return;
      const errEl = mathWrap.querySelector(MERR_SEL);
      if (!errEl) return;
      const errTxt = (
        errEl.getAttribute('data-mjx-error') ||
        errEl.getAttribute('title') ||
        errEl.textContent ||
        ''
      ).trim();
      const m = errTxt.match(/Label\s+'([^']+)'\s+multiply\s+defined/i);
      if (!m) return;
      const label = m[1].trim();
      const info = poisonedByLabel.get(label);
      const mj = window.MathJax;
      if (!info || !mj || typeof mj.tex2svgPromise !== 'function') return;
      mathWrap.__xinHealing = true;
      try {
        patchRuntime(mj);
        if (info.pre) {
          try { await mj.tex2svgPromise(info.pre); } catch (_) {}
        }
        const met = typeof mj.getMetricsFor === 'function' ? mj.getMetricsFor(mathWrap, info.disp) : {};
        const cleanSvg = await mj.tex2svgPromise(info.math, Object.assign({}, met, { display: info.disp }));
        if (cleanSvg && !cleanSvg.querySelector(MERR_SEL)) {
          mathWrap.replaceChildren(cleanSvg.cloneNode(true));
          mathWrap.style.height = 'auto';
          try {
            const req = indexedDB.open('xin_ve_idb_v1', 1);
            req.onsuccess = () => {
              const db = req.result;
              const tx = db.transaction('math', 'readwrite');
              tx.objectStore('math').put({ k: info.ck, s: cleanSvg.outerHTML, h: mathWrap.offsetHeight || 0, t: Date.now() });
            };
          } catch (_) {}
        }
      } catch (_) {
      } finally {
        mathWrap.__xinHealing = false;
      }
    }

    function healLiveDomErrors() {
      if (!document.body) return;
      document.querySelectorAll('.ol-cm-math').forEach(el => {
        if (el.querySelector(MERR_SEL)) healSingleErrorNode(el);
      });
    }

    // Purge poisoned error SVG entries persisted in xin_ve_idb_v1 from previous sessions
    function purgePoisonedIdbCache() {
      if (typeof indexedDB === 'undefined') return;
      try {
        const req = indexedDB.open('xin_ve_idb_v1', 1);
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('math')) return;
          const tx = db.transaction('math', 'readwrite');
          const st = tx.objectStore('math');
          const allReq = st.getAll();
          allReq.onsuccess = () => {
            const rows = allReq.result || [];
            for (let i = 0; i < rows.length; i++) {
              const r = rows[i];
              if (r && r.k && hasMathErrStr(r.s)) {
                try { st.delete(r.k); } catch (_) {}
                const firstNull = r.k.indexOf('\0');
                const secondNull = firstNull >= 0 ? r.k.indexOf('\0', firstNull + 1) : -1;
                if (firstNull >= 0 && secondNull >= 0) {
                  const disp = r.k.slice(0, firstNull) === 'D';
                  const pre = r.k.slice(firstNull + 1, secondNull);
                  const math = r.k.slice(secondNull + 1);
                  const lm = r.s.match(/Label\s+(?:&#x27;|'|&apos;)([^'&<]+)(?:&#x27;|'|&apos;)\s+multiply\s+defined/i) || math.match(/\\label\s*\{\s*([^}]+)\s*\}/);
                  if (lm && lm[1]) {
                    poisonedByLabel.set(lm[1].trim(), { ck: r.k, disp, pre, math });
                  }
                }
              }
            }
            if (poisonedByLabel.size > 0) {
              healLiveDomErrors();
              setTimeout(healLiveDomErrors, 120);
              setTimeout(healLiveDomErrors, 900);
            }
          };
        };
      } catch (_) {}
    }
    purgePoisonedIdbCache();

    let tries = 0;
    const timer = setInterval(() => {
      tries++;
      const ready = window.MathJax && patchRuntime(window.MathJax);
      if (poisonedByLabel.size > 0 || (document.body && document.querySelector('.ol-cm-math [data-mjx-error], .ol-cm-math [data-mml-node="merror"]'))) {
        healLiveDomErrors();
      }
      if (ready && tries > 16) {
        clearInterval(timer);
      } else if (tries > 120) {
        clearInterval(timer);
      }
    }, 250);

    const startObserver = () => {
      if (!document.body) return;
      const mo = new MutationObserver(() => {
        if (document.querySelector('.ol-cm-math [data-mjx-error], .ol-cm-math [data-mml-node="merror"], .ol-cm-math mjx-merror')) {
          healLiveDomErrors();
        }
      });
      mo.observe(document.body, { childList: true, subtree: true });
    };
    if (document.body) startObserver();
    else document.addEventListener('DOMContentLoaded', startObserver, { once: true });
  })();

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
    fab.id = 'xin-skin-fab'; fab.type = 'button'; fab.title = '切换护眼皮肤（8套精选）';
    fab.innerHTML = '<svg style="width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0;" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><path d="M8 2v12M8 8h6"/></svg><span>皮肤</span>';

    const panel = document.createElement('div');
    panel.id = 'xin-skin-panel';
    panel.innerHTML = `
      <div class="xs-title">
        <span>护眼皮肤（8 套精选）</span>
        <div style="display:flex;gap:8px;align-items:center;">
          <button id="xs-default" class="xs-chip" data-skin="default" type="button">恢复原版</button>
          <button id="xs-close" type="button" style="border:none;background:none;cursor:pointer;font-size:14px;color:var(--xs-muted);">✕</button>
        </div>
      </div>
      <div class="xs-label">浅色护眼（4）</div>
      <div class="xs-grid">${renderSkinButtons('light')}</div>
      <div class="xs-label">深色护眼（4）</div>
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
      </div>
      <div class="xs-switch" style="margin-top:6px;padding-top:6px;">
        <span>弱网省流模式（手动拉取 PDF）</span>
        <input id="xs-datasaver" type="checkbox" style="cursor:pointer;" />
      </div>`;

        function dockButton(btn, panelEl) {
      const tryDock = () => {
        const bar = document.querySelector('.ide-redesign-toolbar');
        if (bar) {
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
        }
        // Outer pages (/project, /user/settings, /admin): dock cleanly into top navbar so FAB never covers form inputs/footer
        const outerNav = document.querySelector('.navbar-main .navbar-container, .navbar-main .container-fluid, .navbar-main .container, header.navbar');
        if (outerNav) {
          let box = outerNav.querySelector('.xin-topbar-tools');
          if (!box) {
            box = document.createElement('div');
            box.className = 'xin-topbar-tools xin-outer-nav-tools';
            const toggler = outerNav.querySelector('.navbar-toggler, button[aria-expanded]');
            if (toggler && toggler.parentElement === outerNav) {
              outerNav.insertBefore(box, toggler);
            } else {
              outerNav.appendChild(box);
            }
          }
          box.appendChild(btn);
          panelEl.classList.add('docked-top');
          return true;
        }
        return false;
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
      const dsEl = panel.querySelector('#xs-datasaver');
      if (dsEl) dsEl.checked = st.dataSaver;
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
    const dsInput = panel.querySelector('#xs-datasaver');
    if (dsInput) {
      dsInput.addEventListener('change', (e) => {
        localStorage.setItem(KEYS.dataSaver, e.target.checked ? 'true' : 'false');
        applyState(getState());
        window.dispatchEvent(new Event('xin-datasaver-changed'));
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
    registerPwaServiceWorker();
    mountZenFullscreen();
    mountVisualReviewMarginNotes();
    mountFigureLightbox();
    mountAdminI18n();
    mountVisualEditorEnhancer();
    mountHoverPeek();
    mountFileTreeEnhancer();
    mountWeakNetworkGuard();
    mountTouchLatexBar();
    mountMobileResponsiveNav();
    mountCompileLogEnhancer();
    mountOfflineDraftGuard();
  }

  function mountVisualEditorEnhancer() {
    if (window.__xinVeMounted || !/^\/project\/[a-f0-9]{24}/i.test(location.pathname)) return;
    window.__xinVeMounted = true;

    const LAYOUT_MACRO_RE = /^\\(FloatBarrier|clearpage|cleardoublepage|newpage|pagebreak|nopagebreak|noindent|smallskip|medskip|bigskip|vfill|hfill|small|footnotesize|scriptsize|tiny|normalsize|large|Large|centering|raggedright|raggedleft|vspace\*?\{[^}]*\}|hspace\*?\{[^}]*\}|setlength\{[^}]*\}\{[^}]*\}|addtolength\{[^}]*\}\{[^}]*\}|allowdisplaybreaks(\[[^\]]*\])?|phantomsection|thispagestyle\{[^}]*\}|pagestyle\{[^}]*\})\s*$/;
    const RAW_THM_BEGIN_RE = /^\\begin\{(theorem|thm|lemma|lem|proposition|prop|corollary|cor|definition|defn|remark|rem|assumption|assump|claim|example|ex|conjecture|abstract)(\*?)\}(?:\[([^\]]*)\])?/i;
    const RAW_THM_END_RE = /^\\end\{(theorem|thm|lemma|lem|proposition|prop|corollary|cor|definition|defn|remark|rem|assumption|assump|claim|example|ex|conjecture|abstract)\*?\}\s*$/i;
    const RAW_PROOF_BEGIN_RE = /^\\begin\{proof(\*?)\}(?:\[([^\]]*)\])?/i;
    const RAW_PROOF_END_RE = /^\\end\{proof\*?\}\s*$/i;
    const ENV_DISPLAY_NAMES = {
      theorem: 'Theorem', thm: 'Theorem',
      lemma: 'Lemma', lem: 'Lemma',
      proposition: 'Proposition', prop: 'Proposition',
      corollary: 'Corollary', cor: 'Corollary',
      definition: 'Definition', defn: 'Definition',
      remark: 'Remark', rem: 'Remark',
      assumption: 'Assumption', assump: 'Assumption',
      claim: 'Claim',
      example: 'Example', ex: 'Example',
      conjecture: 'Conjecture',
      abstract: 'Abstract'
    };

    let styleEl = document.getElementById('xin-ve-dyn-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'xin-ve-dyn-style';
      document.head.appendChild(styleEl);
    }
    let lastCss = '';

    function cleanText(el) {
      return (el.textContent || '').replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00A0]/g, ' ').trim();
    }

    let rafId = 0;
    function scheduleScan() {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        scan();
      });
    }

    const SEL_PREFIX = 'html[data-xin-skin][data-xin-ve-clean="true"] .cm-editor.ol-cm-parsed .cm-content > ';
    function nthRange(a, b) {
      return a === b
        ? `${SEL_PREFIX}:nth-child(${a})`
        : `${SEL_PREFIX}:nth-child(n+${a}):nth-child(-n+${b})`;
    }
    function nthList(indices) {
      return indices.map((n) => `${SEL_PREFIX}:nth-child(${n})`).join(',\n');
    }

    function scan() {
      const enabled = document.documentElement.getAttribute('data-xin-ve-clean') === 'true';
      const content = document.querySelector('.cm-editor.ol-cm-parsed .cm-content');
      if (!enabled || !content) {
        if (lastCss !== '') {
          lastCss = '';
          styleEl.textContent = '';
        }
        return;
      }

      const children = content.children;
      const len = children.length;
      if (!len) return;

      // Detect active cursor line(s) via Selection API (Visual Mode does not add .cm-activeLine to .cm-line)
      const activeLines = new Set();
      const sel = document.getSelection && document.getSelection();
      if (sel && sel.rangeCount > 0 && sel.anchorNode && content.contains(sel.anchorNode)) {
        const aBase = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
        const aLine = aBase && aBase.closest ? aBase.closest('.cm-content > .cm-line') : null;
        if (aLine) activeLines.add(aLine);
        if (sel.focusNode && content.contains(sel.focusNode)) {
          const fBase = sel.focusNode.nodeType === 1 ? sel.focusNode : sel.focusNode.parentElement;
          const fLine = fBase && fBase.closest ? fBase.closest('.cm-content > .cm-line') : null;
          if (fLine) activeLines.add(fLine);
        }
      }

      // Pure read-only pass over .cm-content.children (NEVER mutates CodeMirror DOM -> zero flicker, never stripped by CM6 setAttrs!)
      const thmRanges = [];   // { start: number|null, end: number|null, a: number, b: number }
      const proofRanges = []; // { start: number|null, end: number|null, a: number, b: number }
      const comments = [];
      const macros = [];
      const rawHeaders = []; // { idx, title, italic, hasMath }
      const rawEnds = [];

      const stack = []; // { kind: 'thm'|'proof'|'other', idx: 1-based }
      let seenBoundary = false;

      for (let i = 0; i < len; i++) {
        const el = children[i];
        const idx = i + 1; // 1-based for CSS :nth-child
        if (!el.classList) continue;
        const isActive = activeLines.has(el);

        if (
          el.classList.contains('ol-cm-environment-edge') ||
          el.querySelector('.ol-cm-command-section, .ol-cm-command-subsection')
        ) {
          seenBoundary = true;
        }

        const beginEl = el.classList.contains('ol-cm-begin') ? el : el.querySelector('.ol-cm-begin');
        const endEl = el.classList.contains('ol-cm-end') ? el : el.querySelector('.ol-cm-end');

        if (beginEl) {
          seenBoundary = true;
          if (beginEl.classList.contains('ol-cm-begin-proof')) {
            stack.push({ kind: 'proof', idx });
          } else if (
            beginEl.classList.contains('ol-cm-begin-theorem') ||
            beginEl.classList.contains('ol-cm-begin-abstract')
          ) {
            stack.push({ kind: 'thm', idx });
          } else {
            stack.push({ kind: 'other', idx });
          }
          continue;
        }

        if (endEl) {
          if (stack.length > 0) {
            const top = stack.pop();
            if (top.kind === 'proof') proofRanges.push({ start: top.idx, end: idx, a: top.idx, b: idx });
            else if (top.kind === 'thm') thmRanges.push({ start: top.idx, end: idx, a: top.idx, b: idx });
          } else if (!seenBoundary) {
            // Unmatched .ol-cm-end at very top of virtualized viewport (begin scrolled off-screen above child #1)
            let isThm = false;
            for (let k = 0; k < i; k++) {
              if (/\bol-cm-environment-theorem-/.test(children[k].className || '')) {
                isThm = true;
                break;
              }
            }
            if (isThm) thmRanges.push({ start: null, end: idx, a: 1, b: idx });
            else proofRanges.push({ start: null, end: idx, a: 1, b: idx });
          }
          seenBoundary = true;
          continue;
        }

        if (!el.classList.contains('cm-line')) continue;

        const txt = cleanText(el);

        const mProofBegin = RAW_PROOF_BEGIN_RE.exec(txt);
        if (mProofBegin) {
          seenBoundary = true;
          stack.push({ kind: 'proof', idx, rawStart: true });
          if (!isActive) {
            const opt = (mProofBegin[2] || '').trim();
            rawHeaders.push({
              idx,
              title: opt ? `Proof (${opt})` : 'Proof',
              italic: true,
              hasMath: !!el.querySelector('.ol-cm-math')
            });
          }
          continue;
        }
        if (RAW_PROOF_END_RE.test(txt)) {
          if (!isActive) rawEnds.push(idx);
          if (stack.length > 0 && stack[stack.length - 1].kind === 'proof') {
            const top = stack.pop();
            proofRanges.push({ start: top.idx, end: idx, a: top.idx, b: idx });
          } else if (stack.length === 0 && !seenBoundary) {
            proofRanges.push({ start: null, end: idx, a: 1, b: idx });
          }
          seenBoundary = true;
          continue;
        }
        const mThmBegin = RAW_THM_BEGIN_RE.exec(txt);
        if (mThmBegin) {
          seenBoundary = true;
          stack.push({ kind: 'thm', idx, rawStart: true });
          if (!isActive) {
            const baseKey = (mThmBegin[1] || '').toLowerCase();
            const baseName = ENV_DISPLAY_NAMES[baseKey] || (baseKey.charAt(0).toUpperCase() + baseKey.slice(1));
            const opt = (mThmBegin[3] || '').trim();
            rawHeaders.push({
              idx,
              title: opt ? `${baseName} (${opt})` : baseName,
              italic: false,
              hasMath: !!el.querySelector('.ol-cm-math')
            });
          }
          continue;
        }
        if (RAW_THM_END_RE.test(txt)) {
          if (!isActive) rawEnds.push(idx);
          if (stack.length > 0 && stack[stack.length - 1].kind === 'thm') {
            const top = stack.pop();
            thmRanges.push({ start: top.idx, end: idx, a: top.idx, b: idx });
          } else if (stack.length === 0 && !seenBoundary) {
            thmRanges.push({ start: null, end: idx, a: 1, b: idx });
          }
          seenBoundary = true;
          continue;
        }

        if (stack.length === 0 && !isActive) {
          if (txt && txt.charCodeAt(0) === 37 /* % */ && !el.querySelector('.ol-cm-math, .ol-cm-graphics')) {
            comments.push(idx);
          } else if (txt && txt.charCodeAt(0) === 92 /* \ */ && LAYOUT_MACRO_RE.test(txt)) {
            macros.push(idx);
          }
        }
      }

      // Close any unclosed environment whose .ol-cm-end is virtualized below the viewport
      // (stop before any figure/table/section if an environment begin had an unmatched end)
      while (stack.length > 0) {
        const open = stack.pop();
        let endIdx = len;
        for (let k = open.idx; k < len; k++) {
          const c = children[k];
          if (c && c.classList && (c.classList.contains('ol-cm-environment-edge') || c.querySelector('.ol-cm-command-section, .ol-cm-command-subsection'))) {
            endIdx = k;
            break;
          }
        }
        if (open.kind === 'proof') proofRanges.push({ start: open.idx, end: null, a: open.idx, b: endIdx });
        else if (open.kind === 'thm') thmRanges.push({ start: open.idx, end: null, a: open.idx, b: endIdx });
      }

      const rules = [];

      if (thmRanges.length) {
        const allSel = thmRanges.map((r) => nthRange(r.a, r.b)).join(',\n');
        rules.push(`${allSel} {
  background-color: color-mix(in srgb, var(--xs-accent) 7%, transparent) !important;
  border-left: 3px solid var(--xs-accent) !important;
  padding-left: 16px !important;
  padding-right: 16px !important;
  border-radius: 0 !important;
  box-sizing: border-box !important;
}`);
        const starts = thmRanges.filter((r) => r.start !== null).map((r) => r.start);
        if (starts.length) {
          rules.push(`${nthList(starts)} { padding-top: 6px !important; border-top-right-radius: 8px !important; }`);
        }
        const ends = thmRanges.filter((r) => r.end !== null).map((r) => r.end);
        if (ends.length) {
          rules.push(`${nthList(ends)} { border-bottom-right-radius: 8px !important; background-image: none !important; }`);
        }
      }

      if (proofRanges.length) {
        const allSel = proofRanges.map((r) => nthRange(r.a, r.b)).join(',\n');
        rules.push(`${allSel} {
  background-color: color-mix(in srgb, var(--xs-muted) 6%, transparent) !important;
  border-left: 2px solid color-mix(in srgb, var(--xs-muted) 38%, transparent) !important;
  padding-left: 16px !important;
  padding-right: 16px !important;
  border-radius: 0 !important;
  box-sizing: border-box !important;
}`);
        const starts = proofRanges.filter((r) => r.start !== null).map((r) => r.start);
        if (starts.length) {
          rules.push(`${nthList(starts)} { padding-top: 6px !important; border-top-right-radius: 8px !important; }`);
        }
        const ends = proofRanges.filter((r) => r.end !== null).map((r) => r.end);
        if (ends.length) {
          const endSel = nthList(ends);
          rules.push(`${endSel} { border-bottom-right-radius: 8px !important; background-image: none !important; position: relative !important; }`);
          const widgetEndSel = ends.map((n) => `${SEL_PREFIX}:nth-child(${n}).ol-cm-end::after`).join(',\n');
          rules.push(`${widgetEndSel} { content: "□" !important; position: absolute !important; right: 14px !important; bottom: 4px !important; font-size: 12px !important; color: var(--xs-muted) !important; opacity: 0.48 !important; pointer-events: none !important; }`);
        }
      }

      for (let h = 0; h < rawHeaders.length; h++) {
        const hdr = rawHeaders[h];
        const lineInactive = `${SEL_PREFIX}:nth-child(${hdr.idx}):not(.cm-activeLine)`;
        if (!hdr.hasMath) {
          const safeTitle = hdr.title.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
          const colorVar = hdr.italic ? 'var(--xs-muted)' : 'var(--xs-accent)';
          const styleRule = hdr.italic ? 'font-style: italic !important; font-weight: 600 !important;' : 'font-style: normal !important; font-weight: 650 !important;';
          rules.push(`${lineInactive} { font-size: 0 !important; line-height: 26px !important; }`);
          rules.push(`${lineInactive} > span:not(.ol-cm-label) { font-size: 0 !important; }`);
          rules.push(`${lineInactive}::before { content: "${safeTitle}" !important; font-family: var(--visual-font-family, serif) !important; font-size: var(--visual-font-size, 15px) !important; line-height: 1.5 !important; color: ${colorVar} !important; ${styleRule} margin-right: 6px !important; vertical-align: middle !important; }`);
        } else {
          rules.push(`${lineInactive} { font-weight: 650 !important; color: var(--xs-accent) !important; }`);
        }
      }
      if (rawEnds.length) {
        // Hide only inner text/spans on \end{proposition} when not active, keeping the line's left border & card background at 100% full strength!
        const rawEndLine = rawEnds.map((n) => `${SEL_PREFIX}:nth-child(${n}):not(.cm-activeLine)`).join(',\n');
        const rawEndChildren = rawEnds.map((n) => `${SEL_PREFIX}:nth-child(${n}):not(.cm-activeLine) > *`).join(',\n');
        rules.push(`${rawEndLine} { font-size: 0 !important; line-height: 10px !important; min-height: 10px !important; color: transparent !important; }`);
        rules.push(`${rawEndChildren} { opacity: 0 !important; font-size: 0 !important; }`);
      }

      if (comments.length) {
        const comDim = comments.map((n) => `${SEL_PREFIX}:nth-child(${n}):not(.cm-activeLine):not(:hover)`).join(',\n');
        rules.push(`${comDim} { opacity: 0.34 !important; transition: opacity 0.14s ease !important; }`);
      }

      if (macros.length) {
        const macDim = macros.map((n) => `${SEL_PREFIX}:nth-child(${n}):not(.cm-activeLine):not(:hover)`).join(',\n');
        const macSpan = macros.map((n) => `${SEL_PREFIX}:nth-child(${n}):not(.cm-activeLine):not(:hover) span`).join(',\n');
        rules.push(`${macDim} { opacity: 0.46 !important; transition: opacity 0.14s ease !important; }`);
        rules.push(`${macSpan} { color: var(--xs-muted) !important; font-family: var(--xin-mono) !important; padding: 0 7px !important; border-radius: 999px !important; background-color: color-mix(in srgb, var(--xs-muted) 8%, transparent) !important; border: 1px dashed var(--xs-border) !important; }`);
      }

      const nextCss = rules.join('\n');
      if (nextCss !== lastCss) {
        lastCss = nextCss;
        styleEl.textContent = nextCss;
      }
    }

    let observedContent = null;
    const contentObserver = new MutationObserver(scheduleScan);
    function ensureObserved() {
      const content = document.querySelector('.cm-editor.ol-cm-parsed .cm-content');
      if (content && content !== observedContent) {
        contentObserver.disconnect();
        observedContent = content;
        // Safe to observe subtree because scan() NEVER mutates .cm-content (zero feedback loop!)
        contentObserver.observe(content, { childList: true, subtree: true, characterData: true });
        const scroller = content.closest('.cm-scroller');
        if (scroller && !scroller.__xinVeScroll) {
          scroller.__xinVeScroll = true;
          scroller.addEventListener('scroll', scheduleScan, { passive: true });
        }
        scheduleScan();
      } else if (!content && observedContent) {
        contentObserver.disconnect();
        observedContent = null;
        scheduleScan();
      }
    }

    const rootObserver = new MutationObserver(ensureObserved);
    rootObserver.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('selectionchange', scheduleScan);
    window.addEventListener('xin-ve-refresh', scheduleScan);
    ensureObserved();
    setTimeout(scheduleScan, 500);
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

    // Touch gestures for iPad & Mobile: 2-finger pinch-to-zoom + 1-finger drag pan + double-tap toggle
    let pinchDist0 = 0, pinchScale0 = 1, pinchMidX0 = 0, pinchMidY0 = 0, pinchLbX0 = 0, pinchLbY0 = 0;
    let touchPan = false, touchSX = 0, touchSY = 0, touchOrigX = 0, touchOrigY = 0;
    let lastTapTime = 0, lastTapX = 0, lastTapY = 0;

    stage.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        touchPan = false;
        const t0 = e.touches[0], t1 = e.touches[1];
        pinchDist0 = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY) || 1;
        pinchScale0 = lbScale;
        pinchMidX0 = (t0.clientX + t1.clientX) / 2;
        pinchMidY0 = (t0.clientY + t1.clientY) / 2;
        pinchLbX0 = lbX;
        pinchLbY0 = lbY;
      } else if (e.touches.length === 1) {
        const t0 = e.touches[0];
        const now = Date.now();
        if (now - lastTapTime < 280 && Math.hypot(t0.clientX - lastTapX, t0.clientY - lastTapY) < 28) {
          e.preventDefault();
          lbScale = lbScale > 1.6 ? 1 : 2;
          lbX = 0; lbY = 0;
          renderLb();
          lastTapTime = 0;
          return;
        }
        lastTapTime = now;
        lastTapX = t0.clientX;
        lastTapY = t0.clientY;
        touchPan = true;
        touchSX = t0.clientX;
        touchSY = t0.clientY;
        touchOrigX = lbX;
        touchOrigY = lbY;
      }
    }, { passive: false });

    stage.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2 && pinchDist0 > 0) {
        e.preventDefault();
        const t0 = e.touches[0], t1 = e.touches[1];
        const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY) || 1;
        const midX = (t0.clientX + t1.clientX) / 2;
        const midY = (t0.clientY + t1.clientY) / 2;
        lbScale = Math.max(0.25, Math.min(6, pinchScale0 * (dist / pinchDist0)));
        lbX = pinchLbX0 + (midX - pinchMidX0);
        lbY = pinchLbY0 + (midY - pinchMidY0);
        renderLb();
      } else if (e.touches.length === 1 && touchPan) {
        e.preventDefault();
        const t0 = e.touches[0];
        lbX = touchOrigX + (t0.clientX - touchSX);
        lbY = touchOrigY + (t0.clientY - touchSY);
        renderLb();
      }
    }, { passive: false });

    stage.addEventListener('touchend', (e) => {
      if (e.touches.length < 2) pinchDist0 = 0;
      if (e.touches.length === 0) touchPan = false;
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

    function openTargetInLightbox(target, customTitle) {
      const title = customTitle || getActiveFigureTitle();
      if (target.tagName === 'CANVAS') {
        try {
          const url = target.toDataURL('image/png');
          openLightbox(url, title);
        } catch (_) {}
      } else if (target.tagName === 'IMG' && target.src) {
        openLightbox(target.src, customTitle || target.alt || title);
      }
    }

    window.__xinOpenLightbox = openLightbox;

    const ZOOM_ICON_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.4 10.4L13.8 13.8M7 5v4M5 7h4"/></svg>';

    function enhanceVisualFigures() {
      const figs = document.querySelectorAll('.cm-editor.ol-cm-parsed .ol-cm-environment-figure[data-filepath]');
      figs.forEach((figEl) => {
        const media = figEl.querySelector('canvas.ol-cm-graphics, img.ol-cm-graphics');
        if (!media) return;
        const fp = figEl.dataset.filepath || (zh ? '正文插图预览' : 'Figure Preview');

        if (!media.dataset.xinVeDbl) {
          media.dataset.xinVeDbl = '1';
          media.addEventListener('dblclick', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openTargetInLightbox(media, fp);
          });
        }

        let zBtn = figEl.querySelector('.xin-ve-fig-zoom-btn');
        const editBtn = figEl.querySelector('.ol-cm-graphics-edit-button:not(.hidden)');
        if (!zBtn) {
          zBtn = document.createElement('button');
          zBtn.type = 'button';
          zBtn.className = 'xin-ve-fig-zoom-btn';
          const lbl = zh ? '全屏放大查看（支持滚轮缩放与拖动）' : 'Fullscreen Zoom Preview';
          zBtn.title = lbl;
          zBtn.setAttribute('aria-label', lbl);
          zBtn.innerHTML = ZOOM_ICON_SVG;
          const triggerZoom = (e) => {
            if (e.button !== undefined && e.button !== 0) return;
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
            const curMedia = figEl.querySelector('canvas.ol-cm-graphics, img.ol-cm-graphics');
            if (curMedia) openTargetInLightbox(curMedia, figEl.dataset.filepath || fp);
          };
          const swallow = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
          };
          zBtn.addEventListener('pointerdown', triggerZoom, true);
          zBtn.addEventListener('mousedown', swallow, true);
          zBtn.addEventListener('mouseup', swallow, true);
          zBtn.addEventListener('click', swallow, true);
          figEl.appendChild(zBtn);
        }
        zBtn.classList.toggle('has-edit-btn', !!editBtn);
      });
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
    enhanceVisualFigures();
    let figRaf = 0;
    const mo = new MutationObserver(() => {
      if (figRaf) return;
      figRaf = requestAnimationFrame(() => {
        figRaf = 0;
        enhanceFileView();
        enhanceVisualFigures();
      });
    });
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
      <button type="button" id="xin-zen-compile" title="${zh ? '重新编译 PDF (Ctrl+S)' : 'Recompile PDF (Ctrl+S)'}">
        <span class="xz-compile-dot" id="xin-zen-compile-dot"></span>
        <span id="xin-zen-compile-lbl">${zh ? '重新编译' : 'Recompile'}</span>
      </button>
      <span class="xz-sep"></span>
      <button type="button" id="xin-zen-native">${zh ? '浏览器全屏' : 'Fullscreen'}</button>
      <span class="xz-sep"></span>
      <button type="button" id="xin-zen-exit">${zh ? '退出全屏 (Esc)' : 'Exit (Esc)'}</button>
    `;
    document.body.appendChild(bar);

    const compileBtn = bar.querySelector('#xin-zen-compile');
    const compileDot = bar.querySelector('#xin-zen-compile-dot');
    const compileLbl = bar.querySelector('#xin-zen-compile-lbl');
    let wasCompiling = false;
    let doneFlashTimer = 0;

    function findNativeRecompileBtn() {
      const pdfRoot = document.querySelector('[data-panel-id="ide-redesign-pdf-panel"]') || document;
      const candidates = pdfRoot.querySelectorAll('button');
      for (let i = 0; i < candidates.length; i++) {
        const b = candidates[i];
        if (b.closest('#xin-zen-bar')) continue;
        const txt = (b.textContent || '').trim();
        const aria = (b.getAttribute('aria-label') || '').trim();
        if (
          /^(重新编译|编译中|正在编译|Recompile|Compiling)/i.test(txt) ||
          /(重新编译|Recompile)/i.test(aria) ||
          b.classList.contains('btn-recompile')
        ) {
          return b;
        }
      }
      return null;
    }

    function syncCompileStatus() {
      if (!document.documentElement.hasAttribute('data-xin-zen')) return;
      const nativeBtn = findNativeRecompileBtn();
      const pdfRoot = document.querySelector('[data-panel-id="ide-redesign-pdf-panel"]');
      let isCompiling = false;
      if (nativeBtn) {
        const t = (nativeBtn.textContent || '').trim();
        if (
          nativeBtn.disabled ||
          nativeBtn.getAttribute('aria-disabled') === 'true' ||
          /编译中|正在编译|Compiling/i.test(t) ||
          nativeBtn.querySelector('.fa-spin, .spinner-border, [class*="spinner"]')
        ) {
          isCompiling = true;
        }
      }
      let hasError = false;
      if (pdfRoot) {
        const errBadge = pdfRoot.querySelector('.badge-danger, .bg-danger, [class*="error-badge"], [class*="logs-errors"]');
        if (errBadge && (errBadge.textContent || '').trim() !== '' && (errBadge.textContent || '').trim() !== '0') {
          hasError = true;
        }
      }

      if (isCompiling) {
        wasCompiling = true;
        clearTimeout(doneFlashTimer);
        compileDot.dataset.state = 'compiling';
        compileLbl.textContent = zh ? '编译中…' : 'Compiling…';
      } else {
        if (wasCompiling) {
          wasCompiling = false;
          window.dispatchEvent(new Event('xin-project-compiled'));
          compileDot.dataset.state = hasError ? 'error' : 'ready';
          compileLbl.textContent = hasError ? (zh ? '编译有误' : 'Compile Error') : (zh ? '已更新' : 'Updated');
          clearTimeout(doneFlashTimer);
          doneFlashTimer = setTimeout(() => {
            compileLbl.textContent = zh ? '重新编译' : 'Recompile';
          }, 2000);
        } else if (!doneFlashTimer) {
          compileDot.dataset.state = hasError ? 'error' : 'ready';
          compileLbl.textContent = zh ? '重新编译' : 'Recompile';
        }
      }
    }

    compileBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nativeBtn = findNativeRecompileBtn();
      if (nativeBtn && !nativeBtn.disabled) {
        nativeBtn.click();
        wasCompiling = true;
        compileDot.dataset.state = 'compiling';
        compileLbl.textContent = zh ? '编译中…' : 'Compiling…';
        setTimeout(syncCompileStatus, 300);
      } else {
        const cmContent = document.querySelector('.cm-editor .cm-content');
        if (cmContent) {
          cmContent.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', ctrlKey: true, bubbles: true }));
        }
      }
    });

    let compilePoll = 0;
    function setZen(mode) {
      if (!mode) {
        document.documentElement.removeAttribute('data-xin-zen');
        document.documentElement.classList.remove('xin-zen-typing');
        if (compilePoll) { clearInterval(compilePoll); compilePoll = 0; }
        if (document.fullscreenElement) {
          try { document.exitFullscreen(); } catch (_) {}
        }
      } else {
        document.documentElement.setAttribute('data-xin-zen', mode);
        bar.querySelectorAll('[data-zen-mode]').forEach(b => b.classList.toggle('active', b.dataset.zenMode === mode));
        syncCompileStatus();
        if (!compilePoll) compilePoll = setInterval(syncCompileStatus, 500);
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
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S') && document.documentElement.hasAttribute('data-xin-zen')) {
        setTimeout(syncCompileStatus, 180);
      }
      if (e.key === 'Escape' && document.documentElement.hasAttribute('data-xin-zen') && !document.querySelector('.modal.show') && !document.querySelector('#xin-fig-lightbox.open')) {
        setZen(null);
        return;
      }
      if (document.documentElement.hasAttribute('data-xin-zen') && !e.altKey && !e.ctrlKey && !e.metaKey) {
        document.documentElement.classList.add('xin-zen-typing');
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => document.documentElement.classList.remove('xin-zen-typing'), 1800);
      }
    });

    // Inject crisp monochrome fullscreen icon button in BOTH:
    //   1) Always-visible right edge of .editor-tabs-container (#xin-tabs-zen-btn) — never hidden when toolbar collapses!
    //   2) .ol-cm-toolbar right group (#xin-zen-btn)
    const FULLSCREEN_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/></svg>';
    function injectZenBtn() {
      const tabsBar = document.querySelector('.editor-tabs-container');
      if (tabsBar && !tabsBar.querySelector('#xin-tabs-zen-btn')) {
        const tBtn = document.createElement('button');
        tBtn.id = 'xin-tabs-zen-btn';
        tBtn.type = 'button';
        tBtn.title = zh ? '进入专注全屏模式 (Alt+Z)' : 'Enter Zen Fullscreen (Alt+Z)';
        tBtn.setAttribute('aria-label', tBtn.title);
        tBtn.innerHTML = FULLSCREEN_SVG;
        tBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          setZen('1');
        });
        tabsBar.appendChild(tBtn);
      }

      const toolbar = document.querySelector('.ol-cm-toolbar');
      if (!toolbar || toolbar.querySelector('#xin-zen-btn')) return;
      const searchBtn = toolbar.querySelector('button[aria-label*="搜索"], button[aria-label*="查找"], button[aria-label*="Search" i], button[aria-label*="Find" i]');
      const modeSw = toolbar.querySelector('.review-mode-switcher-container, .review-mode-switcher');
      const anchor = searchBtn || modeSw;
      const host = (anchor && anchor.parentElement) || toolbar.lastElementChild || toolbar;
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
      if (anchor && anchor.parentElement === host) {
        anchor.insertAdjacentElement('afterend', btn);
      } else {
        host.appendChild(btn);
      }
    }
    injectZenBtn();
    const mo = new MutationObserver(() => injectZenBtn());
    mo.observe(document.body, { childList: true, subtree: true });
  }

  function mountVisualReviewMarginNotes() {
    if (!/^\/project\/[a-f0-9]{24}/i.test(location.pathname)) return;
    const isZh = () => {
      const m = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
      return ((m && m.getAttribute('content')) || document.documentElement.lang || '').toLowerCase().startsWith('zh');
    };

    let chProbeWidth = 0;
    let observedScroller = null;
    let ro = null;
    let navIndex = -1;
    let rafId = 0;

    function getMainCmView(editorEl) {
      if (!editorEl) return null;
      const content = editorEl.querySelector('.cm-content');
      if (content && content.cmView && content.cmView.view) return content.cmView.view;
      if (editorEl.cmView && editorEl.cmView.view) return editorEl.cmView.view;
      const nodes = [editorEl, content].filter(Boolean);
      for (const nd of nodes) {
        const fk = Object.keys(nd).find(k => k.startsWith('__reactFiber$'));
        let cur = fk ? nd[fk] : null;
        for (let i = 0; cur && i < 16; i++, cur = cur.return) {
          const p = cur.memoizedProps;
          if (p && p.view && p.view.state && p.view.dispatch) return p.view;
        }
      }
      return null;
    }

    function measureChWidth(contentEl) {
      if (!contentEl) return 8.2;
      if (chProbeWidth > 4) return chProbeWidth;
      try {
        const span = document.createElement('span');
        span.textContent = '0000000000';
        span.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;white-space:nowrap;font:inherit;';
        contentEl.appendChild(span);
        const w = span.getBoundingClientRect().width / 10;
        span.remove();
        if (w > 4 && w < 24) chProbeWidth = w;
      } catch (_) {}
      return chProbeWidth || 8.2;
    }

    function extractEntryProps(entryEl) {
      const fk = Object.keys(entryEl).find(k => k.startsWith('__reactFiber$'));
      let cur = fk ? entryEl[fk] : null;
      for (let i = 0; cur && i < 10; i++, cur = cur.return) {
        const p = cur.memoizedProps;
        if (p && (p.op || typeof p.position === 'number')) {
          return { op: p.op || null, position: typeof p.position === 'number' ? p.position : Number(entryEl.dataset.pos || 0) };
        }
      }
      return { op: null, position: Number(entryEl.dataset.pos || 0) };
    }

    function applyValueToTextarea(ta, promptText) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value');
      if (setter && setter.set) setter.set.call(ta, promptText);
      else ta.value = promptText;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.dispatchEvent(new Event('change', { bubbles: true }));
      ta.focus();
      try { ta.setSelectionRange(promptText.length, promptText.length); } catch (_) {}
    }

    function fillAiComposer(promptText) {
      const tryFill = (attempt) => {
        const panel = document.querySelector('[data-assistant-panel]');
        const ta = panel && panel.querySelector('textarea');
        if (ta && panel.offsetParent !== null) {
          applyValueToTextarea(ta, promptText);
          // Re-verify after React processes CodeMirror selectionNote re-render
          setTimeout(() => {
            const panel2 = document.querySelector('[data-assistant-panel]');
            const ta2 = panel2 && panel2.querySelector('textarea');
            if (ta2 && (!ta2.value || !ta2.value.trim())) {
              applyValueToTextarea(ta2, promptText);
            }
          }, 90);
          const box = ta.closest('.rounded') || ta.parentElement;
          if (box) {
            box.classList.remove('xin-ai-composer-flash');
            void box.offsetWidth;
            box.classList.add('xin-ai-composer-flash');
          }
          return;
        }
        if (attempt === 0) {
          window.dispatchEvent(new CustomEvent('ui:select-rail-tab', { detail: { tab: 'workbench', open: true } }));
          const aiTab = document.querySelector('[role="tab"][aria-label*="AI" i], [role="tab"][data-rr-ui-event-key="workbench"]');
          if (aiTab && (!panel || panel.offsetParent === null)) aiTab.click();
        }
        if (attempt < 10) {
          setTimeout(() => tryFill(attempt + 1), 70);
        }
      };
      // Yield 45ms so CodeMirror selectionNote updates Composer props first
      setTimeout(() => tryFill(0), 45);
    }

    function handleSendEntryToAi(entryEl, editorEl) {
      const zh = isZh();
      const { op, position } = extractEntryProps(entryEl);
      const view = getMainCmView(editorEl);
      let lineNo = 1;
      let snippet = '';
      if (view && view.state && view.state.doc) {
        const doc = view.state.doc;
        const docLen = doc.length;
        let from = Math.max(0, Math.min(docLen, (op && typeof op.p === 'number') ? op.p : position));
        let opLen = 0;
        if (op) {
          if (typeof op.c === 'string') opLen = op.c.length;
          else if (typeof op.i === 'string') opLen = op.i.length;
          else if (typeof op.l === 'number') opLen = op.l;
        }
        let to = Math.max(from, Math.min(docLen, from + opLen));
        const lineObj = doc.lineAt(from);
        lineNo = lineObj.number;
        if (to === from) {
          from = lineObj.from;
          to = lineObj.to;
        }
        snippet = doc.sliceString(from, to).trim();
        try {
          view.dispatch({ selection: { anchor: from, head: to } });
        } catch (_) {}
      }

      const commentBodies = Array.from(entryEl.querySelectorAll('.review-panel-comment-body'))
        .map(el => (el.textContent || '').trim())
        .filter(Boolean);
      const changeBody = (entryEl.querySelector('.review-panel-change-body')?.textContent || '').trim();
      const noteText = commentBodies.length ? commentBodies.join(' / ') : changeBody;

      const trimmedSnippet = snippet.length > 220 ? snippet.slice(0, 220) + '…' : snippet;
      let prompt;
      if (zh) {
        prompt = `请根据第 ${lineNo} 行的审阅批注修改此处内容：\n【审阅意见】${noteText || '请润色并优化此处表述'}`;
        if (trimmedSnippet) prompt += `\n【原文片段】${trimmedSnippet}`;
      } else {
        prompt = `Please revise line ${lineNo} according to this review comment:\n[Comment] ${noteText || 'Improve clarity here'}`;
        if (trimmedSnippet) prompt += `\n[Excerpt] ${trimmedSnippet}`;
      }
      fillAiComposer(prompt);
    }

    const RM_COLLAPSED_KEY = 'xin_ol_rm_collapsed';
    let globalCollapsed = localStorage.getItem(RM_COLLAPSED_KEY) === '1';
    const foldedEntryKeys = new Set();

    function getEntryStableKey(entryEl) {
      if (!entryEl) return '';
      const fk = Object.keys(entryEl).find(k => k.startsWith('__reactFiber$'));
      let cur = fk ? entryEl[fk] : null;
      for (let i = 0; cur && i < 10; i++, cur = cur.return) {
        if (cur.key) return 'k:' + String(cur.key);
        const p = cur.memoizedProps;
        if (p && p.entryId) return 'id:' + String(p.entryId);
        if (p && p.op && p.op.t) return 't:' + String(p.op.t);
      }
      const pos = entryEl.dataset.pos || '';
      const body = (entryEl.querySelector('.review-panel-comment-body, .review-panel-change-body')?.textContent || '').trim().slice(0, 32);
      return `p:${pos}:${body}`;
    }

    function setEntryFolded(entryEl, folded) {
      const key = getEntryStableKey(entryEl);
      if (folded) {
        if (key) foldedEntryKeys.add(key);
        entryEl.setAttribute('data-xin-folded', '1');
      } else {
        if (key) foldedEntryKeys.delete(key);
        entryEl.removeAttribute('data-xin-folded');
      }
    }

    function injectAiButtons(miniPanel, editorEl) {
      const zh = isZh();
      const entries = miniPanel.querySelectorAll('.review-panel-entry');
      entries.forEach(entry => {
        const key = getEntryStableKey(entry);
        if (key && foldedEntryKeys.has(key)) {
          if (entry.getAttribute('data-xin-folded') !== '1') entry.setAttribute('data-xin-folded', '1');
        } else if (entry.hasAttribute('data-xin-folded')) {
          entry.removeAttribute('data-xin-folded');
        }

        const host =
          entry.querySelector('.review-panel-entry-actions') ||
          entry.querySelector('.review-panel-entry-header');
        if (!host) return;

        if (!entry.querySelector('.xin-rm-ai-btn')) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'xin-rm-ai-btn';
          btn.title = zh ? '一键将原文片段与批注发给 AI 助手修改' : 'Send excerpt & review note to AI Assistant';
          btn.textContent = zh ? '✦ AI' : '✦ AI';
          btn.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
          btn.addEventListener('mousedown', (e) => { e.stopPropagation(); });
          btn.addEventListener('mouseup', (e) => { e.stopPropagation(); });
          btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            handleSendEntryToAi(entry, editorEl);
          });
          host.insertBefore(btn, host.firstChild);
        }

        if (!entry.querySelector('.xin-rm-fold-btn')) {
          const foldBtn = document.createElement('button');
          foldBtn.type = 'button';
          foldBtn.className = 'xin-rm-fold-btn';
          foldBtn.title = zh ? '收起此条批注卡片' : 'Collapse comment card';
          foldBtn.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7"/></svg>';
          foldBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
          foldBtn.addEventListener('mousedown', (e) => { e.stopPropagation(); });
          foldBtn.addEventListener('mouseup', (e) => { e.stopPropagation(); });
          foldBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            setEntryFolded(entry, true);
            scheduleSync();
          });
          host.appendChild(foldBtn);
        }

        if (!entry.querySelector('.xin-rm-unfold-pin')) {
          const pin = document.createElement('button');
          pin.type = 'button';
          pin.className = 'xin-rm-unfold-pin';
          pin.title = zh ? '点击展开批注卡片' : 'Expand comment card';
          pin.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v7.5H6l-3.5 2.5V3.5z"/></svg><span>${zh ? '展开' : 'Open'}</span>`;
          pin.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
          pin.addEventListener('mousedown', (e) => { e.stopPropagation(); });
          pin.addEventListener('mouseup', (e) => { e.stopPropagation(); });
          pin.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            setEntryFolded(entry, false);
            scheduleSync();
          });
          entry.appendChild(pin);
        }
      });
    }

    function updateNavPillState(pill, count) {
      if (!pill) return;
      const zh = isZh();
      const lbl = pill.querySelector('.xrn-label');
      if (lbl) lbl.textContent = zh ? `批注 ${count}` : `${count}`;
      pill.classList.toggle('is-collapsed', globalCollapsed);
      const foldAllBtn = pill.querySelector('.xrn-fold-all');
      if (foldAllBtn) {
        foldAllBtn.title = globalCollapsed
          ? (zh ? '展开右侧批注卡片' : 'Expand margin comment cards')
          : (zh ? '折叠全部批注为侧边微角标' : 'Collapse margin comments to pins');
        foldAllBtn.innerHTML = globalCollapsed
          ? '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="1.8" y="2.2" width="10.4" height="9.6" rx="1.6"/><path d="M8.5 2.2v9.6M6.6 5.4L4.9 7l1.7 1.6"/></svg>'
          : '<svg viewBox="0 0 14 14" aria-hidden="true"><rect x="1.8" y="2.2" width="10.4" height="9.6" rx="1.6"/><path d="M8.5 2.2v9.6M5.1 5.4L6.8 7 5.1 8.6"/></svg>';
      }
    }

    function ensureNavPill() {
      const tabsBar = document.querySelector('.editor-tabs-container');
      if (!tabsBar) return null;
      let pill = tabsBar.querySelector('#xin-rm-nav-pill');
      if (!pill) {
        const zh = isZh();
        pill = document.createElement('div');
        pill.id = 'xin-rm-nav-pill';
        pill.innerHTML = `
          <span class="xrn-count" title="${zh ? '点击跳转到待处理审阅批注' : 'Jump to review comment'}">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h11v7.5H6l-3.5 2.5V3.5z"/></svg>
            <span class="xrn-label"></span>
          </span>
          <button type="button" class="xrn-step" data-dir="-1" title="${zh ? '上一处批注' : 'Previous comment'}">▴</button>
          <button type="button" class="xrn-step" data-dir="1" title="${zh ? '下一处批注' : 'Next comment'}">▾</button>
          <span class="xrn-sep"></span>
          <button type="button" class="xrn-fold-all"></button>
        `;
        const jump = (dir) => {
          const editor = document.querySelector('.cm-editor.ol-cm-parsed');
          const scroller = editor && editor.querySelector('.cm-scroller');
          const entries = editor
            ? Array.from(editor.querySelectorAll('.review-panel-mini .review-panel-entry'))
                .sort((a, b) => Number(a.dataset.pos || 0) - Number(b.dataset.pos || 0))
            : [];
          if (!entries.length || !scroller) return;
          navIndex = (navIndex + dir + entries.length) % entries.length;
          const target = entries[navIndex];
          setEntryFolded(target, false);
          const top = parseFloat(target.style.top || target.dataset.top || '0') || 0;
          scroller.scrollTo({ top: Math.max(0, top - scroller.clientHeight * 0.32), behavior: 'smooth' });
          entries.forEach(el => el.classList.remove('xin-rm-flash'));
          target.classList.add('xin-rm-flash');
          setTimeout(() => target.classList.remove('xin-rm-flash'), 1600);
          const view = getMainCmView(editor);
          const { op, position } = extractEntryProps(target);
          if (view && view.state) {
            const pos = Math.max(0, Math.min(view.state.doc.length, (op && typeof op.p === 'number') ? op.p : position));
            try { view.dispatch({ selection: { anchor: pos } }); } catch (_) {}
          }
          scheduleSync();
        };
        pill.querySelector('.xrn-count').addEventListener('click', () => jump(1));
        pill.querySelectorAll('.xrn-step').forEach(b => {
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            jump(Number(b.getAttribute('data-dir')) || 1);
          });
        });
        pill.querySelector('.xrn-fold-all').addEventListener('click', (e) => {
          e.stopPropagation();
          globalCollapsed = !globalCollapsed;
          localStorage.setItem(RM_COLLAPSED_KEY, globalCollapsed ? '1' : '0');
          if (!globalCollapsed) {
            foldedEntryKeys.clear();
            document.querySelectorAll('.cm-editor.ol-cm-parsed .review-panel-entry[data-xin-folded]')
              .forEach(el => el.removeAttribute('data-xin-folded'));
          }
          scheduleSync();
        });
        const zenBtn = tabsBar.querySelector('#xin-tabs-zen-btn');
        if (zenBtn && zenBtn.parentElement === tabsBar) {
          tabsBar.insertBefore(pill, zenBtn);
        } else {
          tabsBar.appendChild(pill);
        }
      }
      return pill;
    }

    let lastModeSig = '';
    function syncLayout() {
      rafId = 0;
      const pill = ensureNavPill();
      const editor = document.querySelector('.cm-editor');
      const isVisual = !!(editor && editor.classList.contains('ol-cm-parsed'));
      const miniPanel = isVisual ? editor.querySelector('.review-panel-container.review-panel-mini') : null;
      const entries = miniPanel ? miniPanel.querySelectorAll('.review-panel-entry') : [];
      const count = entries.length;

      if (!isVisual || !miniPanel || count === 0) {
        if (editor) {
          editor.removeAttribute('data-xin-rm');
          editor.removeAttribute('data-xin-rm-shift');
        }
        if (pill) pill.classList.remove('visible');
        lastModeSig = '';
        return;
      }

      if (pill) {
        updateNavPillState(pill, count);
        pill.classList.add('visible');
      }

      injectAiButtons(miniPanel, editor);

      const scroller = editor.querySelector('.cm-scroller');
      const content = editor.querySelector('.cm-content');
      const gutters = editor.querySelector('.cm-gutters');
      if (!scroller || !content) return;

      const scrollerW = scroller.clientWidth;
      const gutterW = (gutters && gutters.offsetWidth) || 0;
      const availW = scrollerW - gutterW;
      const chW = measureChWidth(content);
      const proseTargetW = Math.min(availW * 0.84, 95 * chW);
      const natPad = Math.max((availW - proseTargetW) / 2, availW * 0.08);
      const isMobileDrawer = document.documentElement.hasAttribute('data-xin-mobile');
      const allCardsFolded = Array.from(entries).every(el => el.getAttribute('data-xin-folded') === '1');

      let mode = 'pill';
      let shift = '0';
      let cardW = 224;
      let rightPx = 12;
      let pl = 0;
      let pr = 0;

      if (globalCollapsed || isMobileDrawer || availW < 760) {
        // Globally collapsed or very narrow editor pane: show non-overlapping right-edge pins
        mode = 'pill';
        shift = '0';
      } else if (allCardsFolded) {
        // Every individual card was collapsed by user: restore full centered prose & show compact pins
        mode = 'full';
        shift = '0';
        cardW = 72;
        rightPx = 10;
      } else if (natPad >= 246) {
        // Wide natural margin (>= 246px): card fits inside natural right margin, but still enforce pr >= cardW + rightPx + 18 to guarantee zero overlap!
        mode = 'full';
        cardW = Math.min(244, Math.max(202, Math.floor(natPad - 28)));
        rightPx = Math.max(12, Math.floor(natPad - cardW - 16));
        const minSafePr = cardW + rightPx + 18;
        if (natPad < minSafePr) {
          shift = '1';
          pr = minSafePr;
          pl = Math.max(28, Math.floor(natPad));
        }
      } else {
        // Medium / narrow desktop editor (760px <= availW < ~1380px): reserve dedicated right margin so prose wraps strictly to the left of the card (0px overlap!)
        mode = 'full';
        shift = '1';
        cardW = availW >= 960 ? 220 : 204;
        rightPx = 10;
        pr = cardW + rightPx + 18;
        pl = availW >= 960 ? 34 : 20;
      }

      if (editor.getAttribute('data-xin-rm') !== mode) editor.setAttribute('data-xin-rm', mode);
      if (shift === '1') {
        editor.setAttribute('data-xin-rm-shift', '1');
        editor.style.setProperty('--xin-rm-pl', pl + 'px');
        editor.style.setProperty('--xin-rm-pr', pr + 'px');
      } else {
        editor.removeAttribute('data-xin-rm-shift');
        editor.style.removeProperty('--xin-rm-pl');
        editor.style.removeProperty('--xin-rm-pr');
      }

      if (mode === 'full') {
        editor.style.setProperty('--xin-rm-width', cardW + 'px');
        editor.style.setProperty('--xin-rm-right', rightPx + 'px');
      }

      // Ask Overleaf's native positionItems() to prevent vertical card overlap once cards expand
      const sig = `${mode}:${count}:${cardW}`;
      if (sig !== lastModeSig) {
        lastModeSig = sig;
        if (mode === 'full') {
          setTimeout(() => {
            const posHost = miniPanel.querySelector('#review-panel-current-file > div:not(.review-panel-empty-state)');
            if (posHost) posHost.dispatchEvent(new Event('review-panel:position'));
          }, 60);
        }
      }

      if (scroller !== observedScroller) {
        if (ro && observedScroller) ro.disconnect();
        observedScroller = scroller;
        if ('ResizeObserver' in window) {
          ro = new ResizeObserver(() => scheduleSync());
          ro.observe(scroller);
        }
      }
    }

    function scheduleSync() {
      if (rafId) return;
      rafId = requestAnimationFrame(syncLayout);
    }

    const mo = new MutationObserver(scheduleSync);
    mo.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class']
    });
    window.addEventListener('resize', scheduleSync);
    scheduleSync();
  }

  function mountHoverPeek() {
    const mProj = location.pathname.match(/^\/project\/([a-f0-9]{24})/i);
    if (!mProj || document.getElementById('xin-hover-peek')) return;
    const PROJECT_ID = mProj[1];
    const zh = (() => {
      const m = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
      return ((m && m.getAttribute('content')) || document.documentElement.lang || '').toLowerCase().startsWith('zh');
    })();

    const card = document.createElement('div');
    card.id = 'xin-hover-peek';
    document.body.appendChild(card);

    function esc(s) {
      return String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function getFiberFromEl(el) {
      if (!el) return null;
      const k = Object.keys(el).find((x) => x.startsWith('__reactFiber$') || x.startsWith('__reactInternalInstance$'));
      return k ? el[k] : null;
    }

    function collectProjectTextDocs() {
      const flatten = (folder, prefix = '', out = []) => {
        if (!folder) return out;
        (folder.docs || []).forEach((d) => {
          const id = d._id || d.id;
          const name = d.name || '';
          if (id && name && /\.(tex|bib|bbl)$/i.test(name)) {
            out.push({ id, name, path: prefix ? `${prefix}/${name}` : name });
          }
        });
        (folder.folders || []).forEach((sub) => {
          if (sub && sub.name) flatten(sub, prefix ? `${prefix}/${sub.name}` : sub.name, out);
        });
        return out;
      };
      const anchors = [
        document.querySelector('.ide-redesign-editor-container'),
        document.querySelector('.ide-redesign-main'),
        document.querySelector('.file-tree'),
      ].filter(Boolean);
      for (const el of anchors) {
        let f = getFiberFromEl(el);
        let depth = 0;
        while (f && depth < 130) {
          const mp = f.memoizedProps;
          if (mp && mp.value && mp.value.fileTreeData && Array.isArray(mp.value.fileTreeData.docs)) {
            return flatten(mp.value.fileTreeData);
          }
          let h = f.memoizedState;
          let s = 0;
          while (h && s < 25) {
            const v = h.memoizedState;
            if (v && typeof v === 'object') {
              if (v.fileTreeData && Array.isArray(v.fileTreeData.docs)) return flatten(v.fileTreeData);
              if (Array.isArray(v.docs) && Array.isArray(v.folders)) return flatten(v);
            }
            h = h.next;
            s++;
          }
          f = f.return;
          depth++;
        }
      }
      return [];
    }

    function readBalancedBraces(str, openBraceIdx) {
      if (str[openBraceIdx] !== '{') return null;
      let depth = 0;
      for (let i = openBraceIdx; i < str.length; i++) {
        const ch = str[i];
        if (ch === '\\') { i++; continue; }
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) return { content: str.slice(openBraceIdx + 1, i), endIdx: i };
        }
      }
      return { content: str.slice(openBraceIdx + 1), endIdx: str.length - 1 };
    }

    function stripLineComments(raw) {
      return raw.split('\n').map((ln) => {
        for (let i = 0; i < ln.length; i++) {
          if (ln[i] === '%' && (i === 0 || ln[i - 1] !== '\\')) return ln.slice(0, i);
        }
        return ln;
      }).join('\n');
    }

    function lineAtOffset(str, offset) {
      let ln = 1;
      for (let i = 0; i < offset && i < str.length; i++) {
        if (str.charCodeAt(i) === 10) ln++;
      }
      return ln;
    }

    const THM_BADGES_ZH = {
      theorem: '定理', thm: '定理',
      lemma: '引理', lem: '引理',
      proposition: '命题', prop: '命题',
      corollary: '推论', cor: '推论',
      definition: '定义', defn: '定义',
      remark: '注记', rem: '注记',
      assumption: '假设', assump: '假设',
      claim: '断言', example: '例', ex: '例', conjecture: '猜想'
    };
    const THM_NAMES_EN = {
      theorem: 'Theorem', thm: 'Theorem',
      lemma: 'Lemma', lem: 'Lemma',
      proposition: 'Proposition', prop: 'Proposition',
      corollary: 'Corollary', cor: 'Corollary',
      definition: 'Definition', defn: 'Definition',
      remark: 'Remark', rem: 'Remark',
      assumption: 'Assumption', assump: 'Assumption',
      claim: 'Claim', example: 'Example', ex: 'Example', conjecture: 'Conjecture'
    };

    function splitTopLevelRows(mathBody) {
      const rows = [];
      let cur = '';
      let envDepth = 0;
      for (let i = 0; i < mathBody.length; i++) {
        if (mathBody.startsWith('\\begin{', i)) envDepth++;
        else if (mathBody.startsWith('\\end{', i)) envDepth = Math.max(0, envDepth - 1);
        if (envDepth === 0 && mathBody[i] === '\\' && mathBody[i + 1] === '\\') {
          rows.push(cur);
          cur = '';
          i++;
          if (mathBody.slice(i + 1).match(/^\s*\[[^\]]*\]/)) {
            const m = mathBody.slice(i + 1).match(/^\s*\[[^\]]*\]/);
            i += m[0].length;
          }
          continue;
        }
        cur += mathBody[i];
      }
      if (cur.trim()) rows.push(cur);
      return rows;
    }

    function cleanEquationRow(tex) {
      let s = tex
        .replace(/\\label\s*\{[^}]*\}/g, '')
        .replace(/\\(?:nonumber|notag)\b/g, '')
        .replace(/\\tag\*?\s*\{[^}]*\}/g, '')
        .trim();
      if (s.includes('&') && !/\\begin\{(?:aligned|array|cases|pmatrix|bmatrix|matrix|split)/.test(s)) {
        s = `\\begin{aligned}${s}\\end{aligned}`;
      }
      return s;
    }

    function indexTexDocument(doc, rawText, labelsMap) {
      const clean = stripLineComments(rawText);
      const envBlocks = [];
      const envRe = /\\begin\{(equation\*?|align\*?|gather\*?|multline\*?|eqnarray\*?|flalign\*?|subequations|theorem\*?|thm\*?|lemma\*?|lem\*?|proposition\*?|prop\*?|corollary\*?|cor\*?|definition\*?|defn\*?|remark\*?|rem\*?|assumption\*?|assump\*?|claim\*?|example\*?|ex\*?|conjecture\*?|figure\*?|table\*?)\}(?:\[([^\]]*)\])?([\s\S]*?)\\end\{\1\}/gi;
      let m;
      while ((m = envRe.exec(clean)) !== null) {
        envBlocks.push({
          env: m[1].replace(/\*$/, '').toLowerCase(),
          opt: (m[2] || '').trim(),
          body: m[3],
          from: m.index,
          to: m.index + m[0].length
        });
      }
      // Also capture \[ ... \] blocks
      const bracketRe = /\\\[([\s\S]*?)\\\]/g;
      while ((m = bracketRe.exec(clean)) !== null) {
        envBlocks.push({
          env: 'equation',
          opt: '',
          body: m[1],
          from: m.index,
          to: m.index + m[0].length
        });
      }

      const labelRe = /\\label\s*\{([^}]+)\}/g;
      while ((m = labelRe.exec(clean)) !== null) {
        const key = m[1].trim();
        if (!key) continue;
        const pos = m.index;
        const line = lineAtOffset(clean, pos);

        // Find innermost enclosing block
        let best = null;
        for (let i = 0; i < envBlocks.length; i++) {
          const b = envBlocks[i];
          if (pos >= b.from && pos <= b.to) {
            if (!best || (b.to - b.from) < (best.to - best.from)) best = b;
          }
        }

        if (best) {
          if (/^(equation|align|gather|multline|eqnarray|flalign|subequations)$/.test(best.env)) {
            let mathLatex = '';
            if (/^(align|gather|eqnarray|flalign)$/.test(best.env)) {
              const rows = splitTopLevelRows(best.body);
              const hitRow = rows.find((r) => r.includes(`{${key}}`));
              mathLatex = cleanEquationRow(hitRow || best.body);
            } else if (best.env === 'subequations') {
              const inner = best.body
                .replace(/\\begin\{(?:equation|align|gather)\*?\}/g, '')
                .replace(/\\end\{(?:equation|align|gather)\*?\}/g, '')
                .trim();
              mathLatex = cleanEquationRow(inner);
            } else {
              mathLatex = cleanEquationRow(best.body);
            }
            labelsMap.set(key, {
              kind: 'eq',
              badge: zh ? '公式' : 'Equation',
              key,
              docId: doc.id,
              path: doc.path,
              line: lineAtOffset(clean, best.from),
              mathLatex
            });
            continue;
          }

          if (Object.prototype.hasOwnProperty.call(THM_NAMES_EN, best.env)) {
            const baseName = THM_NAMES_EN[best.env];
            const title = best.opt ? `${baseName} (${best.opt})` : baseName;
            const richBody = best.body.replace(/\\label\s*\{[^}]*\}/g, '').trim();
            labelsMap.set(key, {
              kind: 'thm',
              badge: zh ? (THM_BADGES_ZH[best.env] || '定理') : baseName,
              title,
              key,
              docId: doc.id,
              path: doc.path,
              line: lineAtOffset(clean, best.from),
              richBody
            });
            continue;
          }

          if (best.env === 'figure' || best.env === 'table') {
            const isTab = best.env === 'table';
            let caption = '';
            const capIdx = best.body.indexOf('\\caption');
            if (capIdx !== -1) {
              const braceIdx = best.body.indexOf('{', capIdx);
              if (braceIdx !== -1) {
                const br = readBalancedBraces(best.body, braceIdx);
                if (br) caption = br.content.replace(/\\label\s*\{[^}]*\}/g, '').trim();
              }
            }
            const gfxMatch = best.body.match(/\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}/);
            labelsMap.set(key, {
              kind: isTab ? 'tab' : 'fig',
              badge: isTab ? (zh ? '表格' : 'Table') : (zh ? '插图' : 'Figure'),
              title: gfxMatch ? gfxMatch[1].trim() : '',
              key,
              docId: doc.id,
              path: doc.path,
              line: lineAtOffset(clean, best.from),
              richBody: caption || (zh ? '（无图注标题）' : '(No caption)')
            });
            continue;
          }
        }

        // Fallback: Section / Subsection / Paragraph heading near \label{key}
        const windowBefore = clean.slice(Math.max(0, pos - 240), pos + 40);
        const secRe = /\\(part|chapter|section|subsection|subsubsection|paragraph)\*?\s*\{/g;
        let sm, lastSec = null;
        while ((sm = secRe.exec(windowBefore)) !== null) lastSec = sm;
        if (lastSec) {
          const absBrace = Math.max(0, pos - 240) + lastSec.index + lastSec[0].length - 1;
          const br = readBalancedBraces(clean, absBrace);
          const secTitle = br ? br.content.replace(/\\label\s*\{[^}]*\}/g, '').trim() : key;
          const afterPos = Math.max(m.index + m[0].length, br ? br.endIdx + 1 : pos);
          const tail = clean.slice(afterPos, afterPos + 320)
            .replace(/^\s*(?:\\[a-zA-Z]+\s*)+/, '')
            .trim()
            .split(/\n\s*\n/)[0] || '';
          labelsMap.set(key, {
            kind: 'sec',
            badge: zh ? '章节' : 'Section',
            title: secTitle,
            key,
            docId: doc.id,
            path: doc.path,
            line,
            richBody: tail.slice(0, 180) + (tail.length > 180 ? '…' : '')
          });
        } else {
          // Generic nearby context line
          const ctxStart = clean.lastIndexOf('\n', Math.max(0, pos - 120)) + 1;
          const ctxEnd = clean.indexOf('\n', pos + m[0].length);
          const snippet = clean.slice(ctxStart, ctxEnd === -1 ? pos + 160 : ctxEnd).replace(/\\label\s*\{[^}]*\}/g, '').trim();
          labelsMap.set(key, {
            kind: 'sec',
            badge: zh ? '标签' : 'Label',
            title: key,
            key,
            docId: doc.id,
            path: doc.path,
            line,
            richBody: snippet
          });
        }
      }
    }

    function cleanBibTexValue(s) {
      return String(s || '')
        .replace(/\s+/g, ' ')
        .replace(/\\["'^`~=.uvHcdbkrt]\{?([a-zA-Z])\}?/g, '$1')
        .replace(/[{}]/g, '')
        .replace(/---/g, '—')
        .replace(/--/g, '–')
        .replace(/~/g, ' ')
        .trim();
    }

    function indexBibDocument(doc, rawText, citesMap) {
      const entryRe = /@(\w+)\s*\{\s*([^,\s]+)\s*,/g;
      let m;
      while ((m = entryRe.exec(rawText)) !== null) {
        const type = m[1].toLowerCase();
        if (type === 'string' || type === 'preamble' || type === 'comment') continue;
        const key = m[2].trim();
        const openIdx = rawText.indexOf('{', m.index);
        const br = openIdx !== -1 ? readBalancedBraces(rawText, openIdx) : null;
        const body = br ? br.content : rawText.slice(m.index, m.index + 1200);
        const line = lineAtOffset(rawText, m.index);

        const fields = {};
        const fRe = /(\w+)\s*=\s*(\{|"|\d+)/g;
        let fm;
        while ((fm = fRe.exec(body)) !== null) {
          const fName = fm[1].toLowerCase();
          const delim = fm[2];
          const valStart = fm.index + fm[0].length - delim.length;
          if (delim === '{') {
            const vb = readBalancedBraces(body, valStart);
            if (vb) { fields[fName] = vb.content; fRe.lastIndex = vb.endIdx + 1; }
          } else if (delim === '"') {
            const endQ = body.indexOf('"', valStart + 1);
            if (endQ !== -1) { fields[fName] = body.slice(valStart + 1, endQ); fRe.lastIndex = endQ + 1; }
          } else {
            const numM = body.slice(valStart).match(/^\d+/);
            if (numM) fields[fName] = numM[0];
          }
        }

        citesMap.set(key, {
          kind: 'cite',
          badge: zh ? '文献' : 'Citation',
          key,
          docId: doc.id,
          path: doc.path,
          line,
          title: cleanBibTexValue(fields.title || ''),
          author: cleanBibTexValue(fields.author || ''),
          venue: cleanBibTexValue(fields.journal || fields.booktitle || fields.eprint || fields.publisher || ''),
          year: cleanBibTexValue(fields.year || '')
        });
      }
    }

    function indexBblDocument(doc, rawText, citesMap) {
      const itemRe = /\\bibitem(?:\[[^\]]*\])?\{([^}]+)\}([\s\S]*?)(?=\\bibitem\b|\\end\{thebibliography\}|$)/g;
      let m;
      while ((m = itemRe.exec(rawText)) !== null) {
        const key = m[1].trim();
        if (citesMap.has(key)) continue; // prefer structured .bib if already present
        const rawEntry = stripLineComments(m[2])
          .replace(/\\newblock\b/g, ' ')
          .replace(/\\(?:url|href)\{([^}]*)\}(?:\{([^}]*)\})?/g, (_, a, b) => b || a)
          .replace(/\\(?:emph|textit|textbf|textsc|textrm)\{([^{}]*)\}/g, '$1')
          .replace(/\\["'^`~=.uvHcdbkrt]\{?([a-zA-Z])\}?/g, '$1')
          .replace(/[{}]/g, '')
          .replace(/~/g, ' ')
          .replace(/---/g, '—')
          .replace(/--/g, '–')
          .replace(/\s+/g, ' ')
          .trim();
        citesMap.set(key, {
          kind: 'cite',
          badge: zh ? '文献' : 'Citation',
          key,
          docId: doc.id,
          path: doc.path,
          line: lineAtOffset(rawText, m.index),
          rawBbl: rawEntry
        });
      }
    }

    const PEEK_CACHE_KEY = `xin_peek_idx_v1_${PROJECT_ID}`;
    const indexState = {
      labels: new Map(),
      cites: new Map(),
      lastBuiltAt: 0,
      buildingPromise: null
    };

    // Hydrate cross-session Hover Peek index synchronously from localStorage (0ms weak-net/offline startup on iPad!)
    try {
      const rawSaved = localStorage.getItem(PEEK_CACHE_KEY);
      if (rawSaved) {
        const parsed = JSON.parse(rawSaved);
        if (parsed && Array.isArray(parsed.labels)) {
          parsed.labels.forEach(([k, v]) => indexState.labels.set(k, v));
        }
        if (parsed && Array.isArray(parsed.cites)) {
          parsed.cites.forEach(([k, v]) => indexState.cites.set(k, v));
        }
        if (indexState.labels.size > 0 || indexState.cites.size > 0) {
          indexState.lastBuiltAt = parsed.savedAt || (Date.now() - 60000);
        }
      }
    } catch (_) {}

    function persistPeekIndex() {
      try {
        const payload = JSON.stringify({
          savedAt: Date.now(),
          labels: Array.from(indexState.labels.entries()).slice(0, 800),
          cites: Array.from(indexState.cites.entries()).slice(0, 800)
        });
        if (payload.length < 450000) localStorage.setItem(PEEK_CACHE_KEY, payload);
      } catch (_) {}
    }

    window.addEventListener('xin-project-compiled', () => { indexState.lastBuiltAt = 0; });

    async function fetchDocText(docId) {
      const r = await fetch(`/project/${PROJECT_ID}/doc/${encodeURIComponent(docId)}/download`, { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.text();
    }

    function ensureProjectIndexed() {
      const now = Date.now();
      if (indexState.buildingPromise) return indexState.buildingPromise;
      const isDataSaver = document.documentElement.getAttribute('data-xin-datasaver') === 'true';
      const ttl = (isDataSaver || !navigator.onLine) ? 600000 : 90000;
      if (now - indexState.lastBuiltAt < ttl && (indexState.labels.size > 0 || indexState.cites.size > 0)) {
        // Also refresh live active editor buffer immediately so unsaved labels are always up-to-date
        refreshLiveEditorBuffer();
        return Promise.resolve(indexState);
      }

      indexState.buildingPromise = (async () => {
        try {
          if (!navigator.onLine && (indexState.labels.size > 0 || indexState.cites.size > 0)) {
            refreshLiveEditorBuffer();
            return indexState;
          }
          const docs = collectProjectTextDocs();
          const nextLabels = new Map();
          const nextCites = new Map();
          let cursor = 0;
          const workers = Array.from({ length: Math.min(isDataSaver ? 2 : 4, docs.length || 1) }, async () => {
            while (cursor < docs.length) {
              const doc = docs[cursor++];
              try {
                const txt = await fetchDocText(doc.id);
                if (/\.bib$/i.test(doc.name)) indexBibDocument(doc, txt, nextCites);
                else if (/\.bbl$/i.test(doc.name)) indexBblDocument(doc, txt, nextCites);
                else if (/\.tex$/i.test(doc.name)) indexTexDocument(doc, txt, nextLabels);
              } catch (_) {}
            }
          });
          await Promise.all(workers);
          if (nextLabels.size > 0) indexState.labels = nextLabels;
          if (nextCites.size > 0) indexState.cites = nextCites;
          refreshLiveEditorBuffer();
          indexState.lastBuiltAt = Date.now();
          persistPeekIndex();
        } finally {
          indexState.buildingPromise = null;
        }
        return indexState;
      })();
      return indexState.buildingPromise;
    }

    function refreshLiveEditorBuffer() {
      try {
        const cmContent = document.querySelector('.cm-editor .cm-content');
        const view = cmContent && cmContent.cmView && cmContent.cmView.view;
        if (!view || !view.state || !view.state.doc) return;
        const tabEl = document.querySelector('.editor-file-tab.tab-selected');
        let tabName = '';
        if (tabEl) {
          const c = tabEl.cloneNode(true);
          c.querySelectorAll('.material-symbols, .material-icons, svg, button').forEach((n) => n.remove());
          tabName = (c.textContent || '').trim();
        }
        const docs = collectProjectTextDocs();
        const matchDoc = docs.find((d) => tabName && (d.name === tabName || d.path.endsWith('/' + tabName))) || { id: '', name: tabName || 'current.tex', path: tabName || 'current.tex' };
        if (/\.tex$/i.test(matchDoc.name)) {
          indexTexDocument(matchDoc, view.state.doc.toString(), indexState.labels);
        }
      } catch (_) {}
    }

    async function renderRichLatexInto(container, texStr) {
      container.textContent = '';
      const s = String(texStr || '').trim();
      if (!s) return;

      // Tokenize display math (\[...\], $$...$$, \begin{equation|align|gather}...\end{...}) and inline math ($...$, \(...\))
      const tokenRe = /(\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\\begin\{(equation\*?|align\*?|gather\*?|multline\*?)\}[\s\S]*?\\end\{\2\}|\\\([\s\S]*?\\\)|\$(?:\\.|[^$\\])+\$)/g;
      let last = 0;
      let m;
      const parts = [];
      while ((m = tokenRe.exec(s)) !== null) {
        if (m.index > last) parts.push({ type: 'text', val: s.slice(last, m.index) });
        const raw = m[0];
        let isDisp = false;
        let inner = raw;
        if (raw.startsWith('\\[') && raw.endsWith('\\]')) { isDisp = true; inner = raw.slice(2, -2); }
        else if (raw.startsWith('$$') && raw.endsWith('$$')) { isDisp = true; inner = raw.slice(2, -2); }
        else if (raw.startsWith('\\begin{')) {
          isDisp = true;
          inner = cleanEquationRow(raw.replace(/^\\begin\{[^}]+\}/, '').replace(/\\end\{[^}]+\}$/, ''));
        } else if (raw.startsWith('\\(') && raw.endsWith('\\)')) {
          isDisp = false; inner = raw.slice(2, -2);
        } else if (raw.startsWith('$') && raw.endsWith('$')) {
          isDisp = false; inner = raw.slice(1, -1);
        }
        parts.push({ type: 'math', val: inner.trim(), display: isDisp });
        last = m.index + raw.length;
      }
      if (last < s.length) parts.push({ type: 'text', val: s.slice(last) });

      for (const p of parts) {
        if (p.type === 'text') {
          const cleaned = p.val
            .replace(/\\(?:emph|textit)\{([^{}]*)\}/g, '$1')
            .replace(/\\textbf\{([^{}]*)\}/g, '$1')
            .replace(/\\([%&#_])/g, '$1')
            .replace(/~/g, ' ')
            .replace(/---/g, '—')
            .replace(/--/g, '–')
            .replace(/\s+/g, ' ');
          if (cleaned) container.appendChild(document.createTextNode(cleaned));
        } else if (p.val) {
          const wrap = document.createElement(p.display ? 'div' : 'span');
          wrap.className = p.display ? 'xhp-math-block' : 'xhp-math-inline';
          container.appendChild(wrap);
          if (typeof window.__xinRenderMathSvg === 'function') {
            try {
              const svgEl = await window.__xinRenderMathSvg(p.val, p.display);
              if (svgEl) { wrap.replaceChildren(svgEl); continue; }
            } catch (_) {}
          }
          wrap.textContent = p.val;
          wrap.classList.add('xhp-math-fallback');
        }
      }
    }

    function jumpToDefinition(item) {
      hideCard();
      if (!item) return;

      const scrollLineInCurrentEditor = () => {
        const cmContent = document.querySelector('.cm-editor .cm-content');
        const view = cmContent && cmContent.cmView && cmContent.cmView.view;
        if (view && view.state && item.line >= 1 && item.line <= view.state.doc.lines) {
          const ln = view.state.doc.line(item.line);
          view.dispatch({ selection: { anchor: ln.from }, scrollIntoView: true });
          view.focus();
          return true;
        }
        return false;
      };

      // Check if target file is already active
      const tabEl = document.querySelector('.editor-file-tab.tab-selected');
      const activeText = tabEl ? (tabEl.textContent || '') : '';
      const baseName = (item.path || '').split('/').pop();
      if (baseName && activeText.includes(baseName)) {
        scrollLineInCurrentEditor();
        return;
      }

      // Open target doc via React Fiber EditorManagerContext.openDoc
      if (item.docId) {
        let opened = false;
        const anchors = [
          document.querySelector('.ide-redesign-editor-container'),
          document.querySelector('.ide-redesign-main'),
        ].filter(Boolean);
        for (const el of anchors) {
          let f = getFiberFromEl(el);
          let depth = 0;
          while (f && depth < 120) {
            const v = f.memoizedProps && f.memoizedProps.value;
            if (v && typeof v.openDoc === 'function') {
              try {
                v.openDoc({ _id: item.docId, id: item.docId, name: baseName });
                opened = true;
                break;
              } catch (_) {}
            }
            f = f.return;
            depth++;
          }
          if (opened) break;
        }
        if (!opened && baseName) {
          const treeNames = document.querySelectorAll('.file-tree-list .entity-name, .file-tree-list .item-name');
          for (const tn of treeNames) {
            if ((tn.textContent || '').trim() === baseName) { tn.click(); opened = true; break; }
          }
        }
        if (opened) {
          setTimeout(scrollLineInCurrentEditor, 420);
          setTimeout(scrollLineInCurrentEditor, 900);
        }
      }
    }

    function findHoveredRefPill(target) {
      if (!target || !(target instanceof HTMLElement)) return null;
      if (!target.closest('.cm-editor.ol-cm-parsed')) return null;
      if (target.closest('.ol-cm-label')) return null;

      // Check command span or span right after .ol-cm-icon-brace (with optional cm-widgetBuffer siblings)
      let el = target.closest('span');
      while (el && el.closest('.cm-editor.ol-cm-parsed')) {
        if (el.classList.contains('ol-cm-label') || el.classList.contains('ol-cm-brace')) return null;
        if (/\bol-cm-command-(?:eq)?ref\b|\bol-cm-command-c?ref\b|\bol-cm-command-autoref\b|\bol-cm-command-cite[a-z]*\b/i.test(el.className)) {
          return el;
        }
        let prev = el.previousElementSibling;
        let hops = 0;
        while (prev && prev.classList.contains('cm-widgetBuffer') && hops < 3) {
          prev = prev.previousElementSibling;
          hops++;
        }
        if (prev && prev.classList.contains('ol-cm-icon-brace')) {
          return el;
        }
        el = el.parentElement ? el.parentElement.closest('span') : null;
      }
      return null;
    }

    let hoverTimer = 0;
    let hideTimer = 0;
    let activePill = null;
    let renderSeq = 0;

    function positionCard(anchorRect) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cardRect = card.getBoundingClientRect();
      const cw = cardRect.width || 420;
      const ch = cardRect.height || 140;
      let left = Math.max(12, Math.min(vw - cw - 12, anchorRect.left + anchorRect.width / 2 - cw / 2));
      let top = anchorRect.bottom + 8;
      if (top + ch > vh - 14 && anchorRect.top - ch - 8 > 10) {
        top = anchorRect.top - ch - 8;
      }
      card.style.left = Math.round(left) + 'px';
      card.style.top = Math.round(top) + 'px';
    }

    function hideCard() {
      clearTimeout(hoverTimer);
      clearTimeout(hideTimer);
      activePill = null;
      card.classList.remove('open');
    }

    async function showPeekForPill(pillEl) {
      const rawKeys = (pillEl.textContent || '').replace(/[\u200B-\u200F\uFEFF]/g, '').trim();
      if (!rawKeys || rawKeys.length > 160) return;
      const keys = rawKeys.split(',').map((k) => k.trim()).filter(Boolean).slice(0, 4);
      if (!keys.length) return;

      const seq = ++renderSeq;
      activePill = pillEl;
      const anchorRect = pillEl.getBoundingClientRect();

      // Show instant lightweight loading state only if index hasn't been built yet
      if (indexState.lastBuiltAt === 0) {
        card.innerHTML = `<div class="xhp-loading">${zh ? '正在索引项目公式与文献…' : 'Indexing project references…'}</div>`;
        card.classList.add('open');
        positionCard(anchorRect);
      }

      await ensureProjectIndexed();
      if (seq !== renderSeq || activePill !== pillEl) return;

      const items = [];
      for (const k of keys) {
        const hit = indexState.labels.get(k) || indexState.cites.get(k);
        if (hit) items.push(hit);
        else items.push({ kind: 'missing', badge: zh ? '未找到' : 'Not Found', key: k });
      }

      card.textContent = '';
      for (let idx = 0; idx < items.length; idx++) {
        const it = items[idx];
        const block = document.createElement('div');
        block.className = 'xhp-item';

        const head = document.createElement('div');
        head.className = 'xhp-head';
        const left = document.createElement('div');
        left.className = 'xhp-head-left';
        left.innerHTML = `<span class="xhp-badge xhp-badge-${esc(it.kind)}">${esc(it.badge)}</span><code class="xhp-key">${esc(it.key)}</code>`;
        head.appendChild(left);

        if (it.path) {
          const right = document.createElement('div');
          right.className = 'xhp-head-right';
          const loc = document.createElement('span');
          loc.className = 'xhp-loc';
          loc.textContent = `${it.path.split('/').pop()}:${it.line}`;
          right.appendChild(loc);

          const jumpBtn = document.createElement('button');
          jumpBtn.type = 'button';
          jumpBtn.className = 'xhp-jump';
          jumpBtn.textContent = zh ? '定位 →' : 'Jump →';
          jumpBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            jumpToDefinition(it);
          });
          right.appendChild(jumpBtn);
          head.appendChild(right);
        }
        block.appendChild(head);

        const body = document.createElement('div');
        body.className = 'xhp-body';

        if (it.kind === 'eq') {
          const eqBox = document.createElement('div');
          eqBox.className = 'xhp-math-block';
          body.appendChild(eqBox);
          block.appendChild(body);
          card.appendChild(block);
          if (typeof window.__xinRenderMathSvg === 'function') {
            try {
              const svg = await window.__xinRenderMathSvg(it.mathLatex, true);
              if (svg) eqBox.replaceChildren(svg);
              else eqBox.textContent = it.mathLatex;
            } catch (_) {
              eqBox.textContent = it.mathLatex;
            }
          } else {
            eqBox.textContent = it.mathLatex;
          }
          continue;
        }

        if (it.kind === 'thm' || it.kind === 'sec' || it.kind === 'fig' || it.kind === 'tab') {
          if (it.title) {
            const tDiv = document.createElement('div');
            tDiv.className = 'xhp-title';
            await renderRichLatexInto(tDiv, it.title);
            body.appendChild(tDiv);
          }
          const cDiv = document.createElement('div');
          cDiv.className = 'xhp-prose';
          await renderRichLatexInto(cDiv, it.richBody);
          body.appendChild(cDiv);
        } else if (it.kind === 'cite') {
          if (it.title) {
            const tDiv = document.createElement('div');
            tDiv.className = 'xhp-cite-title';
            await renderRichLatexInto(tDiv, it.title);
            body.appendChild(tDiv);
            const metaParts = [it.author, it.venue, it.year].filter(Boolean);
            if (metaParts.length) {
              const mDiv = document.createElement('div');
              mDiv.className = 'xhp-cite-meta';
              mDiv.textContent = metaParts.join(' · ');
              body.appendChild(mDiv);
            }
          } else if (it.rawBbl) {
            const bDiv = document.createElement('div');
            bDiv.className = 'xhp-prose';
            await renderRichLatexInto(bDiv, it.rawBbl);
            body.appendChild(bDiv);
          }
        } else {
          body.textContent = zh ? '未在当前项目的 .tex / .bib / .bbl 文件中检索到该标签定义。' : 'Definition not found in project .tex / .bib / .bbl files.';
          body.classList.add('xhp-missing');
        }

        block.appendChild(body);
        card.appendChild(block);
      }

      if (seq !== renderSeq) return;
      card.classList.add('open');
      positionCard(pillEl.getBoundingClientRect());
    }

    document.addEventListener('mouseover', (e) => {
      if (card.contains(e.target)) {
        clearTimeout(hideTimer);
        return;
      }
      const pill = findHoveredRefPill(e.target);
      if (pill) {
        clearTimeout(hideTimer);
        if (pill === activePill && card.classList.contains('open')) return;
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(() => showPeekForPill(pill), 220);
      } else if (activePill) {
        clearTimeout(hoverTimer);
        clearTimeout(hideTimer);
        hideTimer = setTimeout(hideCard, 180);
      }
    });

    card.addEventListener('mouseleave', () => {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(hideCard, 180);
    });

    // Touch / iPad / Mobile Tap-to-Peek support (no mouse hover required!)
    const isCoarseOrTouch = () =>
      (window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches) ||
      window.innerWidth < 1024;

    document.addEventListener('pointerdown', (e) => {
      if (card.classList.contains('open') && !card.contains(e.target)) {
        const tappedPill = findHoveredRefPill(e.target);
        if (!tappedPill || tappedPill !== activePill) hideCard();
      }
      if (e.pointerType === 'touch' || isCoarseOrTouch()) {
        const pill = findHoveredRefPill(e.target);
        if (pill) {
          e.preventDefault();
          e.stopPropagation();
          clearTimeout(hoverTimer);
          clearTimeout(hideTimer);
          showPeekForPill(pill);
        }
      }
    }, true);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && card.classList.contains('open')) hideCard();
    });
    document.addEventListener('scroll', (e) => {
      if (card.classList.contains('open') && !card.contains(e.target)) hideCard();
    }, true);

    // Pre-index quietly 2.5s after opening project so first hover is 0ms instant!
    setTimeout(() => {
      if ('requestIdleCallback' in window) window.requestIdleCallback(() => ensureProjectIndexed(), { timeout: 3000 });
      else ensureProjectIndexed();
    }, 2500);
  }

  function mountFileTreeEnhancer() {
    if (window.__xinFtMounted || !/^\/project\/[a-f0-9]{24}/i.test(location.pathname)) return;
    window.__xinFtMounted = true;
    const zh = (() => {
      const m = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
      return ((m && m.getAttribute('content')) || document.documentElement.lang || '').toLowerCase().startsWith('zh');
    })();

    const COLLAPSE_ALL_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6L8 2.8 11.5 6M4.5 10L8 13.2 11.5 10" transform="rotate(180 8 8)"/><line x1="3" y1="8" x2="13" y2="8"/></svg>';

    function classifyExt(name) {
      const m = String(name || '').trim().toLowerCase().match(/\.([a-z0-9]+)$/);
      const ext = m ? m[1] : '';
      if (ext === 'tex') return 'tex';
      if (ext === 'bib' || ext === 'bbl' || ext === 'bst') return 'bib';
      if (ext === 'pdf' || ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'svg' || ext === 'eps') return 'media';
      if (ext === 'sty' || ext === 'cls' || String(name).toLowerCase() === 'latexmkrc') return 'sty';
      return '';
    }

    function tagFileTreeItems() {
      // Tag panel-close ("close" icon) buttons inside rail headers so touch single-pane mode can hide them safely
      document.querySelectorAll('#ide-rail-tabs-tabpane-file-tree button, [data-assistant-panel] button').forEach((b) => {
        const sym = b.querySelector('.material-symbols, .material-icons');
        if (sym && (sym.textContent || '').trim() === 'close') {
          b.setAttribute('data-xin-rail-close', '1');
        }
      });

      // Tag "代码 | 可视化" segmented switch labels and "切换到 PDF" button inside .ol-cm-toolbar
      document.querySelectorAll('.ol-cm-toolbar .toggle-switch-label').forEach((el) => {
        const t = (el.textContent || '').trim();
        if (t === '可视化') {
          el.setAttribute('data-xin-ve-lbl', '1');
        } else if (t === '代码') {
          el.setAttribute('data-xin-code-lbl', '1');
        }
      });
      document.querySelectorAll('.ol-cm-toolbar .ol-toolbar-layout-right button').forEach((b) => {
        const sym = b.querySelector('.material-symbols, .material-icons');
        if (sym && (sym.textContent || '').trim() === 'picture_as_pdf') {
          b.setAttribute('data-xin-switch-pdf-btn', '1');
          const host = b.querySelector('.button-content') || b;
          Array.from(host.childNodes).forEach((n) => {
            if (n.nodeType === 3 && n.textContent.trim()) {
              const sp = document.createElement('span');
              sp.className = 'xin-switch-pdf-lbl';
              sp.textContent = n.textContent;
              host.replaceChild(sp, n);
            }
          });
        }
      });

      // Tag IDE topbar Share & Layout controls so narrow mobile screens keep every topbar action 100% in-bounds
      const topbar = document.querySelector('.ide-redesign-toolbar');
      if (topbar) {
        topbar.querySelectorAll('[data-xin-layout-ctrl]').forEach((el) => el.removeAttribute('data-xin-layout-ctrl'));
        let shareBtnEl = null;
        topbar.querySelectorAll('button').forEach((b) => {
          if (b.id === 'xin-skin-fab' || b.id === 'xin-net-pill') return;
          const sym = b.querySelector('.material-symbols, .material-icons');
          const symTxt = sym ? (sym.textContent || '').trim() : '';
          const aria = ((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '')).toLowerCase();
          const rawTxt = (b.textContent || '').trim();
          if (
            symTxt === 'person_add' ||
            symTxt === 'group_add' ||
            /共享|分享|\bshare\b/i.test(rawTxt) ||
            /共享|分享|\bshare\b/i.test(aria)
          ) {
            b.setAttribute('data-xin-share-btn', '1');
            shareBtnEl = b;
            const labelHost = b.querySelector('.button-content') || b;
            labelHost.classList.remove('xin-share-label');
            Array.from(labelHost.childNodes).forEach((n) => {
              if (n.nodeType === 3 && n.textContent.trim()) {
                const sp = document.createElement('span');
                sp.className = 'xin-share-label';
                sp.textContent = n.textContent;
                labelHost.replaceChild(sp, n);
              } else if (
                n.nodeType === 1 &&
                n !== sym &&
                !n.classList.contains('material-symbols') &&
                !n.classList.contains('material-icons') &&
                n.tagName.toLowerCase() !== 'svg' &&
                !n.querySelector('.material-symbols, .material-icons, svg')
              ) {
                n.classList.add('xin-share-label');
              }
            });
          } else if (
            /^(space_dashboard|view_quilt|view_sidebar|view_column|splitscreen|dashboard|grid_view)$/i.test(symTxt) ||
            /布局|版式|layout/i.test(aria)
          ) {
            // Only walk up if parent wraps ONLY this single Layout trigger button (never a shared multi-button group!)
            const target = (b.parentElement && b.parentElement !== topbar && b.parentElement.querySelectorAll('button').length === 1)
              ? b.parentElement
              : b;
            target.setAttribute('data-xin-layout-ctrl', '1');
          }
        });
        // Fallback if Layout button uses an inline SVG without aria-label: check immediate previous sibling of Share button (or its single-button wrapper)
        if (shareBtnEl && !topbar.querySelector('[data-xin-layout-ctrl="1"]')) {
          const shareUnit = (shareBtnEl.parentElement && shareBtnEl.parentElement.querySelectorAll('button').length === 1)
            ? shareBtnEl.parentElement
            : shareBtnEl;
          const prev = shareUnit.previousElementSibling;
          if (prev && prev.querySelectorAll('button').length <= 1 && !prev.classList.contains('xin-topbar-tools')) {
            const prevBtn = prev.tagName === 'BUTTON' ? prev : prev.querySelector('button');
            const prevSym = prevBtn && prevBtn.querySelector('.material-symbols, .material-icons');
            const prevSymTxt = prevSym ? (prevSym.textContent || '').trim() : '';
            const prevAria = prevBtn ? ((prevBtn.getAttribute('aria-label') || '') + ' ' + (prevBtn.getAttribute('title') || '')) : '';
            if (prevSymTxt !== 'history' && !/历史|history/i.test(prevAria)) {
              prev.setAttribute('data-xin-layout-ctrl', '1');
            }
          }
        }
      }

      const tree = document.querySelector('ul.file-tree-list');
      if (!tree) return;
      const items = tree.querySelectorAll('li[role="treeitem"], li.entity, li');
      items.forEach((li) => {
        if (li.hasAttribute('aria-expanded')) return; // folder item
        const nameEl = li.querySelector('.entity-name, .item-name, .file-tree-item-name');
        if (!nameEl) return;
        const kind = classifyExt(nameEl.textContent);
        if (kind) {
          if (li.getAttribute('data-xin-ext') !== kind) li.setAttribute('data-xin-ext', kind);
        } else if (li.hasAttribute('data-xin-ext')) {
          li.removeAttribute('data-xin-ext');
        }
      });

      // Inject "一键收起全部文件夹 / 展开章节" button into File Tree header actions
      const ftRoot = tree.closest('.ide-react-file-tree-panel, .file-tree-outline-panel-group, .file-tree')?.parentElement || document;
      const newFileBtn = ftRoot.querySelector(
        '.file-tree-toolbar-action-buttons button:first-child, button.file-tree-toolbar-action-button:first-child, button[aria-label*="新建文件"], button[aria-label*="New file" i], .rail-panel-header-actions button:first-child'
      );
      const actionsHost = newFileBtn && newFileBtn.parentElement;
      if (actionsHost && !actionsHost.querySelector('#xin-ft-collapse-btn')) {
        const btn = document.createElement('button');
        btn.id = 'xin-ft-collapse-btn';
        btn.type = 'button';
        const tip = zh
          ? '一键收起全部文件夹（若已全部收起，再次点击仅展开 sections 章节目录）'
          : 'Collapse all folders (click again to expand sections folder only)';
        btn.title = tip;
        btn.setAttribute('aria-label', tip);
        btn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><polyline points="4.5 2.5 8 6 11.5 2.5"/><line x1="3" y1="8" x2="13" y2="8"/><polyline points="4.5 13.5 8 10 11.5 13.5"/></svg>';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const curTree = document.querySelector('ul.file-tree-list');
          if (!curTree) return;
          const expandedFolders = Array.from(curTree.querySelectorAll('li[aria-expanded="true"]'));
          if (expandedFolders.length > 0) {
            // Collapse deepest first so React state updates cleanly
            expandedFolders.reverse().forEach((fLi) => {
              const toggle = fLi.querySelector('.folder-expand-collapse-button, button[aria-label*="收起"], button[aria-label*="Collapse" i]') || fLi.firstElementChild;
              if (toggle && typeof toggle.click === 'function') toggle.click();
              else fLi.click();
            });
          } else {
            // Smart-expand only chapter/section folders (skipping figures/supplement clutter)
            const collapsedFolders = Array.from(curTree.querySelectorAll('li[aria-expanded="false"]'));
            const chapterFolders = collapsedFolders.filter((fLi) => {
              const nm = (fLi.getAttribute('aria-label') || fLi.textContent || '').trim().toLowerCase();
              return /^(sections?|chapters?|text|src|body)$/i.test(nm);
            });
            const targets = chapterFolders.length ? chapterFolders : collapsedFolders.slice(0, 1);
            targets.forEach((fLi) => {
              const toggle = fLi.querySelector('.folder-expand-collapse-button, button') || fLi.firstElementChild;
              if (toggle && typeof toggle.click === 'function') toggle.click();
              else fLi.click();
            });
          }
        });
        actionsHost.insertBefore(btn, actionsHost.firstChild);
      }
    }

    let ftTimer = 0;
    const sched = () => {
      if (ftTimer) return;
      ftTimer = setTimeout(() => {
        ftTimer = 0;
        tagFileTreeItems();
      }, 150);
    };
    tagFileTreeItems();
    const mo = new MutationObserver(sched);
    mo.observe(document.body, { childList: true, subtree: true });
  }

  // Track live OT WebSocket instances early for weak-network disconnect detection
  const __xinSockets = new Set();
  if (typeof window.WebSocket === 'function' && !window.WebSocket.__xinWrapped) {
    const OrigWS = window.WebSocket;
    const WrappedWS = function (url, protocols) {
      const ws = protocols !== undefined ? new OrigWS(url, protocols) : new OrigWS(url);
      try {
        if (String(url || '').includes('socket.io') || String(url || '').includes(location.host)) {
          __xinSockets.add(ws);
          ws.addEventListener('open', () => window.dispatchEvent(new Event('xin-net-check')));
          ws.addEventListener('close', () => {
            __xinSockets.delete(ws);
            window.dispatchEvent(new Event('xin-net-check'));
          });
          ws.addEventListener('error', () => window.dispatchEvent(new Event('xin-net-check')));
        }
      } catch (_) {}
      return ws;
    };
    WrappedWS.prototype = OrigWS.prototype;
    Object.assign(WrappedWS, OrigWS);
    WrappedWS.__xinWrapped = true;
    window.WebSocket = WrappedWS;
  }

  function registerPwaServiceWorker() {
    // Sync html[lang] from Overleaf i18n meta tags if IDE template omitted html[lang]
    try {
      if (!document.documentElement.lang) {
        const m1 = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
        const m2 = document.querySelector('meta[name="ol-i18n"]');
        const raw = (m1 && m1.getAttribute('content')) || (m2 && m2.getAttribute('content')) || '';
        if (/zh/i.test(raw)) document.documentElement.lang = 'zh-CN';
      }
    } catch (_) {}

    // Ensure viewport meta exists with viewport-fit=cover on every route (Overleaf IDE omits viewport meta on /project/:id)
    try {
      let vp = document.querySelector('meta[name="viewport"]');
      if (!vp) {
        vp = document.createElement('meta');
        vp.name = 'viewport';
        document.head.appendChild(vp);
      }
      const curVp = vp.getAttribute('content') || '';
      if (!curVp.includes('viewport-fit=cover')) {
        vp.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes, viewport-fit=cover');
      }
    } catch (_) {}

    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  }

  function mountWeakNetworkGuard() {
    if (document.getElementById('xin-net-pill') || !/^\/project\/[a-f0-9]{24}/i.test(location.pathname)) return;
    const zh = (() => {
      const m = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
      return ((m && m.getAttribute('content')) || document.documentElement.lang || '').toLowerCase().startsWith('zh');
    })();

    const pill = document.createElement('button');
    pill.id = 'xin-net-pill';
    pill.type = 'button';
    pill.hidden = true;
    pill.className = 'xin-net-pill hidden';
    pill.innerHTML = '<span class="xnp-dot"></span><span class="xnp-txt"></span>';

    const saverBar = document.createElement('div');
    saverBar.id = 'xin-pdf-saver-bar';
    saverBar.innerHTML = `
      <span>${zh ? '省流模式：已暂停后台自动拉取大 PDF（点「重新编译」按需更新）' : 'Data Saver: Auto-PDF paused (click Recompile on demand)'}</span>
      <button type="button" id="xin-saver-off">${zh ? '关闭省流' : 'Turn Off'}</button>
    `;

    function setDataSaver(on) {
      localStorage.setItem(KEYS.dataSaver, on ? 'true' : 'false');
      applyState(getState());
      const dsInput = document.querySelector('#xs-datasaver');
      if (dsInput) dsInput.checked = on;
      window.dispatchEvent(new Event('xin-datasaver-changed'));
    }

    saverBar.querySelector('#xin-saver-off').addEventListener('click', () => setDataSaver(false));

    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      const curSaver = localStorage.getItem(KEYS.dataSaver) === 'true';
      if (pill.dataset.mode === 'weak' && !curSaver) {
        setDataSaver(true);
      } else {
        const skinPanel = document.getElementById('xin-skin-panel');
        if (skinPanel) skinPanel.classList.toggle('open');
      }
    });

    function ensureMountedInDOM() {
      const toolsBox = document.querySelector('.ide-redesign-toolbar .xin-topbar-tools');
      if (toolsBox && !toolsBox.contains(pill)) {
        toolsBox.insertBefore(pill, toolsBox.firstChild);
      }
      const pdfRoot = document.querySelector('[data-panel-id="ide-redesign-pdf-panel"] .pdf.full-size')
        || document.querySelector('.pdf.full-size')
        || document.querySelector('[data-panel-id="ide-redesign-pdf-panel"]');
      if (pdfRoot && !pdfRoot.contains(saverBar)) {
        const pdfToolbar = pdfRoot.querySelector('.toolbar-pdf, .pdf-toolbar');
        if (pdfToolbar && pdfToolbar.parentElement) {
          pdfToolbar.insertAdjacentElement('afterend', saverBar);
        } else {
          pdfRoot.appendChild(saverBar);
        }
      }
    }

    // Intercept Overleaf background auto-compile requests ONLY when Data-Saver is ON and user didn't click Recompile
    let manualCompileAllowedUntil = 0;
    document.addEventListener('pointerdown', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('button, a') : null;
      if (btn) {
        const txt = (btn.textContent || '') + ' ' + (btn.getAttribute('aria-label') || '');
        if (/编译|Recompile|#xin-zen-compile/i.test(txt) || btn.id === 'xin-zen-compile') {
          manualCompileAllowedUntil = Date.now() + 5000;
        }
      }
    }, true);
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S' || e.key === 'Enter')) {
        manualCompileAllowedUntil = Date.now() + 5000;
      }
    }, true);

    if (typeof window.fetch === 'function' && !window.fetch.__xinSaverWrapped) {
      const origFetch = window.fetch;
      const wrapped = function (input, init) {
        try {
          const url = typeof input === 'string' ? input : (input && input.url) || '';
          const method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
          if (
            method === 'POST' &&
            /\/project\/[a-f0-9]{24}\/compile\b/i.test(url) &&
            document.documentElement.getAttribute('data-xin-datasaver') === 'true' &&
            Date.now() > manualCompileAllowedUntil
          ) {
            let bodyStr = typeof (init && init.body) === 'string' ? init.body : '';
            if (bodyStr.includes('"autoCompile":true') || bodyStr.includes('auto')) {
              return Promise.resolve(new Response(JSON.stringify({ status: 'autocompile-paused-by-datasaver' }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' }
              }));
            }
          }
        } catch (_) {}
        return origFetch.apply(this, arguments);
      };
      wrapped.__xinSaverWrapped = true;
      window.fetch = wrapped;
    }

    const bootTime = Date.now();
    let wasDisconnected = false;
    let recoverTimer = 0;

    function evaluateNetStatus() {
      ensureMountedInDOM();
      const saverOn = document.documentElement.getAttribute('data-xin-datasaver') === 'true';
      saverBar.classList.toggle('visible', saverOn);

      const offline = !navigator.onLine;
      const olReconnectingBanner = Array.from(document.querySelectorAll('.connection-state-banner, .alert-warning, [class*="connection"]'))
        .some((el) => el.offsetParent !== null && /重连|断开|Reconnecting|Disconnected|Connection lost/i.test(el.textContent || ''));
      const hasOpenWs = Array.from(__xinSockets).some((ws) => ws.readyState === 1);
      const wsLost = (Date.now() - bootTime > 8000) && (__xinSockets.size > 0 ? !hasOpenWs : false);

      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      const isWeakConn = !!(conn && (conn.saveData || /^(slow-2g|2g|3g)$/i.test(conn.effectiveType || '') || (conn.rtt && conn.rtt > 1000)));

      const txtEl = pill.querySelector('.xnp-txt');

      const nativeOffline = Array.from(document.querySelectorAll('.ide-redesign-toolbar-offline-indicator'))
        .some((el) => el.offsetParent !== null);
      // When Overleaf's own topbar offline pill (.ide-redesign-toolbar-offline-indicator) is already visible,
      // avoid rendering a duplicate #xin-net-pill right next to it!
      if (nativeOffline) {
        wasDisconnected = true;
        clearTimeout(recoverTimer);
        pill.hidden = true;
        pill.dataset.mode = '';
        pill.className = 'xin-net-pill hidden';
        txtEl.textContent = '';
        return;
      }

      const compactPhone = window.innerWidth < 520;
      if (offline || olReconnectingBanner || wsLost) {
        wasDisconnected = true;
        clearTimeout(recoverTimer);
        pill.hidden = false;
        pill.dataset.mode = 'offline';
        pill.className = 'xin-net-pill offline';
        txtEl.textContent = zh ? (compactPhone ? '重连中' : '弱网重连中 · 本地输入暂存中') : (compactPhone ? 'Offline' : 'Reconnecting · Edits buffered');
        return;
      }

      if (wasDisconnected) {
        wasDisconnected = false;
        pill.hidden = false;
        pill.dataset.mode = 'online';
        pill.className = 'xin-net-pill online';
        txtEl.textContent = zh ? (compactPhone ? '已同步' : '连接已恢复 · 已同步') : 'Synced';
        clearTimeout(recoverTimer);
        recoverTimer = setTimeout(evaluateNetStatus, 2400);
        return;
      }

      if (saverOn) {
        pill.hidden = false;
        pill.dataset.mode = 'saver';
        pill.className = 'xin-net-pill weak';
        txtEl.textContent = zh ? (compactPhone ? '省流中' : '弱网省流已开') : (compactPhone ? 'Saver' : 'Data Saver ON');
        return;
      }

      if (isWeakConn) {
        pill.hidden = false;
        pill.dataset.mode = 'weak';
        pill.className = 'xin-net-pill weak';
        txtEl.textContent = zh ? (compactPhone ? '弱网·省流' : '检测到弱网 · 点此开省流') : 'Weak Net';
        return;
      }

      pill.hidden = true;
      pill.dataset.mode = '';
      pill.className = 'xin-net-pill hidden';
      txtEl.textContent = '';
    }

    window.addEventListener('online', evaluateNetStatus);
    window.addEventListener('offline', evaluateNetStatus);
    window.addEventListener('xin-net-check', evaluateNetStatus);
    window.addEventListener('xin-datasaver-changed', evaluateNetStatus);
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && conn.addEventListener) conn.addEventListener('change', evaluateNetStatus);
    setInterval(evaluateNetStatus, 3500);
    setTimeout(evaluateNetStatus, 900);
  }

  function mountTouchLatexBar() {
    if (document.getElementById('xin-latex-kb-bar') || !/^\/project\/[a-f0-9]{24}/i.test(location.pathname)) return;
    const zh = (() => {
      const m = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
      return ((m && m.getAttribute('content')) || document.documentElement.lang || '').toLowerCase().startsWith('zh');
    })();

    const KEYS_SPEC = [
      { label: '\\', ins: '\\', back: 0 },
      { label: '{ }', ins: '{}', back: 1, wrap: true },
      { label: '[ ]', ins: '[]', back: 1, wrap: true },
      { label: '$ $', ins: '$$', back: 1, wrap: true },
      { label: '_', ins: '_', back: 0 },
      { label: '^', ins: '^', back: 0 },
      { label: '\\frac', ins: '\\frac{}{}', back: 3, wrapFirst: true },
      { label: '\\sum', ins: '\\sum_{}^{}', back: 4 },
      { label: '\\int', ins: '\\int_{}^{}', back: 4 },
      { label: '\\sqrt', ins: '\\sqrt{}', back: 1, wrap: true },
      { label: '\\alpha', ins: '\\alpha ', back: 0 },
      { label: '\\beta', ins: '\\beta ', back: 0 },
      { label: '\\lambda', ins: '\\lambda ', back: 0 },
      { label: '\\theta', ins: '\\theta ', back: 0 },
      { label: '\\partial', ins: '\\partial ', back: 0 },
      { label: '\\infty', ins: '\\infty ', back: 0 },
      { label: '\\le', ins: '\\le ', back: 0 },
      { label: '\\ge', ins: '\\ge ', back: 0 },
      { label: '↶', act: 'undo', title: zh ? '撤销' : 'Undo' },
      { label: '↷', act: 'redo', title: zh ? '重做' : 'Redo' },
      { label: zh ? '收起 ▾' : 'Hide ▾', act: 'hide', cls: 'xlk-hide' }
    ];

    const bar = document.createElement('div');
    bar.id = 'xin-latex-kb-bar';
    const scrollKeysHtml = KEYS_SPEC
      .map((k, idx) => ({ k, idx }))
      .filter(({ k }) => k.act !== 'hide')
      .map(({ k, idx }) =>
        `<button type="button" class="xlk-btn ${k.cls || ''}" data-kidx="${idx}" ${k.act ? `data-act="${k.act}"` : ''} ${k.title ? `title="${k.title}"` : ''}>${k.label}</button>`
      )
      .join('');
    const hideIdx = KEYS_SPEC.findIndex((k) => k.act === 'hide');
    const hideSpec = KEYS_SPEC[hideIdx];
    bar.innerHTML = `<div class="xlk-track">${scrollKeysHtml}</div>` +
      `<button type="button" class="xlk-btn xlk-hide" data-kidx="${hideIdx}" data-act="hide">${hideSpec.label}</button>`;
    document.body.appendChild(bar);

    let manualPinned = false;
    let manualHidden = false;

    function getCmView() {
      const cmContent = document.querySelector('.cm-editor .cm-content');
      return cmContent && cmContent.cmView && cmContent.cmView.view ? cmContent.cmView.view : null;
    }

    function insertKeySpec(spec) {
      if (spec.act === 'hide') {
        manualPinned = false;
        manualHidden = true;
        bar.classList.remove('open');
        document.documentElement.removeAttribute('data-xin-kb-open');
        document.documentElement.removeAttribute('data-xin-kb-soft');
        const ae = document.activeElement;
        if (ae && typeof ae.blur === 'function' && ae !== document.body) ae.blur();
        syncToggleBtn();
        return;
      }

      const ae = document.activeElement;
      // If focused inside standard input / textarea (e.g. Visual Mode table input or AI chat input)
      if (ae && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && ae.type === 'text'))) {
        if (spec.act === 'undo') { document.execCommand('undo'); return; }
        if (spec.act === 'redo') { document.execCommand('redo'); return; }
        const s = ae.selectionStart ?? ae.value.length;
        const e = ae.selectionEnd ?? ae.value.length;
        const sel = ae.value.slice(s, e);
        let ins = spec.ins;
        let back = spec.back || 0;
        if (sel && spec.wrap) {
          ins = spec.ins.slice(0, 1) + sel + spec.ins.slice(1);
          back = 0;
        } else if (sel && spec.wrapFirst) {
          ins = `\\frac{${sel}}{}`;
          back = 1;
        }
        const nextVal = ae.value.slice(0, s) + ins + ae.value.slice(e);
        const nativeSetter = Object.getOwnPropertyDescriptor(
          ae.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
          'value'
        )?.set;
        if (nativeSetter) nativeSetter.call(ae, nextVal);
        else ae.value = nextVal;
        ae.dispatchEvent(new Event('input', { bubbles: true }));
        const pos = s + ins.length - back;
        ae.setSelectionRange(pos, pos);
        return;
      }

      const view = getCmView();
      if (!view) return;
      if (spec.act === 'undo') {
        view.focus();
        document.execCommand('undo');
        return;
      }
      if (spec.act === 'redo') {
        view.focus();
        document.execCommand('redo');
        return;
      }

      const main = view.state.selection.main;
      const sel = view.state.sliceDoc(main.from, main.to);
      let ins = spec.ins;
      let back = spec.back || 0;
      if (sel && spec.wrap) {
        ins = spec.ins.slice(0, spec.ins.length - 1) + sel + spec.ins.slice(-1);
        back = 0;
      } else if (sel && spec.wrapFirst) {
        ins = `\\frac{${sel}}{}`;
        back = 1;
      }
      const cursor = main.from + ins.length - back;
      view.dispatch({
        changes: { from: main.from, to: main.to, insert: ins },
        selection: { anchor: cursor },
        scrollIntoView: true
      });
      view.focus();
    }

    // Prevent pointerdown/mousedown on bar buttons from blurring CodeMirror or dismissing iOS soft keyboard!
    bar.addEventListener('pointerdown', (e) => {
      const btn = e.target.closest('.xlk-btn');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const spec = KEYS_SPEC[Number(btn.dataset.kidx)];
      if (spec) insertKeySpec(spec);
    });
    bar.addEventListener('mousedown', (e) => { e.preventDefault(); });

    function updateViewportDock() {
      const vv = window.visualViewport;
      const vvh = Math.round(vv ? vv.height : window.innerHeight);
      if (vvh > 100) {
        document.documentElement.style.setProperty('--xin-vvh', `${vvh}px`);
      }
      const isTouch = (window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches) || window.innerWidth <= 1024;
      const isTouchSinglePane = window.innerWidth <= 900;
      const isTabletPortrait = window.innerWidth >= 768 && window.innerWidth <= 900;
      let kbOffset = 0;
      let softKbVisible = false;
      if (vv) {
        kbOffset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
        softKbVisible = kbOffset > 110;
      }
      if (softKbVisible) {
        bar.style.bottom = `${kbOffset}px`;
      } else if (isTouchSinglePane && !document.documentElement.hasAttribute('data-xin-zen')) {
        bar.style.bottom = isTabletPortrait
          ? 'calc(68px + env(safe-area-inset-bottom, 0px))'
          : 'calc(52px + env(safe-area-inset-bottom, 0px))';
      } else {
        bar.style.bottom = '';
      }

      const ae = document.activeElement;
      const editorFocused = !!(ae && (ae.closest('.cm-editor') || ae.classList.contains('table-generator-cell-input')));
      if (!editorFocused && !manualPinned) manualHidden = false;

      const shouldShow = manualPinned || (!manualHidden && isTouch && softKbVisible && editorFocused);
      bar.classList.toggle('open', shouldShow);
      if (shouldShow) document.documentElement.setAttribute('data-xin-kb-open', 'true');
      else document.documentElement.removeAttribute('data-xin-kb-open');
      if (shouldShow && softKbVisible) document.documentElement.setAttribute('data-xin-kb-soft', 'true');
      else document.documentElement.removeAttribute('data-xin-kb-soft');
      syncToggleBtn();
    }

    function syncToggleBtn() {
      const tBtn = document.getElementById('xin-tabs-mathbar-btn');
      if (tBtn) tBtn.classList.toggle('active', bar.classList.contains('open'));
    }

    function injectMathBarToggleBtn() {
      const tabsBar = document.querySelector('.editor-tabs-container');
      if (!tabsBar || tabsBar.querySelector('#xin-tabs-mathbar-btn')) return;
      const btn = document.createElement('button');
      btn.id = 'xin-tabs-mathbar-btn';
      btn.type = 'button';
      const tip = zh ? '切换 LaTeX 数学快捷符号栏（适配 iPad / 手机触屏输入）' : 'Toggle LaTeX Quick Symbol Bar';
      btn.title = tip;
      btn.setAttribute('aria-label', tip);
      btn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12.5 3H4l4.2 5L4 13h8.5"/></svg>';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        manualPinned = !bar.classList.contains('open');
        manualHidden = !manualPinned;
        updateViewportDock();
        const view = getCmView();
        if (manualPinned && view) view.focus();
      });
      const zenTabBtn = tabsBar.querySelector('#xin-tabs-zen-btn');
      if (zenTabBtn) tabsBar.insertBefore(btn, zenTabBtn);
      else tabsBar.appendChild(btn);
    }

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', updateViewportDock);
      window.visualViewport.addEventListener('scroll', updateViewportDock);
    }
    window.addEventListener('resize', updateViewportDock);
    updateViewportDock();
    document.addEventListener('focusin', () => setTimeout(updateViewportDock, 60));
    document.addEventListener('focusout', () => setTimeout(updateViewportDock, 120));
    injectMathBarToggleBtn();
    const mo = new MutationObserver(() => injectMathBarToggleBtn());
    mo.observe(document.body, { childList: true, subtree: true });
  }

  function mountMobileResponsiveNav() {
    if (document.getElementById('xin-mobile-tabbar') || !/^\/project\/[a-f0-9]{24}/i.test(location.pathname)) return;
    const zh = (() => {
      const m = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
      return ((m && m.getAttribute('content')) || document.documentElement.lang || '').toLowerCase().startsWith('zh');
    })();

    const tabbar = document.createElement('nav');
    tabbar.id = 'xin-mobile-tabbar';
    tabbar.setAttribute('aria-label', zh ? '移动端视图切换' : 'Mobile View Switcher');
    tabbar.innerHTML = `
      <button type="button" class="xmt-btn" data-mtab="files">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4.2h4l1.4 1.6H14v7.2H2z"/></svg>
        <span>${zh ? '目录' : 'Files'}</span>
      </button>
      <button type="button" class="xmt-btn active" data-mtab="editor">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13h2.6l7.2-7.2-2.6-2.6L3 10.4V13z"/></svg>
        <span>${zh ? '编辑器' : 'Editor'}</span>
      </button>
      <button type="button" class="xmt-btn xmt-split-only" data-mtab="split">
        <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="1.5"/><line x1="8" y1="2.5" x2="8" y2="13.5"/></svg>
        <span>${zh ? '双栏' : 'Split'}</span>
      </button>
      <button type="button" class="xmt-btn" data-mtab="pdf">
        <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="10" height="12" rx="1.5"/><line x1="5.5" y1="6" x2="10.5" y2="6"/><line x1="5.5" y1="9.2" x2="10.5" y2="9.2"/></svg>
        <span>${zh ? 'PDF 预览' : 'PDF'}</span>
      </button>
      <button type="button" class="xmt-btn" data-mtab="ai">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.2h11v7.2H6.2L2.5 13.2V3.2z"/></svg>
        <span>${zh ? 'AI 助手' : 'AI'}</span>
      </button>
    `;
    document.body.appendChild(tabbar);

    let currentTab = 'editor';

    function activateRadixTab(btn) {
      if (!btn) return;
      try {
        btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }));
        btn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
        btn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
        btn.click();
      } catch (_) {
        if (typeof btn.click === 'function') btn.click();
      }
    }

    function scrollActiveEditorTabIntoView() {
      setTimeout(() => {
        const sel = document.querySelector('.editor-tabs-container .editor-file-tab.tab-selected, .editor-tabs-container [aria-selected="true"]');
        if (sel && typeof sel.scrollIntoView === 'function') {
          try { sel.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (_) {}
        }
      }, 80);
    }

    function ensureRailPanelOpen(kind) {
      if (kind === 'files') {
        const ftBtn = document.querySelector(
          '#ide-rail-tabs-tab-file-tree, [id*="rail-tabs-tab-file-tree"], button[aria-controls*="file-tree"], nav[aria-label="侧边栏"] [role="tab"]:first-child, .ide-react-rail [role="tab"]:first-child'
        );
        const ftPane = document.querySelector('#ide-rail-tabs-tabpane-file-tree, ul.file-tree-list');
        const isSelected = ftBtn && ftBtn.getAttribute('aria-selected') === 'true';
        const isCollapsed = !ftPane || ftPane.offsetWidth === 0 || ftPane.offsetHeight === 0;
        if (ftBtn && (!isSelected || isCollapsed)) {
          activateRadixTab(ftBtn);
        }
      } else if (kind === 'ai') {
        // If AI was docked to bottom on desktop, restore it to rail for clean full-screen mobile/tablet AI view
        if (document.documentElement.getAttribute('data-xin-ai-dock') === 'bottom') {
          const dockBtn = document.getElementById('xin-ai-dock-bottom-btn');
          if (dockBtn) dockBtn.click();
        }
        const aiBtn = document.querySelector(
          '#ide-rail-tabs-tab-workbench, [id*="rail-tabs-tab-workbench"], button[aria-controls*="workbench"], button[aria-label="AI 助手"], button[aria-label="AI assistant"], nav[aria-label="侧边栏"] [role="tab"]:last-child'
        );
        const aiPanel = document.querySelector('[data-assistant-panel]');
        const isSelected = aiBtn && aiBtn.getAttribute('aria-selected') === 'true';
        const isVisible = aiPanel && aiPanel.offsetWidth > 0 && aiPanel.offsetHeight > 0;
        if (aiBtn && (!isSelected || !isVisible)) {
          activateRadixTab(aiBtn);
        }
      }
    }

    function setMobileTab(tab) {
      if (tab === 'split' && window.innerWidth < 768) tab = 'editor';
      currentTab = tab;
      document.documentElement.setAttribute('data-xin-mtab', tab);
      tabbar.querySelectorAll('.xmt-btn').forEach((b) => b.classList.toggle('active', b.dataset.mtab === tab));
      if (tab === 'files' || tab === 'ai') ensureRailPanelOpen(tab);
      if (tab === 'editor' || tab === 'split') scrollActiveEditorTabIntoView();
      if (tab !== 'editor' && tab !== 'split' && document.documentElement.hasAttribute('data-xin-kb-open')) {
        const hideBtn = document.querySelector('#xin-latex-kb-bar .xlk-hide');
        if (hideBtn) hideBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      }
      // Dispatch staggered resize events so CodeMirror & PDF.js recalculate full-pane width cleanly
      [30, 160, 380].forEach((ms) => setTimeout(() => window.dispatchEvent(new Event('resize')), ms));
    }
    window.__xinSetMobileTab = setMobileTab;
    window.__xinEnsureRailPanelOpen = ensureRailPanelOpen;

    tabbar.querySelectorAll('.xmt-btn').forEach((btn) => {
      btn.addEventListener('click', () => setMobileTab(btn.dataset.mtab));
    });

    // Capture-phase listener so React File Tree stopPropagation() cannot swallow file-tap auto-switch,
    // and tapping Overleaf's inline "切换到 PDF" button in .ol-cm-toolbar smoothly switches #xin-mobile-tabbar to PDF!
    document.addEventListener('click', (e) => {
      if (document.documentElement.getAttribute('data-xin-mobile') !== '1') return;
      const toolbarPdfBtn = e.target && e.target.closest ? e.target.closest('.ol-cm-toolbar button') : null;
      if (toolbarPdfBtn) {
        const sym = toolbarPdfBtn.querySelector('.material-symbols, .material-icons');
        if (sym && (sym.textContent || '').trim() === 'picture_as_pdf') {
          setTimeout(() => setMobileTab('pdf'), 30);
          return;
        }
      }
      if (currentTab !== 'files') return;
      const li = e.target && e.target.closest ? e.target.closest('ul.file-tree-list li') : null;
      if (!li || li.hasAttribute('aria-expanded')) return;
      if (e.target.closest('button, [role="menuitem"], .dropdown, .context-menu, input')) return;
      setTimeout(() => setMobileTab('editor'), 120);
    }, true);

    let lastWidthBucket = '';
    function syncViewportMode() {
      const w = window.innerWidth;
      const root = document.documentElement;
      const bucket = w < 768 ? 'phone' : (w <= 900 ? 'ipad-portrait' : (w <= 1180 ? 'ipad-landscape' : 'desktop'));
      if (w <= 900) {
        root.setAttribute('data-xin-mobile', '1');
        if (w >= 768) {
          root.setAttribute('data-xin-tablet-portrait', '1');
        } else {
          root.removeAttribute('data-xin-tablet-portrait');
          if (currentTab === 'split') currentTab = 'editor';
        }
        root.removeAttribute('data-xin-tablet');
        if (!root.getAttribute('data-xin-mtab') || lastWidthBucket !== bucket) {
          setMobileTab(currentTab);
        }
      } else if (w <= 1180) {
        root.removeAttribute('data-xin-mobile');
        root.removeAttribute('data-xin-tablet-portrait');
        root.removeAttribute('data-xin-mtab');
        root.setAttribute('data-xin-tablet', '1');
        scrollActiveEditorTabIntoView();
      } else {
        root.removeAttribute('data-xin-mobile');
        root.removeAttribute('data-xin-tablet-portrait');
        root.removeAttribute('data-xin-mtab');
        root.removeAttribute('data-xin-tablet');
      }
      lastWidthBucket = bucket;
    }

    window.addEventListener('resize', syncViewportMode);
    syncViewportMode();
  }

  // === Feature 2: Compile Logs Panel Enhancer (Refined File:Line Pill + One-Click Jump & Send to AI for Fix) ===
  function mountCompileLogEnhancer() {
    if (window.__xinLogEnhancerMounted || !/^\/project\/([a-f0-9]{24})/i.test(location.pathname)) return;
    window.__xinLogEnhancerMounted = true;
    const projMatch = location.pathname.match(/^\/project\/([a-f0-9]{24})/i);
    const PROJECT_ID = projMatch ? projMatch[1] : '';
    const zh = (() => {
      const m = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
      return ((m && m.getAttribute('content')) || document.documentElement.lang || '').toLowerCase().startsWith('zh');
    })();

    const JUMP_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4.8"/><line x1="8" y1="1.5" x2="8" y2="3.5"/><line x1="8" y1="12.5" x2="8" y2="14.5"/><line x1="1.5" y1="8" x2="3.5" y2="8"/><line x1="12.5" y1="8" x2="14.5" y2="8"/></svg>';
    const AIFIX_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2l1.3 3.2L12.5 6.5 9.3 7.8 8 11 6.7 7.8 3.5 6.5 6.7 5.2 8 2z"/><path d="M12.8 11l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4z"/></svg>';

    function getFiber(el) {
      if (!el) return null;
      for (const k in el) {
        if (k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')) return el[k];
      }
      return null;
    }

    function getMainCmView() {
      const cmContent = document.querySelector('[data-panel-id="ide-redesign-editor-panel"] .cm-editor .cm-content')
        || document.querySelector('.ide-redesign-editor-content .cm-editor .cm-content')
        || document.querySelector('.cm-editor .cm-content');
      return cmContent && cmContent.cmView && cmContent.cmView.view ? cmContent.cmView.view : null;
    }

    function findProjectDocByPath(filePath) {
      if (!filePath) return null;
      const normTarget = filePath.replace(/^\.?\//, '').trim();
      const baseTarget = normTarget.split('/').pop();
      const flatten = (folder, prefix = '') => {
        const out = [];
        for (const d of (folder.docs || [])) {
          if (d && d._id && d.name) out.push({ id: d._id, name: d.name, path: prefix + d.name });
        }
        for (const sub of (folder.folders || [])) {
          if (sub && sub.name) out.push(...flatten(sub, `${prefix}${sub.name}/`));
        }
        return out;
      };
      const anchors = [
        document.querySelector('.ide-redesign-editor-container'),
        document.querySelector('.ide-redesign-main'),
      ].filter(Boolean);
      for (const el of anchors) {
        let f = getFiber(el);
        let depth = 0;
        while (f && depth < 120) {
          const mp = f.memoizedProps;
          if (mp && mp.value && mp.value.fileTreeData && Array.isArray(mp.value.fileTreeData.docs)) {
            const docs = flatten(mp.value.fileTreeData);
            return docs.find((d) => d.path === normTarget) || docs.find((d) => d.name === baseTarget) || null;
          }
          let h = f.memoizedState;
          let s = 0;
          while (h && s < 25) {
            const v = h.memoizedState;
            if (v && typeof v === 'object') {
              const treeObj = (v.fileTreeData && Array.isArray(v.fileTreeData.docs)) ? v.fileTreeData
                : ((Array.isArray(v.docs) && Array.isArray(v.folders)) ? v : null);
              if (treeObj) {
                const docs = flatten(treeObj);
                return docs.find((d) => d.path === normTarget) || docs.find((d) => d.name === baseTarget) || null;
              }
            }
            h = h.next;
            s++;
          }
          f = f.return;
          depth++;
        }
      }
      return null;
    }

    function parseLocationText(raw) {
      const cleaned = String(raw || '').replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '').trim();
      if (!cleaned) return null;
      // Matches "./sections/03-gaussian.tex, 111" or "sections/03-gaussian.tex : 111" or "main.tex"
      const m = cleaned.match(/^(.+?)(?:\s*[,:]\s*(\d+))?$/);
      if (!m) return null;
      return {
        file: m[1].trim().replace(/^\.\//, ''),
        line: m[2] ? parseInt(m[2], 10) : null,
      };
    }

    function jumpToFileLine(loc, nativeBtn) {
      if (document.documentElement.getAttribute('data-xin-mobile') === '1' && typeof window.__xinSetMobileTab === 'function') {
        window.__xinSetMobileTab('editor');
      }
      if (nativeBtn && !nativeBtn.disabled) {
        try { nativeBtn.click(); } catch (_) {}
      }
      if (!loc || !loc.file) return;

      const scrollLine = () => {
        if (!loc.line) return;
        const view = getMainCmView();
        if (view && view.state && loc.line >= 1 && loc.line <= view.state.doc.lines) {
          const ln = view.state.doc.line(loc.line);
          view.dispatch({ selection: { anchor: ln.from }, scrollIntoView: true });
          view.focus();
        }
      };

      const baseName = loc.file.split('/').pop();
      const activeTab = (document.querySelector('.editor-file-tab.tab-selected')?.textContent || '').trim();
      if (baseName && activeTab.includes(baseName)) {
        setTimeout(scrollLine, 40);
        return;
      }

      if (!nativeBtn || nativeBtn.disabled) {
        const docHit = findProjectDocByPath(loc.file);
        if (docHit) {
          const anchors = [
            document.querySelector('.ide-redesign-editor-container'),
            document.querySelector('.ide-redesign-main'),
          ].filter(Boolean);
          let opened = false;
          for (const el of anchors) {
            let f = getFiber(el);
            let depth = 0;
            while (f && depth < 120) {
              const v = f.memoizedProps && f.memoizedProps.value;
              if (v && typeof v.openDoc === 'function') {
                try {
                  v.openDoc({ _id: docHit.id, id: docHit.id, name: docHit.name });
                  opened = true;
                  break;
                } catch (_) {}
              }
              f = f.return;
              depth++;
            }
            if (opened) break;
          }
          if (opened) {
            setTimeout(scrollLine, 380);
            setTimeout(scrollLine, 820);
          }
        }
      } else if (loc.line) {
        setTimeout(scrollLine, 360);
      }
    }

    async function fetchSourceSnippet(loc) {
      if (!loc || !loc.file) return '';
      const baseName = loc.file.split('/').pop();
      const activeTab = (document.querySelector('.editor-file-tab.tab-selected')?.textContent || '').trim();
      let lines = null;

      if (baseName && activeTab.includes(baseName)) {
        const view = getMainCmView();
        if (view && view.state) {
          lines = view.state.doc.toString().split('\n');
        }
      }
      if (!lines && PROJECT_ID) {
        const docHit = findProjectDocByPath(loc.file);
        if (docHit && docHit.id) {
          try {
            const r = await fetch(`/project/${PROJECT_ID}/doc/${encodeURIComponent(docHit.id)}/download`, { cache: 'no-store' });
            if (r.ok) {
              const ct = (r.headers.get('content-type') || '').toLowerCase();
              const raw = await r.text();
              let txt = raw;
              if (ct.includes('application/json')) {
                try {
                  const d = JSON.parse(raw);
                  if (typeof d.message === 'string') txt = d.message;
                } catch (_) {}
              }
              lines = txt.split('\n');
            }
          } catch (_) {}
        }
      }
      if (!lines || !lines.length) return '';
      const center = loc.line && loc.line >= 1 ? Math.min(loc.line, lines.length) : 1;
      const start = Math.max(1, center - 8);
      const end = Math.min(lines.length, center + 8);
      const out = [];
      for (let i = start; i <= end; i++) {
        const mark = (loc.line && i === loc.line) ? '>> ' : '   ';
        out.push(`${mark}${i}: ${lines[i - 1]}`);
      }
      return out.join('\n');
    }

    function openAiPanelEverywhere() {
      if (document.documentElement.getAttribute('data-xin-mobile') === '1' && typeof window.__xinSetMobileTab === 'function') {
        window.__xinSetMobileTab('ai');
        return;
      }
      if (document.documentElement.getAttribute('data-xin-bottom-open') === '1' && document.documentElement.hasAttribute('data-xin-ai-bottom')) {
        const aiBottomTab = document.querySelector('#xin-bottom-tabs .xbd-tab[data-btab="ai"]');
        if (aiBottomTab) aiBottomTab.click();
        return;
      }
      const panel = document.querySelector('[data-assistant-panel]');
      if (panel && panel.offsetWidth > 0 && panel.offsetHeight > 0) return;
      if (typeof window.__xinEnsureRailPanelOpen === 'function') {
        window.__xinEnsureRailPanelOpen('ai');
        return;
      }
      const aiBtn = document.querySelector(
        '#ide-rail-tabs-tab-workbench, [id*="rail-tabs-tab-workbench"], button[aria-controls*="workbench"], button[aria-label="AI 助手"], button[aria-label="AI assistant"]'
      );
      if (aiBtn) {
        try {
          aiBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }));
          aiBtn.click();
        } catch (_) {
          aiBtn.click();
        }
      }
    }

    async function sendLogEntryToAi(entryEl, loc, autoSend) {
      const titleEl = entryEl.querySelector('.log-entry-header-text');
      const title = (titleEl ? titleEl.textContent : '').trim() || 'LaTeX Compile Issue';
      const isErr = !!(titleEl && titleEl.classList.contains('log-entry-header-text-error'));
      const fmtText = (entryEl.querySelector('.log-entry-formatted-content')?.textContent || '').trim();
      const rawLog = (entryEl.querySelector('pre.log-entry-content-raw')?.textContent || '').trim().slice(0, 1400);
      const snippet = await fetchSourceSnippet(loc);

      const locDesc = loc && loc.file
        ? (loc.line ? `\`${loc.file}\` ${zh ? `第 ${loc.line} 行` : `line ${loc.line}`}` : `\`${loc.file}\``)
        : (zh ? '当前项目' : 'current project');

      const parts = [];
      if (zh) {
        parts.push(`请帮我分析并修复以下 LaTeX 编译${isErr ? '错误' : '警告'}（位置：${locDesc}）：`);
        parts.push(`\n【编译${isErr ? '报错' : '提示'}】\n${title}`);
        if (fmtText) parts.push(`说明：${fmtText}`);
        if (rawLog) parts.push(`\n【编译器日志片段】\n\`\`\`text\n${rawLog}\n\`\`\``);
        if (snippet) parts.push(`\n【相关 LaTeX 源码上下文（${loc.file}）】\n\`\`\`latex\n${snippet}\n\`\`\``);
        parts.push('\n请指出具体原因并直接给出修改方案。');
      } else {
        parts.push(`Please diagnose and fix this LaTeX compile ${isErr ? 'error' : 'warning'} (${locDesc}):`);
        parts.push(`\n[Issue]\n${title}`);
        if (fmtText) parts.push(`Hint: ${fmtText}`);
        if (rawLog) parts.push(`\n[Compiler Log]\n\`\`\`text\n${rawLog}\n\`\`\``);
        if (snippet) parts.push(`\n[Source Context (${loc.file})]\n\`\`\`latex\n${snippet}\n\`\`\``);
        parts.push('\nPlease explain the cause and propose the exact fix.');
      }
      const promptText = parts.join('\n');

      openAiPanelEverywhere();

      let tries = 0;
      const tryFill = () => {
        const ta = document.querySelector('[data-assistant-panel] [data-chat-input] textarea');
        if (!ta) {
          if (++tries < 16) setTimeout(tryFill, 60);
          return;
        }
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
        if (setter) setter.call(ta, promptText);
        else ta.value = promptText;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.focus();
        if (autoSend) {
          setTimeout(() => {
            const sendBtn = document.querySelector(
              '[data-assistant-panel] [data-chat-input] button[aria-label*="发送"]:not(:disabled), [data-assistant-panel] [data-chat-input] button[aria-label*="Send" i]:not(:disabled)'
            );
            if (sendBtn) sendBtn.click();
          }, 90);
        }
      };
      setTimeout(tryFill, 60);
    }

    function enhanceLogEntries() {
      const pane = document.querySelector('.new-logs-pane:not(.hidden), .logs-pane:not(.hidden)');
      if (!pane) return;
      pane.querySelectorAll('.log-entry').forEach((entry) => {
        const titleEl = entry.querySelector('.log-entry-header-text');
        if (!titleEl || titleEl.classList.contains('log-entry-header-text-raw')) return;

        // Refine "file, line" pill display to "file : line" while preserving raw location data
        const locEl = entry.querySelector('.log-entry-location');
        let loc = null;
        if (locEl) {
          const rawAttr = locEl.getAttribute('data-xin-raw-loc') || locEl.textContent || '';
          if (!locEl.hasAttribute('data-xin-raw-loc')) {
            locEl.setAttribute('data-xin-raw-loc', rawAttr);
          }
          loc = parseLocationText(rawAttr);
          if (loc && loc.file) {
            const pretty = loc.line ? `${loc.file} : ${loc.line}` : loc.file;
            if (locEl.textContent !== pretty) locEl.textContent = pretty;
          }
        }

        const headerCard = entry.querySelector('.log-entry-header-card');
        if (!headerCard) return;
        let actions = headerCard.querySelector('.log-entry-header-actions');
        if (!actions) {
          actions = document.createElement('div');
          actions.className = 'log-entry-header-actions';
          headerCard.appendChild(actions);
        }

        // Locate native my_location / auto_awesome icon buttons if present
        let nativeLocBtn = null;
        actions.querySelectorAll('button').forEach((b) => {
          if (b.classList.contains('xin-log-jump-btn') || b.classList.contains('xin-log-aifix-btn')) return;
          const sym = b.querySelector('.material-symbols, .material-icons');
          const symName = sym ? (sym.textContent || '').trim() : '';
          if (symName === 'my_location') {
            nativeLocBtn = b;
            const wrap = (b.parentElement && b.parentElement !== actions) ? b.parentElement : b;
            wrap.setAttribute('data-xin-native-loc', '1');
          } else if (symName === 'auto_awesome') {
            const wrap = (b.parentElement && b.parentElement !== actions) ? b.parentElement : b;
            wrap.setAttribute('data-xin-native-ai', '1');
          }
        });

        // Translate common English Overleaf hint links ("Learn more") when UI is Chinese
        if (zh) {
          entry.querySelectorAll('.log-entry-content-link a').forEach((a) => {
            if ((a.textContent || '').trim() === 'Learn more') a.textContent = '了解更多';
          });
        }

        // 1. Inject "跳转该行" button when file/line location exists
        if (loc && loc.file && !actions.querySelector('.xin-log-jump-btn')) {
          const jBtn = document.createElement('button');
          jBtn.type = 'button';
          jBtn.className = 'xin-log-jump-btn';
          jBtn.title = zh ? `跳转到 ${loc.file}${loc.line ? ' 第 ' + loc.line + ' 行' : ''}` : `Jump to ${loc.file}${loc.line ? ':' + loc.line : ''}`;
          jBtn.innerHTML = `${JUMP_SVG}<span>${zh ? (loc.line ? '跳转该行' : '打开文件') : 'Jump'}</span>`;
          jBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            jumpToFileLine(loc, nativeLocBtn);
          });
          actions.insertBefore(jBtn, actions.firstChild);
        }

        // 2. Inject "AI 排错" button on Error / Warning entries
        const isErrOrWarn = titleEl.classList.contains('log-entry-header-text-error')
          || titleEl.classList.contains('log-entry-header-text-warning');
        if (isErrOrWarn && !actions.querySelector('.xin-log-aifix-btn')) {
          const aBtn = document.createElement('button');
          aBtn.type = 'button';
          aBtn.className = 'xin-log-aifix-btn';
          aBtn.title = zh
            ? '一键将报错信息与对应源码上下文发送给 AI 助手排错（按住 Shift 点击仅填入输入框不自动发送）'
            : 'Send error & source context to AI Assistant (Shift+Click to fill without sending)';
          aBtn.innerHTML = `${AIFIX_SVG}<span>${zh ? 'AI 排错' : 'AI Fix'}</span>`;
          aBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            sendLogEntryToAi(entry, loc, !e.shiftKey);
          });
          actions.appendChild(aBtn);
        }
      });
    }

    let timer = 0;
    const sched = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = 0;
        enhanceLogEntries();
      }, 120);
    };
    enhanceLogEntries();
    const mo = new MutationObserver(sched);
    mo.observe(document.body, { childList: true, subtree: true });
  }

  // === Feature 4: Offline Auto-Draft Snapshot & Gentle Reload Recovery Banner ===
  function mountOfflineDraftGuard() {
    if (window.__xinDraftGuardMounted || !/^\/project\/([a-f0-9]{24})/i.test(location.pathname)) return;
    window.__xinDraftGuardMounted = true;
    const projMatch = location.pathname.match(/^\/project\/([a-f0-9]{24})/i);
    const PROJECT_ID = projMatch ? projMatch[1] : '';
    const DRAFT_PREFIX = `xin_draft_v1_${PROJECT_ID}_`;
    const MAX_DRAFTS = 8;
    const zh = (() => {
      const m = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
      return ((m && m.getAttribute('content')) || document.documentElement.lang || '').toLowerCase().startsWith('zh');
    })();

    const banner = document.createElement('div');
    banner.id = 'xin-draft-banner';
    banner.innerHTML = `
      <div class="xdb-row">
        <div class="xdb-info">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.5-3.5L3 6"/><polyline points="3 2.8 3 6 6.2 6"/><polyline points="8 5.2 8 8.2 10.2 9.5"/></svg>
          <span class="xdb-title">${zh ? '检测到离线未同步草稿' : 'Unsynced offline draft found'}</span>
          <span class="xdb-meta" id="xdb-meta"></span>
        </div>
        <div class="xdb-actions">
          <button type="button" class="xdb-btn" id="xdb-preview">${zh ? '预览差异' : 'Diff'}</button>
          <button type="button" class="xdb-btn primary" id="xdb-restore">${zh ? '恢复到编辑器' : 'Restore'}</button>
          <button type="button" class="xdb-btn" id="xdb-copy">${zh ? '复制草稿' : 'Copy'}</button>
          <button type="button" class="xdb-btn" id="xdb-dismiss">${zh ? '忽略' : 'Dismiss'}</button>
        </div>
      </div>
      <div class="xdb-diff" id="xdb-diff"></div>
    `;

    const metaEl = banner.querySelector('#xdb-meta');
    const diffEl = banner.querySelector('#xdb-diff');
    const previewBtn = banner.querySelector('#xdb-preview');
    const restoreBtn = banner.querySelector('#xdb-restore');
    const copyBtn = banner.querySelector('#xdb-copy');
    const dismissBtn = banner.querySelector('#xdb-dismiss');

    const onlineBaselines = new Map(); // docKey -> last confirmed online string
    let activeBannerDraftKey = '';
    let onlineSince = navigator.onLine ? Date.now() : 0;
    let lastWasOffline = false;
    let saveTimer = 0;

    function getFiber(el) {
      if (!el) return null;
      for (const k in el) {
        if (k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')) return el[k];
      }
      return null;
    }

    function getMainCmView() {
      const cmContent = document.querySelector('[data-panel-id="ide-redesign-editor-panel"] .cm-editor .cm-content')
        || document.querySelector('.ide-redesign-editor-content .cm-editor .cm-content')
        || document.querySelector('.cm-editor .cm-content');
      return cmContent && cmContent.cmView && cmContent.cmView.view ? cmContent.cmView.view : null;
    }

    function getActiveDocInfo() {
      let docPath = '';
      const anchors = [
        document.querySelector('.ide-redesign-editor-container'),
        document.querySelector('.ide-redesign-main'),
      ].filter(Boolean);
      for (const el of anchors) {
        let f = getFiber(el);
        let depth = 0;
        while (f && depth < 120) {
          const v = f.memoizedProps && f.memoizedProps.value;
          if (v && typeof v === 'object') {
            if (!docPath && typeof v.openDocName === 'string' && v.openDocName) {
              docPath = v.openDocName;
              break;
            }
          }
          f = f.return;
          depth++;
        }
        if (docPath) break;
      }
      let tabName = '';
      const pathEl = document.querySelector(
        '.editor-file-tab.tab-selected .editor-file-tab-path, .editor-file-tab.tab-selected .editor-file-tab-name'
      );
      if (pathEl) {
        tabName = (pathEl.textContent || '').replace(/[×✕]/g, '').trim();
      } else {
        const tabEl = document.querySelector('.editor-file-tab.tab-selected');
        if (tabEl) {
          const clone = tabEl.cloneNode(true);
          clone.querySelectorAll('.material-symbols, .material-icons, button, svg').forEach((n) => n.remove());
          tabName = (clone.textContent || '').replace(/[×✕]/g, '').trim();
        }
      }
      const baseName = (tabName || (docPath ? docPath.split('/').pop() : '')).trim();
      if (!baseName || !/\.(tex|bib|sty|cls|bst|txt|md)$/i.test(baseName)) return null;
      return { key: baseName, docName: docPath || baseName };
    }

    function isEditorOffline() {
      if (!navigator.onLine) return true;
      if (document.documentElement.getAttribute('data-xin-sim-offline') === '1') return true;
      const nativeOff = Array.from(document.querySelectorAll('.ide-redesign-toolbar-offline-indicator'))
        .some((el) => el.offsetParent !== null);
      if (nativeOff) return true;
      const netPill = document.getElementById('xin-net-pill');
      if (netPill && !netPill.hidden && netPill.dataset.mode === 'offline') return true;
      return false;
    }

    function ensureBannerMounted() {
      const container = document.querySelector('.ide-redesign-editor-container');
      if (!container) return false;
      const tabs = container.querySelector('.editor-tabs-container');
      if (tabs && banner.previousElementSibling !== tabs) {
        tabs.insertAdjacentElement('afterend', banner);
      } else if (!tabs && banner.parentElement !== container) {
        container.insertBefore(banner, container.firstChild);
      }
      return true;
    }

    function readDraft(storageKey) {
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return null;
        const d = JSON.parse(raw);
        return (d && typeof d.content === 'string') ? d : null;
      } catch (_) {
        return null;
      }
    }

    function pruneDraftQuota() {
      try {
        const items = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('xin_draft_v1_')) {
            const d = readDraft(k);
            items.push({ k, t: (d && d.savedAt) || 0 });
          }
        }
        if (items.length > MAX_DRAFTS) {
          items.sort((a, b) => a.t - b.t);
          while (items.length > MAX_DRAFTS) {
            const old = items.shift();
            if (old) localStorage.removeItem(old.k);
          }
        }
      } catch (_) {}
    }

    function fmtClock(ts) {
      if (!ts) return '';
      const d = new Date(ts);
      const pad = (n) => String(n).padStart(2, '0');
      return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    }

    function buildCompactDiffHtml(serverTxt, draftTxt) {
      const a = String(serverTxt || '').split('\n');
      const b = String(draftTxt || '').split('\n');
      const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      let p = 0;
      while (p < a.length && p < b.length && a[p] === b[p]) p++;
      let sa = a.length - 1, sb = b.length - 1;
      while (sa >= p && sb >= p && a[sa] === b[sb]) { sa--; sb--; }
      const out = [];
      const ctxBefore = Math.max(0, p - 1);
      if (ctxBefore < p) out.push(`<div>  ${p}: ${esc(a[ctxBefore])}</div>`);
      for (let i = p; i <= sa && out.length < 24; i++) {
        out.push(`<div class="xdb-diff-del">- ${i + 1}: ${esc(a[i])}</div>`);
      }
      for (let j = p; j <= sb && out.length < 40; j++) {
        out.push(`<div class="xdb-diff-add">+ ${j + 1}: ${esc(b[j])}</div>`);
      }
      if (sb + 1 < b.length) out.push(`<div>  ${sb + 2}: ${esc(b[sb + 1])}</div>`);
      if (!out.length) out.push(`<div>${zh ? '（内容相同）' : '(Identical)'}</div>`);
      return out.join('');
    }

    function hideBanner() {
      activeBannerDraftKey = '';
      banner.classList.remove('visible');
      diffEl.classList.remove('open');
      diffEl.innerHTML = '';
    }

    function showBannerForDraft(storageKey, draft, currentText) {
      if (!ensureBannerMounted()) return;
      activeBannerDraftKey = storageKey;
      const lines = draft.content.split('\n').length;
      metaEl.textContent = zh
        ? `${draft.docName} · 保存于 ${fmtClock(draft.savedAt)}（${lines} 行）`
        : `${draft.docName} · saved ${fmtClock(draft.savedAt)} (${lines} lines)`;
      if (diffEl.classList.contains('open')) {
        diffEl.innerHTML = buildCompactDiffHtml(currentText, draft.content);
      }
      banner.classList.add('visible');
    }

    function saveDraftSnapshot(forceManual) {
      if (!forceManual && !isEditorOffline()) return;
      const view = getMainCmView();
      const info = getActiveDocInfo();
      if (!view || !view.state || !info || !info.key) return;
      const text = view.state.doc.toString();
      if (!text) return;
      const storageKey = DRAFT_PREFIX + info.key;
      if (!forceManual) {
        const base = onlineBaselines.get(info.key);
        if (base !== undefined && text === base) {
          localStorage.removeItem(storageKey);
          return;
        }
      } else {
        onlineSince = Date.now();
      }
      try {
        localStorage.setItem(storageKey, JSON.stringify({
          projectId: PROJECT_ID,
          docKey: info.key,
          docName: info.docName,
          content: text,
          savedAt: Date.now(),
        }));
        pruneDraftQuota();
      } catch (_) {}
    }

    function flushOfflineDraftNow() {
      saveDraftSnapshot(false);
    }

    function scheduleOfflineSave() {
      if (!isEditorOffline()) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(flushOfflineDraftNow, 180);
    }

    let lastSeenDocKey = '';
    let docSwitchSettlingUntil = 0;

    function evaluateDraftState() {
      const info = getActiveDocInfo();
      if (info && info.key !== lastSeenDocKey) {
        lastSeenDocKey = info.key;
        docSwitchSettlingUntil = Date.now() + 450;
        if (banner.classList.contains('visible')) hideBanner();
        setTimeout(evaluateDraftState, 500);
        return;
      }
      if (Date.now() < docSwitchSettlingUntil) return;

      const offline = isEditorOffline();
      if (offline) {
        onlineSince = 0;
        lastWasOffline = true;
        // Hide recovery banner while actively offline so we don't nag while typing
        if (banner.classList.contains('visible')) hideBanner();
        return;
      }
      if (lastWasOffline || !onlineSince) {
        onlineSince = Date.now();
        lastWasOffline = false;
      }

      const view = getMainCmView();
      if (!view || !view.state || !info || !info.key) return;
      const currentText = view.state.doc.toString();
      if (!currentText && view.state.doc.lines <= 1) return;

      const storageKey = DRAFT_PREFIX + info.key;
      const saved = readDraft(storageKey);

      if (!saved) {
        onlineBaselines.set(info.key, currentText);
        if (banner.classList.contains('visible')) hideBanner();
        return;
      }

      // If server/editor already matches the offline draft and we've been stably online >= 2.2s, auto-clean silently!
      if (saved.content === currentText) {
        onlineBaselines.set(info.key, currentText);
        if (Date.now() - onlineSince >= 2200) {
          localStorage.removeItem(storageKey);
          hideBanner();
        }
        return;
      }

      // Server loaded an older version than our offline draft -> gently offer recovery!
      showBannerForDraft(storageKey, saved, currentText);
    }

    previewBtn.addEventListener('click', () => {
      if (!activeBannerDraftKey) return;
      const saved = readDraft(activeBannerDraftKey);
      const view = getMainCmView();
      if (!saved || !view) return;
      const willOpen = !diffEl.classList.contains('open');
      diffEl.classList.toggle('open', willOpen);
      if (willOpen) {
        diffEl.innerHTML = buildCompactDiffHtml(view.state.doc.toString(), saved.content);
      }
    });

    restoreBtn.addEventListener('click', () => {
      if (!activeBannerDraftKey) return;
      const saved = readDraft(activeBannerDraftKey);
      const view = getMainCmView();
      const info = getActiveDocInfo();
      if (!saved || !view || !view.state) return;
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: saved.content },
      });
      view.focus();
      if (info && info.key) onlineBaselines.set(info.key, saved.content);
      localStorage.removeItem(activeBannerDraftKey);
      restoreBtn.textContent = zh ? '已恢复 (可撤销)' : 'Restored';
      setTimeout(() => {
        restoreBtn.textContent = zh ? '恢复到编辑器' : 'Restore';
        hideBanner();
      }, 1100);
    });

    copyBtn.addEventListener('click', async () => {
      if (!activeBannerDraftKey) return;
      const saved = readDraft(activeBannerDraftKey);
      if (!saved) return;
      let ok = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(saved.content);
          ok = true;
        }
      } catch (_) {}
      if (!ok) {
        try {
          const ta = document.createElement('textarea');
          ta.value = saved.content;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          ok = document.execCommand('copy');
          ta.remove();
        } catch (_) {}
      }
      if (ok) {
        copyBtn.textContent = zh ? '已复制' : 'Copied';
        setTimeout(() => { copyBtn.textContent = zh ? '复制草稿' : 'Copy'; }, 1400);
      }
    });

    dismissBtn.addEventListener('click', () => {
      if (activeBannerDraftKey) localStorage.removeItem(activeBannerDraftKey);
      const view = getMainCmView();
      const info = getActiveDocInfo();
      if (view && info && info.key) onlineBaselines.set(info.key, view.state.doc.toString());
      hideBanner();
    });

    // Listen to real editor user edits while offline
    const onUserEditGesture = (e) => {
      const t = e.target;
      if (!t || !(t instanceof HTMLElement)) return;
      if (t.closest('.cm-editor') || t.closest('#xin-latex-kb-bar')) {
        scheduleOfflineSave();
      }
    };
    document.addEventListener('input', onUserEditGesture, true);
    document.addEventListener('keyup', onUserEditGesture, true);
    document.addEventListener('paste', onUserEditGesture, true);
    document.addEventListener('cut', onUserEditGesture, true);
    document.addEventListener('pointerup', (e) => {
      if (e.target && e.target.closest && e.target.closest('#xin-latex-kb-bar')) {
        setTimeout(scheduleOfflineSave, 40);
      }
    }, true);
    // Power-user manual local draft checkpoint shortcut: Alt+Shift+D
    document.addEventListener('keydown', (e) => {
      if (e.altKey && e.shiftKey && (e.code === 'KeyD' || e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        saveDraftSnapshot(true);
      }
    }, true);

    // Flush immediately before iOS Safari / mobile browser background suspension or reload
    window.addEventListener('pagehide', flushOfflineDraftNow);
    window.addEventListener('beforeunload', flushOfflineDraftNow);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushOfflineDraftNow();
    });
    window.addEventListener('online', () => setTimeout(evaluateDraftState, 400));
    window.addEventListener('offline', () => {
      // Snapshot pre-offline baseline right as connection drops if not recorded yet
      const view = getMainCmView();
      const info = getActiveDocInfo();
      if (view && info && info.key && !onlineBaselines.has(info.key)) {
        onlineBaselines.set(info.key, view.state.doc.toString());
      }
      evaluateDraftState();
    });

    setInterval(evaluateDraftState, 1800);
    setTimeout(evaluateDraftState, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountUI); else mountUI();
})();