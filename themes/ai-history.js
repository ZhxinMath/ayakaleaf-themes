/* Ayakaleaf Pro AI-Assistant MongoDB History Client (Overlay UI + Fetch Hook) */
(function () {
  const m = location.pathname.match(/^\/project\/([a-f0-9]{24})/i);
  if (!m) return;
  const PROJECT_ID = m[1];
  const THREAD_KEY = `xin_ai_thread_${PROJECT_ID}`;

  function genId() {
    return 'th_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }
  function getCsrf() {
    const el = document.querySelector('meta[name="ol-csrfToken"]');
    return el ? el.getAttribute('content') || '' : '';
  }

  let currentThreadId = sessionStorage.getItem(THREAD_KEY) || genId();
  sessionStorage.setItem(THREAD_KEY, currentThreadId);
  let loadedContextThread = null; // { threadId, title, messages, summary }

  // Locate the live @ai-sdk/react Chat instance via React Fiber so we can
  // natively hydrate / clear the AI Assistant chat panel UI.
  function getFiberFromEl(el) {
    if (!el) return null;
    for (const k in el) {
      if (k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')) {
        return el[k];
      }
    }
    return null;
  }

  function extractChatFromFiber(fiber) {
    let h = fiber && fiber.memoizedState;
    let steps = 0;
    while (h && steps < 60) {
      const cur = h.memoizedState && h.memoizedState.current;
      if (cur && typeof cur === 'object' && typeof cur['~registerMessagesCallback'] === 'function') {
        return cur;
      }
      h = h.next;
      steps++;
    }
    return null;
  }

  function findNativeChat() {
    // Fast path: walk up from any textarea (AI composer)
    const textareas = document.querySelectorAll('textarea');
    for (const ta of textareas) {
      let f = getFiberFromEl(ta);
      let depth = 0;
      while (f && depth < 80) {
        const chat = extractChatFromFiber(f);
        if (chat) return chat;
        f = f.return;
        depth++;
      }
    }
    // Fallback: BFS downward from React root
    const roots = [document.getElementById('ide-root'), document.getElementById('root'), document.body.firstElementChild];
    for (const rootEl of roots) {
      let start = getFiberFromEl(rootEl);
      if (!start) continue;
      while (start.return) start = start.return;
      const queue = [start];
      let visited = 0;
      while (queue.length && visited < 4000) {
        const node = queue.shift();
        visited++;
        const chat = extractChatFromFiber(node);
        if (chat) return chat;
        if (node.child) queue.push(node.child);
        if (node.sibling) queue.push(node.sibling);
      }
    }
    return null;
  }

  function normalizeUIMessages(msgs) {
    if (!Array.isArray(msgs)) return [];
    return msgs
      .filter(m => m && (m.role === 'user' || m.role === 'assistant'))
      .map((m, i) => {
        const parts = Array.isArray(m.parts) && m.parts.length > 0
          ? m.parts
          : (typeof m.content === 'string' && m.content ? [{ type: 'text', text: m.content }] : []);
        return {
          id: m.id || `hist_${i}_${Date.now().toString(36)}`,
          role: m.role,
          parts,
          ...(m.metadata ? { metadata: m.metadata } : {}),
        };
      })
      .filter(m => m.parts.length > 0);
  }

  function setNativeChatMessages(msgs) {
    const chat = findNativeChat();
    if (!chat) return false;
    try {
      chat.messages = normalizeUIMessages(msgs);
      return true;
    } catch (_) {
      return false;
    }
  }

  // 1. Intercept /workbench/chat to attach projectId, threadId & optional loaded MongoDB history context
  const origFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.includes('/workbench/chat') && init && typeof init.body === 'string') {
      try {
        const headers = new Headers(init.headers || {});
        headers.set('X-Overleaf-Project-Id', PROJECT_ID);
        headers.set('X-Workbench-Thread-Id', currentThreadId);

        let bodyStr = init.body;
        if (loadedContextThread && Array.isArray(loadedContextThread.messages) && loadedContextThread.messages.length > 0) {
          const parsed = JSON.parse(init.body);
          if (Array.isArray(parsed.messages)) {
            const existingIds = new Set(parsed.messages.map(x => x && x.id).filter(Boolean));
            const prefix = loadedContextThread.messages.filter(x => x && (!x.id || !existingIds.has(x.id)));
            parsed.messages = [...prefix, ...parsed.messages];
            if (!parsed.summary && loadedContextThread.summary) {
              parsed.summary = loadedContextThread.summary;
            }
            bodyStr = JSON.stringify(parsed);
          }
        }
        init = { ...init, headers, body: bodyStr };
      } catch (_) {}
      const resp = await origFetch(input, init);
      // Refresh thread list shortly after response finishes
      setTimeout(() => window.dispatchEvent(new CustomEvent('xin-ai-history-refresh')), 1800);
      return resp;
    }
    return origFetch(input, init);
  };

  function stripCtx(t) {
    return String(t || '').replace(/<editor-context>[\s\S]*?<\/editor-context>/g, '').trim();
  }
  function extractMsgText(msg) {
    if (!msg) return '';
    if (typeof msg.content === 'string' && msg.content.trim()) return stripCtx(msg.content);
    if (Array.isArray(msg.parts)) {
      return msg.parts
        .filter(p => p && p.type === 'text' && typeof p.text === 'string')
        .map(p => stripCtx(p.text))
        .filter(Boolean)
        .join('\n')
        .trim();
    }
    return '';
  }
  function fmtTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = n => String(n).padStart(2, '0');
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  function escHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function injectStyles() {
    if (document.getElementById('xin-ai-hist-style')) return;
    const style = document.createElement('style');
    style.id = 'xin-ai-hist-style';
    style.textContent = `
      #xin-ai-hist-fab {
        position: fixed; right: 92px; bottom: 24px; z-index: 99998;
        display: flex; align-items: center; gap: 5px; padding: 6px 11px; border-radius: 9999px;
        border: 1px solid var(--xs-border, rgba(128,128,128,0.28));
        background: var(--xs-side, rgba(250,248,244,0.94)); color: var(--xs-text, #1a1816);
        font-size: 12px; font-weight: 500; cursor: pointer;
        box-shadow: 0 4px 16px rgba(0,0,0,0.14); backdrop-filter: blur(10px);
        font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
        opacity: 0.86; transition: transform 0.15s ease, opacity 0.15s ease;
      }
      #xin-ai-hist-fab:hover { opacity: 1; transform: translateY(-1px); }
      #xin-ai-hist-fab.linked { border-color: var(--xs-accent, #2d6a4f); color: var(--xs-accent, #2d6a4f); }
      #xin-ai-hist-drawer {
        position: fixed; right: 20px; bottom: 62px; z-index: 99998;
        width: 380px; max-width: calc(100vw - 32px); height: 520px; max-height: 76vh;
        display: none; flex-direction: column; border-radius: 13px; overflow: hidden;
        border: 1px solid var(--xs-border, #dfd9cd); background: var(--xs-bg, #fbfaf6); color: var(--xs-text, #1a1816);
        box-shadow: 0 16px 42px rgba(0,0,0,0.24);
        font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; font-size: 12.5px;
      }
      #xin-ai-hist-drawer.open { display: flex; }
      .xah-head {
        display: flex; align-items: center; justify-content: space-between; padding: 10px 12px;
        background: var(--xs-side, #f3efe6); border-bottom: 1px solid var(--xs-border, #e2dcd0); font-weight: 600;
      }
      .xah-btn {
        padding: 3px 8px; border-radius: 6px; border: 1px solid var(--xs-border, #d8d0c2);
        background: var(--xs-bg, #fff); color: var(--xs-text, #1a1816); font-size: 11.5px; cursor: pointer;
      }
      .xah-btn:hover { border-color: var(--xs-accent, #2d6a4f); }
      .xah-btn.primary { background: var(--xs-accent, #2d6a4f); color: #fff; border-color: var(--xs-accent, #2d6a4f); }
      .xah-body { flex: 1; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 7px; }
      .xah-item {
        padding: 9px 10px; border-radius: 8px; border: 1px solid var(--xs-border, #e2dcd0);
        background: var(--xs-side, #f5f2eb); cursor: pointer; transition: border-color 0.15s;
      }
      .xah-item:hover { border-color: var(--xs-accent, #2d6a4f); }
      .xah-item.active { border-color: var(--xs-accent, #2d6a4f); background: var(--xs-accent-soft, rgba(45,106,79,0.12)); }
      .xah-item-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-weight: 600; }
      .xah-item-meta { font-size: 11px; color: var(--xs-muted, #6b6358); margin-top: 3px; display: flex; justify-content: space-between; }
      .xah-item-prev { font-size: 11.5px; color: var(--xs-muted, #6b6358); margin-top: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .xah-msg { padding: 8px 10px; border-radius: 8px; line-height: 1.55; white-space: pre-wrap; word-break: break-word; font-size: 12.5px; }
      .xah-msg.user { background: var(--xs-accent-soft, rgba(45,106,79,0.12)); align-self: flex-end; max-width: 90%; }
      .xah-msg.assistant { background: var(--xs-side, #f3efe6); border: 1px solid var(--xs-border, #e2dcd0); align-self: flex-start; max-width: 96%; }
      .xah-banner { padding: 6px 10px; font-size: 11.5px; background: var(--xs-accent-soft, rgba(45,106,79,0.12)); color: var(--xs-accent, #2d6a4f); border-bottom: 1px solid var(--xs-border, #e2dcd0); display: flex; justify-content: space-between; align-items: center; }
    `;
    document.head.appendChild(style);
  }

  function mountUI() {
    if (document.getElementById('xin-ai-hist-fab') || !document.querySelector('meta[name="ol-ExposedSettings"]')) return;
    injectStyles();

    const fab = document.createElement('button');
    fab.id = 'xin-ai-hist-fab';
    fab.type = 'button';
    fab.title = '查看本项目 MongoDB 持久化 AI 历史会话';
    fab.innerHTML = '<span>🕘</span><span>AI 历史</span>';

    const drawer = document.createElement('div');
    drawer.id = 'xin-ai-hist-drawer';
    drawer.innerHTML = `
      <div class="xah-head">
        <span id="xah-title">AI 历史会话（MongoDB 同步）</span>
        <div style="display:flex;gap:6px;align-items:center;">
          <button id="xah-new" class="xah-btn primary" type="button">+ 新会话</button>
          <button id="xah-close" type="button" style="border:none;background:none;cursor:pointer;font-size:14px;color:var(--xs-muted,#6b6358);">✕</button>
        </div>
      </div>
      <div id="xah-banner" class="xah-banner" style="display:none;"></div>
      <div id="xah-body" class="xah-body"></div>
    `;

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
    dockButton(fab, drawer);
    document.body.appendChild(drawer);

    const bodyEl = drawer.querySelector('#xah-body');
    const titleEl = drawer.querySelector('#xah-title');
    const bannerEl = drawer.querySelector('#xah-banner');

    function updateBanner() {
      if (loadedContextThread) {
        fab.classList.add('linked');
        bannerEl.style.display = 'flex';
        bannerEl.innerHTML = `<span>已挂载续聊：${escHtml(loadedContextThread.title)}</span><button id="xah-unlink" class="xah-btn" type="button">解除</button>`;
        bannerEl.querySelector('#xah-unlink').onclick = () => {
          loadedContextThread = null;
          currentThreadId = genId();
          sessionStorage.setItem(THREAD_KEY, currentThreadId);
          setNativeChatMessages([]);
          updateBanner();
        };
      } else {
        fab.classList.remove('linked');
        bannerEl.style.display = 'none';
      }
    }

    async function loadList() {
      titleEl.textContent = 'AI 历史会话（MongoDB 同步）';
      bodyEl.innerHTML = '<div style="opacity:.65;text-align:center;padding:24px;">正在读取历史会话…</div>';
      try {
        const r = await origFetch(`/workbench/threads?projectId=${PROJECT_ID}`);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const data = await r.json();
        const threads = data.threads || [];
        if (threads.length === 0) {
          bodyEl.innerHTML = '<div style="opacity:.65;text-align:center;padding:30px;">暂无历史会话。<br/>在右侧 AI 助手发一条消息，即会自动存入 MongoDB 跨设备同步。</div>';
          return;
        }
        bodyEl.innerHTML = threads.map(t => `
          <div class="xah-item ${t.threadId === currentThreadId ? 'active' : ''}" data-tid="${escHtml(t.threadId)}">
            <div class="xah-item-top">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(t.title)}</span>
              <span style="display:flex;gap:4px;flex-shrink:0;">
                <button class="xah-btn xah-ren" data-tid="${escHtml(t.threadId)}" title="重命名">✎</button>
                <button class="xah-btn xah-del" data-tid="${escHtml(t.threadId)}" title="删除">🗑</button>
              </span>
            </div>
            <div class="xah-item-prev">${escHtml(t.preview || '')}</div>
            <div class="xah-item-meta"><span>${t.messageCount || 0} 条消息</span><span>${fmtTime(t.updatedAt)}</span></div>
          </div>
        `).join('');

        bodyEl.querySelectorAll('.xah-item').forEach(el => {
          el.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            openThread(el.dataset.tid);
          });
        });
        bodyEl.querySelectorAll('.xah-ren').forEach(btn => {
          btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const newTitle = prompt('输入新的会话标题：');
            if (!newTitle || !newTitle.trim()) return;
            await origFetch(`/workbench/threads/${encodeURIComponent(btn.dataset.tid)}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCsrf() },
              body: JSON.stringify({ projectId: PROJECT_ID, title: newTitle.trim() })
            });
            loadList();
          });
        });
        bodyEl.querySelectorAll('.xah-del').forEach(btn => {
          btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            if (!confirm('确定删除这条 AI 历史会话吗？')) return;
            await origFetch(`/workbench/threads/${encodeURIComponent(btn.dataset.tid)}?projectId=${PROJECT_ID}`, {
              method: 'DELETE',
              headers: { 'x-csrf-token': getCsrf() }
            });
            if (loadedContextThread && loadedContextThread.threadId === btn.dataset.tid) {
              loadedContextThread = null;
              updateBanner();
            }
            loadList();
          });
        });
      } catch (err) {
        bodyEl.innerHTML = `<div style="color:#c0392b;padding:16px;">读取失败：${escHtml(err.message)}</div>`;
      }
    }

    async function openThread(tid) {
      bodyEl.innerHTML = '<div style="opacity:.65;text-align:center;padding:24px;">正在加载对话详情…</div>';
      try {
        const r = await origFetch(`/workbench/threads/${encodeURIComponent(tid)}?projectId=${PROJECT_ID}`);
        const { thread } = await r.json();
        titleEl.textContent = thread.title || '历史会话';
        const msgsHtml = (thread.messages || []).map(msg => {
          const text = extractMsgText(msg);
          if (!text) return '';
          return `<div class="xah-msg ${msg.role === 'user' ? 'user' : 'assistant'}">${escHtml(text)}</div>`;
        }).filter(Boolean).join('');

        bodyEl.innerHTML = `
          <div style="display:flex;gap:6px;margin-bottom:6px;">
            <button id="xah-back" class="xah-btn" type="button">← 返回列表</button>
            <button id="xah-continue" class="xah-btn primary" type="button" style="flex:1;">带入此上下文续聊</button>
          </div>
          ${msgsHtml || '<div style="opacity:.6;">（无文本消息）</div>'}
        `;
        bodyEl.querySelector('#xah-back').onclick = loadList;
        bodyEl.querySelector('#xah-continue').onclick = () => {
          loadedContextThread = thread;
          currentThreadId = thread.threadId;
          sessionStorage.setItem(THREAD_KEY, currentThreadId);
          const hydrated = setNativeChatMessages(thread.messages || []);
          if (!hydrated) {
            // Try opening the AI Assistant panel if it's currently closed, then hydrate
            const aiBtn = document.querySelector('button[aria-label*="AI" i], button[title*="AI" i]');
            if (aiBtn) {
              aiBtn.click();
              setTimeout(() => setNativeChatMessages(thread.messages || []), 280);
            }
          }
          updateBanner();
          drawer.classList.remove('open');
        };
      } catch (err) {
        bodyEl.innerHTML = `<div style="color:#c0392b;padding:16px;">加载失败：${escHtml(err.message)}</div>`;
      }
    }

    fab.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !drawer.classList.contains('open');
      drawer.classList.toggle('open');
      if (willOpen) loadList();
    });
    drawer.querySelector('#xah-close').onclick = () => drawer.classList.remove('open');
    drawer.querySelector('#xah-new').onclick = () => {
      loadedContextThread = null;
      currentThreadId = genId();
      sessionStorage.setItem(THREAD_KEY, currentThreadId);
      setNativeChatMessages([]);
      updateBanner();
      loadList();
    };
    drawer.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', (e) => {
      if (!drawer.contains(e.target) && !fab.contains(e.target)) drawer.classList.remove('open');
    });
    window.addEventListener('xin-ai-history-refresh', () => {
      if (drawer.classList.contains('open')) loadList();
    });

    updateBanner();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountUI);
  else mountUI();
})();
