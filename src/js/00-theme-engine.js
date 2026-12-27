(function () {
  // Bust 1-year browser immutable disk cache ONLY on <head> dynamic script loads, and self-unhook once 9719-*.js is rewritten
  // so Element.prototype.appendChild / insertBefore remain 100% native C++ fast-path across CodeMirror, MathJax & React!
  const VE_CHUNK_VER = 'v=xin8';
  // Lock mobile/iOS viewport scale at 1.0 immediately on script parse to prevent iPhone Safari
  // auto-zooming CodeMirror .cm-content[contenteditable="true"] (<16px font) on tap-to-edit!
  try {
    const VP_LOCK = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
    const vps = document.head ? document.head.querySelectorAll('meta[name="viewport"]') : [];
    if (vps.length > 0) {
      vps[0].setAttribute('content', VP_LOCK);
      for (let i = 1; i < vps.length; i++) vps[i].remove();
    } else if (document.head) {
      const vp = document.createElement('meta');
      vp.name = 'viewport';
      vp.content = VP_LOCK;
      document.head.insertBefore(vp, document.head.firstChild);
    }
  } catch (_) {}
  if (typeof HTMLHeadElement !== 'undefined' && HTMLHeadElement.prototype) {
    const headProto = HTMLHeadElement.prototype;
    const origHeadAppend = headProto.appendChild;
    const origHeadInsert = headProto.insertBefore;
    const unhookHeadPatch = () => {
      headProto.appendChild = origHeadAppend;
      headProto.insertBefore = origHeadInsert;
    };
    const maybeRewriteHeadScript = (node) => {
      if (node && node.tagName === 'SCRIPT' && typeof node.src === 'string' && /\/js\/9719-[a-f0-9]+\.js$/.test(node.src)) {
        node.src = node.src + '?' + VE_CHUNK_VER;
        unhookHeadPatch();
      }
      return node;
    };
    headProto.appendChild = function (child) { return origHeadAppend.call(this, maybeRewriteHeadScript(child)); };
    headProto.insertBefore = function (child, ref) { return origHeadInsert.call(this, maybeRewriteHeadScript(child), ref); };
  }

  // === Unified rAF-Coalesced Scoped DOM Observer Bus (replaces 14 separate document.body subtree observers!) ===
  const __xinDomBus = (() => {
    const outsideCbs = new Set();
    const mathOrFigCbs = new Set();
    const assistantCbs = new Set();
    let dirtyOutside = false;
    let dirtyMathOrFig = false;
    let dirtyAssistant = false;
    let rafId = 0;
    let started = false;
    let observedPanel = null;
    let panelMo = null;

    function syncHistoryAttr() {
      const hasHist = !!document.querySelector('.history-react');
      const root = document.documentElement;
      if (hasHist) {
        if (root.getAttribute('data-xin-history') !== '1') root.setAttribute('data-xin-history', '1');
      } else if (root.hasAttribute('data-xin-history')) {
        root.removeAttribute('data-xin-history');
      }
      // Stamp O(1) layout host attributes on outer IDE columns so CSS avoids deep subtree :has() upward backtracking
      const inner = document.querySelector('.ide-redesign-inner');
      if (inner) {
        const kids = inner.children;
        for (let i = 0; i < kids.length; i++) {
          const ch = kids[i];
          if (ch.getAttribute('data-panel-id') === 'ide-redesign-editor-and-pdf-panel') continue;
          const hasFt = !!ch.querySelector('#ide-rail-tabs-tabpane-file-tree, .file-tree');
          const hasAi = !!ch.querySelector('#ide-rail-tabs-tabpane-workbench, [data-assistant-panel]');
          if (hasFt) { if (ch.getAttribute('data-xin-ft-host') !== '1') ch.setAttribute('data-xin-ft-host', '1'); }
          else if (ch.hasAttribute('data-xin-ft-host')) ch.removeAttribute('data-xin-ft-host');
          if (hasAi) { if (ch.getAttribute('data-xin-ai-host') !== '1') ch.setAttribute('data-xin-ai-host', '1'); }
          else if (ch.hasAttribute('data-xin-ai-host')) ch.removeAttribute('data-xin-ai-host');
        }
      }
      const railTabBtn = document.querySelector('[id^="ide-rail-tabs-tab-"]');
      if (railTabBtn) {
        const nav = railTabBtn.closest('nav');
        if (nav && nav.getAttribute('data-xin-rail-nav') !== '1') nav.setAttribute('data-xin-rail-nav', '1');
      }
    }

    function hasFigureNodes(nodes) {
      if (!nodes || !nodes.length) return false;
      for (let j = 0; j < nodes.length; j++) {
        const nd = nodes[j];
        if (!nd || nd.nodeType !== 1) continue;
        const cl = nd.classList;
        if (cl && (cl.contains('ol-cm-environment-figure') || cl.contains('ol-cm-graphics'))) return true;
        const tg = nd.tagName;
        if (tg === 'CANVAS' || tg === 'IMG') return true;
        if (nd.childElementCount > 0 && nd.querySelector && nd.querySelector('.ol-cm-environment-figure, .ol-cm-graphics')) {
          return true;
        }
      }
      return false;
    }

    // Fast classification of high-frequency CodeMirror / PDF.js internal render layers:
    // Returns 1 = pure CM6 cursor/selection/gutter/PDF page virtualization (0 callbacks needed!),
    //         2 = .cm-content (only check figure widgets!),
    //         3 = already-observed [data-assistant-panel] (handled locally by panelMo!),
    //         0 = genuine outside UI / review-panel / toolbar change.
    function classifyFastIgnoreZone(el) {
      if (!el || !el.closest) return 0;
      const cmEd = el.closest('.cm-editor');
      if (cmEd) {
        if (el.closest('.cm-content')) return 2;
        if (el.closest('.review-panel-container, .cm-panels')) return 0;
        // .cm-gutters, .cm-cursorLayer, .cm-selectionLayer, .ol-cm-cursorHighlightsLayer, autocomplete tooltips
        return 1;
      }
      if (el.closest('.pdfViewer')) return 1;
      if (observedPanel && observedPanel.contains(el)) return 3;
      return 0;
    }

    let aiStreamThrottleTimer = 0;

    function bindAssistantLocalObserver() {
      const panel = document.querySelector('[data-assistant-panel]');
      if (panel && panel !== observedPanel) {
        if (panelMo) panelMo.disconnect();
        observedPanel = panel;
        dirtyAssistant = true;
        panelMo = new MutationObserver((records) => {
          let immediate = false;
          let streamStructural = false;
          for (let i = 0; i < records.length; i++) {
            const r = records[i];
            const t = r.target;
            const el = t && (t.nodeType === 1 ? t : t.parentElement);
            if (!el) continue;
            // Pure character typing or streaming tokens inside markdown/code/math/inputs never add UI controls
            if (r.type === 'characterData') {
              if (el.closest('.streamdown, code, pre, textarea, input, .katex')) continue;
              immediate = true;
              break;
            }
            if (el.closest('.streamdown, code, pre, .katex') && !el.closest('.notification, .rounded.overflow-hidden')) {
              if (r.addedNodes && r.addedNodes.length > 0) streamStructural = true;
              continue;
            }
            immediate = true;
            break;
          }
          if (immediate) {
            dirtyAssistant = true;
            schedule();
          } else if (streamStructural && !aiStreamThrottleTimer) {
            aiStreamThrottleTimer = setTimeout(() => {
              aiStreamThrottleTimer = 0;
              dirtyAssistant = true;
              schedule();
            }, 240);
          }
        });
        panelMo.observe(panel, { childList: true, subtree: true, characterData: true });
      } else if (!panel && observedPanel) {
        if (panelMo) panelMo.disconnect();
        observedPanel = null;
      }
    }

    function flush() {
      rafId = 0;
      const runOut = dirtyOutside;
      const runMf = dirtyMathOrFig || dirtyOutside;
      let runAi = dirtyAssistant;
      dirtyOutside = false;
      dirtyMathOrFig = false;
      dirtyAssistant = false;

      if (runOut) {
        syncHistoryAttr();
        bindAssistantLocalObserver();
        if (dirtyAssistant) {
          runAi = true;
          dirtyAssistant = false;
        }
        outsideCbs.forEach((fn) => { try { fn(); } catch (_) {} });
      }
      if (runMf) {
        mathOrFigCbs.forEach((fn) => { try { fn(); } catch (_) {} });
      }
      if (runAi) {
        assistantCbs.forEach((fn) => { try { fn(); } catch (_) {} });
      }
    }

    function schedule() {
      if (!rafId) rafId = requestAnimationFrame(flush);
    }

    function start() {
      if (started || !document.body) return;
      started = true;
      syncHistoryAttr();
      bindAssistantLocalObserver();
      const mo = new MutationObserver((records) => {
        const lim = records.length;
        if (lim > 64) {
          // Large batch (e.g. CM6 virtual scroll or PDF.js textLayer render): check endpoints before waking outsideCbs!
          const t0 = records[0].target;
          const t1 = records[lim - 1].target;
          const el0 = t0 && (t0.nodeType === 1 ? t0 : t0.parentElement);
          const el1 = t1 && (t1.nodeType === 1 ? t1 : t1.parentElement);
          const z0 = classifyFastIgnoreZone(el0);
          const z1 = classifyFastIgnoreZone(el1);
          if (z0 > 0 && z1 > 0) {
            if (z0 === 2 || z1 === 2) {
              for (let i = 0; i < lim; i++) {
                if (hasFigureNodes(records[i].addedNodes)) {
                  dirtyMathOrFig = true;
                  schedule();
                  break;
                }
              }
            }
            return;
          }
          dirtyOutside = true;
          dirtyMathOrFig = true;
          dirtyAssistant = true;
          schedule();
          return;
        }
        for (let i = 0; i < lim; i++) {
          const r = records[i];
          const t = r.target;
          const el = t && (t.nodeType === 1 ? t : t.parentElement);
          if (!el) continue;
          const zone = classifyFastIgnoreZone(el);
          if (zone === 1 || zone === 3) continue;
          if (zone === 2) {
            if (hasFigureNodes(r.addedNodes)) dirtyMathOrFig = true;
            continue;
          }
          dirtyOutside = true;
          if (el.closest('[data-assistant-panel], .tooltip')) {
            dirtyAssistant = true;
          }
        }
        if (dirtyOutside || dirtyMathOrFig || dirtyAssistant) schedule();
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }

    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start, { once: true });

    return {
      onOutsideEditor(fn) { outsideCbs.add(fn); start(); },
      onMathOrFig(fn) { mathOrFigCbs.add(fn); start(); },
      onAssistant(fn) { assistantCbs.add(fn); start(); },
      triggerAll() { dirtyOutside = dirtyMathOrFig = dirtyAssistant = true; schedule(); }
    };
  })();
  window.__xinDomBus = __xinDomBus;

  // Shared Core Capability Bridge (initialized in Module 00 so all core & private modules share 1 Fiber/DOM toolkit)
  const __baseEsc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const __baseIsZh = () => {
    const m = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
    const lang = ((m && m.getAttribute('content')) || document.documentElement.getAttribute('lang') || '').toLowerCase();
    return lang.startsWith('zh');
  };
  const __baseGetCsrf = () => document.querySelector('meta[name="ol-csrfToken"]')?.getAttribute('content') || '';
  const __baseGetFiber = (el) => {
    if (!el) return null;
    for (const k in el) {
      if (k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')) return el[k];
    }
    return null;
  };
  const __baseReadBalancedBraces = (str, openBraceIdx) => {
    if (!str || str[openBraceIdx] !== '{') return null;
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
  };
  window.__xinCoreKit = Object.assign(window.__xinCoreKit || {}, {
    esc: __baseEsc,
    isZhLocale: __baseIsZh,
    getCsrfToken: __baseGetCsrf,
    getFiber: __baseGetFiber,
    readBalancedBraces: __baseReadBalancedBraces
  });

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
        const req = indexedDB.open('xin_ve_idb_v1', 2);
        req.onupgradeneeded = () => {
          const d = req.result;
          if (!d.objectStoreNames.contains('math')) d.createObjectStore('math', { keyPath: 'k' });
          if (!d.objectStoreNames.contains('html')) d.createObjectStore('html', { keyPath: 'k' });
        };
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

    __xinDomBus.onMathOrFig(() => {
      if (document.querySelector('.ol-cm-math [data-mjx-error], .ol-cm-math [data-mml-node="merror"], .ol-cm-math mjx-merror')) {
        healLiveDomErrors();
      }
    });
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
        let docked = false;
        const attempt = () => {
          if (!docked && tryDock()) {
            docked = true;
            clearInterval(t);
            __xinDomBus.triggerAll();
          }
          return docked;
        };
        __xinDomBus.onOutsideEditor(attempt);
        const t = setInterval(attempt, 400);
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
