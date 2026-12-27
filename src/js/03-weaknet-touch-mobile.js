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
