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

  window.__xinCoreKit = Object.assign(window.__xinCoreKit || {}, {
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
  });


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
    return Boolean(box && box.offsetParent !== null && panel && panel.offsetParent !== null && panel.offsetHeight > 42);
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
  let outlineDeferredDirty = false;

  function refreshAcademicOutlinePro(force) {
    const box = ensureOutlineProContainer();
    if (!box) return;

    // Lazy skip full-document string allocation & regex tree parsing whenever outline is hidden/collapsed or on another mobile tab
    if (!isOutlineProVisible()) {
      outlineDeferredDirty = true;
      return;
    }
    if (outlineDeferredDirty) {
      outlineDeferredDirty = false;
      force = true;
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

    const mtabMo = new MutationObserver(() => {
      if (isOutlineProVisible()) {
        requestAnimationFrame(() => refreshAcademicOutlinePro(false));
      }
    });
    mtabMo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-xin-mtab', 'data-xin-mobile'] });

    setInterval(() => {
      if (document.hidden || performance.now() - lastEditorTypingTs < 3500) return;
      runHousekeeping();
    }, 15000);
  }

  if (document.body) boot();
  else document.addEventListener('DOMContentLoaded', boot, { once: true });
})();
