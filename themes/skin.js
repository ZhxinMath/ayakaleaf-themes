(function () {
  // Bust 1-year browser immutable disk cache ONLY on <head> dynamic script loads, and self-unhook once 9719-*.js is rewritten
  // so Element.prototype.appendChild / insertBefore remain 100% native C++ fast-path across CodeMirror, MathJax & React!
  const VE_CHUNK_VER = 'v=xin7';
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

  function mountVisualEditorEnhancer() {
    if (window.__xinVeMounted || !/^\/project\/[a-f0-9]{24}/i.test(location.pathname)) return;
    window.__xinVeMounted = true;

    const LAYOUT_MACRO_RE = /^(?:\\(?:FloatBarrier|clearpage|cleardoublepage|newpage|pagebreak|nopagebreak|noindent|smallskip|medskip|bigskip|vfill|hfill|small|footnotesize|scriptsize|tiny|normalsize|large|Large|centering|raggedright|raggedleft|vspace\*?\{[^}]*\}|hspace\*?\{[^}]*\}|setlength\{[^}]*\}\{[^}]*\}|addtolength\{[^}]*\}\{[^}]*\}|renewcommand\*?\{\\(?:arraystretch|tabcolsep)\}\{[^}]*\}|allowdisplaybreaks(?:\[[^\]]*\])?|phantomsection|thispagestyle\{[^}]*\}|pagestyle\{[^}]*\})\s*)+(?:%.*)?$/;
    const TABLE_WRAP_OPEN_RE = /^\\(?:resizebox\*?\s*\{[^{}]*\}\s*\{[^{}]*\}|adjustbox\s*\{[^{}]*\}|scalebox\s*\{[^{}]*\}(?:\s*\[[^\]]*\])?|[a-zA-Z@]+)\s*\{\s*(?:%.*)?$/;
    const TABLE_WRAP_CLOSE_RE = /^\}+\s*(?:%.*)?$/;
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

    let veSheet = null;
    let styleEl = null;
    try {
      if (typeof CSSStyleSheet === 'function' && document.adoptedStyleSheets) {
        veSheet = new CSSStyleSheet();
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, veSheet];
      }
    } catch (_) {
      veSheet = null;
    }
    if (!veSheet) {
      styleEl = document.getElementById('xin-ve-dyn-style');
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'xin-ve-dyn-style';
        document.head.appendChild(styleEl);
      }
    }
    function applyVeCss(cssText) {
      if (veSheet) {
        try { veSheet.replaceSync(cssText); return; } catch (_) {}
      }
      if (styleEl) styleEl.textContent = cssText;
    }
    let lastCss = '';
    let contentDirtyGen = 1;
    let lastScanSig = null;

    function firstNonWsCharCode(raw) {
      if (!raw) return 0;
      const n = raw.length;
      for (let i = 0; i < n; i++) {
        const c = raw.charCodeAt(i);
        if (c <= 32 || c === 160 || (c >= 0x200B && c <= 0x200F) || (c >= 0x202A && c <= 0x202E) || c === 0x2060 || c === 0xFEFF) {
          continue;
        }
        return c;
      }
      return 0;
    }

    function isSpecialVeLine(lineEl) {
      if (!lineEl) return false;
      const c = firstNonWsCharCode(lineEl.textContent);
      // 37 = '%', 92 = '\', 125 = '}'
      return c === 37 || c === 92 || c === 125;
    }

    function cleanText(el) {
      return (el.textContent || '').replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00A0]/g, ' ').trim();
    }

    let rafId = 0;
    let scrollThrottleTimer = 0;
    let lastVeScanTs = 0;
    function scheduleScan() {
      if (rafId || scrollThrottleTimer) return;
      const now = performance.now();
      // Never rewrite <style> / adoptedStyleSheets mid-flight while the 3 top bars are animating on GPU!
      const animUntil = window.__xinHeaderAnimUntil || 0;
      if (now < animUntil) {
        scrollThrottleTimer = setTimeout(() => {
          scrollThrottleTimer = 0;
          scheduleScan();
        }, Math.max(24, Math.ceil(animUntil - now + 12)));
        return;
      }
      // Coalesce rapid virtualized-DOM :nth-child updates during 120Hz momentum scrolling so adoptedStyleSheets doesn't thrash every frame!
      if (now < (window.__xinActiveScrollUntil || 0)) {
        const elapsed = now - lastVeScanTs;
        if (elapsed < 125) {
          scrollThrottleTimer = setTimeout(() => {
            scrollThrottleTimer = 0;
            scheduleScan();
          }, 125 - elapsed);
          return;
        }
      }
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        lastVeScanTs = performance.now();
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
          applyVeCss('');
        }
        lastScanSig = null;
        return;
      }

      const children = content.children;
      const len = children.length;
      if (!len) return;

      // Detect active cursor line(s) via Selection API (Visual Mode does not add .cm-activeLine to .cm-line)
      let activeLineA = null;
      let activeLineB = null;
      const sel = document.getSelection && document.getSelection();
      if (sel && sel.rangeCount > 0 && sel.anchorNode && content.contains(sel.anchorNode)) {
        const aBase = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
        activeLineA = aBase && aBase.closest ? aBase.closest('.cm-content > .cm-line') : null;
        if (sel.focusNode && sel.focusNode !== sel.anchorNode && content.contains(sel.focusNode)) {
          const fBase = sel.focusNode.nodeType === 1 ? sel.focusNode : sel.focusNode.parentElement;
          activeLineB = fBase && fBase.closest ? fBase.closest('.cm-content > .cm-line') : null;
        }
      }

      // O(1) Fingerprint Short-Circuit: skip full 150-line DOM/regex scan if neither virtualized DOM nor active cursor line changed!
      if (
        lastScanSig &&
        lastScanSig.gen === contentDirtyGen &&
        lastScanSig.len === len &&
        lastScanSig.first === children[0] &&
        lastScanSig.last === children[len - 1] &&
        lastScanSig.actA === activeLineA &&
        lastScanSig.actB === activeLineB
      ) {
        return;
      }
      lastScanSig = {
        gen: contentDirtyGen,
        len,
        first: children[0],
        last: children[len - 1],
        actA: activeLineA,
        actB: activeLineB
      };

      const activeLines = new Set();
      if (activeLineA) activeLines.add(activeLineA);
      if (activeLineB) activeLines.add(activeLineB);

      // Pure read-only pass over .cm-content.children (NEVER mutates CodeMirror DOM -> zero flicker, never stripped by CM6 setAttrs!)
      const thmRanges = [];   // { start: number|null, end: number|null, a: number, b: number }
      const proofRanges = []; // { start: number|null, end: number|null, a: number, b: number }
      const comments = [];
      const macros = [];
      const envMacros = []; // \small, \centering, \HFfit{%, \resizebox{..}{..}{%, } inside figure/table cards
      const orphanCardLines = []; // split lines like `}` from `\end{tabular}}` missing .ol-cm-environment-table
      const rawHeaders = []; // { idx, title, italic, hasMath }
      const rawEnds = [];

      const stack = []; // { kind: 'thm'|'proof'|'other', idx: 1-based }
      let seenBoundary = false;

      for (let i = 0; i < len; i++) {
        const el = children[i];
        const idx = i + 1; // 1-based for CSS :nth-child
        if (!el.classList) continue;
        const isActive = activeLines.has(el);

        const hasKids = el.childElementCount > 0;
        const isEnvEdge = el.classList.contains('ol-cm-environment-edge');
        if (isEnvEdge || (hasKids && el.querySelector('.ol-cm-command-section, .ol-cm-command-subsection'))) {
          seenBoundary = true;
        }

        const beginEl = el.classList.contains('ol-cm-begin') ? el : (hasKids ? el.querySelector('.ol-cm-begin') : null);
        const endEl = el.classList.contains('ol-cm-end') ? el : (hasKids ? el.querySelector('.ol-cm-end') : null);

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

        const isDirectCardLine =
          el.classList.contains('ol-cm-environment-table') ||
          el.classList.contains('ol-cm-environment-figure');
        let isSandwichedCardLine = false;
        if (!isDirectCardLine && i > 0 && i + 1 < len) {
          const prevEl = children[i - 1];
          const nextEl = children[i + 1];
          const next2El = i + 2 < len ? children[i + 2] : null;
          const prevIsCard =
            prevEl &&
            prevEl.classList &&
            (prevEl.classList.contains('ol-cm-environment-table') || prevEl.classList.contains('ol-cm-environment-figure')) &&
            !prevEl.classList.contains('ol-cm-environment-bottom');
          const nextIsCard =
            (nextEl &&
              nextEl.classList &&
              (nextEl.classList.contains('ol-cm-environment-table') || nextEl.classList.contains('ol-cm-environment-figure')) &&
              !nextEl.classList.contains('ol-cm-environment-top')) ||
            (next2El &&
              next2El.classList &&
              (next2El.classList.contains('ol-cm-environment-table') || next2El.classList.contains('ol-cm-environment-figure')) &&
              !next2El.classList.contains('ol-cm-environment-top'));
          if (prevIsCard && nextIsCard) {
            isSandwichedCardLine = true;
            orphanCardLines.push(idx);
          }
        }
        const inCardEnv = isDirectCardLine || isSandwichedCardLine;

        const rawTxt = el.textContent || '';
        if (!rawTxt) continue;
        // Zero-allocation charCode pre-check BEFORE allocating .replace().trim() on 95% plain prose lines!
        const c0 = firstNonWsCharCode(rawTxt);
        if (c0 !== 92 && c0 !== 37 && c0 !== 125) continue;
        const txt = cleanText(el);
        if (!txt) continue;

        // Collapse closing brace `}` / `}%` of \HFfit{% or \resizebox{..}{..}{% right after rendered tabular/graphics widget when unfocused
        if (c0 === 125 /* '}' */ && stack.length === 0 && !isActive && inCardEnv && TABLE_WRAP_CLOSE_RE.test(txt)) {
          const prev1 = i > 0 ? children[i - 1] : null;
          const prev2 = i > 1 ? children[i - 2] : null;
          const afterWidget =
            (prev1 && prev1.classList && (prev1.classList.contains('ol-cm-tabular') || prev1.hasAttribute('data-filepath'))) ||
            (prev2 && prev2.classList && (prev2.classList.contains('ol-cm-tabular') || prev2.hasAttribute('data-filepath')));
          if (afterWidget) {
            envMacros.push(idx);
            continue;
          }
        }

        if (c0 === 92 /* '\' */) {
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
                hasMath: hasKids && !!el.querySelector('.ol-cm-math')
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
                hasMath: hasKids && !!el.querySelector('.ol-cm-math')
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
          if (stack.length === 0 && !isActive && LAYOUT_MACRO_RE.test(txt)) {
            if (inCardEnv) {
              envMacros.push(idx);
            } else {
              macros.push(idx);
            }
          } else if (stack.length === 0 && !isActive && inCardEnv && !el.classList.contains('ol-cm-caption-line') && TABLE_WRAP_OPEN_RE.test(txt)) {
            const next1 = i + 1 < len ? children[i + 1] : null;
            const next2 = i + 2 < len ? children[i + 2] : null;
            const beforeWidget =
              (next1 && next1.classList && (next1.classList.contains('ol-cm-tabular') || next1.hasAttribute('data-filepath'))) ||
              (next2 && next2.classList && (next2.classList.contains('ol-cm-tabular') || next2.hasAttribute('data-filepath')));
            if (beforeWidget) {
              envMacros.push(idx);
            }
          }
        } else if (c0 === 37 /* '%' */ && stack.length === 0 && !isActive) {
          if (!hasKids || !el.querySelector('.ol-cm-math, .ol-cm-graphics')) {
            comments.push(idx);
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

      if (orphanCardLines.length) {
        const orphSel = nthList(orphanCardLines);
        rules.push(`${orphSel} { background-color: var(--xin-ve-card-surface) !important; border-left: 1px solid var(--xin-ve-card-border) !important; border-right: 1px solid var(--xin-ve-card-border) !important; padding-left: 16px !important; padding-right: 16px !important; box-sizing: border-box !important; }`);
      }

      if (envMacros.length) {
        // Inside figure/table cards: collapse standalone \small / \centering / \HFfit{% / } lines seamlessly while preserving 100% opaque card background & borders!
        const envMacLine = envMacros.map((n) => `${SEL_PREFIX}:nth-child(${n}):not(.cm-activeLine)`).join(',\n');
        const envMacSpan = envMacros.map((n) => `${SEL_PREFIX}:nth-child(${n}):not(.cm-activeLine) > *`).join(',\n');
        rules.push(`${envMacLine} { font-size: 0 !important; line-height: 0 !important; min-height: 0 !important; height: 0px !important; padding-top: 0 !important; padding-bottom: 0 !important; margin: 0 !important; overflow: hidden !important; color: transparent !important; }`);
        rules.push(`${envMacSpan} { opacity: 0 !important; font-size: 0 !important; pointer-events: none !important; }`);
      }

      if (macros.length) {
        // Dim ONLY inner spans (never the .cm-line container itself) so line backgrounds never develop paler stripes
        const macSpan = macros.map((n) => `${SEL_PREFIX}:nth-child(${n}):not(.cm-activeLine):not(:hover) span`).join(',\n');
        rules.push(`${macSpan} { opacity: 0.46 !important; color: var(--xs-muted) !important; font-family: var(--xin-mono) !important; padding: 0 7px !important; border-radius: 999px !important; background-color: color-mix(in srgb, var(--xs-muted) 8%, transparent) !important; border: 1px dashed var(--xs-border) !important; transition: opacity 0.14s ease !important; }`);
      }

      const nextCss = rules.join('\n');
      if (nextCss !== lastCss) {
        lastCss = nextCss;
        applyVeCss(nextCss);
      }
    }

    let observedContent = null;
    const contentObserver = new MutationObserver((records) => {
      // Fast-path O(1) typing filter: ordinary prose/math typing inside an existing non-command/non-comment .cm-line
      // never changes :nth-child indices of theorem/proof/figure/table cards, so skip 150-line DOM scan!
      let structuralChange = false;
      for (let i = 0; i < records.length; i++) {
        const rec = records[i];
        if (rec.type === 'childList') {
          if (rec.target === observedContent) {
            structuralChange = true;
            break;
          }
          const tEl = rec.target && (rec.target.nodeType === 1 ? rec.target : rec.target.parentElement);
          const lineEl = tEl && tEl.closest ? tEl.closest('.cm-content > .cm-line') : null;
          if (!lineEl || isSpecialVeLine(lineEl)) {
            structuralChange = true;
            break;
          }
          continue;
        }
        if (rec.type === 'characterData') {
          const p = rec.target && rec.target.parentElement;
          const lineEl = p && p.closest ? p.closest('.cm-content > .cm-line') : null;
          if (!lineEl || isSpecialVeLine(lineEl)) {
            structuralChange = true;
            break;
          }
        }
      }
      if (!structuralChange) return;
      contentDirtyGen++;
      scheduleScan();
    });
    function ensureObserved() {
      const content = document.querySelector('.cm-editor.ol-cm-parsed .cm-content');
      if (content && content !== observedContent) {
        contentObserver.disconnect();
        observedContent = content;
        contentDirtyGen++;
        // Safe to observe subtree because scan() NEVER mutates .cm-content (zero feedback loop!)
        contentObserver.observe(content, { childList: true, subtree: true, characterData: true });
        scheduleScan();
      } else if (!content && observedContent) {
        contentObserver.disconnect();
        observedContent = null;
        contentDirtyGen++;
        scheduleScan();
      }
    }

    // O(1) selectionchange filter: skip scheduling rAF scan when cursor moves between ordinary prose lines!
    function onSelectionChangeFast() {
      if (!observedContent || !lastScanSig || lastScanSig.gen !== contentDirtyGen) {
        scheduleScan();
        return;
      }
      const sel = document.getSelection && document.getSelection();
      let newA = null;
      let newB = null;
      if (sel && sel.rangeCount > 0 && sel.anchorNode && observedContent.contains(sel.anchorNode)) {
        const aBase = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
        newA = aBase && aBase.closest ? aBase.closest('.cm-content > .cm-line') : null;
        if (sel.focusNode && sel.focusNode !== sel.anchorNode && observedContent.contains(sel.focusNode)) {
          const fBase = sel.focusNode.nodeType === 1 ? sel.focusNode : sel.focusNode.parentElement;
          newB = fBase && fBase.closest ? fBase.closest('.cm-content > .cm-line') : null;
        }
      }
      if (newA === lastScanSig.actA && newB === lastScanSig.actB) return;
      if (
        !isSpecialVeLine(lastScanSig.actA) &&
        !isSpecialVeLine(lastScanSig.actB) &&
        !isSpecialVeLine(newA) &&
        !isSpecialVeLine(newB)
      ) {
        lastScanSig.actA = newA;
        lastScanSig.actB = newB;
        return;
      }
      scheduleScan();
    }

    __xinDomBus.onOutsideEditor(ensureObserved);
    document.addEventListener('selectionchange', onSelectionChangeFast);
    window.addEventListener('xin-ve-refresh', () => { contentDirtyGen++; scheduleScan(); });
    ensureObserved();
    setTimeout(scheduleScan, 500);
  }

  function mountAdminI18n() {
    if (/^\/project\/[a-f0-9]{24}/i.test(location.pathname)) return;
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
    __xinDomBus.onOutsideEditor(run);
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
    __xinDomBus.onMathOrFig(() => {
      enhanceFileView();
      enhanceVisualFigures();
    });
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
    __xinDomBus.onOutsideEditor(injectZenBtn);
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

    function updatePillFlip(entryEl, scrollerEl) {
      if (!entryEl || !scrollerEl) return;
      const sRect = scrollerEl.getBoundingClientRect();
      const eRect = entryEl.getBoundingClientRect();
      if (!sRect.height || !eRect.height) return;
      const contentEl = entryEl.querySelector('.review-panel-entry-content');
      const cardH = (contentEl && contentEl.offsetHeight) ? contentEl.offsetHeight : 162;
      const needH = Math.max(176, cardH + 22);
      const spaceBelow = sRect.bottom - eRect.bottom;
      const spaceAbove = eRect.top - sRect.top;
      if (spaceBelow < needH && spaceAbove > spaceBelow) {
        if (entryEl.getAttribute('data-xin-flip-up') !== '1') entryEl.setAttribute('data-xin-flip-up', '1');
      } else if (entryEl.hasAttribute('data-xin-flip-up')) {
        entryEl.removeAttribute('data-xin-flip-up');
      }
    }

    function ensureAboveReviewFooter(entryEl, rpContainer, scrollerEl) {
      if (!entryEl || !rpContainer || !scrollerEl || rpContainer.classList.contains('review-panel-mini')) return;
      const footer = rpContainer.querySelector('.review-panel-footer');
      if (!footer) return;
      const fRect = footer.getBoundingClientRect();
      const eRect = entryEl.getBoundingClientRect();
      if (fRect.height > 0 && eRect.bottom > fRect.top - 10) {
        const delta = eRect.bottom - fRect.top + 18;
        if (delta > 1) scrollerEl.scrollBy({ top: delta, behavior: 'smooth' });
      }
    }

    function closePillEntry(entry) {
      if (!entry) return;
      const wasPillOpen = entry.getAttribute('data-xin-pill-open') === '1';
      entry.removeAttribute('data-xin-pill-open');
      if (wasPillOpen) {
        try {
          entry.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, cancelable: true }));
        } catch (_) {}
      }
    }

    function openPillEntry(entry, editorEl) {
      if (!entry || !editorEl) return;
      editorEl.querySelectorAll('.review-panel-mini .review-panel-entry[data-xin-pill-open="1"]').forEach(sib => {
        if (sib !== entry) closePillEntry(sib);
      });
      setEntryFolded(entry, false);
      entry.removeAttribute('data-xin-dismissed');
      entry.setAttribute('data-xin-pill-open', '1');
      // Wake Overleaf React's lazy-rendered .review-panel-entry-content if not yet populated
      if (!entry.querySelector('.review-panel-entry-header')) {
        try {
          entry.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true }));
        } catch (_) {}
      }
      const curScroller = editorEl.querySelector('.cm-scroller');
      if (curScroller) updatePillFlip(entry, curScroller);
      scheduleSync();
      requestAnimationFrame(() => {
        const sc = editorEl.querySelector('.cm-scroller');
        if (sc) updatePillFlip(entry, sc);
        scheduleSync();
      });
    }

    function injectAiButtons(panelEl, editorEl) {
      const zh = isZh();
      const scroller = editorEl && editorEl.querySelector('.cm-scroller');
      const entries = panelEl.querySelectorAll('.review-panel-entry');
      entries.forEach(entry => {
        const key = getEntryStableKey(entry);
        if (key && foldedEntryKeys.has(key)) {
          if (entry.getAttribute('data-xin-folded') !== '1') entry.setAttribute('data-xin-folded', '1');
        } else if (entry.hasAttribute('data-xin-folded')) {
          entry.removeAttribute('data-xin-folded');
        }

        if (!entry.__xinBoundViewportGuards) {
          entry.__xinBoundViewportGuards = true;
          const refreshPos = () => {
            const curScroller = editorEl && editorEl.querySelector('.cm-scroller');
            if (!curScroller) return;
            if (editorEl.getAttribute('data-xin-rm') === 'pill') {
              updatePillFlip(entry, curScroller);
            }
          };
          entry.addEventListener('pointerenter', () => {
            if (entry.hasAttribute('data-xin-dismissed')) entry.removeAttribute('data-xin-dismissed');
            refreshPos();
          }, { passive: true });
          entry.addEventListener('focusin', () => {
            refreshPos();
            const curScroller = editorEl && editorEl.querySelector('.cm-scroller');
            const curPanel = entry.closest('.review-panel-container');
            if (curPanel && curScroller) ensureAboveReviewFooter(entry, curPanel, curScroller);
          }, { passive: true });
          entry.addEventListener('click', () => {
            const curScroller = editorEl && editorEl.querySelector('.cm-scroller');
            const curPanel = entry.closest('.review-panel-container');
            if (curPanel && curScroller) {
              requestAnimationFrame(() => ensureAboveReviewFooter(entry, curPanel, curScroller));
            }
          }, { passive: true });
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
            closePillEntry(entry);
            setEntryFolded(entry, true);
            const hostEd = entry.closest('.cm-editor') || editorEl;
            if (hostEd && hostEd.getAttribute('data-xin-rm') === 'pill') {
              entry.setAttribute('data-xin-dismissed', '1');
              try {
                entry.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, cancelable: true }));
              } catch (_) {}
            }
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
            entry.removeAttribute('data-xin-dismissed');
            scheduleSync();
          });
          entry.appendChild(pin);
        }

        if (scroller && editorEl.getAttribute('data-xin-rm') === 'pill') {
          updatePillFlip(entry, scroller);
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
    let pillScrollRaf = 0;
    let lastAutoRevealedEntry = null;
    function getMainEditorEl() {
      const list = document.querySelectorAll('[data-panel-id="ide-redesign-editor-panel"] .ide-redesign-editor-content .cm-editor, .cm-editor');
      for (let i = 0; i < list.length; i++) {
        if (!list[i].closest('.review-panel-container, [data-assistant-panel], [id^="ide-rail-tabs-tabpane-"]')) {
          return list[i];
        }
      }
      return list[0] || null;
    }
    function syncLayout() {
      rafId = 0;
      const pill = ensureNavPill();
      const editor = getMainEditorEl();
      const isVisual = !!(editor && editor.classList.contains('ol-cm-parsed'));
      const fullReviewPanel = editor ? editor.querySelector('.review-panel-container:not(.review-panel-mini)') : null;
      if (fullReviewPanel) {
        injectAiButtons(fullReviewPanel, editor);
        const selEntry = fullReviewPanel.querySelector('.review-panel-entry-selected, .review-panel-entry-textarea-focused');
        if (selEntry && selEntry !== lastAutoRevealedEntry) {
          lastAutoRevealedEntry = selEntry;
          const sc = editor.querySelector('.cm-scroller');
          if (sc) ensureAboveReviewFooter(selEntry, fullReviewPanel, sc);
        } else if (!selEntry) {
          lastAutoRevealedEntry = null;
        }
      } else {
        lastAutoRevealedEntry = null;
      }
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
      } else {
        entries.forEach(entry => updatePillFlip(entry, scroller));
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
        if (!scroller.__xinPillScrollBound) {
          scroller.__xinPillScrollBound = true;
          scroller.addEventListener('scroll', () => {
            if (pillScrollRaf || editor.getAttribute('data-xin-rm') !== 'pill') return;
            pillScrollRaf = requestAnimationFrame(() => {
              pillScrollRaf = 0;
              const activeEntries = editor.querySelectorAll(
                '.review-panel-mini .review-panel-entry-selected, .review-panel-mini .review-panel-entry[data-xin-pill-open="1"], .review-panel-mini .review-panel-entry-hover, .review-panel-mini .review-panel-entry:hover'
              );
              activeEntries.forEach(el => updatePillFlip(el, scroller));
            });
          }, { passive: true });
        }
      }
    }

    function scheduleSync() {
      if (rafId) return;
      rafId = requestAnimationFrame(syncLayout);
    }

    let observedEditor = null;
    let editorClassMo = null;
    function bindEditorModeAttr() {
      const ed = getMainEditorEl();
      if (ed && ed !== observedEditor) {
        if (editorClassMo) editorClassMo.disconnect();
        observedEditor = ed;
        ed.setAttribute('data-xin-main-cm', '1');
        // Watch ONLY the root .cm-editor element's own class (Code <-> Visual mode switch), NEVER subtree!
        editorClassMo = new MutationObserver(scheduleSync);
        editorClassMo.observe(ed, { attributes: true, attributeFilter: ['class'] });
      }
    }
    bindEditorModeAttr();
    __xinDomBus.onOutsideEditor(() => {
      bindEditorModeAttr();
      scheduleSync();
    });
    // Top-of-capture window delegation for pill-mode 💬 pin (intercept pointerdown/mousedown/mouseup/click so Overleaf never switches away AI Assistant to Left Review Panel!)
    const swallowPillIndicatorPress = (e) => {
      const t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      const ind = t.closest('.review-panel-mini .review-panel-entry-indicator');
      if (!ind) return;
      const editorEl = ind.closest('.cm-editor') || getMainEditorEl();
      if (!editorEl || editorEl.getAttribute('data-xin-rm') !== 'pill') return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('pointerdown', swallowPillIndicatorPress, true);
    window.addEventListener('mousedown', swallowPillIndicatorPress, true);
    window.addEventListener('mouseup', swallowPillIndicatorPress, true);

    window.addEventListener('click', (e) => {
      const t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      const ind = t.closest('.review-panel-mini .review-panel-entry-indicator');
      if (!ind) return;
      const editorEl = ind.closest('.cm-editor') || getMainEditorEl();
      if (!editorEl || editorEl.getAttribute('data-xin-rm') !== 'pill') return;
      const entry = ind.closest('.review-panel-entry');
      if (!entry) return;
      e.preventDefault();
      e.stopPropagation();
      const isPinnedOpen =
        !entry.hasAttribute('data-xin-dismissed') &&
        (entry.getAttribute('data-xin-pill-open') === '1' ||
          (entry.classList.contains('review-panel-entry-selected') &&
            entry.getAttribute('data-xin-folded') !== '1'));
      if (isPinnedOpen) {
        closePillEntry(entry);
        setEntryFolded(entry, true);
        entry.setAttribute('data-xin-dismissed', '1');
      } else {
        openPillEntry(entry, editorEl);
      }
    }, true);

    window.addEventListener('mouseout', (e) => {
      const t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      const entry = t.closest('.review-panel-mini .review-panel-entry[data-xin-pill-open="1"]');
      if (!entry) return;
      const rel = e.relatedTarget;
      if (!rel || !(rel instanceof Node) || !entry.contains(rel)) {
        // Keep Overleaf React's hover-mounted card content alive while explicitly pinned open via 💬 click/tap
        e.stopPropagation();
      }
    }, true);

    document.addEventListener('pointerdown', (e) => {
      const t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      if (t.closest('.review-panel-entry')) return;
      document.querySelectorAll('.review-panel-mini .review-panel-entry[data-xin-pill-open="1"]').forEach(el => {
        closePillEntry(el);
      });
    }, { passive: true });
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
        const cmContent =
          document.querySelector('[data-panel-id="ide-redesign-editor-panel"] .cm-editor .cm-content') ||
          document.querySelector('.ide-redesign-editor-content .cm-editor .cm-content') ||
          document.querySelector('.cm-editor .cm-content');
        const view = cmContent && cmContent.cmView && cmContent.cmView.view;
        if (!view || !view.state || !view.state.doc) return;
        const tabEl = document.querySelector('.editor-file-tab.tab-selected');
        let tabName = '';
        const pathEl = tabEl && tabEl.querySelector('.editor-file-tab-path');
        if (pathEl) {
          tabName = (pathEl.textContent || '').replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '').trim();
        } else if (tabEl) {
          const c = tabEl.cloneNode(true);
          c.querySelectorAll('.material-symbols, .material-icons, svg, button').forEach((n) => n.remove());
          tabName = (c.textContent || '').replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '').trim();
        }
        if (!tabName) return;
        const docs = collectProjectTextDocs();
        const matchDoc =
          docs.find((d) => d.path === tabName || d.name === tabName || d.path.endsWith('/' + tabName)) ||
          { id: '', name: tabName, path: tabName };
        const raw = view.state.doc.toString();
        if (/\.tex$/i.test(matchDoc.name)) {
          for (const [k, v] of indexState.labels.entries()) {
            if (v && v.path === matchDoc.path) indexState.labels.delete(k);
          }
          indexTexDocument(matchDoc, raw, indexState.labels);
        } else if (/\.bib$/i.test(matchDoc.name)) {
          for (const [k, v] of indexState.cites.entries()) {
            if (v && v.path === matchDoc.path) indexState.cites.delete(k);
          }
          indexBibDocument(matchDoc, raw, indexState.cites);
        } else if (/\.bbl$/i.test(matchDoc.name)) {
          for (const [k, v] of indexState.cites.entries()) {
            if (v && v.path === matchDoc.path) indexState.cites.delete(k);
          }
          indexBblDocument(matchDoc, raw, indexState.cites);
        }
      } catch (_) {}
    }

    // Live incremental re-indexing: only re-index during typing when active line actually touches a label/heading/bib entry (in idle callback),
    // and flush cleanly on tab switch ONLY if buffer was dirtied!
    let liveIdxTimer = 0;
    let livePersistTimer = 0;
    let editorDirtyForPeekIndex = false;
    const INDEX_TRIGGER_LINE_RE = /\\(?:label|section|subsection|subsubsection|caption|begin\{|bibitem)\b|^\s*@[a-zA-Z]+\s*\{/;
    const runIdleLiveReindex = () => {
      editorDirtyForPeekIndex = false;
      const run = () => {
        refreshLiveEditorBuffer();
        clearTimeout(livePersistTimer);
        livePersistTimer = setTimeout(() => {
          if ('requestIdleCallback' in window) window.requestIdleCallback(persistPeekIndex, { timeout: 3000 });
          else persistPeekIndex();
        }, 3200);
      };
      if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 1500 });
      else run();
    };
    document.addEventListener('input', (e) => {
      const ed = e.target && e.target.closest && e.target.closest('[data-panel-id="ide-redesign-editor-panel"] .cm-editor, .ide-redesign-editor-content .cm-editor');
      if (!ed) return;
      editorDirtyForPeekIndex = true;
      const cmContent = ed.querySelector('.cm-content');
      const view = cmContent && cmContent.cmView && cmContent.cmView.view;
      if (view && view.state) {
        try {
          const lnTxt = view.state.doc.lineAt(view.state.selection.main.head).text;
          if (!INDEX_TRIGGER_LINE_RE.test(lnTxt)) return;
        } catch (_) {}
      }
      clearTimeout(liveIdxTimer);
      liveIdxTimer = setTimeout(runIdleLiveReindex, 1400);
    }, true);
    document.addEventListener('pointerdown', (e) => {
      if (editorDirtyForPeekIndex && e.target && e.target.closest && e.target.closest('.editor-file-tab:not(.tab-selected), ul.file-tree-list li')) {
        if (liveIdxTimer) {
          clearTimeout(liveIdxTimer);
          liveIdxTimer = 0;
        }
        editorDirtyForPeekIndex = false;
        refreshLiveEditorBuffer();
      }
    }, true);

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
      const tg = target.tagName;
      if (tg === 'DIV' || tg === 'SECTION' || tg === 'MAIN' || tg === 'NAV' || tg === 'BUTTON') return null;
      let el = tg === 'SPAN' ? target : target.closest('span');
      if (!el) return null;
      const parsedRoot = el.closest('.cm-editor.ol-cm-parsed');
      if (!parsedRoot) return null;
      if (el.closest('.ol-cm-label')) return null;

      // Check command span or span right after .ol-cm-icon-brace (with optional cm-widgetBuffer siblings)
      while (el && parsedRoot.contains(el)) {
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
        const p = el.parentElement;
        el = (p && p !== parsedRoot) ? p.closest('span') : null;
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
          jumpBtn.title = zh ? '跳转到定义处（提示：按住 Ctrl / Alt 直接点击正文引用胶囊也可一键直达）' : 'Jump to definition (Tip: Ctrl/Cmd or Alt + Click pill directly)';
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

    // Resolve Code-Mode \ref{...} / \eqref{...} / \cite{...} key under mouse coordinates when not in Visual Mode pill
    function findCodeModeRefKeyAtEvent(e) {
      try {
        const ed = e.target && e.target.closest && e.target.closest('[data-panel-id="ide-redesign-editor-panel"] .cm-editor, .ide-redesign-editor-content .cm-editor');
        if (!ed) return '';
        const cmContent = ed.querySelector('.cm-content');
        const view = cmContent && cmContent.cmView && cmContent.cmView.view;
        if (!view || !view.state || typeof view.posAtCoords !== 'function') return '';
        const pos = view.posAtCoords({ x: e.clientX, y: e.clientY });
        if (pos == null) return '';
        const line = view.state.doc.lineAt(pos);
        const rel = pos - line.from;
        const cmdRe = /\\(?:(?:eq|auto|c|C)?ref|cite[a-zA-Z*]*)\s*(?:\[[^\]]*\]\s*)*\{([^}]+)\}/g;
        let m;
        while ((m = cmdRe.exec(line.text)) !== null) {
          if (rel >= m.index && rel <= m.index + m[0].length) {
            const inner = m[1] || '';
            const braceStart = m.index + m[0].lastIndexOf('{') + 1;
            const parts = inner.split(',');
            let acc = braceStart;
            for (const p of parts) {
              const end = acc + p.length;
              if (rel >= acc && rel <= end) return p.trim();
              acc = end + 1;
            }
            return (parts[0] || '').trim();
          }
        }
      } catch (_) {}
      return '';
    }

    let suppressNextModRefClickUntil = 0;

    document.addEventListener('pointerdown', (e) => {
      // Desktop & iPad external keyboard: Ctrl/Cmd + Click or Alt + Click on \ref / \eqref / \cite -> 1-click jump to definition!
      if (e.button === 0 && (e.ctrlKey || e.metaKey || e.altKey) && !card.contains(e.target)) {
        const modPill = findHoveredRefPill(e.target);
        let rawKey = '';
        if (modPill) {
          const txt = (modPill.textContent || '').replace(/[\u200B-\u200F\uFEFF]/g, '').trim();
          rawKey = (txt.split(',')[0] || '').trim();
        } else {
          rawKey = findCodeModeRefKeyAtEvent(e);
        }
        if (rawKey && rawKey.length <= 160) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          suppressNextModRefClickUntil = Date.now() + 450;
          clearTimeout(hoverTimer);
          clearTimeout(hideTimer);
          ensureProjectIndexed().then(() => {
            const hit = indexState.labels.get(rawKey) || indexState.cites.get(rawKey);
            if (hit) jumpToDefinition(hit);
            else if (modPill) showPeekForPill(modPill);
          });
          return;
        }
      }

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

    const swallowSuppressedModClick = (e) => {
      if (Date.now() < suppressNextModRefClickUntil && (e.ctrlKey || e.metaKey || e.altKey)) {
        const modPill = findHoveredRefPill(e.target);
        if (modPill || findCodeModeRefKeyAtEvent(e)) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
        }
      }
    };
    document.addEventListener('mousedown', swallowSuppressedModClick, true);
    document.addEventListener('click', swallowSuppressedModClick, true);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && card.classList.contains('open')) hideCard();
    });
    document.addEventListener('scroll', (e) => {
      if (card.classList.contains('open') && !card.contains(e.target)) hideCard();
    }, { capture: true, passive: true });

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
      // Tag panel-close ("close" icon) buttons inside rail headers once per mounted button
      document.querySelectorAll('#ide-rail-tabs-tabpane-file-tree button:not([data-xin-rc-checked]), [data-assistant-panel] .rail-panel-header button:not([data-xin-rc-checked])').forEach((b) => {
        b.setAttribute('data-xin-rc-checked', '1');
        const sym = b.querySelector('.material-symbols, .material-icons');
        if (sym && (sym.textContent || '').trim() === 'close') {
          b.setAttribute('data-xin-rail-close', '1');
        }
      });

      // Tag "代码 | 可视化" segmented switch labels and "切换到 PDF" button inside .ol-cm-toolbar once per element
      document.querySelectorAll('.ol-cm-toolbar .toggle-switch-label:not([data-xin-lbl-checked])').forEach((el) => {
        el.setAttribute('data-xin-lbl-checked', '1');
        const t = (el.textContent || '').trim();
        if (t === '可视化') {
          el.setAttribute('data-xin-ve-lbl', '1');
        } else if (t === '代码') {
          el.setAttribute('data-xin-code-lbl', '1');
        }
      });
      document.querySelectorAll('.ol-cm-toolbar .ol-toolbar-layout-right button:not([data-xin-pdfbtn-checked])').forEach((b) => {
        b.setAttribute('data-xin-pdfbtn-checked', '1');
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

      // Tag IDE topbar Share & Layout controls only when topbar button count changes
      const topbar = document.querySelector('.ide-redesign-toolbar');
      if (topbar) {
        const tbBtns = topbar.querySelectorAll('button');
        const tbSig = String(tbBtns.length);
        if (topbar.getAttribute('data-xin-tb-sig') !== tbSig) {
          topbar.setAttribute('data-xin-tb-sig', tbSig);
          topbar.querySelectorAll('[data-xin-layout-ctrl]').forEach((el) => el.removeAttribute('data-xin-layout-ctrl'));
          let shareBtnEl = null;
          tbBtns.forEach((b) => {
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
              const target = (b.parentElement && b.parentElement !== topbar && b.parentElement.querySelectorAll('button').length === 1)
                ? b.parentElement
                : b;
              target.setAttribute('data-xin-layout-ctrl', '1');
            }
          });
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
      }

      const tree = document.querySelector('ul.file-tree-list');
      if (!tree) return;
      const items = tree.querySelectorAll('li:not([aria-expanded]):not([data-xin-ext-checked])');
      items.forEach((li) => {
        const nameEl = li.querySelector('.entity-name, .item-name, .file-tree-item-name');
        if (!nameEl) return;
        li.setAttribute('data-xin-ext-checked', '1');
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
    __xinDomBus.onOutsideEditor(sched);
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

    // Ensure single locked viewport meta with maximum-scale=1.0, user-scalable=no, viewport-fit=cover (prevents iPhone focus auto-zoom on CodeMirror contenteditable)
    try {
      const VP_LOCK = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';
      const vps = document.querySelectorAll('meta[name="viewport"]');
      if (vps.length === 0) {
        const vp = document.createElement('meta');
        vp.name = 'viewport';
        vp.setAttribute('content', VP_LOCK);
        document.head.insertBefore(vp, document.head.firstChild);
      } else {
        vps[0].setAttribute('content', VP_LOCK);
        for (let i = 1; i < vps.length; i++) vps[i].remove();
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

    // Intercept Overleaf background auto-compile requests ONLY when Data-Saver is ON, a PDF is already rendered, and user didn't trigger Recompile / PDF view
    let manualCompileAllowedUntil = 0;
    const armManualCompileWindow = (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('button, a, .compile-button-group') : null;
      if (!btn) return;
      if (
        btn.matches('.compile-button, .compile-button-group, [data-mtab="pdf"], [data-xin-switch-pdf-btn], #xin-synctex-to-pdf, #xin-zen-compile') ||
        btn.closest('.compile-button-group')
      ) {
        manualCompileAllowedUntil = Date.now() + 15000;
        return;
      }
      const txt = (btn.textContent || '') + ' ' + (btn.getAttribute('aria-label') || '');
      if (/编译|Recompile|PDF/i.test(txt)) {
        manualCompileAllowedUntil = Date.now() + 15000;
      }
    };
    document.addEventListener('touchstart', armManualCompileWindow, { capture: true, passive: true });
    document.addEventListener('pointerdown', armManualCompileWindow, true);
    document.addEventListener('click', armManualCompileWindow, true);
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S' || e.key === 'Enter')) {
        manualCompileAllowedUntil = Date.now() + 15000;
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
            Date.now() > manualCompileAllowedUntil &&
            Boolean(document.querySelector('.pdfViewer canvas'))
          ) {
            const bodyStr = typeof (init && init.body) === 'string' ? init.body : '';
            if (/"autoCompile"\s*:\s*true/i.test(bodyStr)) {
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
    let wsLostSince = 0;
    let wsGraceTimer = 0;

    function evaluateNetStatus() {
      if (document.hidden) return;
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
        window.__xinIsOffline = true;
        wasDisconnected = true;
        clearTimeout(recoverTimer);
        pill.hidden = true;
        pill.dataset.mode = '';
        pill.className = 'xin-net-pill hidden';
        txtEl.textContent = '';
        return;
      }

      if (!wsLost) {
        wsLostSince = 0;
        if (wsGraceTimer) { clearTimeout(wsGraceTimer); wsGraceTimer = 0; }
      } else if (!wsLostSince) {
        wsLostSince = Date.now();
      }
      // 2.5s grace period for sub-second cross-network WebSocket reconnects when browser Wi-Fi is still online
      const wsConfirmedLost = wsLost && (Date.now() - wsLostSince >= 2500);
      window.__xinIsOffline = Boolean(offline || olReconnectingBanner || wsConfirmedLost);
      if (wsLost && !wsConfirmedLost && !offline && !olReconnectingBanner) {
        if (!wsGraceTimer) {
          wsGraceTimer = setTimeout(() => { wsGraceTimer = 0; evaluateNetStatus(); }, 2550);
        }
        return;
      }

      const compactPhone = window.innerWidth < 520;
      if (offline || olReconnectingBanner || wsConfirmedLost) {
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

    window.addEventListener('online', () => { window.__xinIsOffline = false; evaluateNetStatus(); });
    window.addEventListener('offline', () => { window.__xinIsOffline = true; evaluateNetStatus(); });
    window.addEventListener('xin-net-check', evaluateNetStatus);
    window.addEventListener('xin-datasaver-changed', evaluateNetStatus);
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && conn.addEventListener) conn.addEventListener('change', evaluateNetStatus);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) evaluateNetStatus();
    });
    if (window.__xinDomBus && typeof window.__xinDomBus.onOutsideEditor === 'function') {
      window.__xinDomBus.onOutsideEditor(evaluateNetStatus);
    }
    setInterval(() => {
      if (!document.hidden) evaluateNetStatus();
    }, 15000);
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
    let kbDismissLockUntil = 0;
    let minOpenKbVvh = Infinity;
    let focusOutRaf = 0;

    function getCmView() {
      const cmContent = document.querySelector('.cm-editor .cm-content');
      return cmContent && cmContent.cmView && cmContent.cmView.view ? cmContent.cmView.view : null;
    }

    function isAnyEditableFocused() {
      if (pendingRelay) return true;
      const ae = document.activeElement;
      if (!ae || ae === document.body || ae === document.documentElement) return false;
      if (ae.tagName === 'TEXTAREA') return true;
      if (ae.tagName === 'INPUT') {
        const tp = (ae.type || 'text').toLowerCase();
        return !['button', 'checkbox', 'radio', 'submit', 'reset', 'file', 'hidden', 'range', 'color'].includes(tp);
      }
      if (ae.isContentEditable || (ae.closest && ae.closest('[contenteditable="true"], .cm-editor'))) return true;
      return false;
    }

    function dismissSoftKeyboardImmediate(shouldBlur) {
      kbDismissLockUntil = performance.now() + 750;
      minOpenKbVvh = Infinity;
      manualPinned = false;
      manualHidden = true;
      prevSoftKbVisible = false;
      const root = document.documentElement;
      bar.classList.remove('open');
      bar.style.top = '';
      if (window.innerWidth <= 900 && !root.hasAttribute('data-xin-zen')) {
        bar.style.bottom =
          window.innerWidth >= 768
            ? 'calc(68px + env(safe-area-inset-bottom, 0px))'
            : 'calc(52px + env(safe-area-inset-bottom, 0px))';
      } else {
        bar.style.bottom = '';
      }
      root.removeAttribute('data-xin-kb-open');
      root.removeAttribute('data-xin-kb-soft');
      root.removeAttribute('data-xin-kb-tools');
      root.removeAttribute('data-xin-kb-mini');
      const toolsBtn = document.getElementById('xin-kb-tools-toggle');
      if (toolsBtn) toolsBtn.textContent = '工具';
      const fullH = Math.round(window.innerHeight || root.clientHeight || 800);
      if (fullH > 100) {
        lastAppliedVvh = fullH;
        root.style.setProperty('--xin-vvh', `${fullH}px`);
      }
      lastAppliedVvTop = 0;
      lastAppliedVvLeft = 0;
      root.style.setProperty('--xin-vv-top', '0px');
      root.style.setProperty('--xin-vv-left', '0px');
      if (shouldBlur) {
        const ae = document.activeElement;
        if (ae && typeof ae.blur === 'function' && ae !== document.body) ae.blur();
      }
      syncToggleBtn();
    }
    window.__xinDismissSoftKeyboardImmediate = dismissSoftKeyboardImmediate;

    function insertKeySpec(spec) {
      if (spec.act === 'hide') {
        dismissSoftKeyboardImmediate(true);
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

    let prevSoftKbVisible = false;
    let vvRafId = 0;
    let lastAppliedVvh = -1;
    let lastAppliedVvTop = -1;
    let lastAppliedVvLeft = -1;

    // iOS / iPadOS WebKit Top-Anchored Keyboard Focus Relay:
    // Tapping a bottom-of-screen <textarea> (y ~ 750px) directly causes UIKit's UIKeyboardWillShow to pan
    // visualViewport.offsetTop upward (+260px) BEFORE visualViewport.resize shrinks .ide-redesign-main,
    // creating an upward jump followed by a downward snap-back. Relaying initial focus through a top-left (y=4px)
    // hidden <textarea> makes UIKit open the soft keyboard with 0.00px viewport pan, then hands focus cleanly to
    // the real <textarea> once .ide-redesign-main has shrunk it above the keyboard!
    const kbRelay = document.createElement('textarea');
    kbRelay.id = 'xin-ios-kb-relay';
    kbRelay.tabIndex = -1;
    document.body.appendChild(kbRelay);

    let pendingRelay = null; // { ta, box, scrollBox, savedScrollTop, wasNearBottom, settleTimer, timer }
    let relayTouchStart = null;
    let relayComposing = false;

    function syncRelayInputTraits(ta) {
      if (!ta) return;
      const copyAttr = (attr) => {
        const v = ta.getAttribute(attr);
        if (v !== null) kbRelay.setAttribute(attr, v);
        else kbRelay.removeAttribute(attr);
      };
      copyAttr('autocapitalize');
      copyAttr('autocorrect');
      copyAttr('autocomplete');
      copyAttr('enterkeyhint');
      copyAttr('inputmode');
      kbRelay.spellcheck = !!ta.spellcheck;
    }

    function flushRelayTextToTarget(ta) {
      if (!ta || relayComposing || !kbRelay.value) return;
      const val = kbRelay.value;
      kbRelay.value = '';
      const cur = ta.value || '';
      const next = cur + val;
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      if (setter) setter.call(ta, next);
      else ta.value = next;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      try { ta.setSelectionRange(next.length, next.length); } catch (_) {}
    }

    function completeRelayHandoff() {
      if (!pendingRelay) return;
      if (relayComposing) {
        clearTimeout(pendingRelay.settleTimer);
        pendingRelay.settleTimer = setTimeout(completeRelayHandoff, 80);
        return;
      }
      const { ta, box, scrollBox, savedScrollTop, wasNearBottom, timer, settleTimer } = pendingRelay;
      pendingRelay = null;
      clearTimeout(timer);
      clearTimeout(settleTimer);
      if (box) box.removeAttribute('data-xin-relay-focus');
      if (!ta || !ta.isConnected) return;
      flushRelayTextToTarget(ta);
      try {
        ta.focus({ preventScroll: true });
      } catch (_) {
        ta.focus();
      }
      if (scrollBox) {
        scrollBox.scrollTop = wasNearBottom
          ? (scrollBox.scrollHeight - scrollBox.clientHeight)
          : savedScrollTop;
      }
    }

    kbRelay.addEventListener('compositionstart', () => { relayComposing = true; });
    kbRelay.addEventListener('compositionend', () => {
      relayComposing = false;
      if (pendingRelay && pendingRelay.ta) {
        flushRelayTextToTarget(pendingRelay.ta);
      }
    });
    kbRelay.addEventListener('input', () => {
      if (!relayComposing && pendingRelay && pendingRelay.ta) {
        flushRelayTextToTarget(pendingRelay.ta);
      }
    });

    const isIosOrIpadWebKit = () => {
      if (typeof window !== 'undefined' && window.CSS && typeof window.CSS.supports === 'function' && window.CSS.supports('-webkit-touch-callout', 'none')) {
        return true;
      }
      if (typeof navigator === 'undefined') return false;
      const ua = navigator.userAgent || '';
      return /iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    };

    function findTappedAiTextarea(target) {
      if (!target || typeof target.closest !== 'function') return null;
      const directTa = target.closest('[data-assistant-panel] textarea');
      if (directTa) return directTa;
      if (target.closest('button, a, input, label, [role="button"], #xin-ai-ctx-ring')) return null;
      const box = target.closest('[data-assistant-panel] [data-chat-input] > .rounded');
      return box ? box.querySelector('textarea') : null;
    }

    document.addEventListener('touchstart', (e) => {
      relayTouchStart = null;
      if (!isIosOrIpadWebKit() || prevSoftKbVisible || e.touches.length !== 1) return;
      const ta = findTappedAiTextarea(e.target);
      if (!ta || ta.disabled || ta.readOnly || document.activeElement === ta) return;
      const t = e.touches[0];
      relayTouchStart = { ta, x: t.clientX, y: t.clientY, ts: Date.now() };
    }, { capture: true, passive: true });

    document.addEventListener('touchend', (e) => {
      if (!relayTouchStart) return;
      const { ta, x, y, ts } = relayTouchStart;
      relayTouchStart = null;
      if (prevSoftKbVisible || !ta.isConnected || document.activeElement === ta) return;
      if (e.changedTouches.length !== 1 || Date.now() - ts > 480) return;
      const t = e.changedTouches[0];
      if (Math.hypot(t.clientX - x, t.clientY - y) > 12) return;

      // Only intercept when textarea is in the lower portion of the viewport where UIKit would otherwise pan visualViewport!
      const rect = ta.getBoundingClientRect();
      const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 800;
      if (rect.bottom < vh * 0.48) return;

      const panel = ta.closest('[data-assistant-panel]');
      const scrollBox = panel ? panel.querySelector('.overflow-auto') : null;
      const savedScrollTop = scrollBox ? scrollBox.scrollTop : 0;
      const distFromBottom = scrollBox
        ? (scrollBox.scrollHeight - savedScrollTop - scrollBox.clientHeight)
        : 999;
      const box = ta.closest('.rounded');

      e.preventDefault();
      if (pendingRelay) {
        clearTimeout(pendingRelay.timer);
        clearTimeout(pendingRelay.settleTimer);
        if (pendingRelay.box) pendingRelay.box.removeAttribute('data-xin-relay-focus');
      }
      relayComposing = false;
      kbRelay.value = '';
      syncRelayInputTraits(ta);
      if (box) box.setAttribute('data-xin-relay-focus', '1');
      pendingRelay = {
        ta,
        box,
        scrollBox,
        savedScrollTop,
        wasNearBottom: distFromBottom < 80,
        settleTimer: 0,
        timer: setTimeout(completeRelayHandoff, 460)
      };
      try {
        kbRelay.focus({ preventScroll: true });
      } catch (_) {
        kbRelay.focus();
      }
    }, { capture: true, passive: false });

    function computeViewportMetrics() {
      const root = document.documentElement;
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
      const vv = window.visualViewport;
      const layoutH = window.innerHeight || root.clientHeight || 800;
      const vvh = Math.round(vv ? vv.height : layoutH);
      const rawVvTop = Math.max(0, Math.round(vv ? vv.offsetTop : 0));
      const vvLeft = Math.max(0, Math.round(vv ? vv.offsetLeft : 0));
      const isTouch =
        (window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches) ||
        (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
        window.innerWidth <= 1194;
      const rawKbHeight = vv ? Math.max(0, Math.round(layoutH - vv.height)) : 0;
      const now = performance.now();
      const editableFocused = isAnyEditableFocused();
      let softKbVisible =
        isTouch &&
        now >= kbDismissLockUntil &&
        (editableFocused || manualPinned) &&
        rawKbHeight > 110;
      if (softKbVisible) {
        if (vvh < minOpenKbVvh) {
          minOpenKbVvh = vvh;
        } else if (minOpenKbVvh < Infinity && vvh - minOpenKbVvh >= 115) {
          // Native iOS / WeChat keyboard is actively sliding down (>=115px growth): restore full 100dvh immediately!
          kbDismissLockUntil = now + 520;
          minOpenKbVvh = Infinity;
          softKbVisible = false;
        }
      } else {
        minOpenKbVvh = Infinity;
      }
      const vvTop = softKbVisible ? rawVvTop : 0;
      const effectiveVvh = softKbVisible ? vvh : layoutH;
      return { root, vvh: effectiveVvh, vvTop, vvLeft, isTouch, softKbVisible };
    }

    function syncViewportCssVarsImmediate() {
      const { root, vvh, vvTop, vvLeft, softKbVisible } = computeViewportMetrics();
      // 0-frame phase lag: update CSS vars synchronously before upcoming paint whenever rounded integer values change!
      if (vvh > 100 && vvh !== lastAppliedVvh) {
        lastAppliedVvh = vvh;
        root.style.setProperty('--xin-vvh', `${vvh}px`);
      }
      if (vvTop !== lastAppliedVvTop) {
        lastAppliedVvTop = vvTop;
        root.style.setProperty('--xin-vv-top', `${vvTop}px`);
      }
      if (vvLeft !== lastAppliedVvLeft) {
        lastAppliedVvLeft = vvLeft;
        root.style.setProperty('--xin-vv-left', `${vvLeft}px`);
      }
      if (softKbVisible) {
        if (root.getAttribute('data-xin-kb-soft') !== 'true') root.setAttribute('data-xin-kb-soft', 'true');
      } else if (root.hasAttribute('data-xin-kb-soft')) {
        root.removeAttribute('data-xin-kb-soft');
        root.removeAttribute('data-xin-kb-tools');
      }
      if (pendingRelay && pendingRelay.scrollBox) {
        const sb = pendingRelay.scrollBox;
        sb.scrollTop = pendingRelay.wasNearBottom
          ? (sb.scrollHeight - sb.clientHeight)
          : pendingRelay.savedScrollTop;
      }
      if (pendingRelay && softKbVisible && pendingRelay.ta && pendingRelay.ta.isConnected) {
        clearTimeout(pendingRelay.settleTimer);
        pendingRelay.settleTimer = setTimeout(() => {
          completeRelayHandoff();
        }, 140);
      }
      return { root, vvh, vvTop, vvLeft, softKbVisible };
    }

    function applyViewportDockNow() {
      vvRafId = 0;
      const { root, vvh, vvTop, softKbVisible } = syncViewportCssVarsImmediate();
      const isTouch =
        (window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches) ||
        (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
        window.innerWidth <= 1194;
      const isTouchSinglePane = window.innerWidth <= 900;
      const isTabletPortrait = window.innerWidth >= 768 && window.innerWidth <= 900;

      if (softKbVisible) {
        bar.style.top = `${vvTop + vvh - 42}px`;
        bar.style.bottom = 'auto';
      } else if (isTouchSinglePane && !root.hasAttribute('data-xin-zen')) {
        bar.style.top = '';
        bar.style.bottom = isTabletPortrait
          ? 'calc(68px + env(safe-area-inset-bottom, 0px))'
          : 'calc(52px + env(safe-area-inset-bottom, 0px))';
      } else {
        bar.style.top = '';
        bar.style.bottom = '';
      }

      const ae = document.activeElement;
      const editorFocused = !!(ae && (ae.closest('.cm-editor') || ae.classList.contains('table-generator-cell-input')));
      if (!editorFocused && !manualPinned) manualHidden = false;

      const shouldShow = manualPinned || (!manualHidden && isTouch && softKbVisible && editorFocused);
      bar.classList.toggle('open', shouldShow);
      if (shouldShow) root.setAttribute('data-xin-kb-open', 'true');
      else root.removeAttribute('data-xin-kb-open');

      if (softKbVisible && !prevSoftKbVisible && editorFocused) {
        const view = getCmView();
        if (view) {
          requestAnimationFrame(() => {
            try { view.dispatch({ scrollIntoView: true }); } catch (_) {}
          });
        }
      }
      prevSoftKbVisible = softKbVisible;
      syncToggleBtn();
    }

    function updateViewportDock() {
      syncViewportCssVarsImmediate();
      if (vvRafId) return;
      vvRafId = requestAnimationFrame(applyViewportDockNow);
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
        applyViewportDockNow();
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
    applyViewportDockNow();
    let focusSettleTimer = 0;
    document.addEventListener('focusin', () => {
      if (focusOutRaf) {
        cancelAnimationFrame(focusOutRaf);
        focusOutRaf = 0;
      }
      clearTimeout(focusSettleTimer);
      if (isAnyEditableFocused()) {
        kbDismissLockUntil = 0;
        manualHidden = false;
      }
      requestAnimationFrame(updateViewportDock);
      focusSettleTimer = setTimeout(updateViewportDock, 260);
    });
    document.addEventListener('focusout', () => {
      clearTimeout(focusSettleTimer);
      if (focusOutRaf) cancelAnimationFrame(focusOutRaf);
      // 1-frame check (<=16ms, instead of 260ms!): lets input-to-input focus handoff settle while restoring 100dvh
      // immediately behind the sliding-down iOS/WeChat keyboard with zero black void!
      focusOutRaf = requestAnimationFrame(() => {
        focusOutRaf = 0;
        if (!isAnyEditableFocused() && !manualPinned) {
          dismissSoftKeyboardImmediate(false);
        } else {
          updateViewportDock();
        }
      });
    });
    injectMathBarToggleBtn();
    __xinDomBus.onOutsideEditor(injectMathBarToggleBtn);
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
        if (typeof window.__xinCenterActiveEditorTab === 'function') {
          window.__xinCenterActiveEditorTab(false);
          return;
        }
        const sel = document.querySelector('.editor-tabs-container .editor-file-tab.tab-selected, .editor-tabs-container [aria-selected="true"]');
        if (sel && typeof sel.scrollIntoView === 'function') {
          try { sel.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_) {}
        }
      }, 60);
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
      const prevPdfLayout = document.documentElement.getAttribute('data-xin-pdf-layout') || '';
      currentTab = tab;
      document.documentElement.setAttribute('data-xin-mtab', tab);
      const pdfLayoutChanged = (tab === 'split' || tab === 'pdf') && tab !== prevPdfLayout;
      if (tab === 'split' || tab === 'pdf') {
        document.documentElement.setAttribute('data-xin-pdf-layout', tab);
      }
      tabbar.querySelectorAll('.xmt-btn').forEach((b) => b.classList.toggle('active', b.dataset.mtab === tab));
      if (tab === 'files' || tab === 'ai') ensureRailPanelOpen(tab);
      if (tab === 'editor' || tab === 'split') scrollActiveEditorTabIntoView();
      if (tab !== 'editor' && tab !== 'split' && document.documentElement.hasAttribute('data-xin-kb-open')) {
        const hideBtn = document.querySelector('#xin-latex-kb-bar .xlk-hide');
        if (hideBtn) hideBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      }
      // Only notify window resize when PDF/Editor column width ratio actually changed (e.g. iPad 50/50 split <-> 100% full)
      if (pdfLayoutChanged) {
        [20, 140].forEach((ms) => setTimeout(() => window.dispatchEvent(new Event('resize')), ms));
      }
      if (tab === 'pdf' || tab === 'split') {
        setTimeout(() => {
          if (
            !document.documentElement.hasAttribute('data-xin-right-pane') &&
            !document.querySelector('.pdfViewer canvas') &&
            !document.querySelector('.compile-button.button-loading')
          ) {
            const cBtn = document.querySelector('.toolbar-pdf .compile-button-group .compile-button, .toolbar-pdf .compile-button');
            if (cBtn && typeof cBtn.click === 'function') cBtn.click();
          }
        }, 220);
      }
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
      if (e.target && e.target.closest && e.target.closest('.outline-item-link')) {
        setTimeout(() => setMobileTab('editor'), 80);
        return;
      }
      const li = e.target && e.target.closest ? e.target.closest('ul.file-tree-list li') : null;
      if (!li || li.hasAttribute('aria-expanded')) return;
      if (e.target.closest('button:not(.item-name), [role="menuitem"], .dropdown, .context-menu, input, .xin-ft-open-pill')) return;
      if (typeof window.__xinHandleMobileFilesTap === 'function') {
        if (window.__xinHandleMobileFilesTap(li, e) === false) return;
      }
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
    __xinDomBus.onOutsideEditor(sched);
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
      if (window.__xinIsOffline === true) return true;
      if (document.documentElement.getAttribute('data-xin-sim-offline') === '1') return true;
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
    let lastCheckedDocRef = null;
    let verifiedCleanOnlineTabKey = '';
    let cachedFastTabNode = null;
    let cachedFastTabRaw = '';
    let cachedFastTabBase = '';

    function getFastSelectedTabKey() {
      const p = document.querySelector('.editor-file-tab.tab-selected .editor-file-tab-path, .editor-file-tab.tab-selected .editor-file-tab-name');
      if (!p) return '';
      const raw = p.textContent || '';
      if (p === cachedFastTabNode && raw === cachedFastTabRaw) return cachedFastTabBase;
      cachedFastTabNode = p;
      cachedFastTabRaw = raw;
      cachedFastTabBase = raw.replace(/[×✕]/g, '').trim();
      return cachedFastTabBase;
    }

    function evaluateDraftState() {
      if (document.hidden) return;
      const offlineFast = isEditorOffline();
      // Zero-allocation O(1) online typing guard: once a file tab has been verified clean (no unrecovered offline draft)
      // while continuously online, NEVER walk 120 levels of React Fiber or call doc.toString() while the user is typing!
      const fastTab = !offlineFast ? getFastSelectedTabKey() : '';
      if (
        !offlineFast &&
        !lastWasOffline &&
        onlineSince &&
        (Date.now() - onlineSince >= 2500) &&
        !banner.classList.contains('visible') &&
        fastTab &&
        fastTab === verifiedCleanOnlineTabKey
      ) {
        return;
      }
      const viewFast = getMainCmView();
      if (
        !offlineFast &&
        !lastWasOffline &&
        onlineSince &&
        (Date.now() - onlineSince >= 2500) &&
        !banner.classList.contains('visible') &&
        viewFast &&
        viewFast.state &&
        viewFast.state.doc === lastCheckedDocRef
      ) {
        return;
      }
      const info = getActiveDocInfo();
      if (info && info.key !== lastSeenDocKey) {
        lastSeenDocKey = info.key;
        verifiedCleanOnlineTabKey = '';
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
        verifiedCleanOnlineTabKey = '';
        // Hide recovery banner while actively offline so we don't nag while typing
        if (banner.classList.contains('visible')) hideBanner();
        return;
      }
      if (lastWasOffline || !onlineSince) {
        onlineSince = Date.now();
        lastWasOffline = false;
        verifiedCleanOnlineTabKey = '';
      }

      const view = getMainCmView();
      if (!view || !view.state || !info || !info.key) return;
      const currentText = view.state.doc.toString();
      if (!currentText && view.state.doc.lines <= 1) return;

      const storageKey = DRAFT_PREFIX + info.key;
      const saved = readDraft(storageKey);

      if (!saved) {
        lastCheckedDocRef = view.state.doc;
        verifiedCleanOnlineTabKey = info.key;
        onlineBaselines.set(info.key, currentText);
        if (banner.classList.contains('visible')) hideBanner();
        return;
      }

      // If server/editor already matches the offline draft and we've been stably online >= 2.2s, auto-clean silently!
      if (saved.content === currentText) {
        onlineBaselines.set(info.key, currentText);
        if (Date.now() - onlineSince >= 2200) {
          localStorage.removeItem(storageKey);
          verifiedCleanOnlineTabKey = info.key;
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
      else evaluateDraftState();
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
    if (window.__xinDomBus && typeof window.__xinDomBus.onOutsideEditor === 'function') {
      window.__xinDomBus.onOutsideEditor(evaluateDraftState);
    }

    setInterval(() => {
      if (!document.hidden) evaluateDraftState();
    }, 12000);
    setTimeout(evaluateDraftState, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountUI); else mountUI();
})();

/* ==========================================================================
   Module 0: Global Browser Tab Title Cleaner (All Ayakaleaf Pages)
   ========================================================================== */
(function () {
  'use strict';
  if (window.__xinTitleCleanerMounted) return;
  window.__xinTitleCleanerMounted = true;

  function cleanBrowserTitle() {
    const raw = String(document.title || '').trim();
    if (!raw || raw.endsWith('· Ayakaleaf')) return;
    const appMeta = (document.querySelector('meta[name="ol-appName"]')?.getAttribute('content') || '').trim();
    const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let cleaned = raw
      .replace(/\s*[-–—|·]\s*Online\s+LaTeX\s+Editor\s+[^-–—|·]+$/i, '')
      .replace(/\s*[-–—|·]\s*(?:Ayakaleaf(?:\s+Pro)?|Overleaf)\s*$/i, '');
    if (appMeta) {
      cleaned = cleaned.replace(new RegExp('\\s*[-–—|·]\\s*' + escRe(appMeta) + '\\s*$', 'i'), '');
    }
    cleaned = cleaned.trim();
    if (!cleaned || /^Overleaf$/i.test(cleaned) || /^Ayakaleaf(?:\s+Pro)?$/i.test(cleaned) || (appMeta && cleaned.toLowerCase() === appMeta.toLowerCase())) {
      document.title = /^\/project\/?$/i.test(location.pathname) ? '项目工作台 · Ayakaleaf' : 'Ayakaleaf';
      return;
    }
    document.title = `${cleaned} · Ayakaleaf`;
  }

  cleanBrowserTitle();
  const bindTitleObserver = () => {
    cleanBrowserTitle();
    const titleEl = document.querySelector('head > title');
    if (titleEl && typeof MutationObserver === 'function') {
      const mo = new MutationObserver(cleanBrowserTitle);
      mo.observe(titleEl, { childList: true, characterData: true, subtree: true });
    }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindTitleObserver, { once: true });
  } else {
    bindTitleObserver();
  }
})();

/* ==========================================================================
   Module 0B: 365-Day Rolling Session Keep-Alive & Login Keychain Autofill
   ========================================================================== */
(function () {
  'use strict';
  if (window.__xinSessionKeepAliveMounted) return;
  window.__xinSessionKeepAliveMounted = true;

  const TOUCH_TS_KEY = 'xin_ol_session_touch_ts_v1';
  const LAST_EMAIL_KEY = 'xin_ol_last_email_v1';
  const WAKE_MIN_GAP_MS = 30 * 60 * 1000;       // 30 minutes throttle on tab focus / iPad wake
  const ACTIVE_HEARTBEAT_MS = 4 * 60 * 60 * 1000; // 4 hours silent refresh during WebSocket-only writing
  const pathname = location.pathname || '/';

  // 1. Login Page: iCloud Keychain / Chrome Password Manager optimization + 365-day indicator
  if (/^\/login\/?$/i.test(pathname)) {
    const enhanceLoginForm = () => {
      const form = document.querySelector('form[name="loginForm"], form[action="/login"]');
      if (!form || form.getAttribute('data-xin-login-enhanced') === '1') return;
      form.setAttribute('data-xin-login-enhanced', '1');
      if (!form.id) form.id = 'xin-login-form';

      const emailInput = form.querySelector('input[name="email"], input#email');
      const passInput = form.querySelector('input[name="password"], input#password');

      if (emailInput) {
        emailInput.setAttribute('autocomplete', 'username');
        emailInput.setAttribute('inputmode', 'email');
        emailInput.setAttribute('autocapitalize', 'none');
        emailInput.setAttribute('autocorrect', 'off');
        emailInput.setAttribute('spellcheck', 'false');

        try {
          const savedEmail = (localStorage.getItem(LAST_EMAIL_KEY) || '').trim();
          if (savedEmail && !emailInput.value) {
            emailInput.value = savedEmail;
            emailInput.dispatchEvent(new Event('input', { bubbles: true }));
            emailInput.dispatchEvent(new Event('change', { bubbles: true }));
            if (passInput) setTimeout(() => passInput.focus(), 30);
          }
        } catch (_) {}
      }

      if (passInput) {
        passInput.setAttribute('autocomplete', 'current-password');
      }

      form.addEventListener('submit', () => {
        try {
          const val = (emailInput && emailInput.value || '').trim();
          if (val && val.includes('@')) localStorage.setItem(LAST_EMAIL_KEY, val);
          localStorage.setItem(TOUCH_TS_KEY, String(Date.now()));
        } catch (_) {}
      });

      const actionsEl = form.querySelector('.actions') || form;
      if (!document.getElementById('xin-login-persist-note')) {
        const note = document.createElement('div');
        note.id = 'xin-login-persist-note';
        note.innerHTML =
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="m9 12 2 2 4-4"></path></svg>' +
          '<span>本设备登录后自动保持 <strong>365 天免重复登录</strong>（加密签名会话）</span>';
        actionsEl.insertAdjacentElement('afterend', note);
      }
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', enhanceLoginForm, { once: true });
    } else {
      enhanceLoginForm();
    }
    return;
  }

  // Skip public auth/reset flows
  if (/^\/(register|logout|user\/password)(\/|$)/i.test(pathname)) return;

  // 2. Authenticated Pages: Silent HTTP Rolling-Cookie & Redis TTL Heartbeat
  let touchInFlight = false;

  function getLastTouchTs() {
    try {
      return parseInt(localStorage.getItem(TOUCH_TS_KEY) || '0', 10) || 0;
    } catch (_) {
      return 0;
    }
  }

  async function touchSessionIfNeeded(minGapMs = WAKE_MIN_GAP_MS) {
    if (touchInFlight) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const now = Date.now();
    if (now - getLastTouchTs() < minGapMs) return;

    touchInFlight = true;
    try {
      const res = await fetch(`/system/messages?_xin_ka=${now}`, {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'X-Requested-With': 'XMLHttpRequest' }
      });
      if (res && res.ok) {
        try {
          localStorage.setItem(TOUCH_TS_KEY, String(Date.now()));
        } catch (_) {}
      }
    } catch (_) {
      // Weak-network / temporary offline: silently retry on next wake or online event
    } finally {
      touchInFlight = false;
    }
  }

  // Deferred initial check (never competes with startup bundle or weak-net shell load)
  setTimeout(() => touchSessionIfNeeded(WAKE_MIN_GAP_MS), 2500);

  // Refresh rolling 365-day Set-Cookie & Redis TTL whenever waking iPad/phone or returning to tab
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      touchSessionIfNeeded(WAKE_MIN_GAP_MS);
    }
  });
  window.addEventListener('pageshow', (e) => {
    if (e && e.persisted) touchSessionIfNeeded(WAKE_MIN_GAP_MS);
  });
  window.addEventListener('online', () => {
    setTimeout(() => touchSessionIfNeeded(WAKE_MIN_GAP_MS), 1200);
  });

  // Periodic background check during multi-day WebSocket-only editing sessions
  setInterval(() => {
    if (document.visibilityState === 'visible') {
      touchSessionIfNeeded(ACTIVE_HEARTBEAT_MS);
    }
  }, 30 * 60 * 1000);
})();


/* ==========================================================================
   Module 5: Academic Workbench Pro (Multi-Tab Scroll, SyncTeX, Paper-PDF,
             iPad 120Hz App Scroll Choreography, Dual-Mode Quick Bar & Outline Pro)
   ========================================================================== */
(function () {
  'use strict';

  if (window.__xinWorkbenchProMounted) return;
  const projMatch = location.pathname.match(/^\/project\/([a-f0-9]{24})/i);
  if (!projMatch) return;
  window.__xinWorkbenchProMounted = true;

  const PDF_PAPER_KEY = 'xin_pdf_paper_tint_v1';
  let pdfPaperEnabled = localStorage.getItem(PDF_PAPER_KEY) !== '0';
  document.documentElement.setAttribute('data-xin-pdf-paper', pdfPaperEnabled ? '1' : '0');

  const mathSvgCache = new Map();
  let suppressEditorScrollUntil = 0;
  let lastSeenTabName = '';

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getCsrfToken() {
    return document.querySelector('meta[name="ol-csrfToken"]')?.getAttribute('content') || '';
  }

  function showToast(msg, durationMs = 2600) {
    let el = document.getElementById('xin-bp-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'xin-bp-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el.__timer);
    el.__timer = setTimeout(() => el.classList.remove('show'), durationMs);
  }


  // --- Overleaf React Fiber & CM6 Helpers ---
  function getFiber(el) {
    if (!el) return null;
    for (const k in el) {
      if (k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')) return el[k];
    }
    return null;
  }

  function getMainCmView() {
    const cmContent =
      document.querySelector('[data-panel-id="ide-redesign-editor-panel"] .cm-editor .cm-content') ||
      document.querySelector('.ide-redesign-editor-content .cm-editor .cm-content') ||
      document.querySelector('.cm-editor .cm-content');
    return cmContent && cmContent.cmView && cmContent.cmView.view ? cmContent.cmView.view : null;
  }

  let __lastTabEl = null;
  let __lastTabRaw = '';
  let __lastTabClean = '';
  function getActiveTabName() {
    const pathEl = document.querySelector('.editor-file-tab.tab-selected .editor-file-tab-path');
    if (pathEl) {
      const raw = pathEl.textContent || '';
      if (pathEl === __lastTabEl && raw === __lastTabRaw) return __lastTabClean;
      __lastTabEl = pathEl;
      __lastTabRaw = raw;
      __lastTabClean = raw.replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '').trim();
      return __lastTabClean;
    }
    const sel = document.querySelector('.editor-file-tab.tab-selected');
    if (!sel) return '';
    const raw = sel.textContent || '';
    if (sel === __lastTabEl && raw === __lastTabRaw) return __lastTabClean;
    const clone = sel.cloneNode(true);
    clone.querySelectorAll('.material-symbols, .material-icons, button, svg').forEach((n) => n.remove());
    __lastTabEl = sel;
    __lastTabRaw = raw;
    __lastTabClean = (clone.textContent || '').replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '').trim();
    return __lastTabClean;
  }

  function isMarkdownFile(name) {
    return /\.(md|mdx|markdown)$/i.test(String(name || '').trim());
  }

  let __cachedTreeCtx = null;
  let __cachedTreeTs = 0;
  function invalidateProjectTreeCache() {
    __cachedTreeCtx = null;
    __cachedTreeTs = 0;
  }

  function getProjectTreeContext(force = false) {
    const now = performance.now();
    if (!force && __cachedTreeCtx && __cachedTreeCtx.rootFolder && now - __cachedTreeTs < 5000) {
      return __cachedTreeCtx;
    }
    const out = { rootFolder: null, openDocFn: null, openDocId: null, docs: [], files: [], folders: [] };
    const flatten = (folder, prefix = '') => {
      if (!folder) return;
      const fid = folder._id || folder.id || null;
      if (prefix) {
        out.folders.push({ id: fid, name: folder.name, path: prefix.replace(/\/$/, '') });
      }
      for (const d of folder.docs || []) {
        const id = d && (d._id || d.id);
        if (id && d.name) {
          out.docs.push({ id, name: d.name, path: prefix + d.name, parentFolderId: fid });
        }
      }
      const binList = [...(folder.fileRefs || []), ...(folder.files || [])];
      for (const f of binList) {
        const id = f && (f._id || f.id);
        if (id && f.name) {
          out.files.push({ id, name: f.name, path: prefix + f.name, parentFolderId: fid });
        }
      }
      for (const sub of folder.folders || []) {
        if (sub && sub.name) flatten(sub, `${prefix}${sub.name}/`);
      }
    };

    const anchors = [
      document.querySelector('.ide-redesign-editor-container'),
      document.querySelector('.ide-redesign-main'),
      document.querySelector('.file-tree')
    ].filter(Boolean);

    for (const el of anchors) {
      let f = getFiber(el);
      let depth = 0;
      while (f && depth < 135) {
        const mp = f.memoizedProps;
        const val = mp && mp.value;
        if (val && typeof val === 'object') {
          if (!out.openDocFn && typeof val.openDoc === 'function') out.openDocFn = val.openDoc;
          if (!out.openDocId && (val.openDocId || val.selectedDocId)) {
            out.openDocId = val.openDocId || val.selectedDocId;
          }
          if (!out.rootFolder && val.fileTreeData && Array.isArray(val.fileTreeData.docs)) {
            out.rootFolder = val.fileTreeData;
          }
        }
        if (!out.rootFolder) {
          let h = f.memoizedState;
          let s = 0;
          while (h && s < 25) {
            const v = h.memoizedState;
            if (v && typeof v === 'object') {
              if (v.fileTreeData && Array.isArray(v.fileTreeData.docs)) {
                out.rootFolder = v.fileTreeData;
                break;
              }
              if (Array.isArray(v.docs) && Array.isArray(v.folders)) {
                out.rootFolder = v;
                break;
              }
            }
            h = h.next;
            s++;
          }
        }
        f = f.return;
        depth++;
      }
    }
    if (out.rootFolder) {
      flatten(out.rootFolder, '');
      __cachedTreeCtx = out;
      __cachedTreeTs = now;
    }
    return out;
  }

  function getActiveDocInfo() {
    const tabName = getActiveTabName();
    const ctx = getProjectTreeContext();
    let hit = null;
    if (ctx.openDocId) {
      hit = ctx.docs.find((d) => d.id === ctx.openDocId) || null;
    }
    if (!hit && tabName) {
      const clean = tabName.replace(/^\.\//, '');
      hit =
        ctx.docs.find((d) => d.path === clean) ||
        ctx.docs.find((d) => d.name === clean) ||
        null;
    }
    return {
      tabName,
      path: (hit && hit.path) || tabName || '',
      dir: hit && hit.path.includes('/') ? hit.path.slice(0, hit.path.lastIndexOf('/')) : '',
      parentFolderId: (hit && hit.parentFolderId) || (ctx.rootFolder && (ctx.rootFolder._id || ctx.rootFolder.id)) || null,
      docId: (hit && hit.id) || null,
      tree: ctx
    };
  }

  function normalizeRelPath(baseDir, relUrl) {
    const clean = String(relUrl || '').trim().split(/[?#]/)[0].replace(/\\/g, '/');
    if (!clean || /^(https?:|data:|blob:|\/)/i.test(clean)) return null;
    const stack = baseDir ? baseDir.split('/').filter(Boolean) : [];
    for (const seg of clean.split('/')) {
      if (!seg || seg === '.') continue;
      if (seg === '..') stack.pop();
      else stack.push(seg);
    }
    return stack.join('/');
  }


  // --- MathJax 3 Live SVG Renderer ---
  function renderTexToHtml(tex, display) {
    const cleanTex = String(tex || '').trim();
    if (!cleanTex) return '';
    const key = `${display ? 1 : 0}:${cleanTex}`;
    if (mathSvgCache.has(key)) return mathSvgCache.get(key);

    const mj = window.MathJax;
    if (mj && typeof mj.tex2svg === 'function') {
      try {
        const node = mj.tex2svg(cleanTex, { display: !!display });
        const html = node ? node.outerHTML : esc(cleanTex);
        if (!html.includes('mjx-merror') && !html.includes('data-mjx-error')) {
          if (mathSvgCache.size > 450) {
            const firstKey = mathSvgCache.keys().next().value;
            mathSvgCache.delete(firstKey);
          }
          mathSvgCache.set(key, html);
        }
        return html;
      } catch (_) {}
    }
    return `<code>${esc(cleanTex)}</code>`;
  }

  window.__xinCoreKit = {
    esc,
    getCsrfToken,
    showToast,
    getFiber,
    getMainCmView,
    getActiveTabName,
    isMarkdownFile,
    invalidateProjectTreeCache,
    getProjectTreeContext,
    getActiveDocInfo,
    normalizeRelPath,
    renderTexToHtml
  };


  // --- Multi-File Editor Tab Bar Wheel Horizontal Scroll, Overflow Edge Mask & Smooth Auto-Center ---
  function findEditorTabsScroller() {
    const container = document.querySelector('.editor-tabs-container');
    if (!container) return null;
    const row = container.querySelector('.editor-tabs-row');
    if (row) {
      if (row.scrollWidth > row.clientWidth + 1) return row;
      const inner = row.querySelector('[role="tablist"], .editor-tabs');
      if (inner && inner.scrollWidth > inner.clientWidth + 1) return inner;
      return row;
    }
    return container;
  }

  function updateEditorTabsOverflowMask() {
    const sc = findEditorTabsScroller();
    if (!sc) return;
    const maxSc = sc.scrollWidth - sc.clientWidth;
    if (maxSc <= 2) {
      if (sc.hasAttribute('data-xin-ov')) sc.removeAttribute('data-xin-ov');
      return;
    }
    const hasL = sc.scrollLeft > 3;
    const hasR = sc.scrollLeft < maxSc - 3;
    const next = hasL && hasR ? 'lr' : (hasL ? 'l' : (hasR ? 'r' : ''));
    if (next) {
      if (sc.getAttribute('data-xin-ov') !== next) sc.setAttribute('data-xin-ov', next);
    } else if (sc.hasAttribute('data-xin-ov')) {
      sc.removeAttribute('data-xin-ov');
    }
  }

  function centerActiveEditorTab(smooth = true) {
    requestAnimationFrame(() => {
      const sc = findEditorTabsScroller();
      const sel = sc && sc.querySelector('.editor-file-tab.tab-selected, [aria-selected="true"]');
      if (!sc || !sel) return;
      const maxSc = sc.scrollWidth - sc.clientWidth;
      if (maxSc <= 2) {
        updateEditorTabsOverflowMask();
        return;
      }
      const scRect = sc.getBoundingClientRect();
      const tabRect = sel.getBoundingClientRect();
      const pad = 28;
      let targetLeft = sc.scrollLeft;
      if (tabRect.left < scRect.left + pad) {
        targetLeft = Math.max(0, sc.scrollLeft - (scRect.left + pad - tabRect.left));
      } else if (tabRect.right > scRect.right - pad) {
        targetLeft = Math.min(maxSc, sc.scrollLeft + (tabRect.right - (scRect.right - pad)));
      } else {
        updateEditorTabsOverflowMask();
        return;
      }
      try {
        sc.scrollTo({ left: Math.round(targetLeft), behavior: smooth ? 'smooth' : 'auto' });
      } catch (_) {
        sc.scrollLeft = Math.round(targetLeft);
      }
      setTimeout(updateEditorTabsOverflowMask, smooth ? 220 : 20);
    });
  }
  window.__xinCenterActiveEditorTab = centerActiveEditorTab;

  let editorTabsEnhancerBound = false;
  function installEditorTabsEnhancer() {
    if (editorTabsEnhancerBound) return;
    editorTabsEnhancerBound = true;
    document.addEventListener(
      'wheel',
      (e) => {
        const hit = e.target && e.target.closest && e.target.closest('.editor-tabs-container');
        if (!hit || e.ctrlKey || e.metaKey) return;
        const sc = findEditorTabsScroller();
        if (!sc || sc.scrollWidth <= sc.clientWidth + 2) return;
        const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        if (!delta) return;
        e.preventDefault();
        sc.scrollLeft += delta;
        updateEditorTabsOverflowMask();
      },
      { passive: false, capture: true }
    );
    document.addEventListener(
      'scroll',
      (e) => {
        const t = e.target;
        if (t && t.classList && (t.classList.contains('editor-tabs-row') || (t.closest && t.closest('.editor-tabs-container')))) {
          updateEditorTabsOverflowMask();
        }
      },
      { passive: true, capture: true }
    );
    window.addEventListener('resize', () => {
      updateEditorTabsOverflowMask();
    }, { passive: true });
  }

  // --- 1-Tap Bidirectional SyncTeX Micro-Buttons (Editor "→ PDF" & PDF "← 源码") ---
  function clickNativeSyncTexControl(direction) {
    const box = document.querySelector('.synctex-controls');
    if (box) {
      if (direction === 'to-pdf') {
        const fwd =
          box.querySelector('.synctex-control-goto-pdf, [aria-label*="转到 PDF"], [aria-label*="Go to PDF" i], [title*="PDF" i]') ||
          box.querySelector('button:first-child, a:first-child');
        if (fwd && typeof fwd.click === 'function') {
          fwd.click();
          return true;
        }
      } else {
        const btns = box.querySelectorAll('button, a');
        const back =
          box.querySelector('.synctex-control-goto-code, [aria-label*="代码"], [aria-label*="源码"], [aria-label*="code" i], [aria-label*="location" i]') ||
          (btns.length >= 2 ? btns[1] : null);
        if (back && typeof back.click === 'function') {
          back.click();
          return true;
        }
      }
    }
    if (direction === 'to-pdf') {
      const nativeSwitch = document.querySelector('.ol-cm-toolbar [data-xin-switch-pdf-btn="1"]');
      if (nativeSwitch && typeof nativeSwitch.click === 'function') {
        nativeSwitch.click();
        return true;
      }
    } else {
      // Fallback for single-pane mobile/iPad if .synctex-controls is unmounted: dispatch synthetic dblclick on visible PDF textLayer
      const pages = Array.from(document.querySelectorAll('.pdfViewer .page'));
      const viewer = document.querySelector('.pdfjs-viewer, .pdf-viewer');
      const vRect = viewer && viewer.getBoundingClientRect();
      const visPage = pages.find((p) => {
        const r = p.getBoundingClientRect();
        return vRect ? (r.bottom > vRect.top + 60 && r.top < vRect.bottom - 60) : r.height > 0;
      }) || pages[0];
      const targetLayer = visPage && (visPage.querySelector('.textLayer span') || visPage.querySelector('.textLayer') || visPage.querySelector('canvas'));
      if (targetLayer) {
        const tr = targetLayer.getBoundingClientRect();
        targetLayer.dispatchEvent(new MouseEvent('dblclick', {
          bubbles: true,
          cancelable: true,
          clientX: Math.round(tr.left + Math.min(80, tr.width / 2)),
          clientY: Math.round(tr.top + Math.min(80, tr.height / 2))
        }));
        return true;
      }
    }
    return false;
  }

  function triggerForwardSyncTex() {
    if (typeof window.__xinExitCustomRightPane === 'function') window.__xinExitCustomRightPane();
    // Ensure CodeMirror has a valid cursor position before firing native forward SyncTeX
    const view = getMainCmView();
    if (view && !view.hasFocus) {
      try { view.focus(); } catch (_) {}
    }
    clickNativeSyncTexControl('to-pdf');
    const root = document.documentElement;
    if (
      root.getAttribute('data-xin-mobile') === '1' &&
      root.getAttribute('data-xin-mtab') === 'editor' &&
      typeof window.__xinSetMobileTab === 'function'
    ) {
      setTimeout(() => window.__xinSetMobileTab('pdf'), 30);
    }
  }

  function triggerBackwardSyncTex() {
    clickNativeSyncTexControl('to-code');
    const root = document.documentElement;
    if (
      root.getAttribute('data-xin-mobile') === '1' &&
      root.getAttribute('data-xin-mtab') === 'pdf' &&
      typeof window.__xinSetMobileTab === 'function'
    ) {
      setTimeout(() => window.__xinSetMobileTab('editor'), 40);
    }
  }

  function syncEditorSyncTexVisibility(tabName) {
    const btn = document.getElementById('xin-synctex-to-pdf');
    if (!btn) return;
    const name = String(tabName ?? getActiveTabName() ?? '').trim();
    const isNonTexDoc = /\.(md|mdx|markdown|html?)$/i.test(name);
    const inCustomPane = document.documentElement.hasAttribute('data-xin-right-pane');
    let nativeSwitch = document.querySelector('.ol-cm-toolbar [data-xin-switch-pdf-btn="1"]');
    if (!nativeSwitch) {
      for (const b of document.querySelectorAll('.ol-cm-toolbar .ol-toolbar-layout-right button')) {
        if (b.id === 'xin-synctex-to-pdf') continue;
        const sym = b.querySelector('.material-symbols, .material-icons');
        const txt = (b.textContent || '').trim();
        if ((sym && (sym.textContent || '').trim() === 'picture_as_pdf') || /切换到\s*PDF|Switch\s+to\s+PDF/i.test(txt)) {
          nativeSwitch = b;
          break;
        }
      }
    }
    const nativeVisible = Boolean(nativeSwitch && nativeSwitch.offsetParent !== null);
    btn.style.display = (isNonTexDoc || inCustomPane || nativeVisible) ? 'none' : '';
  }

  function ensureEditorSyncTexButton() {
    const rightGroup = document.querySelector('.ol-cm-toolbar .ol-toolbar-layout-right');
    if (!rightGroup) return;
    let btn = document.getElementById('xin-synctex-to-pdf');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'xin-synctex-to-pdf';
      btn.type = 'button';
      btn.title = '正向 SyncTeX：将当前光标所在源码行一键同步定位到右侧 PDF 对应段落';
      btn.innerHTML =
        `<span class="xst-lbl">PDF</span>` +
        `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8h8.7"/><path d="m8.8 4.6 3.4 3.4-3.4 3.4"/></svg>`;
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        triggerForwardSyncTex();
      });
      rightGroup.insertBefore(btn, rightGroup.firstChild);
    }
    syncEditorSyncTexVisibility();
  }



  // --- Right PDF Toolbar Controls: Backward SyncTeX ("← 源码") & Paper-Ink Eye-Care Tint ("纸色 / 原色") ---
  function ensurePdfToolbarControls() {
    const pdfPanel = document.querySelector('[data-panel-id="ide-redesign-pdf-panel"]');
    if (!pdfPanel) return;
    const pdfToolbar =
      pdfPanel.querySelector('.toolbar-pdf') ||
      pdfPanel.querySelector('.pdf-viewer [class*="toolbar"]');
    if (!pdfToolbar) return;
    const rightControls =
      pdfToolbar.querySelector('#toolbar-pdf-controls, .toolbar-pdf-controls, .toolbar-pdf-right') ||
      pdfToolbar.lastElementChild;

    if (!document.getElementById('xin-synctex-to-code')) {
      const sBackBtn = document.createElement('button');
      sBackBtn.id = 'xin-synctex-to-code';
      sBackBtn.type = 'button';
      sBackBtn.title = '反向 SyncTeX：从当前 PDF 阅读页一键定位到左侧 LaTeX 源码位置';
      sBackBtn.innerHTML =
        `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12.5 8H3.8"/><path d="M7.2 4.6 3.8 8l3.4 3.4"/></svg>` +
        `<span class="xst-lbl">源码</span>`;
      sBackBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        triggerBackwardSyncTex();
      });
      if (rightControls && rightControls !== pdfToolbar.firstElementChild) {
        pdfToolbar.insertBefore(sBackBtn, rightControls);
      } else {
        pdfToolbar.appendChild(sBackBtn);
      }
    }

    if (!document.getElementById('xin-pdf-paper-toggle')) {
      const pBtn = document.createElement('button');
      pBtn.id = 'xin-pdf-paper-toggle';
      pBtn.type = 'button';
      pBtn.className = pdfPaperEnabled ? 'active' : '';
      pBtn.title = '切换 PDF 纸墨柔光护眼（跟随当前皮肤纸色 / 夜间智能反色保真）与纯白印刷原色';
      pBtn.innerHTML =
        `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><path d="M8 2.5v11a5.5 5.5 0 0 0 0-11z" fill="currentColor" stroke="none"/></svg>` +
        `<span class="xpp-lbl">${pdfPaperEnabled ? '纸色' : '原色'}</span>`;
      pBtn.addEventListener('click', () => {
        pdfPaperEnabled = !pdfPaperEnabled;
        localStorage.setItem(PDF_PAPER_KEY, pdfPaperEnabled ? '1' : '0');
        document.documentElement.setAttribute('data-xin-pdf-paper', pdfPaperEnabled ? '1' : '0');
        pBtn.classList.toggle('active', pdfPaperEnabled);
        const lbl = pBtn.querySelector('.xpp-lbl');
        if (lbl) lbl.textContent = pdfPaperEnabled ? '纸色' : '原色';
        showToast(
          pdfPaperEnabled
            ? '已开启 PDF 纸墨柔光护眼（暗色皮肤自动反色保真）'
            : '已切回 PDF 印刷纯白原色',
          2000
        );
      });
      if (rightControls && rightControls !== pdfToolbar.firstElementChild) {
        pdfToolbar.insertBefore(pBtn, rightControls);
      } else {
        pdfToolbar.appendChild(pBtn);
      }
    }
  }


  const CN_MONTH_MAP = {
    '十一月': 11, '十二月': 12,
    '一月': 1, '二月': 2, '三月': 3, '四月': 4, '五月': 5,
    '六月': 6, '七月': 7, '八月': 8, '九月': 9, '十月': 10
  };

  function formatCompactReviewTimestamp(el) {
    const pad2 = (n) => String(n).padStart(2, '0');
    const timeTag = el.querySelector('time[datetime]');
    if (timeTag) {
      const dt = new Date(timeTag.getAttribute('datetime') || '');
      if (!Number.isNaN(dt.getTime())) {
        const now = new Date();
        const prefix = dt.getFullYear() === now.getFullYear()
          ? `${dt.getMonth() + 1}月${dt.getDate()}日`
          : `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
        return `${prefix} ${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
      }
    }
    const raw = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!raw) return '';
    // Match Overleaf zh-CN format e.g. "24 十二月, 7:36 晚上" / "24 十二月, 7:36 下午" / "24 十二月, 7:36 早上"
    const m = raw.match(/^(\d{1,2})\s*(十一月|十二月|[一二三四五六七八九十]月|\d{1,2}月)\s*[,，]?\s*(\d{1,2}):(\d{2})\s*(凌晨|早上|上午|中午|下午|傍晚|晚上|AM|PM)?/i);
    if (m) {
      const day = parseInt(m[1], 10);
      const monToken = m[2];
      const mon = CN_MONTH_MAP[monToken] || parseInt(monToken, 10);
      let hr = parseInt(m[3], 10);
      const min = m[4];
      const mer = (m[5] || '').toUpperCase();
      if ((mer === '下午' || mer === '傍晚' || mer === '晚上' || mer === 'PM' || (mer === '中午' && hr < 11)) && hr < 12) hr += 12;
      else if ((mer === '凌晨' || mer === '早上' || mer === '上午' || mer === 'AM') && hr === 12) hr = 0;
      if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
        return `${mon}月${day}日 ${pad2(hr)}:${min}`;
      }
    }
    return '';
  }

  function normalizeReviewTimestamps() {
    const nodes = document.querySelectorAll('.review-panel-entry-time');
    for (const el of nodes) {
      const fmt = formatCompactReviewTimestamp(el);
      if (fmt && el.getAttribute('data-xin-fmt') !== fmt) {
        el.setAttribute('data-xin-fmt', fmt);
      }
    }
  }

  function hideSoloRedundantTopbarButtons() {
    const bar = document.querySelector('.ide-redesign-toolbar');
    if (bar && !bar.querySelector('[data-xin-share-btn="1"]')) {
      const btns = bar.querySelectorAll('button, a.btn');
      for (const b of btns) {
        if (b.closest('.xin-topbar-tools') || b.id === 'xin-skin-fab' || b.id === 'xin-net-pill') continue;
        const sym = b.querySelector('.material-symbols, .material-icons');
        const symTxt = sym ? (sym.textContent || '').trim() : '';
        const txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
        const aria = ((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '')).trim();
        if (
          symTxt === 'person_add' ||
          symTxt === 'group_add' ||
          /共享|分享|\bshare\b/i.test(txt) ||
          /共享|分享|\bshare\b/i.test(aria)
        ) {
          b.setAttribute('data-xin-share-btn', '1');
          b.style.setProperty('display', 'none', 'important');
        }
      }
    }
    // Also tag formatting toolbar's accidental-download "下载文件" button once per toolbar mount
    const cmBar = document.querySelector('.ol-cm-toolbar');
    if (cmBar && cmBar.getAttribute('data-xin-dl-scanned') !== '1') {
      cmBar.setAttribute('data-xin-dl-scanned', '1');
      for (const b of cmBar.querySelectorAll('button, a.btn')) {
        const t = (b.textContent || '').replace(/\s+/g, ' ').trim();
        if (/^(下载文件|Download\s*file)$/i.test(t)) {
          b.setAttribute('data-xin-cm-dl', '1');
        }
      }
    }
  }

  let __lastFileTreeSig = '';
  function enhanceFileTreeEntities() {
    const tree = document.querySelector('ul.file-tree-list');
    if (!tree || tree.offsetParent === null) return;
    const items = tree.querySelectorAll('li[role="treeitem"]');
    const n = items.length;
    if (!n) return;
    const firstEl = items[0];
    const lastEl = items[n - 1];
    let expCount = 0;
    let untaggedCount = 0;
    for (let i = 0; i < n; i++) {
      const li = items[i];
      if (li.getAttribute('aria-expanded') === 'true') expCount++;
      if (!li.hasAttribute('data-xin-ft-done')) untaggedCount++;
    }
    const quickSig = `${n}:${expCount}:${firstEl.getAttribute('aria-label') || ''}:${lastEl.getAttribute('aria-label') || ''}`;
    if (untaggedCount === 0 && quickSig === __lastFileTreeSig) return;
    __lastFileTreeSig = quickSig;

    const ctx = getProjectTreeContext();
    const idToPath = new Map();
    for (const entry of [...(ctx.docs || []), ...(ctx.files || []), ...(ctx.folders || [])]) {
      if (entry && entry.id && entry.path) idToPath.set(String(entry.id), entry.path);
    }

    for (const li of items) {
      li.setAttribute('data-xin-ft-done', '1');
      const entityEl = li.querySelector(':scope > .entity');
      const fid = entityEl && entityEl.getAttribute('data-file-id');
      if (li.hasAttribute('aria-expanded')) {
        const fBtn = entityEl && entityEl.querySelector('button.item-name');
        const fPath = (fid && idToPath.get(fid)) || (li.getAttribute('aria-label') || (fBtn && fBtn.textContent) || '').trim();
        if (fPath && entityEl && entityEl.getAttribute('title') !== fPath) {
          entityEl.setAttribute('title', fPath);
          if (fBtn) fBtn.setAttribute('title', fPath);
        }
        continue;
      }
      const nameWrap = entityEl && entityEl.querySelector('.entity-name');
      if (!nameWrap) continue;
      const itemBtn = nameWrap.querySelector('button.item-name') || nameWrap;
      const fileName = (li.getAttribute('aria-label') || itemBtn.textContent || '').trim();
      if (!fileName) continue;

      let fullRelPath = (fid && idToPath.get(fid)) || '';
      if (!fullRelPath) {
        const segs = [fileName];
        let cur = li.parentElement;
        let guard = 0;
        while (cur && cur !== tree && guard++ < 20) {
          if (cur.tagName === 'LI' && cur.hasAttribute('aria-expanded')) {
            const pBtn = cur.querySelector(':scope > .entity button.item-name');
            const pName = (cur.getAttribute('aria-label') || (pBtn && pBtn.textContent) || '').trim();
            if (pName) segs.unshift(pName);
          }
          cur = cur.parentElement;
        }
        fullRelPath = segs.join('/');
      }
      if (entityEl.getAttribute('title') !== fullRelPath) entityEl.setAttribute('title', fullRelPath);
      if (nameWrap.getAttribute('title') !== fullRelPath) nameWrap.setAttribute('title', fullRelPath);
      if (itemBtn.getAttribute('title') !== fullRelPath) itemBtn.setAttribute('title', fullRelPath);

      const lower = fileName.toLowerCase();
      let ext = '';
      let badge = '';
      if (lower.endsWith('.mdx')) {
        ext = 'md';
        badge = 'MDX';
      } else if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
        ext = 'md';
        badge = 'MD';
      } else if (lower.endsWith('.html') || lower.endsWith('.htm')) {
        ext = 'html';
        badge = 'HTML';
      }

      if (ext && li.getAttribute('data-xin-ext') !== ext) {
        li.setAttribute('data-xin-ext', ext);
      }
      if (badge) {
        if (nameWrap.getAttribute('data-xin-ft-badge') !== badge) {
          nameWrap.setAttribute('data-xin-ft-badge', badge);
        }
      } else if (nameWrap.hasAttribute('data-xin-ft-badge')) {
        nameWrap.removeAttribute('data-xin-ft-badge');
      }

      // iPad Single-Column "目录" Tab: inject 1-tap "编辑 →" quick-open pill on text file rows
      if (isOutlineCapableTextFile(fileName) && entityEl && !entityEl.querySelector('.xin-ft-quick-edit')) {
        const qBtn = document.createElement('button');
        qBtn.type = 'button';
        qBtn.className = 'xin-ft-quick-edit';
        qBtn.textContent = '编辑 →';
        qBtn.title = '一键进入编辑器';
        qBtn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          outlinePendingFile = '';
          outlinePendingUntil = 0;
          if (typeof window.__xinSetMobileTab === 'function') {
            window.__xinSetMobileTab('editor');
          }
        });
        const menuTrigger = entityEl.querySelector('.entity-menu-toggle, .dropdown, button[aria-haspopup]');
        if (menuTrigger && menuTrigger.parentElement === entityEl) {
          entityEl.insertBefore(qBtn, menuTrigger);
        } else {
          entityEl.appendChild(qBtn);
        }
      }
    }
  }

  // --- Mobile & iPad Pure-Symbol Non-Scrolling Bar + Touch-Safe Tap & App Scroll Choreography ---
  const TEX_PURE_KEYS = [
    { id: 'bslash', label: '\\', ins: '\\', back: 0 },
    { id: 'brace', label: '{ }', ins: '{}', back: 1, wrap: true },
    { id: 'brack', label: '[ ]', ins: '[]', back: 1, wrap: true },
    { id: 'paren', label: '( )', ins: '()', back: 1, wrap: true, optPhone: true },
    { id: 'math', label: '$ $', ins: '$$', back: 1, wrap: true },
    { id: 'sub', label: '_', ins: '_', back: 0 },
    { id: 'sup', label: '^', ins: '^', back: 0 },
    { id: 'amp', label: '&', ins: '& ', back: 0, optPhone: true },
    { id: 'pct', label: '%', ins: '% ', back: 0 }
  ];

  const MD_QUICK_KEYS = [
    { id: 'h2', label: '#', prefix: '## ' },
    { id: 'bold', label: '**', shortcut: 'bold' },
    { id: 'code', label: '`', shortcut: 'code' },
    { id: 'math', label: '$ $', ins: '$$', back: 1, wrap: true },
    { id: 'dmath', label: '$$', ins: '\n$$\n\n$$\n', back: 4 },
    { id: 'link', label: '[ ]()', shortcut: 'link', optPhone: true },
    { id: 'quote', label: '>', prefix: '> ' }
  ];

  function executeQuickSymbolKey(spec) {
    if (!spec) return;
    if (spec.shortcut) {
      if (typeof window.__xinApplyTextShortcut === 'function') window.__xinApplyTextShortcut(spec.shortcut);
      return;
    }

    const ae = document.activeElement;
    if (ae && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && ae.type === 'text'))) {
      if (spec.cmd === 'undo' || spec.cmd === 'redo') {
        document.execCommand(spec.cmd);
        return;
      }
      const s = ae.selectionStart ?? ae.value.length;
      const e = ae.selectionEnd ?? ae.value.length;
      const sel = ae.value.slice(s, e);
      let ins = spec.ins || spec.prefix || '';
      let back = spec.back || 0;
      if (sel && spec.wrap) {
        ins = ins.slice(0, ins.length - 1) + sel + ins.slice(-1);
        back = 0;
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

    const view = getMainCmView();
    if (!view || !view.state) return;
    if (spec.cmd === 'undo' || spec.cmd === 'redo') {
      view.focus();
      document.execCommand(spec.cmd);
      if (typeof window.__xinNotifyQuickEdit === 'function') window.__xinNotifyQuickEdit();
      return;
    }
    const sel = view.state.selection.main;
    if (spec.prefix) {
      const line = view.state.doc.lineAt(sel.from);
      const hasPrefix = line.text.startsWith(spec.prefix);
      if (hasPrefix) {
        view.dispatch({
          changes: { from: line.from, to: line.from + spec.prefix.length, insert: '' },
          scrollIntoView: true
        });
      } else {
        view.dispatch({
          changes: { from: line.from, to: line.from, insert: spec.prefix },
          selection: { anchor: sel.from + spec.prefix.length, head: sel.to + spec.prefix.length },
          scrollIntoView: true
        });
      }
      view.focus();
      if (typeof window.__xinNotifyQuickEdit === 'function') window.__xinNotifyQuickEdit();
      return;
    }
    const selected = view.state.sliceDoc(sel.from, sel.to);
    let ins = spec.ins || '';
    let back = spec.back || 0;
    if (selected && spec.wrap) {
      ins = ins.slice(0, ins.length - 1) + selected + ins.slice(-1);
      back = 0;
    }
    const cursor = sel.from + ins.length - back;
    view.dispatch({
      changes: { from: sel.from, to: sel.to, insert: ins },
      selection: { anchor: cursor },
      scrollIntoView: true
    });
    view.focus();
    if (typeof window.__xinNotifyQuickEdit === 'function') window.__xinNotifyQuickEdit();
  }

  function clearStuckTooltips() {
    for (const tip of document.querySelectorAll('.tooltip, [role="tooltip"].tooltip')) {
      tip.remove();
    }
  }

  // Preserves CodeMirror / iOS soft-keyboard focus while triggering action ONLY on clean stationary pointerup (<= 9px travel)
  function bindFocusSafeTap(el, onTap) {
    if (!el || el.__xinSafeTapBound) return;
    el.__xinSafeTapBound = true;
    let press = null;

    el.addEventListener('mousedown', (e) => e.preventDefault());
    el.addEventListener('touchstart', (e) => {
      if (e.cancelable) e.preventDefault();
    }, { passive: false });

    el.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      e.stopPropagation();
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      el.classList.add('is-pressing');
    });
    el.addEventListener('pointermove', (e) => {
      if (!press || e.pointerId !== press.id) return;
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) {
        press.moved = true;
        el.classList.remove('is-pressing');
      }
    });
    const finish = (e, commit) => {
      if (!press || (e.pointerId != null && e.pointerId !== press.id)) return;
      const wasMoved = press.moved || Math.hypot((e.clientX || press.x) - press.x, (e.clientY || press.y) - press.y) > 10;
      press = null;
      el.classList.remove('is-pressing');
      if (commit && !wasMoved) {
        e.preventDefault();
        e.stopPropagation();
        onTap(e);
      }
    };
    el.addEventListener('pointerup', (e) => finish(e, true));
    el.addEventListener('pointercancel', (e) => finish(e, false));
    el.addEventListener('pointerleave', () => el.classList.remove('is-pressing'));
  }

  let kbViewportSyncBound = false;
  function syncKbRestorePillPosition() {
    const pill = document.getElementById('xin-kb-restore-pill');
    if (!pill) return;
    const isMd = isMarkdownFile(getActiveTabName());
    pill.textContent = isMd ? 'MD 符号 ▴' : '∑ 符号 ▴';
    const kbBar = document.getElementById('xin-latex-kb-bar');
    if (kbBar) kbBar.setAttribute('data-kb-mode', isMd ? 'md' : 'tex');

    const vv = window.visualViewport;
    const kbSoft = document.documentElement.getAttribute('data-xin-kb-soft') === 'true';
    if (kbSoft && vv) {
      const vvTop = Math.max(0, Math.round(vv.offsetTop));
      pill.style.top = `${vvTop + Math.round(vv.height) - 40}px`;
      pill.style.bottom = 'auto';
    } else {
      pill.style.top = '';
      if (window.innerWidth <= 900) {
        pill.style.bottom = window.innerWidth >= 768 ? '74px' : '62px';
      } else {
        pill.style.bottom = '18px';
      }
    }
  }

  function enhanceSearchModifierTooltips() {
    const map = [
      ['project-search-caseSensitive', '区分大小写 (Match Case)'],
      ['project-search-regexp', '使用正则表达式 (Regular Expression)'],
      ['project-search-wholeWord', '全词匹配 (Match Whole Word)']
    ];
    for (const [id, tip] of map) {
      const lbl = document.querySelector(`label[for="${id}"]`);
      if (lbl && lbl.getAttribute('title') !== tip) {
        lbl.setAttribute('title', tip);
      }
    }
  }

  function enhanceMobileDualModeKeyboard() {
    // 1. Inject 26px top-bar pills ("工具" & "完成 ▾") into 38px .editor-tabs-container for soft-keyboard mode
    const tabsBar = document.querySelector('.editor-tabs-container');
    if (tabsBar && !tabsBar.querySelector('#xin-kb-top-pills')) {
      const box = document.createElement('div');
      box.id = 'xin-kb-top-pills';
      box.innerHTML =
        `<button type="button" class="xin-kb-top-btn" id="xin-kb-tools-toggle">工具</button>` +
        `<button type="button" class="xin-kb-top-btn primary" id="xin-kb-dismiss-btn">完成 ▾</button>`;
      tabsBar.appendChild(box);

      const toolsBtn = box.querySelector('#xin-kb-tools-toggle');
      const dismissBtn = box.querySelector('#xin-kb-dismiss-btn');

      bindFocusSafeTap(toolsBtn, () => {
        clearStuckTooltips();
        if (typeof window.__xinResetTouchHeaders === 'function') window.__xinResetTouchHeaders(true); else document.documentElement.removeAttribute('data-xin-scroll-hide');
        const open = document.documentElement.getAttribute('data-xin-kb-tools') === '1';
        if (open) document.documentElement.removeAttribute('data-xin-kb-tools');
        else document.documentElement.setAttribute('data-xin-kb-tools', '1');
        toolsBtn.textContent = open ? '工具' : '收工具';
        setTimeout(clearStuckTooltips, 40);
      });

      bindFocusSafeTap(dismissBtn, () => {
        clearStuckTooltips();
        if (typeof window.__xinDismissSoftKeyboardImmediate === 'function') {
          window.__xinDismissSoftKeyboardImmediate(true);
          return;
        }
        document.documentElement.removeAttribute('data-xin-kb-tools');
        document.documentElement.removeAttribute('data-xin-kb-mini');
        toolsBtn.textContent = '工具';
        const hideBtn = document.querySelector('#xin-latex-kb-bar .xlk-hide');
        if (hideBtn) {
          const ev = new PointerEvent('pointerdown', { bubbles: true });
          ev.__xinAllowed = true;
          hideBtn.dispatchEvent(ev);
        } else if (document.activeElement && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
      });
    }

    // 2. Upgrade #xin-latex-kb-bar to pure single-screen non-scrolling symbols + gesture-safe pointerup tap
    const kbBar = document.getElementById('xin-latex-kb-bar');
    if (kbBar && kbBar.dataset.xinPureUpgraded !== '1') {
      kbBar.dataset.xinPureUpgraded = '1';

      const texTrack = kbBar.querySelector('.xlk-track');
      if (texTrack) {
        texTrack.innerHTML = TEX_PURE_KEYS.map(
          (k, idx) =>
            `<button type="button" class="xlk-btn${k.optPhone ? ' xlk-opt-phone' : ''}" data-tex-idx="${idx}">${esc(k.label)}</button>`
        ).join('');
      }

      let mdTrack = kbBar.querySelector('.xlk-md-track');
      if (!mdTrack) {
        mdTrack = document.createElement('div');
        mdTrack.className = 'xlk-md-track';
        if (texTrack && texTrack.nextSibling) kbBar.insertBefore(mdTrack, texTrack.nextSibling);
        else kbBar.insertBefore(mdTrack, kbBar.firstChild);
      }
      mdTrack.innerHTML = MD_QUICK_KEYS.map(
        (k, idx) =>
          `<button type="button" class="xlk-btn${k.optPhone ? ' xlk-opt-phone' : ''}" data-md-idx="${idx}">${esc(k.label)}</button>`
      ).join('');

      let miniBtn = kbBar.querySelector('#xin-kb-mini-btn');
      if (!miniBtn) {
        miniBtn = document.createElement('button');
        miniBtn.type = 'button';
        miniBtn.className = 'xlk-mini-btn';
        miniBtn.id = 'xin-kb-mini-btn';
        miniBtn.title = '缩为右下角小胶囊（保持输入法不收起，多腾出一行半高度）';
        miniBtn.textContent = '胶囊';
        const hideBtn = kbBar.querySelector('.xlk-hide');
        if (hideBtn) kbBar.insertBefore(miniBtn, hideBtn);
        else kbBar.appendChild(miniBtn);
      }

      // Preserve soft-keyboard focus on touchstart/mousedown, while intercepting skin.js's instant pointerdown insert!
      kbBar.addEventListener('mousedown', (e) => e.preventDefault(), true);
      kbBar.addEventListener('touchstart', (e) => {
        if (e.target.closest('button') && e.cancelable) e.preventDefault();
      }, { capture: true, passive: false });

      let activePress = null;
      kbBar.addEventListener('pointerdown', (e) => {
        if (e.__xinAllowed) return; // Allow intentional synthetic hide trigger through to skin.js
        const btn = e.target.closest('button');
        if (!btn) return;
        e.stopImmediatePropagation();
        e.stopPropagation();
        activePress = {
          id: e.pointerId,
          btn,
          x: e.clientX,
          y: e.clientY,
          moved: false
        };
        btn.classList.add('is-pressing');
      }, true);

      kbBar.addEventListener('pointermove', (e) => {
        if (!activePress || e.pointerId !== activePress.id) return;
        if (Math.hypot(e.clientX - activePress.x, e.clientY - activePress.y) > 9) {
          activePress.moved = true;
          activePress.btn.classList.remove('is-pressing');
        }
      }, true);

      const endBarPress = (e, commit) => {
        if (!activePress || (e.pointerId != null && e.pointerId !== activePress.id)) return;
        const { btn, x, y, moved } = activePress;
        activePress = null;
        btn.classList.remove('is-pressing');
        if (!commit) return;
        e.stopImmediatePropagation();
        e.stopPropagation();
        const dist = Math.hypot((e.clientX ?? x) - x, (e.clientY ?? y) - y);
        if (moved || dist > 9) return;
        const landed =
          e.clientX != null && e.clientY != null
            ? document.elementFromPoint(e.clientX, e.clientY)?.closest('button')
            : btn;
        if (landed && landed !== btn) return;

        if (btn.dataset.texIdx != null) {
          executeQuickSymbolKey(TEX_PURE_KEYS[Number(btn.dataset.texIdx)]);
        } else if (btn.dataset.mdIdx != null) {
          executeQuickSymbolKey(MD_QUICK_KEYS[Number(btn.dataset.mdIdx)]);
        } else if (btn.id === 'xin-kb-mini-btn') {
          document.documentElement.setAttribute('data-xin-kb-mini', '1');
          syncKbRestorePillPosition();
        } else if (btn.classList.contains('xlk-hide')) {
          if (typeof window.__xinDismissSoftKeyboardImmediate === 'function') {
            window.__xinDismissSoftKeyboardImmediate(true);
            return;
          }
          document.documentElement.removeAttribute('data-xin-kb-tools');
          document.documentElement.removeAttribute('data-xin-kb-mini');
          const tBtn = document.getElementById('xin-kb-tools-toggle');
          if (tBtn) tBtn.textContent = '工具';
          const ev = new PointerEvent('pointerdown', { bubbles: true });
          ev.__xinAllowed = true;
          btn.dispatchEvent(ev);
        }
      };

      kbBar.addEventListener('pointerup', (e) => endBarPress(e, true), true);
      kbBar.addEventListener('pointercancel', (e) => endBarPress(e, false), true);
    }

    // 3. Mount floating corner restore pill (#xin-kb-restore-pill)
    if (!document.getElementById('xin-kb-restore-pill')) {
      const pill = document.createElement('button');
      pill.id = 'xin-kb-restore-pill';
      pill.type = 'button';
      pill.title = '展开底部数学 / Markdown 快捷符号栏';
      pill.textContent = '∑ 符号 ▴';
      document.body.appendChild(pill);
      bindFocusSafeTap(pill, () => {
        document.documentElement.removeAttribute('data-xin-kb-mini');
        syncKbRestorePillPosition();
      });
    }

    if (!kbViewportSyncBound) {
      kbViewportSyncBound = true;
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', syncKbRestorePillPosition);
        window.visualViewport.addEventListener('scroll', syncKbRestorePillPosition);
      }
      window.addEventListener('resize', syncKbRestorePillPosition);
    }
    syncKbRestorePillPosition();
  }

  let touchScrollChoreoInstalled = false;
  function installTouchAppScrollChoreography() {
    if (touchScrollChoreoInstalled) return;
    touchScrollChoreoInstalled = true;

    const root = document.documentElement;
    const DOCK_TRAVEL = 78; // px to smoothly glide bottom floating Dock below bezel
    let hdrOffset = 0;      // continuous [0 .. maxHdr] px
    let maxHdr = 112;       // 36 (Row 1) + 38 (Row 2) + 38 (Row 3), or 74 on PDF pane
    let pendingRaf = 0;
    let snapTimer = 0;
    let scrollIdleTimer = 0;
    let touchDragging = false;
    let typingSuppressUntil = 0;
    let touchStartX = 0;
    let touchStartY = 0;
    let touchMaxTravel = 0;
    let lastTouchDragEndTs = 0;
    let dirAccum = 0;
    let lastScrollDir = 0; // +1 upward finger drag (scrolling down doc), -1 downward pull
    let scrollerLastY = new WeakMap();

    const detectTouchCapable = () =>
      (window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && window.innerWidth <= 1400) ||
      window.innerWidth <= 900;

    const syncTouchChoreoMode = () => {
      const enabled = detectTouchCapable();
      if (enabled) {
        if (root.getAttribute('data-xin-touch-choreo') !== '1') {
          root.setAttribute('data-xin-touch-choreo', '1');
        }
        ensureRow3ShelfMounted();
        measureOverlayPadding();
      } else if (root.hasAttribute('data-xin-touch-choreo')) {
        resetHeaders(false);
        clearDirectBarStyles();
        root.removeAttribute('data-xin-touch-choreo');
      }
      return enabled;
    };

    // Cached direct GPU layer element references — avoids :root CSS custom-property & attribute mutations
    // (which would otherwise invalidate computed styles across all 4,500+ CodeMirror/MathJax nodes every frame on WebKit!)
    let cachedBars = null;
    let lastBarCacheTs = 0;

    function ensureRow3ShelfMounted() {
      const edContainer = document.querySelector(
        '[data-panel-id="ide-redesign-editor-panel"] .ide-redesign-editor-container'
      );
      if (!edContainer) return null;
      let shelf = document.getElementById('xin-row3-shelf');
      if (!shelf) {
        shelf = document.createElement('div');
        shelf.id = 'xin-row3-shelf';
        shelf.setAttribute('aria-hidden', 'true');
        edContainer.insertBefore(shelf, edContainer.firstChild);
      } else if (shelf.parentElement !== edContainer) {
        edContainer.insertBefore(shelf, edContainer.firstChild);
      }
      return shelf;
    }

    function getBarElements(forceRefresh) {
      const now = performance.now();
      if (
        !forceRefresh &&
        cachedBars &&
        now - lastBarCacheTs < 1200 &&
        cachedBars.row1 &&
        cachedBars.row1.isConnected &&
        (!cachedBars.row3 || cachedBars.row3.isConnected)
      ) {
        return cachedBars;
      }
      lastBarCacheTs = now;
      cachedBars = {
        row1: document.querySelector('.ide-redesign-toolbar'),
        row2: document.querySelector('[data-panel-id="ide-redesign-editor-panel"] .editor-tabs-container'),
        row3: document.querySelector(
          '[data-panel-id="ide-redesign-editor-panel"] .ide-redesign-editor-content .cm-editor > .cm-panels.cm-panels-top'
        ),
        shelf: ensureRow3ShelfMounted(),
        pdfBar: document.querySelector(
          '[data-panel-id="ide-redesign-pdf-panel"] .toolbar-pdf, [data-panel-id="ide-redesign-pdf-panel"] .pdf-toolbar'
        ),
        blogBar: document.querySelector('[data-panel-id="ide-redesign-pdf-panel"] .xbp-toolbar'),
        saverBar: document.getElementById('xin-pdf-saver-bar'),
        dock: document.getElementById('xin-mobile-tabbar')
      };
      return cachedBars;
    }

    function clearDirectBarStyles() {
      const b = getBarElements(true);
      const list = [b.row1, b.row2, b.row3, b.shelf, b.pdfBar, b.blogBar, b.saverBar, b.dock];
      for (let i = 0; i < list.length; i++) {
        const el = list[i];
        if (!el) continue;
        el.style.removeProperty('transform');
        el.style.removeProperty('transition');
        el.style.removeProperty('opacity');
        el.style.removeProperty('pointer-events');
      }
      lastAppliedHdrRounded = 0;
      lastAppliedHdrSnap = false;
      hdrOffset = 0;
    }

    // Measure actual Row 3 (.cm-panels-top) height ONLY when idle (e.g. if Ctrl+F search panel opens inside .cm-panels-top)
    function measureOverlayPadding() {
      if (root.getAttribute('data-xin-touch-choreo') !== '1') return;
      const mtab = root.getAttribute('data-xin-mtab') || 'editor';
      if (mtab === 'pdf') {
        maxHdr = 74;
        return;
      }
      const panelsTop = document.querySelector(
        '[data-panel-id="ide-redesign-editor-panel"] .ide-redesign-editor-content .cm-editor > .cm-panels.cm-panels-top'
      );
      const r3 = panelsTop ? Math.max(36, Math.round(panelsTop.offsetHeight || 38)) : 38;
      const total = 74 + r3;
      maxHdr = total;
      if (root.style.getPropertyValue('--xin-cm-top-pad') !== `${total}px`) {
        root.style.setProperty('--xin-cm-top-pad', `${total}px`);
      }
    }

    let lastAppliedHdrRounded = -1;
    let lastAppliedHdrSnap = false;
    const SNAP_TRANS = 'transform 0.20s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.16s ease';

    function applyHeaderOffsetDom(nextOffset, withSnap) {
      if (root.hasAttribute('data-xin-kb-soft') || root.hasAttribute('data-xin-zen') || root.hasAttribute('data-xin-history')) {
        clearDirectBarStyles();
        return;
      }
      hdrOffset = Math.max(0, Math.min(maxHdr, nextOffset));
      const rounded = Math.round(hdrOffset * 10) / 10;
      const snapBool = Boolean(withSnap);
      if (rounded === lastAppliedHdrRounded && snapBool === lastAppliedHdrSnap) {
        return;
      }
      lastAppliedHdrRounded = rounded;
      lastAppliedHdrSnap = snapBool;

      const ratio = maxHdr > 0 ? Math.min(1, Math.max(0, rounded / maxHdr)) : 0;
      const dockY = Math.round(ratio * DOCK_TRAVEL * 10) / 10;
      const dockOp = Math.max(0, Math.round((1 - ratio * 1.05) * 100) / 100);
      const atRest = rounded <= 0.5;
      const fullyHidden = rounded >= maxHdr - 1;

      const b = getBarElements(false);
      const topList = [b.row1, b.row2, b.row3, b.shelf, b.pdfBar, b.blogBar, b.saverBar];
      const topTf = atRest ? 'translate3d(0, 0px, 0)' : `translate3d(0, ${-rounded}px, 0)`;
      const transVal = snapBool ? SNAP_TRANS : 'none';

      for (let i = 0; i < topList.length; i++) {
        const el = topList[i];
        if (!el) continue;
        el.style.setProperty('transition', transVal, 'important');
        el.style.setProperty('transform', topTf, 'important');
        if (fullyHidden) {
          el.style.setProperty('opacity', '0', 'important');
          el.style.setProperty('pointer-events', 'none', 'important');
        } else {
          el.style.removeProperty('opacity');
          el.style.removeProperty('pointer-events');
        }
      }

      const w = window.innerWidth;
      if (b.dock && w <= 900) {
        const isTabletPortrait = w >= 768;
        const dockTf = isTabletPortrait
          ? `translate3d(-50%, ${dockY}px, 0)`
          : `translate3d(0, ${dockY}px, 0)`;
        b.dock.style.setProperty('transition', transVal, 'important');
        b.dock.style.setProperty('transform', dockTf, 'important');
        b.dock.style.setProperty('opacity', String(dockOp), 'important');
        if (fullyHidden) {
          b.dock.style.setProperty('pointer-events', 'none', 'important');
        } else {
          b.dock.style.removeProperty('pointer-events');
        }
      }

      clearTimeout(snapTimer);
      if (snapBool) {
        window.__xinHeaderAnimUntil = performance.now() + 215;
        snapTimer = setTimeout(() => {
          lastAppliedHdrSnap = false;
          const bNow = getBarElements(false);
          const all = [bNow.row1, bNow.row2, bNow.row3, bNow.shelf, bNow.pdfBar, bNow.blogBar, bNow.saverBar, bNow.dock];
          const restNow = hdrOffset <= 0.5;
          for (let i = 0; i < all.length; i++) {
            const el = all[i];
            if (!el) continue;
            el.style.removeProperty('transition');
            // Clear inline transform at rest so Bootstrap/Popper dropdowns have zero containing-block offset!
            if (restNow) {
              el.style.removeProperty('transform');
              el.style.removeProperty('opacity');
              el.style.removeProperty('pointer-events');
            }
          }
        }, 215);
      } else if (atRest) {
        // Immediate non-animated reset: clear inline transforms right away
        for (let i = 0; i < topList.length; i++) {
          const el = topList[i];
          if (!el) continue;
          el.style.removeProperty('transform');
          el.style.removeProperty('transition');
        }
        if (b.dock) {
          b.dock.style.removeProperty('transform');
          b.dock.style.removeProperty('transition');
          b.dock.style.removeProperty('opacity');
        }
      }
    }

    function resetHeaders(withSnap = true) {
      dirAccum = 0;
      const shouldSnap = Boolean(withSnap && hdrOffset > 0.5);
      applyHeaderOffsetDom(0, shouldSnap);
    }
    window.__xinResetTouchHeaders = resetHeaders;

    // Auto-clear inline transforms whenever soft keyboard opens so [data-xin-kb-soft="true"] CSS rules take clean control
    const kbAttrMo = new MutationObserver(() => {
      if (root.hasAttribute('data-xin-kb-soft') || root.hasAttribute('data-xin-zen') || root.hasAttribute('data-xin-history')) {
        clearDirectBarStyles();
      }
    });
    kbAttrMo.observe(root, { attributes: true, attributeFilter: ['data-xin-kb-soft', 'data-xin-zen', 'data-xin-history'] });

    function snapIfMidway(scrollerEl) {
      if (touchDragging || hdrOffset <= 0.5 || hdrOffset >= maxHdr - 0.5) return;
      const st = scrollerEl ? Math.max(0, scrollerEl.scrollTop || 0) : 999;
      if (st <= 24) {
        applyHeaderOffsetDom(0, true);
        return;
      }
      // Velocity/direction-biased magnetic snap (matches native iOS Safari address-bar feel):
      // >=28% push down-page completes tuck; >=25% pull up-page completes reveal!
      const collapseThreshold = lastScrollDir >= 0 ? maxHdr * 0.28 : maxHdr * 0.75;
      if (hdrOffset < collapseThreshold) {
        applyHeaderOffsetDom(0, true);
      } else {
        applyHeaderOffsetDom(maxHdr, true);
      }
    }

    function resolveScrollableKind(t) {
      if (!t || t.nodeType !== 1) return 0;
      if (t.__xinScrollerKind !== undefined) return t.__xinScrollerKind;
      const cl = t.classList;
      let kind = 0;
      if (cl) {
        if (cl.contains('cm-scroller') && !t.closest('.review-panel-mini, [data-assistant-panel]')) {
          kind = 1; // Main CodeMirror editor
        } else if (t.hasAttribute('data-xin-scroll-pane') || cl.contains('pdfjs-viewer-inner') || cl.contains('pdfjs-viewer') || cl.contains('pdfViewer')) {
          kind = 2; // PDF / Auxiliary preview pane
        } else if (t.closest && t.closest('.pdfjs-viewer') && t.scrollHeight > t.clientHeight + 40) {
          kind = 2;
        }
      }
      t.__xinScrollerKind = kind;
      return kind;
    }

    document.addEventListener('touchstart', (e) => {
      if (e.touches && e.touches.length === 1) {
        touchDragging = true;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchMaxTravel = 0;
        // On iPad (>=768px) finger-coupled mode, pause ongoing snap transition on touch grab;
        // on iPhone (<768px), let hardware CoreAnimation finish its 200ms glide undisturbed!
        if (window.innerWidth >= 768) {
          clearTimeout(snapTimer);
        }
      }
    }, { capture: true, passive: true });

    document.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches.length === 1) {
        const d = Math.hypot(e.touches[0].clientX - touchStartX, e.touches[0].clientY - touchStartY);
        if (d > touchMaxTravel) touchMaxTravel = d;
        if (d > 5) typingSuppressUntil = 0;
      }
    }, { capture: true, passive: true });

    let lastScrollEventTs = 0;
    const armScrollIdleCheck = () => {
      if (scrollIdleTimer) return;
      const check = () => {
        const idleFor = performance.now() - lastScrollEventTs;
        if (idleFor >= 145) {
          scrollIdleTimer = 0;
          snapIfMidway(lastActiveScroller);
        } else {
          scrollIdleTimer = setTimeout(check, Math.max(30, Math.round(150 - idleFor)));
        }
      };
      scrollIdleTimer = setTimeout(check, 150);
    };

    const onTouchEnd = () => {
      touchDragging = false;
      if (touchMaxTravel > 12) {
        lastTouchDragEndTs = performance.now();
      }
      if (window.innerWidth >= 768) {
        lastScrollEventTs = performance.now();
        armScrollIdleCheck();
      }
    };
    document.addEventListener('touchend', onTouchEnd, { capture: true, passive: true });
    document.addEventListener('touchcancel', onTouchEnd, { capture: true, passive: true });

    // Only suppress header auto-tuck during actual typing edits (never cut off 2.5s iPad momentum flicks or trackpad wheels!)
    document.addEventListener('beforeinput', (e) => {
      if (e.target && e.target.closest && e.target.closest('.cm-editor')) {
        typingSuppressUntil = performance.now() + 420;
      }
    }, { capture: true, passive: true });

    // Prevent trailing synthetic click right after a vertical scroll drag from unfolding Visual-mode math/ref chips
    document.addEventListener('click', (e) => {
      if (performance.now() - lastTouchDragEndTs < 95) {
        const hitChip = e.target && e.target.closest && e.target.closest(
          '.cm-editor .ol-cm-visual-widget, .cm-editor [class*="visual-"], .cm-editor mjx-container, .review-panel-entry-indicator'
        );
        if (hitChip) {
          e.preventDefault();
          e.stopImmediatePropagation();
          e.stopPropagation();
          return;
        }
      }
      if (e.target && e.target.closest && e.target.closest('#xin-mobile-tabbar, .editor-file-tab, ul.file-tree-list, .ol-cm-toolbar button[aria-label*="查找"], .ol-cm-toolbar button[aria-label*="Search" i]')) {
        // Suppress Overleaf's programmatic scrollTop restoration when switching file tabs so it never yanks top headers!
        scrollerLastY = new WeakMap();
        suppressEditorScrollUntil = Date.now() + 520;
        resetHeaders(true);
        setTimeout(measureOverlayPadding, 65);
      }
    }, true);

    document.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) >= 1) {
        typingSuppressUntil = 0;
      }
    }, { capture: true, passive: true });

    let lastActiveScroller = null;
    let pendingDy = 0;
    let pendingSt = 0;

    document.addEventListener('scroll', (e) => {
      if (root.getAttribute('data-xin-touch-choreo') !== '1') return;
      if (root.hasAttribute('data-xin-kb-soft') || root.hasAttribute('data-xin-zen')) {
        if (hdrOffset !== 0) resetHeaders(false);
        return;
      }
      const mtab = root.getAttribute('data-xin-mtab');
      if (mtab === 'files' || mtab === 'ai') {
        if (hdrOffset !== 0) resetHeaders(false);
        return;
      }

      const t = e.target;
      const kind = resolveScrollableKind(t);
      if (!kind) return;

      lastActiveScroller = t;
      const st = Math.max(0, t.scrollTop || 0);
      const prevY = scrollerLastY.has(t) ? scrollerLastY.get(t) : (st <= 320 ? 0 : st);
      scrollerLastY.set(t, st);

      const dy = st - prevY;
      if (Math.abs(dy) < 0.2) return;

      const now = performance.now();
      // Ignore programmatic CodeMirror scrollIntoView caused by typing or outline jump
      if (st > 16 && (now < typingSuppressUntil || Date.now() < suppressEditorScrollUntil)) {
        return;
      }
      window.__xinActiveScrollUntil = now + 150;
      lastScrollDir = dy > 0 ? 1 : -1;

      // Ignore iOS bottom rubber-band snap-back (negative dy while pinned against bottom overscroll)
      const maxScroll = Math.max(0, (t.scrollHeight || 0) - (t.clientHeight || 0));
      if (dy < 0 && maxScroll > 40 && st >= maxScroll - 8) {
        return;
      }

      // iPhone (<768px) Fast-Path: 1-Shot Off-Main-Thread CoreAnimation GPU Compositor Glide!
      // Instead of stepping JS rAF every frame while CodeMirror mounts virtualized MathJax widgets on iPhone CPU,
      // hand the entire 200ms cubic-bezier slide straight to iOS CoreAnimation in a single style commit (0 dropped frames!).
      if (window.innerWidth < 768) {
        if (st <= 16) {
          dirAccum = 0;
          if (hdrOffset > 0.5) applyHeaderOffsetDom(0, true);
          return;
        }
        if ((dy > 0 && dirAccum < 0) || (dy < 0 && dirAccum > 0)) {
          dirAccum = 0;
        }
        dirAccum += dy;
        if (dy > 0) {
          // Already tucked -> 0.0005ms instant exit, zero rAF, zero DOM touch!
          if (hdrOffset >= maxHdr - 0.5) return;
          if (st > 20 && dirAccum >= 9) {
            dirAccum = 0;
            applyHeaderOffsetDom(maxHdr, true);
          }
        } else {
          // Already visible -> 0.0005ms instant exit!
          if (hdrOffset <= 0.5) return;
          if (dirAccum <= -9) {
            dirAccum = 0;
            applyHeaderOffsetDom(0, true);
          }
        }
        return;
      }

      // iPad / Large Touch (>=768px): 1:1 finger-coupled direct-layer transform + magnetic snap
      lastScrollEventTs = now;
      armScrollIdleCheck();

      pendingDy += dy;
      pendingSt = st;

      if (!pendingRaf) {
        pendingRaf = requestAnimationFrame(() => {
          pendingRaf = 0;
          const stepDy = pendingDy;
          const curSt = pendingSt;
          pendingDy = 0;

          if (curSt <= 6) {
            dirAccum = 0;
            applyHeaderOffsetDom(0, !touchDragging);
            return;
          }

          if ((stepDy > 0 && dirAccum < 0) || (stepDy < 0 && dirAccum > 0)) {
            dirAccum = 0;
          }
          dirAccum += stepDy;
          if (Math.abs(dirAccum) < 3.5 && hdrOffset > 0 && hdrOffset < maxHdr) {
            return;
          }

          let target = hdrOffset + stepDy;
          if (curSt < maxHdr) {
            target = Math.min(target, curSt);
          }
          applyHeaderOffsetDom(target, false);
        });
      }
    }, { capture: true, passive: true });

    window.addEventListener('resize', syncTouchChoreoMode);
    syncTouchChoreoMode();
    setTimeout(measureOverlayPadding, 350);
    setTimeout(measureOverlayPadding, 1200);
  }
  // ==========================================================================
  // Scheme B: Restrained Full-Height Academic Outline & Theorem/Equation Anchor Tree
  //           + iPad Single-Tap Outline Preview / Second-Tap & Section-Tap Jump
  // ==========================================================================
  let outlinePendingFile = '';
  let outlinePendingUntil = 0;
  let lastOutlineRenderSig = '';
  let lastOutlineCursorSecIdx = -1;

  function isOutlineCapableTextFile(name) {
    const n = String(name || '').trim().toLowerCase();
    if (!n) return false;
    if (/\.(png|jpe?g|gif|webp|bmp|ico|pdf|eps|ps|zip|tar|gz|xz|7z|mp4|mov|woff2?|ttf|otf)$/i.test(n)) {
      return false;
    }
    return /\.(tex|ltx|sty|cls|bib|md|mdx|markdown|html?|txt|bst|tikz)$/i.test(n) || !n.includes('.');
  }

  // Hook into skin.js mobile/tablet capture-phase File Tree tap
  window.__xinHandleMobileFilesTap = function (li) {
    // Keep 1-tap instant jump on narrow phone screens (<768px)
    if (window.innerWidth < 768) return true;
    if (!li) return true;

    const entityEl = li.querySelector(':scope > .entity');
    const nameEl = entityEl && entityEl.querySelector('.entity-name button.item-name, .entity-name');
    const fileName = (li.getAttribute('aria-label') || (nameEl && nameEl.textContent) || '').trim();

    // Binary assets (PDFs, figures) have no source outline -> open viewer directly
    if (!isOutlineCapableTextFile(fileName)) return true;

    const wasAlreadySelected =
      li.classList.contains('selected') ||
      li.getAttribute('aria-selected') === 'true' ||
      Boolean(entityEl && (entityEl.classList.contains('selected') || entityEl.getAttribute('aria-selected') === 'true'));

    // Second tap on the already-selected file opens the editor immediately
    if (wasAlreadySelected) {
      outlinePendingFile = '';
      outlinePendingUntil = 0;
      return true;
    }

    // First tap on an unselected text file on iPad: stay in "目录", select it, and preview its full outline & anchors!
    outlinePendingFile = fileName;
    outlinePendingUntil = Date.now() + 2200;
    clearTimeout(window.__xinOutlineTapTimer);
    const pollPendingOutline = (attempt) => {
      refreshAcademicOutlinePro(false);
      if (!outlinePendingFile || attempt >= 4) return;
      window.__xinOutlineTapTimer = setTimeout(() => pollPendingOutline(attempt + 1), attempt === 0 ? 75 : attempt * 180);
    };
    window.__xinOutlineTapTimer = setTimeout(() => pollPendingOutline(0), 25);
    return false;
  };

  function stripLatexLineComment(line) {
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '%') {
        let bs = 0;
        for (let j = i - 1; j >= 0 && line[j] === '\\'; j--) bs++;
        if (bs % 2 === 0) return line.slice(0, i);
      }
    }
    return line;
  }

  function readBalancedGroup(str, startIdx, openCh, closeCh) {
    let idx = startIdx;
    while (idx < str.length && /\s/.test(str[idx])) idx++;
    if (idx >= str.length || str[idx] !== openCh) return null;
    let depth = 0;
    let startContent = idx + 1;
    for (let i = idx; i < str.length; i++) {
      const ch = str[i];
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === openCh) depth++;
      else if (ch === closeCh) {
        depth--;
        if (depth === 0) {
          return { content: str.slice(startContent, i), endIdx: i + 1 };
        }
      }
    }
    return null;
  }

  function cleanLatexOutlineText(raw) {
    let s = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    // Unwrap \texorpdfstring{A}{B} -> A
    for (let pass = 0; pass < 3; pass++) {
      const idx = s.indexOf('\\texorpdfstring');
      if (idx < 0) break;
      const g1 = readBalancedGroup(s, idx + 15, '{', '}');
      const g2 = g1 ? readBalancedGroup(s, g1.endIdx, '{', '}') : null;
      if (g1 && g2) {
        s = s.slice(0, idx) + g1.content + s.slice(g2.endIdx);
      } else break;
    }
    // Unwrap common formatting wrappers while preserving math $...$
    s = s
      .replace(/\\(?:label|index|footnote)\s*\{[^{}]*\}/g, '')
      .replace(/\\(?:textbf|textit|emph|textrm|textsc|textsf|texttt|underline)\s*\{([^{}]*)\}/g, '$1')
      .replace(/\\\\/g, ' ')
      .replace(/~/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return s;
  }

  function formatOutlineRichText(raw) {
    const cleaned = cleanLatexOutlineText(raw);
    if (!cleaned) return '';
    const tokens = [];
    const put = (h) => {
      const k = `\u0002XOPM${tokens.length}\u0003`;
      tokens.push(h);
      return k;
    };
    const withMath = cleaned.replace(/\\\(([\s\S]+?)\\\)|(?<!\\)\$([^$]+?)(?<!\\)\$/g, (full, m1, m2) => {
      const tex = (m1 !== undefined ? m1 : m2 || '').trim();
      if (!tex) return full;
      const mj = window.MathJax;
      if (mj && typeof mj.tex2svg === 'function') {
        return put(`<span class="xop-inline-math">${renderTexToHtml(tex, false)}</span>`);
      }
      return put(`<code class="xop-inline-tex">${esc(tex)}</code>`);
    });
    let safe = esc(withMath);
    safe = safe.replace(/\u0002XOPM(\d+)\u0003/g, (_, idx) => tokens[Number(idx)] || '');
    return safe;
  }

  const THM_ENV_META = {
    theorem: { zh: '定理', en: 'Thm', kind: 'thm' },
    proposition: { zh: '命题', en: 'Prop', kind: 'thm' },
    lemma: { zh: '引理', en: 'Lem', kind: 'thm' },
    corollary: { zh: '推论', en: 'Cor', kind: 'thm' },
    claim: { zh: '断言', en: 'Claim', kind: 'thm' },
    conjecture: { zh: '猜想', en: 'Conj', kind: 'thm' },
    fact: { zh: '事实', en: 'Fact', kind: 'thm' },
    property: { zh: '性质', en: 'Prop', kind: 'thm' },
    definition: { zh: '定义', en: 'Def', kind: 'def' },
    assumption: { zh: '假设', en: 'Assump', kind: 'def' },
    hypothesis: { zh: '假说', en: 'Hyp', kind: 'def' },
    axiom: { zh: '公理', en: 'Axiom', kind: 'def' },
    condition: { zh: '条件', en: 'Cond', kind: 'def' },
    problem: { zh: '问题', en: 'Prob', kind: 'def' },
    exercise: { zh: '习题', en: 'Exer', kind: 'def' },
    algorithm: { zh: '算法', en: 'Algo', kind: 'def' },
    proof: { zh: '证明', en: 'Proof', kind: 'proof' },
    remark: { zh: '注记', en: 'Rem', kind: 'proof' },
    example: { zh: '例题', en: 'Ex', kind: 'proof' },
    note: { zh: '附注', en: 'Note', kind: 'proof' }
  };

  function formatShortEqKey(rawLabel) {
    const s = String(rawLabel || '').trim();
    if (!s) return '';
    const stripped = s.replace(/^(?:eq|eqn|equation|disp|formula)[:_.-]/i, '');
    const out = stripped || s;
    return out.length > 14 ? out.slice(0, 13) + '…' : out;
  }

  function formatShortAnchorLabel(rawLabel) {
    const s = String(rawLabel || '').trim();
    if (!s) return '';
    return s.replace(/^[a-zA-Z]+[:_.-]/, '') || s;
  }

  function parseAcademicOutlineTree(rawText, fileName) {
    const lowerName = String(fileName || '').toLowerCase();
    const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
    const sections = [];
    const rootAnchors = [];
    let currentSec = null;

    const pushAnchor = (anchor) => {
      if (currentSec) currentSec.anchors.push(anchor);
      else rootAnchors.push(anchor);
    };

    // 1. Markdown (.md / .mdx)
    if (/\.(md|mdx|markdown)$/i.test(lowerName)) {
      let inFence = false;
      let i = 0;
      if (lines[0] && lines[0].trim() === '---') {
        i = 1;
        while (i < lines.length && lines[i].trim() !== '---') i++;
        i++;
      }
      for (; i < lines.length; i++) {
        const ln = lines[i];
        const lineNo = i + 1;
        const fenceMatch = ln.match(/^\s*```(\S*)/);
        if (fenceMatch) {
          if (!inFence && fenceMatch[1].toLowerCase() === 'mermaid') {
            pushAnchor({ kind: 'fig', badge: '导图', title: 'Mermaid 流程图', label: '', line: lineNo });
          }
          inFence = !inFence;
          continue;
        }
        if (inFence) continue;

        const hm = ln.match(/^(#{1,4})\s+(.+?)\s*$/);
        if (hm) {
          const level = hm[1].length;
          const title = hm[2].replace(/\s+#+\s*$/, '').trim();
          currentSec = { level, title, label: '', line: lineNo, anchors: [] };
          sections.push(currentSec);
          continue;
        }

        const compMatch = ln.match(/<(PdfViewer|HtmlPreview|Aside)\b([^>]*)/i);
        if (compMatch) {
          const tag = compMatch[1].toLowerCase();
          const attrs = compMatch[2] || '';
          const titleAttr = ((attrs.match(/title=["']([^"']+)["']/) || [])[1] || '').trim();
          const srcAttr = ((attrs.match(/src=["']([^"']+)["']/) || [])[1] || '').trim();
          if (tag === 'pdfviewer') {
            pushAnchor({ kind: 'fig', badge: 'PDF', title: titleAttr || '手稿阅读器', label: srcAttr.split('/').pop() || '', line: lineNo });
          } else if (tag === 'htmlpreview') {
            pushAnchor({ kind: 'fig', badge: 'HTML', title: titleAttr || '交互实验', label: srcAttr.split('/').pop() || '', line: lineNo });
          } else if (tag === 'aside') {
            const typeAttr = (((attrs.match(/type=["']([^"']+)["']/) || [])[1] || 'Note')).toUpperCase();
            pushAnchor({ kind: 'def', badge: typeAttr, title: titleAttr, label: '', line: lineNo });
          }
        }
      }
      const minLvl = sections.reduce((m, s) => Math.min(m, s.level), 6);
      if (minLvl > 1 && minLvl <= 4) {
        sections.forEach((s) => { s.level = Math.max(1, s.level - minLvl + 1); });
      }
      return { sections, rootAnchors };
    }

    // 2. BibTeX (.bib)
    if (lowerName.endsWith('.bib')) {
      for (let i = 0; i < lines.length; i++) {
        const bm = lines[i].match(/^\s*@([a-zA-Z]+)\s*\{\s*([^,\s]+)\s*,/);
        if (bm && !/^(comment|string|preamble)$/i.test(bm[1])) {
          const entryType = bm[1].toLowerCase();
          const citeKey = bm[2].trim();
          let entryTitle = '';
          for (let j = i + 1; j < Math.min(lines.length, i + 18); j++) {
            const tm = lines[j].match(/^\s*title\s*=\s*[{"](.+?)[}"],?\s*$/i);
            if (tm) {
              entryTitle = tm[1].replace(/[{}]/g, '').trim();
              if (entryTitle.length > 44) entryTitle = entryTitle.slice(0, 44) + '…';
              break;
            }
            if (/^\s*@[a-zA-Z]+\s*\{/.test(lines[j])) break;
          }
          sections.push({
            level: 1,
            title: entryTitle || citeKey,
            label: citeKey,
            badgePrefix: entryType,
            line: i + 1,
            anchors: []
          });
        }
      }
      return { sections, rootAnchors };
    }

    // 3. LaTeX (.tex / .sty / .cls / .ltx)
    const stripped = lines.map(stripLatexLineComment);
    const consumedLabelLines = new Set();

    const findNearbyLabel = (startIdx, maxLookahead, stopRegex, rejectEqPrefix) => {
      for (let k = startIdx; k <= Math.min(stripped.length - 1, startIdx + maxLookahead); k++) {
        if (k > startIdx && stopRegex && stopRegex.test(stripped[k])) break;
        const lm = stripped[k].match(/\\label\s*\{([^{}]+)\}/);
        if (lm) {
          const candidate = lm[1].trim();
          if (rejectEqPrefix && /^(?:eq|eqn|equation|fig|tab)[:_.-]/i.test(candidate)) break;
          consumedLabelLines.add(k);
          return candidate;
        }
      }
      return '';
    };

    const SEC_LEVELS = { part: 1, chapter: 1, section: 1, subsection: 2, subsubsection: 3, paragraph: 4 };
    const allThmAnchors = [];
    let openThmEnv = null; // { baseEnv, anchor }
    let totalEqCount = 0;

    for (let i = 0; i < stripped.length; i++) {
      const ln = stripped[i];
      if (!ln.trim()) continue;
      const lineNo = i + 1;

      // Close active theorem-like environment when \end{<env>} appears on this line (before or after inner labels)
      if (openThmEnv) {
        const endRe = new RegExp(`\\\\end\\s*\\{\\s*${openThmEnv.baseEnv}\\*?\\s*\\}`);
        // Note: check inline \label on the same line before closing if \label precedes \end
        const endMatch = ln.match(endRe);
        if (endMatch && endMatch.index === 0) {
          openThmEnv = null;
        }
      }

      // 3a. Sectioning commands
      const secMatch = ln.match(/\\(part|chapter|section|subsection|subsubsection|paragraph)\*?\s*(?:\[[^\]]*\])?\s*\{/);
      if (secMatch) {
        openThmEnv = null;
        const cmdName = secMatch[1];
        const isStarred = ln.slice(secMatch.index, secMatch.index + secMatch[0].length).includes('*');
        const braceStart = ln.indexOf('{', secMatch.index + secMatch[0].length - 1);
        const windowStr = stripped.slice(i, Math.min(stripped.length, i + 4)).join(' ');
        const grp = readBalancedGroup(windowStr, braceStart, '{', '}');
        const rawTitle = grp ? grp.content : ln.slice(braceStart + 1).replace(/\}\s*$/, '');
        const secLabel = findNearbyLabel(i, 2, /\\(?:part|chapter|section|subsection|subsubsection|begin)\b/, true);
        currentSec = {
          rawLevel: SEC_LEVELS[cmdName] || 1,
          level: SEC_LEVELS[cmdName] || 1,
          isStarred,
          title: cleanLatexOutlineText(rawTitle) || cmdName,
          rawTitle,
          label: secLabel,
          secNum: '',
          line: lineNo,
          anchors: []
        };
        sections.push(currentSec);
        continue;
      }

      // 3b. Environments (\begin{...})
      const envMatch = ln.match(/\\begin\s*\{\s*([a-zA-Z*]+)\s*\}/);
      if (envMatch) {
        const rawEnv = envMatch[1];
        const baseEnv = rawEnv.replace(/\*$/, '').toLowerCase();

        if (baseEnv === 'abstract') {
          pushAnchor({ kind: 'def', badge: '摘要', title: '全文摘要', label: '', line: lineNo });
          continue;
        }

        if (THM_ENV_META[baseEnv]) {
          const meta = THM_ENV_META[baseEnv];
          const afterEnvIdx = envMatch.index + envMatch[0].length;
          const twoLine = ln.slice(afterEnvIdx) + (stripped[i + 1] ? ' ' + stripped[i + 1] : '');
          const optGrp = readBalancedGroup(twoLine, 0, '[', ']');
          const optRaw = optGrp ? optGrp.content : '';
          const thmTitle = optGrp ? cleanLatexOutlineText(optRaw) : '';

          if (baseEnv === 'proof') {
            // Pair Proof with its Theorem row as trailing "· 证" (Combo 3)!
            let paired = null;
            if (optRaw) {
              const refM = optRaw.match(/\\(?:c|C|autoref|eqref|ref)\s*\{([^{}]+)\}/);
              if (refM) {
                const targetLbl = refM[1].trim();
                paired = allThmAnchors.find((t) => t.label === targetLbl) || null;
              }
            }
            if (!paired) {
              const pool = currentSec ? currentSec.anchors : rootAnchors;
              for (let p = pool.length - 1; p >= 0; p--) {
                if (pool[p].kind === 'thm' && !pool[p].proofLine) {
                  paired = pool[p];
                  break;
                }
              }
            }
            if (paired && !paired.proofLine) {
              paired.proofLine = lineNo;
            } else {
              pushAnchor({
                kind: 'proof',
                badge: meta.zh,
                title: thmTitle || '证明过程',
                rawTitle: optRaw,
                label: '',
                line: lineNo
              });
            }
            continue;
          }

          const thmLabel = findNearbyLabel(
            i,
            3,
            new RegExp(`\\\\end\\s*\\{\\s*${baseEnv}\\*?\\s*\\}|\\\\begin\\s*\\{(?!aligned|split|cases)`),
            true
          );
          const thmAnchor = {
            kind: meta.kind,
            badge: meta.zh,
            title: thmTitle,
            rawTitle: optRaw,
            label: thmLabel,
            line: lineNo,
            inlineEqs: [],
            proofLine: 0
          };
          pushAnchor(thmAnchor);
          if (meta.kind === 'thm') allThmAnchors.push(thmAnchor);
          const sameLineEnd = new RegExp(`\\\\end\\s*\\{\\s*${baseEnv}\\*?\\s*\\}`).test(ln.slice(afterEnvIdx));
          if (!sameLineEnd) {
            openThmEnv = { baseEnv, anchor: thmAnchor };
          }
          continue;
        }

        if (/^(figure|table|wrapfigure|wraptable)$/.test(baseEnv)) {
          const isTable = baseEnv.includes('table');
          let capTitle = '';
          let figLabel = '';
          for (let k = i; k < Math.min(stripped.length, i + 35); k++) {
            if (k > i && new RegExp(`\\\\end\\s*\\{\\s*${baseEnv}\\*?\\s*\\}`).test(stripped[k])) break;
            if (!capTitle) {
              const cm = stripped[k].indexOf('\\caption');
              if (cm >= 0) {
                const sub = stripped.slice(k, Math.min(stripped.length, k + 3)).join(' ');
                let bStart = sub.indexOf('{', cm + 8);
                const opt = readBalancedGroup(sub, cm + 8, '[', ']');
                if (opt) bStart = sub.indexOf('{', opt.endIdx);
                const cg = bStart >= 0 ? readBalancedGroup(sub, bStart, '{', '}') : null;
                if (cg) {
                  let firstClause = cleanLatexOutlineText(cg.content).split(/[。；！？.!?;]/)[0].trim();
                  if (firstClause.length > 26) {
                    let cut = firstClause.slice(0, 26);
                    if (((cut.match(/(?<!\\)\$/g) || []).length % 2) === 1) {
                      cut = cut.replace(/(?<!\\)\$[^$]*$/, '');
                    }
                    if ((cut.match(/\\\(/g) || []).length > (cut.match(/\\\)/g) || []).length) {
                      cut = cut.replace(/\\\([\s\S]*$/, '');
                    }
                    firstClause = cut.replace(/\\[a-zA-Z]*$/, '').trim() + '…';
                  }
                  capTitle = firstClause;
                }
              }
            }
            if (!figLabel) {
              const lm = stripped[k].match(/\\label\s*\{([^{}]+)\}/);
              if (lm) {
                consumedLabelLines.add(k);
                figLabel = lm[1].trim();
              }
            }
          }
          pushAnchor({
            kind: 'fig',
            badge: isTable ? '表格' : '插图',
            title: capTitle,
            rawTitle: capTitle,
            label: figLabel,
            line: lineNo
          });
          continue;
        }
      }

      // 3c. Subfile \input / \include (great for main.tex overview!)
      const inpMatch = ln.match(/\\(?:input|include|subfile)\s*\{\s*([^{}\s]+)\s*\}/);
      if (inpMatch) {
        let target = inpMatch[1].trim().replace(/^\.\//, '');
        if (!/\.[a-z0-9]+$/i.test(target)) target += '.tex';
        pushAnchor({
          kind: 'def',
          badge: '引入',
          title: target,
          label: '',
          line: lineNo,
          inputTarget: target
        });
        continue;
      }

      // 3d. Preamble theorem/macro declarations (makes preamble.tex / .sty outlines useful!)
      if (sections.length === 0 && (lowerName.includes('preamble') || /\.(sty|cls)$/i.test(lowerName))) {
        const ntm = ln.match(/\\newtheorem\*?\s*\{\s*([a-zA-Z]+)\s*\}(?:\s*\[[^\]]*\])?\s*\{\s*([^{}]+)\s*\}/);
        if (ntm) {
          pushAnchor({ kind: 'thm', badge: '环境', title: cleanLatexOutlineText(ntm[2]), label: ntm[1], line: lineNo });
          continue;
        }
        const mcm = ln.match(/\\(?:newcommand|renewcommand|DeclareMathOperator)\*?\s*\{\s*(\\[a-zA-Z]+)\s*\}/);
        if (mcm && rootAnchors.length < 42) {
          totalEqCount++;
          pushAnchor({ kind: 'eq', badge: '宏', title: '', label: mcm[1], shortKey: mcm[1], line: lineNo });
          continue;
        }
      }

      // 3e. Remaining unconsumed \label{eq:...} (labeled equations -> inline on enclosing theorem or section keycap strip!)
      if (!consumedLabelLines.has(i)) {
        const labelRegex = /\\label\s*\{([^{}]+)\}/g;
        let lm;
        while ((lm = labelRegex.exec(ln)) !== null) {
          const lbl = lm[1].trim();
          if (!lbl || /^(sec|subsec|subsubsec|ch|chap|part):/i.test(lbl)) continue;
          const isFig = /^fig:/i.test(lbl);
          const isTab = /^tab:/i.test(lbl);
          if (isFig || isTab) {
            pushAnchor({
              kind: 'fig',
              badge: isTab ? '表格' : '插图',
              title: '',
              label: lbl,
              line: lineNo
            });
          } else {
            totalEqCount++;
            const eqObj = {
              kind: 'eq',
              badge: '公式',
              title: '',
              label: lbl,
              shortKey: formatShortEqKey(lbl),
              line: lineNo
            };
            if (openThmEnv && openThmEnv.anchor && openThmEnv.anchor.inlineEqs.length < 3) {
              openThmEnv.anchor.inlineEqs.push(eqObj);
            } else {
              pushAnchor(eqObj);
            }
          }
        }
      }

      if (openThmEnv) {
        const endRe = new RegExp(`\\\\end\\s*\\{\\s*${openThmEnv.baseEnv}\\*?\\s*\\}`);
        if (endRe.test(ln)) {
          openThmEnv = null;
        }
      }
    }

    // 3f. Compute Combo 3 academic bookmark section numbers (§3 / 3.1 / 3.2)
    if (sections.length) {
      const baseName = lowerName.split('/').pop() || '';
      const fileNumMatch = baseName.match(/^0*([1-9]\d*)[-_]/);
      const topLevelCount = sections.filter((s) => (s.rawLevel || s.level) === 1 && !s.isStarred).length;
      let c1 = (fileNumMatch && topLevelCount === 1) ? (parseInt(fileNumMatch[1], 10) - 1) : 0;
      let c2 = 0;
      let c3 = 0;

      sections.forEach((sec) => {
        if (sec.isStarred || /^(?:\d+(?:\.\d+)*|§\s*\d+)/.test(sec.title)) return;
        const rLvl = sec.rawLevel || sec.level || 1;
        const lblNumMatch = (sec.label || '').match(/^(?:sec|subsec|subsubsec|ch|chap|part)[:_.-]([0-9]+(?:\.[0-9]+)*|[A-Z](?:\.[0-9]+)*)$/i);
        if (lblNumMatch) {
          const rawNum = lblNumMatch[1];
          const parts = rawNum.split('.');
          if (parts.length === 1 && /^\d+$/.test(parts[0])) {
            c1 = parseInt(parts[0], 10);
            c2 = 0;
            c3 = 0;
          } else if (parts.length === 2 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
            c1 = parseInt(parts[0], 10);
            c2 = parseInt(parts[1], 10);
            c3 = 0;
          }
          sec.secNum = (!rawNum.includes('.') && rLvl === 1) ? `§${rawNum}` : rawNum;
          return;
        }
        if (rLvl === 1) {
          c1 += 1;
          c2 = 0;
          c3 = 0;
          sec.secNum = `§${c1}`;
        } else if (rLvl === 2) {
          if (c1 === 0) c1 = fileNumMatch ? parseInt(fileNumMatch[1], 10) : 1;
          c2 += 1;
          c3 = 0;
          sec.secNum = `${c1}.${c2}`;
        } else if (rLvl === 3) {
          if (c1 === 0) c1 = 1;
          if (c2 === 0) c2 = 1;
          c3 += 1;
          sec.secNum = `${c1}.${c2}.${c3}`;
        }
      });

      // Normalize top-level indentation if a subfile starts directly with \subsection
      const minLvl = sections.reduce((m, s) => Math.min(m, s.level), 6);
      if (minLvl > 1) {
        sections.forEach((s) => { s.level = Math.max(1, s.level - minLvl + 1); });
      }
    }

    return { sections, rootAnchors, totalEqCount };
  }

  function findNativeOutlineJumpFn() {
    const pane = document.querySelector('#ide-redesign-file-outline .outline-pane, .file-outline-panel .outline-pane');
    if (!pane) return null;
    let f = getFiber(pane);
    let guard = 0;
    while (f && guard++ < 18) {
      const mp = f.memoizedProps;
      if (mp && typeof mp.jumpToLine === 'function') return mp.jumpToLine;
      f = f.return;
    }
    return null;
  }

  function jumpEditorToOutlineLine(lineNo) {
    const targetLine = Math.max(1, parseInt(lineNo, 10) || 1);
    const root = document.documentElement;
    const wasInFilesTab =
      root.getAttribute('data-xin-mobile') === '1' &&
      root.getAttribute('data-xin-mtab') === 'files';

    if (typeof window.__xinResetTouchHeaders === 'function') window.__xinResetTouchHeaders(true); else document.documentElement.removeAttribute('data-xin-scroll-hide');
    if (wasInFilesTab && typeof window.__xinSetMobileTab === 'function') {
      window.__xinSetMobileTab('editor');
    }

    const doJump = (withFlash) => {
      const nativeJump = findNativeOutlineJumpFn();
      const view = getMainCmView();
      if (view && view.state && view.state.doc) {
        const clamped = Math.min(targetLine, view.state.doc.lines);
        const ln = view.state.doc.line(clamped);
        try {
          view.dispatch({
            selection: { anchor: ln.from },
            scrollIntoView: true
          });
        } catch (_) {}
        // Position target line comfortably in upper-quarter of editor viewport
        try {
          const blk = view.lineBlockAt(ln.from);
          const scroller = view.scrollDOM;
          if (blk && scroller && scroller.clientHeight > 80) {
            const desired = Math.max(0, blk.top - Math.round(scroller.clientHeight * 0.2));
            scroller.scrollTop = desired;
          }
        } catch (_) {}

        if (withFlash) {
          requestAnimationFrame(() => {
            try {
              const domAt = view.domAtPos(ln.from);
              const node = domAt && (domAt.node.nodeType === 1 ? domAt.node : domAt.node.parentElement);
              const cmLine = node && node.closest ? node.closest('.cm-line, .xin-vc-card') : null;
              if (cmLine) {
                cmLine.classList.remove('xin-cm-jump-flash');
                void cmLine.offsetWidth;
                cmLine.classList.add('xin-cm-jump-flash');
                setTimeout(() => cmLine.classList.remove('xin-cm-jump-flash'), 1250);
              }
            } catch (_) {}
          });
        }
      } else if (nativeJump) {
        try { nativeJump(targetLine); } catch (_) {}
      }
    };

    if (wasInFilesTab) {
      setTimeout(() => doJump(false), 35);
      setTimeout(() => doJump(false), 120);
      setTimeout(() => doJump(true), 240);
    } else {
      doJump(true);
    }
  }

  const OUTLINE_HIDE_EQ_KEY = 'xin_ol_outline_hide_eq';
  let outlineHideEq = localStorage.getItem(OUTLINE_HIDE_EQ_KEY) === '1';

  function renderCombo3AnchorRowsHtml(anchors) {
    if (!anchors || !anchors.length) return '';
    const out = [];
    let i = 0;
    while (i < anchors.length) {
      const a = anchors[i];
      if (a.kind === 'eq') {
        const eqBatch = [];
        while (i < anchors.length && anchors[i].kind === 'eq') {
          eqBatch.push(anchors[i]);
          i++;
        }
        const tagText = eqBatch[0].badge === '宏' ? '宏集' : '公式';
        out.push(
          `<div class="xop-eq-row xop-eq-item">` +
            `<span class="xop-eq-tag">${esc(tagText)}</span>` +
            `<div class="xop-eq-pills">` +
              eqBatch.map((eq) => {
                const k = eq.shortKey || formatShortEqKey(eq.label) || ('L' + eq.line);
                const tip = eq.label ? `${eq.badge || '公式'} ${eq.label}（第 ${eq.line} 行）` : `跳转至第 ${eq.line} 行`;
                return `<button type="button" class="xop-eq-pill" data-line="${eq.line}" title="${esc(tip)}">${esc(k)}</button>`;
              }).join('') +
            `</div>` +
          `</div>`
        );
        continue;
      }

      i++;
      const titleHtml = a.rawTitle
        ? formatOutlineRichText(a.rawTitle)
        : (a.title ? esc(a.title) : (a.label ? `<span class="xop-thm-fallback-lbl">${esc(formatShortAnchorLabel(a.label))}</span>` : ''));
      const isInputRow = Boolean(a.inputTarget);
      const mainTip = isInputRow
        ? `点击直接打开子文件 ${a.inputTarget}（位于第 ${a.line} 行）`
        : ((a.badge || '') + (a.label ? ` (${a.label})` : '') + ` · 第 ${a.line} 行`);
      const mainActionAttr = isInputRow
        ? `data-open-doc="${esc(a.inputTarget)}" data-fallback-line="${a.line}"`
        : `data-line="${a.line}"`;
      const inlineEqHtml = (a.inlineEqs && a.inlineEqs.length)
        ? a.inlineEqs.map((eq) => {
            const k = eq.shortKey || formatShortEqKey(eq.label) || ('L' + eq.line);
            const tip = `内部公式 ${eq.label || k}（第 ${eq.line} 行）`;
            return `<button type="button" class="xop-eq-pill xop-thm-eq-pill xop-eq-item" data-line="${eq.line}" title="${esc(tip)}">${esc(k)}</button>`;
          }).join('')
        : '';
      const proofHtml = a.proofLine
        ? `<button type="button" class="xop-proof-btn" data-line="${a.proofLine}" title="直接跳至证明（第 ${a.proofLine} 行）">· 证</button>`
        : (isInputRow
            ? `<button type="button" class="xop-proof-btn" data-line="${a.line}" title="定位至当前文件 \\input 语句（第 ${a.line} 行）">L${a.line}</button>`
            : '');

      out.push(
        `<div class="xop-thm-row" data-akind="${esc(a.kind || 'thm')}">` +
          `<button type="button" class="xop-thm-main" ${mainActionAttr} title="${esc(mainTip)}">` +
            `<span class="xop-thm-dot" aria-hidden="true"></span>` +
            `<span class="xop-thm-kind">${esc(a.badge)}</span>` +
            (titleHtml ? `<span class="xop-thm-title">${titleHtml}</span>` : '') +
            (isInputRow ? `<span class="xop-input-arrow" aria-hidden="true">→</span>` : '') +
            (a.label && (a.rawTitle || a.title) ? `<code class="xop-wide-label">${esc(a.label)}</code>` : '') +
          `</button>` +
          inlineEqHtml +
          proofHtml +
        `</div>`
      );
    }
    return out.join('');
  }

  function syncOutlineEqToggleUi(eqCount) {
    const panel = document.getElementById('ide-redesign-file-outline') || document.querySelector('.file-outline-panel');
    const box = document.getElementById('xin-outline-pro');
    if (box) {
      if (outlineHideEq) box.setAttribute('data-hide-eq', '1');
      else box.removeAttribute('data-hide-eq');
    }
    const chips = [];
    const mobChip = document.getElementById('xop-head-eq-btn');
    if (mobChip) chips.push(mobChip);
    if (panel) {
      let deskChip = document.getElementById('xop-desk-eq-btn');
      if (!deskChip) {
        deskChip = document.createElement('button');
        deskChip.type = 'button';
        deskChip.id = 'xop-desk-eq-btn';
        deskChip.className = 'xop-eq-switch-chip';
        deskChip.title = '一键显示/隐藏大纲中的公式微键';
        deskChip.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          outlineHideEq = !outlineHideEq;
          localStorage.setItem(OUTLINE_HIDE_EQ_KEY, outlineHideEq ? '1' : '0');
          syncOutlineEqToggleUi(lastOutlineEqCount);
        });
        panel.appendChild(deskChip);
      }
      chips.push(deskChip);
    }
    chips.forEach((c) => {
      if (eqCount > 0) {
        c.style.display = '';
        c.textContent = `公式 · ${eqCount}`;
        c.classList.toggle('is-muted', outlineHideEq);
      } else {
        c.style.display = 'none';
      }
    });
  }

  let lastOutlineEqCount = 0;

  function ensureOutlineProContainer() {
    const panel =
      document.getElementById('ide-redesign-file-outline') ||
      document.querySelector('.file-outline-panel');
    if (!panel) return null;

    let box = document.getElementById('xin-outline-pro');
    if (box && box.parentElement !== panel) {
      box.remove();
      box = null;
    }
    if (!box) {
      panel.setAttribute('data-xin-outline-pro', '1');
      box = document.createElement('div');
      box.id = 'xin-outline-pro';
      if (outlineHideEq) box.setAttribute('data-hide-eq', '1');
      box.innerHTML =
        `<div id="xin-outline-pro-head">` +
          `<div class="xop-head-left">` +
            `<span class="xop-head-title">文件大纲</span>` +
            `<span class="xop-head-file" id="xop-head-file"></span>` +
            `<span class="xop-head-stats" id="xop-head-stats"></span>` +
          `</div>` +
          `<div class="xop-head-actions">` +
            `<button type="button" class="xop-eq-switch-chip" id="xop-head-eq-btn" data-xop-act="toggle-eq" style="display:none" title="一键显示/隐藏大纲中的公式微键"></button>` +
            `<button type="button" class="xop-head-btn split-only" data-xop-act="split">双栏打开</button>` +
            `<button type="button" class="xop-head-btn primary" data-xop-act="editor">进入编辑 →</button>` +
          `</div>` +
        `</div>` +
        `<div id="xin-outline-pro-body"></div>`;
      panel.appendChild(box);

      box.addEventListener('click', (e) => {
        const actBtn = e.target.closest('button[data-xop-act]');
        if (actBtn) {
          e.preventDefault();
          e.stopPropagation();
          const mode = actBtn.getAttribute('data-xop-act');
          if (mode === 'toggle-eq') {
            outlineHideEq = !outlineHideEq;
            localStorage.setItem(OUTLINE_HIDE_EQ_KEY, outlineHideEq ? '1' : '0');
            syncOutlineEqToggleUi(lastOutlineEqCount);
            return;
          }
          if (typeof window.__xinSetMobileTab === 'function') {
            window.__xinSetMobileTab(mode === 'split' ? 'split' : 'editor');
          }
          return;
        }
        const openDocEl = e.target.closest('[data-open-doc]');
        if (openDocEl) {
          e.preventDefault();
          e.stopPropagation();
          const targetRel = openDocEl.getAttribute('data-open-doc') || '';
          const fallbackLn = Number(openDocEl.getAttribute('data-fallback-line')) || 1;
          if (!openProjectSubfileFromOutline(targetRel)) {
            jumpEditorToOutlineLine(fallbackLn);
          }
          return;
        }
        const jumpEl = e.target.closest('[data-line]');
        if (jumpEl) {
          e.preventDefault();
          e.stopPropagation();
          suppressEditorScrollUntil = Date.now() + 420;
          jumpEditorToOutlineLine(Number(jumpEl.getAttribute('data-line')));
        }
      });
    }
    return box;
  }

  function openProjectSubfileFromOutline(rawTarget) {
    const clean = String(rawTarget || '').trim().replace(/^\.\//, '');
    if (!clean) return false;
    const activeDoc = getActiveDocInfo();
    const ctx = activeDoc.tree || getProjectTreeContext(true);
    const resolved = normalizeRelPath(activeDoc.dir || '', clean) || clean;
    const baseName = resolved.split('/').pop();
    const hit =
      (ctx.docs || []).find((d) => d.path === resolved || d.path === clean) ||
      (ctx.docs || []).find((d) => d.name === baseName) ||
      null;
    if (!hit) return false;

    suppressEditorScrollUntil = Date.now() + 520;
    if (typeof window.__xinResetTouchHeaders === 'function') window.__xinResetTouchHeaders(false);

    let opened = false;
    if (typeof ctx.openDocFn === 'function') {
      try {
        ctx.openDocFn({ _id: hit.id, id: hit.id, name: hit.name });
        opened = true;
      } catch (_) {}
    }
    if (!opened) {
      const freshCtx = getProjectTreeContext(true);
      if (typeof freshCtx.openDocFn === 'function') {
        try {
          freshCtx.openDocFn({ _id: hit.id, id: hit.id, name: hit.name });
          opened = true;
        } catch (_) {}
      }
    }
    if (!opened) {
      const li = document.querySelector(`ul.file-tree-list .entity[data-file-id="${CSS.escape(String(hit.id))}"] button.item-name`);
      if (li) {
        li.click();
        opened = true;
      }
    }
    if (
      opened &&
      document.documentElement.getAttribute('data-xin-mobile') === '1' &&
      document.documentElement.getAttribute('data-xin-mtab') === 'files' &&
      typeof window.__xinSetMobileTab === 'function'
    ) {
      outlinePendingFile = '';
      outlinePendingUntil = 0;
      window.__xinSetMobileTab('editor');
    }
    return opened;
  }

  function isOutlineProVisible() {
    const root = document.documentElement;
    if (root.getAttribute('data-xin-mobile') === '1') {
      return root.getAttribute('data-xin-mtab') === 'files';
    }
    const box = document.getElementById('xin-outline-pro');
    const panel = box && box.parentElement;
    return Boolean(panel && panel.offsetParent !== null && panel.offsetHeight > 42);
  }

  function syncActiveOutlineCursorHighlight(sections, mode = 'cursor') {
    if (!isOutlineProVisible()) return;
    const bodyEl = document.getElementById('xin-outline-pro-body');
    const view = getMainCmView();
    if (!bodyEl || !view || !view.state || !sections || !sections.length) return;

    let refLine = 1;
    if (mode === 'scroll' && view.scrollDOM) {
      try {
        const sc = view.scrollDOM;
        const maxSc = Math.max(1, sc.scrollHeight - sc.clientHeight);
        const ratio = Math.min(1, Math.max(0, sc.scrollTop / maxSc));
        // Smoothly glide reading probe from upper 20% down to lower 68% near end-of-file so short final sections highlight cleanly!
        const frac = ratio > 0.65 ? (0.20 + ((ratio - 0.65) / 0.35) * 0.48) : 0.20;
        const probeY = sc.scrollTop + Math.round(Math.max(44, sc.clientHeight * frac));
        const blk = view.lineBlockAtHeight(probeY);
        if (blk && typeof blk.from === 'number') {
          refLine = view.state.doc.lineAt(Math.min(blk.from, view.state.doc.length)).number;
        } else {
          refLine = view.state.doc.lineAt(view.state.selection.main.head).number;
        }
      } catch (_) {
        refLine = view.state.doc.lineAt(view.state.selection.main.head).number;
      }
    } else {
      refLine = view.state.doc.lineAt(view.state.selection.main.head).number;
    }

    let activeIdx = -1;
    for (let i = 0; i < sections.length; i++) {
      if (sections[i].line <= refLine) activeIdx = i;
      else break;
    }
    if (activeIdx < 0 && sections.length) activeIdx = 0;
    if (activeIdx === lastOutlineCursorSecIdx) return;
    lastOutlineCursorSecIdx = activeIdx;

    let activeRowEl = null;
    bodyEl.querySelectorAll('.xop-sec-row').forEach((row, idx) => {
      const isCur = idx === activeIdx;
      row.classList.toggle('is-current', isCur);
      if (isCur) activeRowEl = row;
    });

    // Keep the newly active bookmark section gently visible inside #xin-outline-pro-body
    if (activeRowEl && bodyEl.clientHeight > 60) {
      const bRect = bodyEl.getBoundingClientRect();
      const rRect = activeRowEl.getBoundingClientRect();
      if (rRect.top < bRect.top + 8) {
        bodyEl.scrollTop = Math.max(0, bodyEl.scrollTop - (bRect.top + 14 - rRect.top));
      } else if (rRect.bottom > bRect.bottom - 8) {
        bodyEl.scrollTop = bodyEl.scrollTop + (rRect.bottom - bRect.bottom + 14);
      }
    }
  }

  let cachedParsedSections = [];
  let lastOutlineTrackMode = 'cursor';
  let lastSeenCursorHead = -1;

  function refreshAcademicOutlinePro(force) {
    const box = ensureOutlineProContainer();
    if (!box) return;

    const root = document.documentElement;
    const isMobileFiles =
      root.getAttribute('data-xin-mobile') === '1' &&
      root.getAttribute('data-xin-mtab') === 'files';

    // On desktop, skip work if the outline panel is collapsed
    if (!isMobileFiles) {
      const panel = box.parentElement;
      if (!panel || panel.offsetHeight <= 42) return;
    }

    const activeDoc = getActiveDocInfo();
    const activeName = (activeDoc.tabName || '').trim();
    const displayPath = (activeDoc.path || activeName || '').trim();

    // Also inspect currently selected file row in ul.file-tree-list
    const selLi = document.querySelector('ul.file-tree-list li.selected, ul.file-tree-list li[aria-selected="true"]');
    const selName = selLi
      ? (selLi.getAttribute('aria-label') || (selLi.querySelector('.entity-name')?.textContent) || '').trim()
      : '';

    if (
      outlinePendingFile &&
      Date.now() < outlinePendingUntil &&
      activeName &&
      activeName !== outlinePendingFile &&
      !displayPath.endsWith('/' + outlinePendingFile)
    ) {
      const fileEl = document.getElementById('xop-head-file');
      const statsEl = document.getElementById('xop-head-stats');
      const bodyEl = document.getElementById('xin-outline-pro-body');
      if (fileEl) fileEl.textContent = outlinePendingFile;
      if (statsEl) statsEl.textContent = '同步中…';
      if (bodyEl && lastOutlineRenderSig !== 'pending:' + outlinePendingFile) {
        lastOutlineRenderSig = 'pending:' + outlinePendingFile;
        bodyEl.innerHTML = `<div class="xop-empty-state">正在载入 <code>${esc(outlinePendingFile)}</code> 的章节与定理结构…</div>`;
      }
      return;
    }
    if (outlinePendingFile && (activeName === outlinePendingFile || displayPath.endsWith('/' + outlinePendingFile))) {
      outlinePendingFile = '';
      outlinePendingUntil = 0;
    }

    const view = getMainCmView();
    const effectiveFile = displayPath || selName || activeName;

    if (!view || !view.state || !isOutlineCapableTextFile(effectiveFile || 'main.tex')) {
      const sig = `non-text:${effectiveFile}`;
      if (!force && sig === lastOutlineRenderSig) return;
      lastOutlineRenderSig = sig;
      const fileEl = document.getElementById('xop-head-file');
      const statsEl = document.getElementById('xop-head-stats');
      const bodyEl = document.getElementById('xin-outline-pro-body');
      if (fileEl) fileEl.textContent = effectiveFile || '未选择文档';
      if (statsEl) statsEl.textContent = '';
      if (bodyEl) {
        bodyEl.innerHTML = `<div class="xop-empty-state">当前选中项为非文本资源文件，点击右上角或再次点击文件名即可打开预览。</div>`;
      }
      lastOutlineEqCount = 0;
      syncOutlineEqToggleUi(0);
      return;
    }

    const docObj = view.state.doc;
    const docLines = docObj.lines;
    const mjReady = Boolean(window.MathJax && typeof window.MathJax.tex2svg === 'function');
    const sig = `${effectiveFile}|${docObj.length}|${docLines}|${mjReady ? 1 : 0}`;

    if (!force && docObj === window.__xinLastOutlineDocRef && sig === lastOutlineRenderSig) {
      syncActiveOutlineCursorHighlight(cachedParsedSections, lastOutlineTrackMode);
      return;
    }
    window.__xinLastOutlineDocRef = docObj;
    lastOutlineRenderSig = sig;
    lastOutlineCursorSecIdx = -1;
    lastOutlineTrackMode = 'cursor';
    lastSeenCursorHead = view.state.selection.main.head;

    const rawText = view.state.doc.toString();
    const { sections, rootAnchors, totalEqCount = 0 } = parseAcademicOutlineTree(rawText, effectiveFile);
    cachedParsedSections = sections;
    lastOutlineEqCount = totalEqCount;
    syncOutlineEqToggleUi(totalEqCount);

    const totalAnchors =
      rootAnchors.length +
      sections.reduce(
        (acc, s) =>
          acc +
          (s.anchors
            ? s.anchors.reduce((n, a) => n + 1 + (a.inlineEqs ? a.inlineEqs.length : 0), 0)
            : 0),
        0
      );

    const fileEl = document.getElementById('xop-head-file');
    const statsEl = document.getElementById('xop-head-stats');
    const bodyEl = document.getElementById('xin-outline-pro-body');
    if (fileEl) fileEl.textContent = effectiveFile || '当前文档';
    if (statsEl) {
      const isBib = /\.bib$/i.test(effectiveFile);
      const parts = [];
      if (sections.length) parts.push(`${sections.length} ${isBib ? '条文献' : '节'}`);
      if (totalAnchors) parts.push(`${totalAnchors} 锚点`);
      parts.push(`${docLines} 行`);
      statsEl.textContent = parts.join(' · ');
    }

    if (!bodyEl) return;

    if (!sections.length && !rootAnchors.length) {
      bodyEl.innerHTML =
        `<div class="xop-empty-state">` +
          `<div>该文档暂无章节标题或定理/公式标签（共 ${docLines} 行）。</div>` +
          `<button type="button" class="xop-inline-open-btn" data-line="1">打开文件顶部（第 1 行） →</button>` +
        `</div>`;
      return;
    }

    const htmlParts = [];
    if (rootAnchors.length) {
      htmlParts.push(
        `<div class="xop-root-anchors">` +
          renderCombo3AnchorRowsHtml(rootAnchors) +
        `</div>`
      );
    }

    for (const sec of sections) {
      const lvl = Math.min(4, Math.max(1, sec.level || 1));
      const titleHtml = sec.rawTitle ? formatOutlineRichText(sec.rawTitle) : esc(sec.title);
      const secTip = (sec.secNum ? `${sec.secNum} ` : '') + sec.title + (sec.label ? ` (${sec.label})` : '') + ` · 第 ${sec.line} 行`;
      htmlParts.push(
        `<div class="xop-sec-node xop-lvl-${lvl}">` +
          `<button type="button" class="xop-sec-row" data-line="${sec.line}" title="${esc(secTip)}">` +
            (sec.badgePrefix
              ? `<span class="xop-bib-type">${esc(sec.badgePrefix)}</span>`
              : (sec.secNum ? `<span class="xop-sec-num">${esc(sec.secNum)}</span>` : '')) +
            `<span class="xop-sec-title">${titleHtml}</span>` +
            `<span class="xop-sec-meta">` +
              (sec.label && sec.badgePrefix ? `<code class="xop-wide-label">${esc(sec.label)}</code>` : '') +
              `<span class="xop-sec-line">L${sec.line}</span>` +
            `</span>` +
          `</button>` +
          (sec.anchors && sec.anchors.length
            ? `<div class="xop-anchor-stack">${renderCombo3AnchorRowsHtml(sec.anchors)}</div>`
            : '') +
        `</div>`
      );
    }

    bodyEl.innerHTML = htmlParts.join('');
    syncActiveOutlineCursorHighlight(sections);
  }


  // --- Right PDF Instant Page-Retention, Smart Retina DPR & Lookahead Pre-Render Engine ---
  function installPdfInstantRetentionEngine() {
    if (window.__xinPdfRetentionInstalled) return;
    window.__xinPdfRetentionInstalled = true;

    const stats = (window.__xinPdfRetentionStats = {
      patchedLib: false,
      patchedViewer: false,
      retainedEvictionsPrevented: 0,
      forcedLRUReleases: 0,
      recompileCleanups: 0,
      lookaheadHits: 0,
      fullPdfAutoFetched: 0,
      residentPagesCount: 0,
      dprCapApplied: 0
    });

    const residentPages = new Set();
    let activeViewer = null;
    let origPageDestroy = null;

    function getResidentCap() {
      if (document.documentElement.getAttribute('data-xin-datasaver') === 'true') return 18;
      const coarse =
        window.innerWidth <= 900 ||
        (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
      return coarse ? 48 : 96;
    }

    function getVisibleIdSet(viewer) {
      const ids = new Set();
      try {
        const vis = viewer && typeof viewer._getVisiblePages === 'function' ? viewer._getVisiblePages() : null;
        if (vis && vis.ids) {
          vis.ids.forEach((id) => ids.add(id));
        }
      } catch (_) {}
      return ids;
    }

    function forceDestroyPage(pg) {
      if (!pg || !origPageDestroy) return;
      pg.__xinForceDestroy = true;
      try {
        origPageDestroy.call(pg);
      } catch (_) {
      } finally {
        pg.__xinForceDestroy = false;
      }
    }

    function evictExcessResidentPages(viewer) {
      const cap = getResidentCap();
      if (residentPages.size <= cap) {
        stats.residentPagesCount = residentPages.size;
        return;
      }
      const visIds = getVisibleIdSet(viewer || activeViewer);
      for (const pg of residentPages) {
        if (residentPages.size <= cap) break;
        if (!pg) {
          residentPages.delete(pg);
          continue;
        }
        // Always pin Page 1 (top of manuscript) + protect currently visible pages & +/-1 immediate neighbors
        if (pg.id === 1 || visIds.has(pg.id) || visIds.has(pg.id - 1) || visIds.has(pg.id + 1)) {
          continue;
        }
        residentPages.delete(pg);
        forceDestroyPage(pg);
        stats.forcedLRUReleases++;
      }
      stats.residentPagesCount = residentPages.size;
    }

    function touchResidentPage(pg) {
      if (!pg) return;
      if (residentPages.has(pg)) residentPages.delete(pg);
      residentPages.add(pg);
      stats.residentPagesCount = residentPages.size;
    }

    function upgradeRenderingQueue(rq) {
      if (!rq || typeof rq !== 'object') return;
      const rqProto = Object.getPrototypeOf(rq);
      if (!rqProto || rqProto.__xinLookaheadPatched || typeof rqProto.getHighestPriority !== 'function') return;
      const origGetHP = rqProto.getHighestPriority;
      rqProto.__xinLookaheadPatched = true;
      rqProto.getHighestPriority = function (visible, views, scrolledDown, preRenderExtra, ignoreDetailCancel) {
        const hit = origGetHP.call(this, visible, views, scrolledDown, preRenderExtra, ignoreDetailCancel);
        if (hit) return hit;
        if (document.documentElement.getAttribute('data-xin-datasaver') === 'true') return null;
        if (!visible || !visible.first || !visible.last || !views || !views.length) return null;
        const firstIdx = visible.first.id - 1;
        const lastIdx = visible.last.id - 1;
        const candidates = scrolledDown
          ? [lastIdx + 2, firstIdx - 1, lastIdx + 3, firstIdx - 2, lastIdx + 4, firstIdx - 3]
          : [firstIdx - 2, lastIdx + 1, firstIdx - 3, lastIdx + 2, firstIdx - 4, lastIdx + 3];
        for (let i = 0; i < candidates.length; i++) {
          const idx = candidates[i];
          if (idx >= 0 && idx < views.length) {
            const cand = views[idx];
            if (cand && !this.isViewFinished(cand)) {
              stats.lookaheadHits++;
              return cand;
            }
          }
        }
        return null;
      };
    }

    function upgradeViewerInstance(viewer) {
      if (!viewer || typeof viewer !== 'object') return;
      activeViewer = viewer;
      viewer.enableDetailCanvas = false;
      if (!viewer.maxCanvasPixels || viewer.maxCanvasPixels < 25165824) {
        viewer.maxCanvasPixels = 25165824;
      }
      if (Array.isArray(viewer._pages)) {
        for (let i = 0; i < viewer._pages.length; i++) {
          const p = viewer._pages[i];
          if (!p) continue;
          p.enableDetailCanvas = false;
          if (!p.maxCanvasPixels || p.maxCanvasPixels < 25165824) {
            p.maxCanvasPixels = 25165824;
          }
          if (p.detailView) {
            try { p.detailView.reset(); } catch (_) {}
            p.detailView = null;
          }
          if (p.canvas) touchResidentPage(p);
        }
      }
      if (viewer.renderingQueue) upgradeRenderingQueue(viewer.renderingQueue);
    }

    function scheduleFullPdfPreload(viewer, pdfDoc) {
      if (!pdfDoc || typeof pdfDoc.getData !== 'function' || pdfDoc.__xinPreloadScheduled) return;
      if (document.documentElement.getAttribute('data-xin-datasaver') === 'true') return;
      pdfDoc.__xinPreloadScheduled = true;
      const trigger = () => {
        if (!viewer || viewer.pdfDocument !== pdfDoc) return;
        if (document.documentElement.getAttribute('data-xin-datasaver') === 'true') return;
        const startFetch = () => {
          if (viewer.pdfDocument !== pdfDoc) return;
          pdfDoc.getData().then(() => {
            stats.fullPdfAutoFetched++;
          }).catch(() => {});
        };
        if (typeof pdfDoc.getDownloadInfo === 'function') {
          pdfDoc.getDownloadInfo().then((info) => {
            if (!info || !info.length || info.length <= 45 * 1024 * 1024) {
              startFetch();
            }
          }).catch(startFetch);
        } else {
          startFetch();
        }
      };
      const readyPromise = viewer.onePageRendered || viewer.firstPagePromise;
      if (readyPromise && typeof readyPromise.then === 'function') {
        readyPromise.then(() => setTimeout(trigger, 220)).catch(() => setTimeout(trigger, 600));
      } else {
        setTimeout(trigger, 500);
      }
    }

    function tryPatchPdfJs() {
      try {
        const lib = window.pdfjsLib;
        if (lib && lib.OutputScale && !stats.patchedLib) {
          Object.defineProperty(lib.OutputScale, 'pixelRatio', {
            configurable: true,
            get() {
              const dpr = window.devicePixelRatio || 1;
              const coarse =
                window.innerWidth <= 900 ||
                (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
              if (coarse && dpr > 2.25) {
                stats.dprCapApplied = 2.25;
                return 2.25;
              }
              stats.dprCapApplied = dpr;
              return dpr;
            }
          });
          stats.patchedLib = true;
        }
      } catch (_) {}

      try {
        const pv = window.pdfjsViewer;
        const ViewerCtor = pv && pv.PDFViewer;
        const PageCtor = pv && pv.PDFPageView;
        if (ViewerCtor && PageCtor && !stats.patchedViewer) {
          const ViewerProto = ViewerCtor.prototype;
          const PageProto = PageCtor.prototype;
          if (!ViewerProto || !PageProto) return;
          stats.patchedViewer = true;

          if (typeof PageProto.updateVisibleArea === 'function') {
            PageProto.updateVisibleArea = function () {
              if (this.detailView) {
                try { this.detailView.reset(); } catch (_) {}
                this.detailView = null;
              }
            };
          }

          if (typeof PageProto.draw === 'function') {
            const origDraw = PageProto.draw;
            PageProto.draw = function () {
              this.enableDetailCanvas = false;
              if (!this.maxCanvasPixels || this.maxCanvasPixels < 25165824) {
                this.maxCanvasPixels = 25165824;
              }
              const res = origDraw.apply(this, arguments);
              touchResidentPage(this);
              evictExcessResidentPages(activeViewer);
              if (res && typeof res.then === 'function') {
                res.then(() => {
                  if (this.canvas) {
                    touchResidentPage(this);
                    evictExcessResidentPages(activeViewer);
                  }
                }).catch(() => {});
              }
              return res;
            };
          }

          if (typeof PageProto.destroy === 'function') {
            origPageDestroy = PageProto.destroy;
            PageProto.destroy = function () {
              if (this.__xinForceDestroy) {
                residentPages.delete(this);
                stats.residentPagesCount = residentPages.size;
                return origPageDestroy.apply(this, arguments);
              }
              if (this.canvas) {
                stats.retainedEvictionsPrevented++;
                touchResidentPage(this);
                evictExcessResidentPages(activeViewer);
                return;
              }
              residentPages.delete(this);
              stats.residentPagesCount = residentPages.size;
              return origPageDestroy.apply(this, arguments);
            };
          }

          if (typeof ViewerProto.setDocument === 'function') {
            const origSetDoc = ViewerProto.setDocument;
            ViewerProto.setDocument = function (pdfDoc) {
              if (this.pdfDocument && this.pdfDocument !== pdfDoc) {
                if (Array.isArray(this._pages)) {
                  for (let i = 0; i < this._pages.length; i++) {
                    const oldPg = this._pages[i];
                    if (oldPg && oldPg.canvas) forceDestroyPage(oldPg);
                  }
                }
                for (const oldPg of Array.from(residentPages)) {
                  forceDestroyPage(oldPg);
                }
                residentPages.clear();
                stats.residentPagesCount = 0;
                stats.recompileCleanups++;
              }
              upgradeViewerInstance(this);
              const ret = origSetDoc.apply(this, arguments);
              upgradeViewerInstance(this);
              if (pdfDoc) scheduleFullPdfPreload(this, pdfDoc);
              return ret;
            };
          }

          if (typeof ViewerProto.update === 'function') {
            const origUpdate = ViewerProto.update;
            ViewerProto.update = function () {
              if (activeViewer !== this || this.enableDetailCanvas !== false) {
                upgradeViewerInstance(this);
              }
              try {
                const vis = this._getVisiblePages();
                if (vis && Array.isArray(vis.views)) {
                  for (let i = 0; i < vis.views.length; i++) {
                    const vw = vis.views[i] && vis.views[i].view;
                    if (vw && vw.canvas) touchResidentPage(vw);
                  }
                }
              } catch (_) {}
              return origUpdate.apply(this, arguments);
            };
          }
        }
      } catch (_) {}
    }

    ['pdfjsLib', 'pdfjsViewer'].forEach((prop) => {
      try {
        if (window[prop]) return;
        let val = window[prop];
        Object.defineProperty(window, prop, {
          configurable: true,
          enumerable: true,
          get() {
            return val;
          },
          set(v) {
            val = v;
            if (typeof queueMicrotask === 'function') queueMicrotask(tryPatchPdfJs);
            else Promise.resolve().then(tryPatchPdfJs);
          }
        });
      } catch (_) {}
    });

    tryPatchPdfJs();
    let tries = 0;
    const pollId = setInterval(() => {
      tryPatchPdfJs();
      if ((stats.patchedLib && stats.patchedViewer) || ++tries > 40) {
        clearInterval(pollId);
      }
    }, 300);
  }

  // --- Visual Editor Bidirectional Resident Viewport & Idle Full-File Syntax Pre-Parser ---
  let __xinEnsureCmWideVp = null;
  function installVisualEditorViewportEngine() {
    if (window.__xinVeWideVpInstalled) return;
    window.__xinVeWideVpInstalled = true;

    const stats = (window.__xinVeViewportStats = {
      patchedProto: false,
      warmExpansions: 0,
      syntaxPreparsedDocs: 0,
      lastViewportFrom: 0,
      lastViewportTo: 0,
      lastDocLen: 0
    });

    function getVpParams(mode, docLen) {
      const isMobile = window.innerWidth <= 900;
      if (mode === 1) {
        return isMobile
          ? { sideMargin: 1600, minKeep: 600, maxKeep: 3200 }
          : { sideMargin: 2400, minKeep: 800, maxKeep: 4800 };
      }
      if (isMobile) {
        // 3+ full phone screens bidirectional resident cushion (~6,000px total):
        // zero scroll-back unmounts across 6+ screens while keeping keyboard open/close resize measure <12ms!
        return { sideMargin: 2600, minKeep: 1050, maxKeep: 5200 };
      }
      if (docLen <= 55000) return { sideMargin: 12000, minKeep: 4200, maxKeep: 24000 };
      return { sideMargin: 5400, minKeep: 1900, maxKeep: 10800 };
    }

    let preparseTimer = 0;
    function scheduleFullSyntaxPreparse(view) {
      if (!view || !view.state || !view.state.doc) return;
      const doc = view.state.doc;
      const docLen = doc.length;
      if (docLen <= 0 || docLen > 200000) return;
      if (view.__xinPreparsedDoc === doc) return;
      if (document.documentElement.getAttribute('data-xin-datasaver') === 'true') return;

      clearTimeout(preparseTimer);
      const step = () => {
        preparseTimer = 0;
        const curView = getMainCmView();
        if (!curView || !curView.state || curView.composing) return;
        const curDoc = curView.state.doc;
        const curLen = curDoc ? curDoc.length : 0;
        if (curLen <= 0 || curLen > 200000 || curView.__xinPreparsedDoc === curDoc) return;

        const vals = Array.isArray(curView.state.values) ? curView.state.values : [];
        let ls = null;
        for (let i = 0; i < vals.length; i++) {
          const v = vals[i];
          if (
            v &&
            v.context &&
            typeof v.context.work === 'function' &&
            typeof v.context.isDone === 'function' &&
            typeof v.context.updateViewport === 'function'
          ) {
            ls = v;
            break;
          }
        }
        if (!ls) return;

        try {
          if (ls.context.isDone(curLen)) {
            curView.__xinPreparsedDoc = curDoc;
            return;
          }
          const prevVp = ls.context.viewport;
          ls.context.updateViewport({ from: 0, to: curLen });
          const finished = ls.context.work(16, curLen);
          ls.context.updateViewport(prevVp);
          if (finished || ls.context.isDone(curLen)) {
            curView.__xinPreparsedDoc = curDoc;
            stats.syntaxPreparsedDocs++;
            if (ls.context.tree && ls.context.tree !== ls.tree && !curView.composing) {
              curView.dispatch({});
            }
          } else {
            if (typeof window.requestIdleCallback === 'function') {
              window.requestIdleCallback(step, { timeout: 400 });
            } else {
              preparseTimer = setTimeout(step, 45);
            }
          }
        } catch (_) {}
      };

      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(step, { timeout: 500 });
      } else {
        preparseTimer = setTimeout(step, 140);
      }
    }

    function ensureCmViewportUpgraded() {
      const view = getMainCmView();
      if (!view || !view.viewState || !view.viewState.viewport) return false;
      const vs = view.viewState;
      const vsProto = Object.getPrototypeOf(vs);
      const ViewportCtor = vs.viewport.constructor;
      if (!vsProto || typeof ViewportCtor !== 'function') return false;

      if (!vsProto.__xinWideVpPatched && typeof vsProto.getViewport === 'function' && typeof vsProto.viewportIsAppropriate === 'function') {
        const origGetVp = vsProto.getViewport;
        const origVpOk = vsProto.viewportIsAppropriate;
        vsProto.__xinWideVpPatched = true;
        stats.patchedProto = true;

        vsProto.getViewport = function (bias, scrollTarget) {
          const docLen = this.state && this.state.doc ? this.state.doc.length : 0;
          if (!this.__xinWideVpMode || docLen <= 0 || docLen > 200000) {
            return origGetVp.apply(this, arguments);
          }
          try {
            const { sideMargin } = getVpParams(this.__xinWideVpMode, docLen);
            const hm = this.heightMap;
            const ho = this.heightOracle;
            const r = this.visibleTop;
            const o = this.visibleBottom;
            let vp = new ViewportCtor(
              hm.lineAt(r - sideMargin, 1, ho, 0, 0).from,
              hm.lineAt(o + sideMargin, 1, ho, 0, 0).to
            );
            if (scrollTarget && scrollTarget.range) {
              const head = scrollTarget.range.head;
              if (head < vp.from || head > vp.to) {
                const eh = Math.min(this.editorHeight, this.pixelViewport.bottom - this.pixelViewport.top);
                const ln = hm.lineAt(head, 0, ho, 0, 0);
                const topRef =
                  scrollTarget.y === 'center'
                    ? (ln.top + ln.bottom) / 2 - eh / 2
                    : scrollTarget.y === 'start' || (scrollTarget.y === 'nearest' && head < vp.from)
                      ? ln.top
                      : ln.bottom - eh;
                vp = new ViewportCtor(
                  hm.lineAt(topRef - sideMargin, 1, ho, 0, 0).from,
                  hm.lineAt(topRef + eh + sideMargin, 1, ho, 0, 0).to
                );
              }
            }
            stats.lastViewportFrom = vp.from;
            stats.lastViewportTo = vp.to;
            stats.lastDocLen = docLen;
            return vp;
          } catch (_) {
            return origGetVp.apply(this, arguments);
          }
        };

        vsProto.viewportIsAppropriate = function (vp, bias) {
          const docLen = this.state && this.state.doc ? this.state.doc.length : 0;
          if (!this.__xinWideVpMode || !vp || docLen <= 0 || docLen > 200000) {
            return origVpOk.apply(this, arguments);
          }
          if (!this.inView) return true;
          try {
            const { sideMargin, minKeep, maxKeep } = getVpParams(this.__xinWideVpMode, docLen);
            const hm = this.heightMap;
            const ho = this.heightOracle;
            const topLine = hm.lineAt(vp.from, 0, ho, 0, 0);
            const botLine = hm.lineAt(vp.to, 0, ho, 0, 0);
            const r = this.visibleTop;
            const o = this.visibleBottom;
            const b = bias || 0;
            const minTop = Math.max(minKeep, Math.min(-b, sideMargin * 0.55));
            const minBot = Math.max(minKeep, Math.min(b, sideMargin * 0.55));
            return (
              (vp.from === 0 || topLine.top <= r - minTop) &&
              (vp.to === docLen || botLine.bottom >= o + minBot) &&
              topLine.top >= r - maxKeep &&
              botLine.bottom <= o + maxKeep
            );
          } catch (_) {
            return origVpOk.apply(this, arguments);
          }
        };
      }

      if (!vs.__xinWideVpMode) {
        vs.__xinWideVpMode = 1;
        vs.__xinBoundTab = getActiveTabName();
        try { view.requestMeasure(); } catch (_) {}
        setTimeout(() => {
          const curView = getMainCmView();
          if (!curView || !curView.viewState) return;
          curView.viewState.__xinWideVpMode = 2;
          stats.warmExpansions++;
          scheduleFullSyntaxPreparse(curView);
          try { curView.requestMeasure(); } catch (_) {}
        }, 200);
      } else {
        const curTab = getActiveTabName();
        if (curTab && curTab !== vs.__xinBoundTab) {
          vs.__xinBoundTab = curTab;
          vs.__xinWideVpMode = 2;
          scheduleFullSyntaxPreparse(view);
          try { view.requestMeasure(); } catch (_) {}
        }
      }
      return true;
    }

    __xinEnsureCmWideVp = ensureCmViewportUpgraded;
    ensureCmViewportUpgraded();
    let tries = 0;
    const poll = setInterval(() => {
      const ok = ensureCmViewportUpgraded();
      if (ok || ++tries > 35) clearInterval(poll);
    }, 300);
  }


  function checkEditorTabAutoCenter() {
    const tabName = getActiveTabName();
    if (!tabName || tabName === lastSeenTabName) return;
    lastSeenTabName = tabName;
    centerActiveEditorTab(true);
    syncEditorSyncTexVisibility(tabName);
  }

  function boot() {
    installPdfInstantRetentionEngine();
    installVisualEditorViewportEngine();
    installTouchAppScrollChoreography();
    installEditorTabsEnhancer();

    const syncHistoryAttr = () => {
      const hasHist = !!document.querySelector('.history-react');
      if (document.documentElement.hasAttribute('data-xin-history') !== hasHist) {
        if (hasHist) document.documentElement.setAttribute('data-xin-history', '1');
        else document.documentElement.removeAttribute('data-xin-history');
      }
    };

    const runHousekeeping = () => {
      syncHistoryAttr();
      hideSoloRedundantTopbarButtons();
      ensureEditorSyncTexButton();
      ensurePdfToolbarControls();
      checkEditorTabAutoCenter();
      normalizeReviewTimestamps();
      enhanceFileTreeEntities();
      enhanceSearchModifierTooltips();
      enhanceMobileDualModeKeyboard();
      if (typeof __xinEnsureCmWideVp === 'function') __xinEnsureCmWideVp();
      refreshAcademicOutlinePro(false);
    };

    runHousekeeping();

    let tabCheckTimer = 0;
    let lastEditorTypingTs = 0;
    const scheduleTabCheck = (e) => {
      const t = e && e.target;
      if (t && t.closest) {
        if (t.closest('.cm-content, .cm-gutters, .pdfViewer, [data-assistant-panel] .overflow-auto')) {
          return;
        }
        if (t.closest('.file-tree')) {
          invalidateProjectTreeCache();
        }
      }
      clearTimeout(tabCheckTimer);
      tabCheckTimer = setTimeout(runHousekeeping, 70);
    };
    document.addEventListener('click', scheduleTabCheck, true);
    if (window.__xinDomBus && typeof window.__xinDomBus.onOutsideEditor === 'function') {
      window.__xinDomBus.onOutsideEditor(() => {
        clearTimeout(tabCheckTimer);
        tabCheckTimer = setTimeout(runHousekeeping, 90);
      });
    }

    document.addEventListener(
      'input',
      (e) => {
        if (e.target && e.target.closest && e.target.closest('.cm-editor')) {
          lastEditorTypingTs = performance.now();
        }
      },
      true
    );

    let outlineTrackRaf = 0;
    const scheduleOutlineHighlightSync = (mode) => {
      if (!cachedParsedSections || !cachedParsedSections.length || !isOutlineProVisible()) return;
      lastOutlineTrackMode = mode;
      if (outlineTrackRaf) return;
      outlineTrackRaf = requestAnimationFrame(() => {
        outlineTrackRaf = 0;
        if (cachedParsedSections && cachedParsedSections.length) {
          syncActiveOutlineCursorHighlight(cachedParsedSections, lastOutlineTrackMode);
        }
      });
    };
    document.addEventListener('selectionchange', () => {
      if (!cachedParsedSections || !cachedParsedSections.length || !isOutlineProVisible()) return;
      const view = getMainCmView();
      const head = view && view.state ? view.state.selection.main.head : -1;
      if (head >= 0 && head !== lastSeenCursorHead) {
        lastSeenCursorHead = head;
        scheduleOutlineHighlightSync('cursor');
      }
    });
    document.addEventListener(
      'scroll',
      (e) => {
        if (!cachedParsedSections || !cachedParsedSections.length || !isOutlineProVisible()) return;
        const t = e.target;
        if (t && t.classList && t.classList.contains('cm-scroller')) {
          scheduleOutlineHighlightSync('scroll');
        }
      },
      { capture: true, passive: true }
    );

    setInterval(() => {
      if (document.hidden || performance.now() - lastEditorTypingTs < 3500) return;
      runHousekeeping();
    }, 15000);
  }

  if (document.body) boot();
  else document.addEventListener('DOMContentLoaded', boot, { once: true });
})();

/* ==========================================================================
   Module 2: Academic LaTeX Template Hub (/project Dropdown & Modal + Editor Save)
   ========================================================================== */
(function () {
  'use strict';

  if (window.__xinTemplateHubMounted) return;
  const path = location.pathname;
  const isDashboard = /^\/project\/?$/i.test(path);
  const editorMatch = path.match(/^\/project\/([a-f0-9]{24})/i);
  if (!isDashboard && !editorMatch) return;
  window.__xinTemplateHubMounted = true;

  const FALLBACK_TEMPLATES = [
    {
      id: 'arxiv-preprint',
      name: 'arXiv 现代单栏预印本',
      enName: 'arXiv Modern Preprint (primearxiv)',
      icon: '',
      category: '论文与预印本',
      compiler: 'pdflatex',
      featuredInMenu: true,
      tags: ['arXiv', '单栏宽版', '自带 arxiv.sty', '可视化轻卡片'],
      description: '经典的 primearxiv 单栏预印本排版，含上下双横线标题头、作者单位块、页眉 Running Title、三线表与完整定理证明环境。',
      fileList: ['arxiv.sty', 'main.tex', 'sections/01-introduction.tex', 'sections/02-main-results.tex', 'references.bib']
    },
    {
      id: 'amsart-math',
      name: 'AMS 经典数学期刊手稿',
      enName: 'AMS Mathematical Manuscript (amsart)',
      icon: '',
      category: '数学与理论',
      compiler: 'pdflatex',
      featuredInMenu: true,
      tags: ['amsart', 'MSC 2020', '纯数/应用数学', '预置算子宏'],
      description: '标准美国数学会 amsart 文档类，内置 MSC2020 学科分类号、节内公式编号 (reqno) 及常用泛函/概率算子宏包。',
      fileList: ['main.tex', 'references.bib']
    },
    {
      id: 'ml-neurips',
      name: 'AI / 机器学习顶会与预印本',
      enName: 'ML Conference & Preprint (NeurIPS / ICLR Style)',
      icon: '',
      category: '人工智能与顶会',
      compiler: 'pdflatex',
      featuredInMenu: true,
      tags: ['NeurIPS/ICLR 风', '匿名审稿一键切换', '算法伪代码', '消融实验表'],
      description: '内置 mlpreprint.sty（支持 [preprint] 署名预印本与 [submission] 双盲带行号审稿一键切换），含算法框与标准消融表格。',
      fileList: ['mlpreprint.sty', 'main.tex', 'references.bib']
    },
    {
      id: 'ieee-tran',
      name: 'IEEE 双栏期刊与会议论文',
      enName: 'IEEE Transactions & Conference (IEEEtran)',
      icon: '',
      category: '工程与双栏期刊',
      compiler: 'pdflatex',
      featuredInMenu: true,
      tags: ['IEEEtran 官方类', '经典双栏', '矢量框图示例', '期刊/会议切换'],
      description: '基于官方 IEEEtran 文档类的双栏工程与计算机期刊/会议模板，内置 TikZ 系统框图、算法伪代码与 IEEE 参考文献样式。',
      fileList: ['main.tex', 'references.bib']
    },
    {
      id: 'cn-academic',
      name: '中文学术论文 / 中英双语手稿',
      enName: 'Chinese & Bilingual Academic Paper (XeLaTeX)',
      icon: '',
      category: '中文与双语手稿',
      compiler: 'xelatex',
      featuredInMenu: true,
      tags: ['XeLaTeX 自动配置', '中英双语摘要', '分章节目录', '可视化彩色轻卡片'],
      description: '基于 ctexart (UTF-8 + XeLaTeX) 的中文/双语学术论文模板，包含中英文标题摘要与完整定理环境，完美兼容可视化彩色轻卡片。',
      fileList: ['main.tex', 'sections/01-intro.tex', 'sections/02-theory.tex', 'references.bib']
    },
    {
      id: 'research-notes',
      name: '科研推导读书笔记 / 彩色定理讲义',
      enName: 'Research Derivation Notes & Handout (tcolorbox)',
      icon: '',
      category: '笔记与讲义',
      compiler: 'xelatex',
      featuredInMenu: true,
      tags: ['tcolorbox 彩色框', '文献精读/推导本', '跨页不断裂', 'XeLaTeX'],
      description: '专为日常公式推导、文献精读与课程讲义打造，编译出的 PDF 自带护眼松石绿定理框、靛蓝定义框与琥珀要点提示框（支持自动跨页）。',
      fileList: ['main.tex']
    },
    {
      id: 'beamer-slides',
      name: 'Beamer 16:9 现代学术组会幻灯片',
      enName: 'Modern 16:9 Academic Beamer Presentation',
      icon: '',
      category: '组会汇报与海报',
      compiler: 'xelatex',
      featuredInMenu: true,
      tags: ['16:9 宽屏', '松石绿护眼配色', '中英通用 XeLaTeX', '双栏图文页'],
      description: '摒弃传统老旧蓝紫渐变的 16:9 极简现代学术幻灯片模板（松石绿 + 暖白纸墨配色），内置页码进度底栏、双栏图文对照页与定理高亮框。',
      fileList: ['main.tex']
    },
    {
      id: 'science-nature',
      name: '自然科学 / 生信与分子模拟手稿',
      enName: 'Natural Sciences, Bioinformatics & MD Manuscript',
      icon: '',
      category: '论文与预印本',
      compiler: 'pdflatex',
      featuredInMenu: true,
      tags: ['Nature/Bioinfo 风', '多单位上标 authblk', '审稿行号', '含补充材料 S1'],
      description: '适用于生物信息学、分子动力学模拟（GROMACS）与计算物理手稿，支持多机构上标署名、审稿行号、Methods 专节及 S1 补充材料独立编号。',
      fileList: ['main.tex', 'references.bib']
    }
  ];

  let templates = [...FALLBACK_TEMPLATES];
  let selectedId = 'arxiv-preprint';
  let activeCategory = '全部';
  let tplModalMask = null;

  function escHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getCsrf() {
    return document.querySelector('meta[name="ol-csrfToken"]')?.getAttribute('content') || '';
  }

  function toast(msg, ms = 2800) {
    let el = document.getElementById('xin-bp-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'xin-bp-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el.__timer);
    el.__timer = setTimeout(() => el.classList.remove('show'), ms);
  }

  async function refreshTemplates() {
    try {
      const r = await fetch('/workbench/templates', {
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (!r.ok) return;
      const data = await r.json();
      if (data && data.ok && Array.isArray(data.templates) && data.templates.length) {
        templates = data.templates;
      }
    } catch (_) {}
  }

  // --- Dashboard: Inject Directly into "创建新项目 -> 模板" Dropdown & Navbar ---
  function injectIntoNewProjectDropdown() {
    const menus = document.querySelectorAll('.dropdown-menu.show, ul.dropdown-menu');
    for (const menu of menus) {
      if (menu.offsetParent === null) continue;
      if (menu.querySelector('[data-xin-tpl-injected]')) continue;

      // Locate "样例项目" / "Example Project" item inside the open New Project menu
      const candidates = menu.querySelectorAll('a, button, [role="menuitem"]');
      let exampleBtn = null;
      for (const c of candidates) {
        const txt = (c.textContent || '').trim();
        if (txt === '样例项目' || txt === 'Example Project') {
          exampleBtn = c;
          break;
        }
      }
      if (!exampleBtn) continue;

      const itemClass = exampleBtn.className || 'dropdown-item';
      const anchorLi = exampleBtn.closest('li') || exampleBtn;
      const parentList = anchorLi.parentElement;
      if (!parentList) continue;

      const frag = document.createDocumentFragment();
      const featured = templates.filter((t) => t.featuredInMenu !== false);
      for (const tpl of featured) {
        const li = document.createElement('li');
        li.setAttribute('role', 'none');
        li.setAttribute('data-xin-tpl-injected', '1');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `${itemClass} xin-dd-tpl-item`;
        btn.innerHTML =
          `<span>${escHtml(tpl.name)}</span>` +
          `<span class="xin-dd-tpl-badge">${tpl.compiler === 'xelatex' ? 'XeLaTeX' : 'pdfLaTeX'}</span>`;
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          document.body.click();
          openTemplateModal(tpl.id);
        });
        li.appendChild(btn);
        frag.appendChild(li);
      }

      const moreLi = document.createElement('li');
      moreLi.setAttribute('role', 'none');
      moreLi.setAttribute('data-xin-tpl-injected', '1');
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = `${itemClass} xin-dd-tpl-more`;
      moreBtn.textContent = '浏览全部学术模板库…';
      moreBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        document.body.click();
        openTemplateModal();
      });
      moreLi.appendChild(moreBtn);
      frag.appendChild(moreLi);

      if (anchorLi.nextSibling) parentList.insertBefore(frag, anchorLi.nextSibling);
      else parentList.appendChild(frag);
    }
  }

  function mountDashboardNavbarButton() {
    if (document.getElementById('xin-tpl-nav-btn')) return true;
    const box = document.querySelector('.xin-topbar-tools');
    if (!box) return false;
    const btn = document.createElement('button');
    btn.id = 'xin-tpl-nav-btn';
    btn.type = 'button';
    btn.title = '打开学术 LaTeX 模板中心（arXiv / AMS / NeurIPS / IEEE / 中文论文 / Beamer）';
    btn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.2" y="2.2" width="5" height="5" rx="1"/><rect x="8.8" y="2.2" width="5" height="5" rx="1"/><rect x="2.2" y="8.8" width="5" height="5" rx="1"/><rect x="8.8" y="8.8" width="5" height="5" rx="1"/></svg><span>模板库</span>';
    btn.addEventListener('click', () => openTemplateModal());
    box.insertBefore(btn, box.firstChild);
    return true;
  }

  function buildTemplateModal() {
    if (tplModalMask) return tplModalMask;
    tplModalMask = document.createElement('div');
    tplModalMask.id = 'xin-tpl-modal-mask';
    tplModalMask.innerHTML = `
      <div id="xin-tpl-modal" role="dialog" aria-modal="true" aria-label="学术 LaTeX 模板中心">
        <div class="xbm-header">
          <div class="xbm-brand">
            <span class="xbm-brand-title">学术 LaTeX 模板中心</span>
            <span class="xbm-online-badge">TeX Live 2026 Full · 自动配置编译器</span>
          </div>
          <button type="button" class="xbm-close" id="xtm-close" title="关闭 (Esc)">✕</button>
        </div>
        <div class="xtm-filter-bar">
          <div class="xtm-cats" id="xtm-cats"></div>
          <input type="text" class="xbm-input" id="xtm-search" style="max-width:230px;height:30px;padding:4px 10px;" placeholder="搜索模板（arXiv / 数学 / 中文）…" />
        </div>
        <div class="xtm-main">
          <div class="xtm-grid-pane" id="xtm-grid"></div>
          <div class="xtm-detail-pane" id="xtm-detail"></div>
        </div>
      </div>
    `;
    document.body.appendChild(tplModalMask);

    const close = () => tplModalMask.classList.remove('open');
    tplModalMask.querySelector('#xtm-close').addEventListener('click', close);
    tplModalMask.addEventListener('click', (e) => { if (e.target === tplModalMask) close(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && tplModalMask.classList.contains('open')) close();
    });
    tplModalMask.querySelector('#xtm-search').addEventListener('input', renderTemplateGrid);
    return tplModalMask;
  }

  function renderCategoryChips() {
    const cats = ['全部'];
    for (const t of templates) {
      if (t.category && !cats.includes(t.category)) cats.push(t.category);
    }
    const box = tplModalMask.querySelector('#xtm-cats');
    box.innerHTML = cats
      .map((c) => `<button type="button" class="xbm-chip${c === activeCategory ? ' active' : ''}" data-cat="${escHtml(c)}">${escHtml(c)}</button>`)
      .join('');
    box.querySelectorAll('.xbm-chip').forEach((b) => {
      b.addEventListener('click', () => {
        activeCategory = b.dataset.cat;
        renderCategoryChips();
        renderTemplateGrid();
      });
    });
  }

  function renderTemplateGrid() {
    const q = (tplModalMask.querySelector('#xtm-search').value || '').trim().toLowerCase();
    const list = templates.filter((t) => {
      if (activeCategory !== '全部' && t.category !== activeCategory) return false;
      if (!q) return true;
      const hay = `${t.name} ${t.enName} ${t.description} ${(t.tags || []).join(' ')} ${t.compiler}`.toLowerCase();
      return hay.includes(q);
    });

    if (list.length && !list.some((t) => t.id === selectedId)) {
      selectedId = list[0].id;
    }

    const grid = tplModalMask.querySelector('#xtm-grid');
    if (!list.length) {
      grid.innerHTML = `<div style="padding:28px;text-align:center;color:var(--xs-muted);font-size:13px;">没有找到匹配的模板</div>`;
      renderTemplateDetail(null);
      return;
    }

    grid.innerHTML = list
      .map(
        (t) => `
        <button type="button" class="xtm-card${t.id === selectedId ? ' active' : ''}" data-tid="${escHtml(t.id)}">
          <div class="xtm-card-icon">${escHtml(t.icon)}</div>
          <div class="xtm-card-body">
            <div class="xtm-card-head">
              <span class="xtm-card-title">${escHtml(t.name)}</span>
              <span class="xtm-compiler-pill">${escHtml(t.compiler)}</span>
            </div>
            <div class="xtm-card-en">${escHtml(t.enName)}</div>
            <div class="xtm-tags">
              ${(t.tags || []).map((tg) => `<span class="xtm-tag">${escHtml(tg)}</span>`).join('')}
            </div>
          </div>
        </button>`
      )
      .join('');

    grid.querySelectorAll('.xtm-card').forEach((card) => {
      card.addEventListener('click', () => {
        selectedId = card.dataset.tid;
        renderTemplateGrid();
      });
    });

    renderTemplateDetail(templates.find((t) => t.id === selectedId) || list[0]);
  }

  function renderTemplateDetail(tpl) {
    const pane = tplModalMask.querySelector('#xtm-detail');
    if (!tpl) {
      pane.innerHTML = '';
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const defaultProjName = `${tpl.name.split('/')[0].trim()} - ${today}`;
    const filesHtml = (tpl.fileList || ['main.tex'])
      .map((f) => `<div>${escHtml(f)}</div>`)
      .join('');

    pane.innerHTML = `
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
          <div style="font-size:17px;font-weight:750;">${escHtml(tpl.name)}</div>
          ${
            tpl.isCustom
              ? `<button type="button" class="xbm-mini-btn danger" id="xtm-del-custom" data-id="${escHtml(tpl.id)}">删除模板</button>`
              : ''
          }
        </div>
        <div style="font-size:12px;color:var(--xs-muted);margin-bottom:12px;">${escHtml(tpl.enName)}</div>
        <div style="font-size:13px;line-height:1.65;margin-bottom:14px;">${escHtml(tpl.description)}</div>

        <div style="font-size:12px;font-weight:700;margin-bottom:6px;">预置文件结构 & 编译器</div>
        <div class="xtm-files-box">
          <div style="color:var(--xs-accent);font-weight:700;margin-bottom:4px;">默认编译器: ${escHtml(tpl.compiler.toUpperCase())}（主文档 main.tex）</div>
          ${filesHtml}
        </div>
      </div>

      <div style="border-top:1px solid var(--xs-border);padding-top:14px;">
        <div class="xbm-label-row">
          <span>新项目名称 *</span>
          <span class="xbm-counter">按 Enter 立即创建</span>
        </div>
        <input type="text" class="xbm-input" id="xtm-proj-name" value="${escHtml(defaultProjName)}" style="margin-bottom:10px;" />
        <div class="xbm-status" id="xtm-status" style="margin-bottom:10px;margin-top:0;"></div>
        <button type="button" class="xbm-btn primary" id="xtm-create-btn" style="width:100%;height:38px;font-size:13.5px;">
          立即创建项目并打开编辑器
        </button>
      </div>
    `;

    const inp = pane.querySelector('#xtm-proj-name');
    const createBtn = pane.querySelector('#xtm-create-btn');
    const statusEl = pane.querySelector('#xtm-status');

    const doCreate = async () => {
      const projectName = inp.value.trim();
      if (!projectName) {
        statusEl.className = 'xbm-status show err';
        statusEl.textContent = '请输入新项目名称';
        return;
      }
      createBtn.disabled = true;
      statusEl.className = 'xbm-status show running';
      statusEl.textContent = `正在初始化「${tpl.name}」并自动配置 ${tpl.compiler.toUpperCase()} 编译器…`;
      try {
        const res = await fetch('/workbench/templates/create', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Csrf-Token': getCsrf()
          },
          body: JSON.stringify({ templateId: tpl.id, projectName })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error((data && data.error) || `HTTP ${res.status}`);
        statusEl.className = 'xbm-status show ok';
        statusEl.textContent = '创建成功！正在进入编辑器…';
        location.href = data.projectUrl;
      } catch (err) {
        statusEl.className = 'xbm-status show err';
        statusEl.textContent = `创建失败：${err.message || err}`;
        createBtn.disabled = false;
      }
    };

    createBtn.addEventListener('click', doCreate);
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        doCreate();
      }
    });

    const delBtn = pane.querySelector('#xtm-del-custom');
    if (delBtn) {
      delBtn.addEventListener('click', async () => {
        if (!delBtn.classList.contains('confirming')) {
          delBtn.classList.add('confirming');
          delBtn.textContent = '确认删除?';
          return;
        }
        delBtn.disabled = true;
        await fetch(`/workbench/templates/custom/${encodeURIComponent(tpl.id)}`, {
          method: 'DELETE',
          headers: { 'X-Csrf-Token': getCsrf() }
        });
        await refreshTemplates();
        selectedId = (templates[0] && templates[0].id) || 'arxiv-preprint';
        activeCategory = '全部';
        renderCategoryChips();
        renderTemplateGrid();
        toast('已删除自定义模板');
      });
    }
  }

  async function openTemplateModal(preselectId) {
    buildTemplateModal();
    if (preselectId && preselectId !== '__all__') {
      selectedId = preselectId;
      activeCategory = '全部';
    }
    tplModalMask.classList.add('open');
    renderCategoryChips();
    renderTemplateGrid();

    await refreshTemplates();
    renderCategoryChips();
    renderTemplateGrid();

    const inp = tplModalMask.querySelector('#xtm-proj-name');
    if (inp) {
      setTimeout(() => {
        inp.focus();
        inp.select();
      }, 30);
    }
  }

  // --- Editor Page: Save Current Project as Reusable Personal Template (Mounted ONLY in File Tree toolbar + File Menu, NEVER dumping bare ☆ in topbar!) ---
  let saveTplMask = null;
  function mountEditorSaveAsTemplateButton(projectId) {
    // Remove any legacy star button if previously mounted inside topbar
    const existing = document.getElementById('xin-ft-save-tpl-btn');
    if (existing && existing.closest('.ide-redesign-toolbar')) {
      existing.remove();
    }
    if (!document.getElementById('xin-ft-save-tpl-btn')) {
      const ftToolbar = document.querySelector(
        '.file-tree-toolbar-action-buttons, #ide-rail-tabs-tabpane-file-tree .rail-panel-header-actions, #ide-rail-tabs-tabpane-file-tree [role="toolbar"], .file-tree [role="toolbar"]'
      );
      if (ftToolbar) {
        const btn = document.createElement('button');
        btn.id = 'xin-ft-save-tpl-btn';
        btn.type = 'button';
        btn.title = '将当前项目的排版框架保存为个人常用模板（后续可在「创建新项目 -> 模板」中一键复用）';
        btn.setAttribute('aria-label', btn.title);
        btn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.2l1.75 3.55 3.92.57-2.84 2.76.67 3.9L8 11.14 4.5 12.98l.67-3.9L2.33 6.32l3.92-.57z"/></svg>';
        btn.addEventListener('click', () => openSaveCustomTemplateDialog(projectId));
        ftToolbar.appendChild(btn);
      }
    }

    // Also inject labeled item into open "文件 (File)" menu in topbar so it's accessible even when File Tree is collapsed
    const openMenus = document.querySelectorAll('.ide-redesign-toolbar .dropdown-menu.show');
    for (const menu of openMenus) {
      if (menu.querySelector('[data-xin-save-tpl-item]')) continue;
      const items = menu.querySelectorAll('button.dropdown-item, a.dropdown-item, [role="menuitem"]');
      let isFileMenu = false;
      for (const it of items) {
        const t = (it.textContent || '').trim();
        if (/新建文件|New file|复制项目|Copy project|作为模板|Word count|字数统计/i.test(t)) {
          isFileMenu = true;
          break;
        }
      }
      if (!isFileMenu) continue;
      const div = document.createElement('div');
      div.className = 'dropdown-divider';
      div.setAttribute('data-xin-save-tpl-item', '1');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dropdown-item';
      btn.setAttribute('data-xin-save-tpl-item', '1');
      btn.textContent = '保存当前项目为个人模板…';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        document.body.click();
        openSaveCustomTemplateDialog(projectId);
      });
      menu.appendChild(div);
      menu.appendChild(btn);
    }
  }

  function openSaveCustomTemplateDialog(projectId) {
    if (!saveTplMask) {
      saveTplMask = document.createElement('div');
      saveTplMask.id = 'xin-save-tpl-mask';
      saveTplMask.style.cssText =
        'position:fixed;inset:0;z-index:10082;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(15,18,22,0.45);backdrop-filter:blur(3px);';
      saveTplMask.innerHTML = `
        <div class="xbp-newmd-box" style="max-width:440px;">
          <div style="font-size:15px;font-weight:700;margin-bottom:6px;">保存当前项目为个人 LaTeX 模板</div>
          <div style="font-size:12.5px;color:var(--xs-muted);margin-bottom:12px;">
            保存后将直接出现在首页 <strong>「创建新项目 → 模板」</strong> 菜单与模板库中，自动继承当前编译器配置。
          </div>
          <div class="xbm-field">
            <div class="xbm-label-row"><span>模板名称 *</span></div>
            <input type="text" class="xbm-input" id="xst-name" placeholder="例如：课题组周报模板 / 数学预印本私有宏" />
          </div>
          <div class="xbm-field" style="margin-bottom:0;">
            <div class="xbm-label-row"><span>简短备注说明</span></div>
            <input type="text" class="xbm-input" id="xst-desc" placeholder="例如：含自定义定理宏包与参考文献格式" />
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
            <button type="button" class="xbm-btn" id="xst-cancel">取消</button>
            <button type="button" class="xbm-btn primary" id="xst-ok">保存至模板库</button>
          </div>
        </div>
      `;
      document.body.appendChild(saveTplMask);
      const close = () => (saveTplMask.style.display = 'none');
      saveTplMask.querySelector('#xst-cancel').addEventListener('click', close);
      saveTplMask.addEventListener('click', (e) => { if (e.target === saveTplMask) close(); });
      saveTplMask.querySelector('#xst-ok').addEventListener('click', async () => {
        const name = saveTplMask.querySelector('#xst-name').value.trim();
        const description = saveTplMask.querySelector('#xst-desc').value.trim();
        if (!name) return toast('请填写模板名称');
        const okBtn = saveTplMask.querySelector('#xst-ok');
        okBtn.disabled = true;
        try {
          const r = await fetch('/workbench/templates/save-custom', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Csrf-Token': getCsrf() },
            body: JSON.stringify({ sourceProjectId: projectId, name, description })
          });
          const d = await r.json();
          if (!r.ok || !d.ok) throw new Error((d && d.error) || `HTTP ${r.status}`);
          close();
          toast(`已将「${name}」加入个人模板库！`);
        } catch (err) {
          toast(`保存失败: ${err.message || err}`);
        } finally {
          okBtn.disabled = false;
        }
      });
    }
    const projTitle = (document.querySelector('.ide-redesign-toolbar-project-name')?.textContent || '').trim();
    saveTplMask.querySelector('#xst-name').value = projTitle ? `${projTitle} 模板` : '';
    saveTplMask.style.display = 'flex';
    setTimeout(() => saveTplMask.querySelector('#xst-name').focus(), 30);
  }

  function normalizeDashboardDates() {
    const cells = document.querySelectorAll(
      'table.project-dash-table td.dash-cell-date, table.project-dash-table td.dash-cell-date-owner'
    );
    for (const td of cells) {
      const raw = (td.textContent || '').replace(/\s+/g, ' ').trim();
      if (!raw) continue;
      const cleaned = raw
        .replace(/^由\s*你\s*在\s*/, '')
        .replace(/\s*[—–-]\s*由\s*你\s*拥有\s*$/, '')
        .replace(/\s*[—–-]\s*Owned\s+by\s+you\s*$/i, '')
        .replace(/\s*由\s*你\s*$/, '')
        .replace(/\s+by\s+you$/i, '')
        .trim();
      if (cleaned && cleaned !== raw && td.getAttribute('data-xin-fmt') !== cleaned) {
        td.setAttribute('data-xin-fmt', cleaned);
      }
    }
  }

  if (isDashboard) {
    refreshTemplates();
    mountDashboardNavbarButton();
    normalizeDashboardDates();
    const syncDash = () => {
      if (!document.getElementById('xin-tpl-nav-btn')) mountDashboardNavbarButton();
      injectIntoNewProjectDropdown();
      normalizeDashboardDates();
    };
    if (window.__xinDomBus && typeof window.__xinDomBus.onOutsideEditor === 'function') {
      window.__xinDomBus.onOutsideEditor(syncDash);
    }
    document.addEventListener(
      'click',
      () => {
        setTimeout(syncDash, 15);
        setTimeout(syncDash, 95);
      },
      true
    );
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) syncDash();
    });
  } else if (editorMatch) {
    const pid = editorMatch[1];
    mountEditorSaveAsTemplateButton(pid);
    if (window.__xinDomBus && typeof window.__xinDomBus.onOutsideEditor === 'function') {
      window.__xinDomBus.onOutsideEditor(() => mountEditorSaveAsTemplateButton(pid));
    }
    document.addEventListener('click', (e) => {
      if (e.target && e.target.closest && e.target.closest('.ide-redesign-toolbar, [role="menu"], .dropdown-menu, nav')) {
        setTimeout(() => mountEditorSaveAsTemplateButton(pid), 35);
      }
    }, true);
  }
})();
