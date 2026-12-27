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
