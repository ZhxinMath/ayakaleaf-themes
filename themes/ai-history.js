/* Ayakaleaf Pro AI-Assistant MongoDB History Client (Overlay UI + Fetch Hook) */
(function () {
  const m = location.pathname.match(/^\/project\/([a-f0-9]{24})/i);
  if (!m) return;
  const PROJECT_ID = m[1];
  const THREAD_KEY = `xin_ai_thread_${PROJECT_ID}`;

  function isZhLocale() {
    const metaEl = document.querySelector('meta[name="ol-i18nCurrentLangCode"]');
    const lang = ((metaEl && metaEl.getAttribute('content')) || document.documentElement.getAttribute('lang') || '').toLowerCase();
    return lang.startsWith('zh');
  }

  // Exact starter-prompt outgoing message map (so clicking a translated starter sends Chinese to the AI)
  const STARTER_PROMPT_ZH = {
    'In a few sentences, tell me how you can help with this LaTeX project.': '请用几句话介绍一下，你能在这个 LaTeX 项目中帮我做什么？',
    'Help me add a table. Ask me for its columns and rows, then propose the LaTeX.': '请帮我插入一张表格。先询问我需要的行列内容，再给出 LaTeX 代码建议。',
    'Set up a short Beamer presentation in a new file and tell me how to fill it in.': '请帮我在新文件中创建一个简短的 Beamer 演示文稿模板，并告诉我如何填充内容。',
    'I want to typeset an equation. Ask me for it, in words or as a picture.': '我想排版一个数学公式，请让我用文字或图片告诉你公式内容。',
    'Help me draw a figure with TikZ. Ask me what it should show.': '请帮我用 TikZ 绘制一张插图，先询问我需要展示什么内容。',
    'Set up a bibliography for this project: a .bib file and an example citation.': '请帮我为这个项目配置参考文献：创建一个 .bib 文件并给出引用示例。',
    'Help me include an image as a figure with a caption and a label.': '请帮我插入一张图片作为 figure 环境，包含标题（caption）和标签（label）。',
    'Give me an outline of this document, section by section.': '请按章节为我梳理这份文档的整体大纲。',
    'Check the compile log and fix the errors it reports.': '请检查编译日志，并帮我修复其中报告的错误。',
    'Explain what the selected text says.': '请解释我选中的这段内容是什么意思。',
    'Explain the LaTeX commands used in the selection.': '请解释选中内容中用到的 LaTeX 命令各自有什么作用。',
    'Find and fix LaTeX errors in the selection.': '请找出并修复选中内容中的 LaTeX 错误。',
    'Make the selection shorter without losing what it says.': '请在不丢失核心含义的前提下，帮我精简选中的文字。',
    'Improve the wording of the selection.': '请帮我润色选中内容的表达，使其更流畅自然。',
    'Rewrite the selection in a more formal, academic tone.': '请将选中的内容改写为更正式、严谨的学术论文风格。',
    'I want to change how the selection is formatted. Ask me how.': '我想调整选中内容的排版格式，请询问我具体想怎么改。',
    'Turn the selection into a bulleted list.': '请将选中的内容整理为项目符号列表（itemize）。',
  };

  // Exact UI text dictionary for Ayakaleaf Pro AI Assistant (zh-CN)
  const AI_UI_EXACT_ZH = {
    'AI assistant': 'AI 助手',
    'Start a chat': '开始对话',
    'What can you do?': '你能做什么？',
    'Add a table': '插入一张表格',
    'Start a Beamer talk': '创建 Beamer 演示文稿',
    'Typeset an equation': '排版一个数学公式',
    'Draw with TikZ': '使用 TikZ 绘图',
    'Set up references': '配置参考文献 (.bib)',
    'Include an image': '插入一张图片',
    'Outline the document': '梳理文档大纲',
    'Fix the compile errors': '修复编译错误',
    'Explain this': '解释选中内容',
    'What do these commands do?': '这些 LaTeX 命令有什么作用？',
    'Fix errors here': '修复此处的错误',
    'Make it shorter': '精简这段文字',
    'Improve the wording': '润色表达',
    'Make it more formal': '改写为更正式的学术风格',
    'Change the formatting': '调整这段排版格式',
    'Make it a list': '转为项目符号列表',
    'AI can make mistakes.': 'AI 可能会犯错，',
    'Always check responses.': '请务必核对生成内容。',
    'The assistant now sees the messages above as a summary.': 'AI 助手已将上方历史消息压缩为摘要。',
    'Reasoning…': '思考中…',
    'Reasoning': '思考过程',
    'Show result': '查看修改后结果',
    'Show diff': '查看差异对比',
    'Show this line in the PDF': '在 PDF 中定位此行',
    'Results': '检索结果',
    '1 result': '1 条结果',
    'Check the compile log': '检查编译日志',
    'List the project files': '列出项目文件',
    'Compile': '编译项目',
    'Read the PDF structure': '读取 PDF 目录结构',
    'Only images and PDF files can be attached.': '仅支持上传图片和 PDF 文件。',
    'Files must be smaller than 2 MB.': '单个文件大小不能超过 2 MB。',
    'Attach images or PDF files': '添加图片或 PDF 文件',
    'Attached PDF': '已附加 PDF',
    'Attached image': '已附加图片',
    'The AI model cannot read PDF files. Ask your administrator to set AI_PDF_MODEL to a model that can.': '当前 AI 模型不支持读取 PDF 文件，请在服务端配置支持 PDF 的模型（AI_PDF_MODEL）。',
    'Stopped by the user.': '已由用户停止。',
    'The user declined this edit.': '已拒绝此次修改。',
    'Edit applied.': '已应用修改。',
    'Done': '已完成',
    'Failed': '失败',
    'Waiting': '等待中',
    'Running': '运行中',
    'Start new chat': '新建对话',
    'Move to the left': '停靠到左侧',
    'Move to the right': '停靠到右侧',
    'Attach image or PDF': '上传图片或 PDF',
  };

  // Pattern-based UI translations (tool cards, reasoning timer, result counts)
  const AI_UI_REGEX_ZH = [
    [/^Reasoned for (\d+)\s*s$/, '已思考 $1 秒'],
    [/^(\d+)\s+results$/, '$1 条结果'],
    [/^Read line (.+) of (.+)$/, '读取 $2 第 $1 行'],
    [/^Find [“"](.*)[”"] in (.+)$/, '在 $2 中查找“$1”'],
    [/^Create (.+)$/, '新建文件 $1'],
    [/^Read (.+)$/, '读取 $1'],
    [/^Edit line (.+)$/, '修改第 $1 行'],
    [/^Switch to (.+)$/, '切换编译器为 $1'],
    [/^Look at PDF page (\d+)$/, '查看 PDF 第 $1 页'],
    [/^Search the web for [“"](.*)[”"]$/, '联网搜索“$1”'],
    [/^Search the help pages for [“"](.*)[”"]$/, '检索帮助文档“$1”'],
  ];

  function translateAiText(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (Object.prototype.hasOwnProperty.call(AI_UI_EXACT_ZH, trimmed)) {
      return raw.replace(trimmed, AI_UI_EXACT_ZH[trimmed]);
    }
    for (const [re, rep] of AI_UI_REGEX_ZH) {
      if (re.test(trimmed)) {
        return raw.replace(trimmed, trimmed.replace(re, rep));
      }
    }
    return null;
  }

  function translateAiElementTree(root) {
    if (!root || !isZhLocale()) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        // Never touch user/assistant markdown content, code blocks, or inputs
        if (p.closest('.streamdown, code, pre, textarea, input, .katex, .material-symbols-outlined, .material-icons')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let n;
    while ((n = walker.nextNode())) {
      const next = translateAiText(n.nodeValue);
      if (next && next !== n.nodeValue) n.nodeValue = next;
    }
    root.querySelectorAll('[title], [aria-label]').forEach(el => {
      if (el.closest('.streamdown, code, pre')) return;
      for (const attr of ['title', 'aria-label']) {
        const v = el.getAttribute(attr);
        const next = translateAiText(v);
        if (next && next !== v) el.setAttribute(attr, next);
      }
    });
  }

  function startAiI18nObserver() {
    if (!isZhLocale()) return;
    let scheduled = false;
    const run = () => {
      scheduled = false;
      const panel = document.querySelector('[data-assistant-panel]');
      if (panel) translateAiElementTree(panel);
      // Translate AI rail tab label / tooltip
      document.querySelectorAll('[aria-label="AI assistant"], [title="AI assistant"]').forEach(el => {
        if (el.getAttribute('aria-label') === 'AI assistant') el.setAttribute('aria-label', 'AI 助手');
        if (el.getAttribute('title') === 'AI assistant') el.setAttribute('title', 'AI 助手');
      });
      // Translate Bootstrap / Overleaf tooltips for assistant buttons
      document.querySelectorAll('.tooltip-inner').forEach(el => {
        const next = translateAiText(el.textContent);
        if (next && next !== el.textContent) el.textContent = next;
      });
    };
    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(run);
    };
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    run();
  }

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

  function stripNullPartFields(part) {
    if (!part || typeof part !== 'object') return part;
    const out = {};
    for (const [k, v] of Object.entries(part)) {
      if (v === undefined) continue;
      if (v === null && k !== 'output') continue;
      out[k] = v;
    }
    return out;
  }

  function repairDanglingToolParts(parts) {
    if (!Array.isArray(parts)) return [];
    return parts.map(rawPart => {
      const part = stripNullPartFields(rawPart);
      if (!part || typeof part !== 'object') return part;
      const isTool = (typeof part.type === 'string' && part.type.startsWith('tool-')) || part.type === 'dynamic-tool';
      if (isTool && part.state !== 'output-available' && part.state !== 'output-error' && part.state !== 'output-denied') {
        return {
          ...part,
          state: 'output-error',
          errorText: isZhLocale() ? '上次页面刷新中断了此工具调用，请重新执行。' : 'Interrupted by page refresh; please retry.',
        };
      }
      return part;
    });
  }

  function normalizeUIMessages(msgs) {
    if (!Array.isArray(msgs)) return [];
    return msgs
      .filter(m => m && (m.role === 'user' || m.role === 'assistant'))
      .map((m, i) => {
        const rawParts = Array.isArray(m.parts) && m.parts.length > 0
          ? m.parts
          : (typeof m.content === 'string' && m.content ? [{ type: 'text', text: m.content }] : []);
        const parts = m.role === 'assistant'
          ? repairDanglingToolParts(rawParts)
          : rawParts.map(stripNullPartFields);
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
        const parsed = JSON.parse(init.body);
        let modified = false;
        // When UI is Chinese, translate known English starter prompts so AI replies in Chinese
        if (isZhLocale() && Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          const lastMsg = parsed.messages[parsed.messages.length - 1];
          if (lastMsg && lastMsg.role === 'user' && Array.isArray(lastMsg.parts)) {
            for (const p of lastMsg.parts) {
              if (p && p.type === 'text' && typeof p.text === 'string') {
                const idx = p.text.indexOf('<editor-context>');
                const head = (idx === -1 ? p.text : p.text.slice(0, idx)).trim();
                if (Object.prototype.hasOwnProperty.call(STARTER_PROMPT_ZH, head)) {
                  const tail = idx === -1 ? '' : '\n\n' + p.text.slice(idx);
                  p.text = STARTER_PROMPT_ZH[head] + tail;
                  modified = true;
                }
              }
            }
          }
        }
        if (loadedContextThread && Array.isArray(loadedContextThread.messages) && loadedContextThread.messages.length > 0) {
          if (Array.isArray(parsed.messages)) {
            const existingIds = new Set(parsed.messages.map(x => x && x.id).filter(Boolean));
            const prefix = loadedContextThread.messages.filter(x => x && (!x.id || !existingIds.has(x.id)));
            if (prefix.length > 0) {
              parsed.messages = [...prefix, ...parsed.messages];
              modified = true;
            }
            if (!parsed.summary && loadedContextThread.summary) {
              parsed.summary = loadedContextThread.summary;
              modified = true;
            }
          }
        }
        if (modified) bodyStr = JSON.stringify(parsed);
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
  function parseEditorContext(msg) {
    if (!msg) return null;
    let raw = '';
    if (typeof msg.content === 'string') raw = msg.content;
    else if (Array.isArray(msg.parts)) {
      raw = msg.parts.filter(p => p && p.type === 'text' && typeof p.text === 'string').map(p => p.text).join('\n');
    }
    const m = raw.match(/<editor-context>([\s\S]*?)<\/editor-context>/);
    if (!m) return null;
    const block = m[1];
    const fileMatch = block.match(/Open file:\s*(.+)/);
    const fullPath = fileMatch ? fileMatch[1].trim() : '';
    const fileName = fullPath ? fullPath.split('/').pop() : '';
    const ranges = [];
    const snippets = [];
    const re = /Selected lines\s+(\d+)-(\d+):\n([\s\S]*?)(?=\nSelected lines\s+\d+-\d+:|$)/g;
    let sm;
    while ((sm = re.exec(block)) !== null) {
      ranges.push(sm[1] === sm[2] ? sm[1] : `${sm[1]}-${sm[2]}`);
      const sn = sm[3].trim();
      if (sn) snippets.push(sn);
    }
    if (!ranges.length) return null;
    return {
      fullPath,
      fileName: fileName || 'file',
      lineLabel: ranges.join(', '),
      snippet: snippets.join('\n…\n'),
    };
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
      #xin-ai-hist-fab,
      #xin-ai-new-fab {
        display: inline-flex !important; align-items: center !important; justify-content: center !important; gap: 4px !important;
        width: auto !important; min-width: max-content !important; flex-shrink: 0 !important;
        white-space: nowrap !important; word-break: keep-all !important;
        height: 24px !important; padding: 0 8px !important; border-radius: 6px !important;
        border: 1px solid var(--xs-border, rgba(128,128,128,0.28)) !important;
        background: transparent !important; color: var(--xs-muted, #5c564d) !important;
        font-size: 11.5px !important; font-weight: 500 !important; cursor: pointer !important;
        font-family: inherit !important; line-height: 1 !important;
        transition: all 0.15s ease !important;
        margin-right: 3px !important;
      }
      #xin-ai-hist-fab:hover,
      #xin-ai-hist-fab.open,
      #xin-ai-new-fab:hover {
        border-color: var(--xs-accent, #2d6a4f) !important;
        color: var(--xs-accent, #2d6a4f) !important;
        background: var(--xs-accent-soft, rgba(45,106,79,0.11)) !important;
      }
      #xin-ai-hist-fab.linked {
        border-color: var(--xs-accent, #2d6a4f) !important;
        color: var(--xs-accent, #2d6a4f) !important;
      }
      #xin-ai-hist-drawer {
        position: absolute; top: 42px; left: 0; right: 0; bottom: 0; z-index: 45;
        display: none; flex-direction: column; overflow: hidden;
        background: var(--xs-bg, #fbfaf6); color: var(--xs-text, #1a1816);
        font-family: inherit; font-size: 12.5px;
      }
      #xin-ai-hist-drawer.open { display: flex; }
      .xah-head {
        display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 8px 10px;
        background: var(--xs-side, #f3efe6); border-bottom: 1px solid var(--xs-border, #e2dcd0); font-weight: 600;
      }
      .xah-head > span {
        min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .xah-btn {
        padding: 3px 8px; border-radius: 6px; border: 1px solid var(--xs-border, #d8d0c2);
        background: var(--xs-bg, #fff); color: var(--xs-text, #1a1816); font-size: 11.5px; cursor: pointer;
        font-family: inherit; transition: all 0.15s ease; white-space: nowrap; flex-shrink: 0;
      }
      .xah-btn:hover { border-color: var(--xs-accent, #2d6a4f); color: var(--xs-accent, #2d6a4f); }
      .xah-btn.primary { background: var(--xs-accent, #2d6a4f); color: #fff; border-color: var(--xs-accent, #2d6a4f); }
      .xah-btn.primary:hover { opacity: 0.92; color: #fff; }
      .xah-body { flex: 1; overflow-y: auto; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
      .xah-item {
        padding: 10px 12px; border-radius: 10px; border: 1px solid var(--xs-border, #e2dcd0);
        background: var(--xs-side, #f5f2eb); cursor: pointer; transition: border-color 0.15s ease;
      }
      .xah-item:hover { border-color: var(--xs-accent, #2d6a4f); }
      .xah-item.active { border-color: var(--xs-accent, #2d6a4f); background: var(--xs-accent-soft, rgba(45,106,79,0.12)); }
      .xah-item-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-weight: 600; }
      .xah-item-meta { font-size: 11px; color: var(--xs-muted, #6b6358); margin-top: 5px; display: flex; justify-content: space-between; }
      .xah-item-prev { font-size: 12px; color: var(--xs-muted, #6b6358); margin-top: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .xah-msg { padding: 8px 11px; border-radius: 10px; line-height: 1.58; word-break: break-word; font-size: 12.5px; position: relative; }
      .xah-msg-text { white-space: pre-wrap; }
      .xah-msg.user { background: var(--xs-accent-soft, rgba(45,106,79,0.12)); align-self: flex-end; max-width: 90%; border-radius: 12px 12px 4px 12px; }
      .xah-msg.assistant { background: var(--xs-side, #f3efe6); border: 1px solid var(--xs-border, #e2dcd0); align-self: flex-start; max-width: 96%; }
      .xah-banner { padding: 6px 12px; font-size: 11.5px; background: var(--xs-accent-soft, rgba(45,106,79,0.12)); color: var(--xs-accent, #2d6a4f); border-bottom: 1px solid var(--xs-border, #e2dcd0); display: flex; justify-content: space-between; align-items: center; }
      .xah-search-wrap {
        display: flex; align-items: center; gap: 6px; padding: 8px 12px;
        background: var(--xs-side, #f3efe6); border-bottom: 1px solid var(--xs-border, #e2dcd0);
      }
      .xah-search-input {
        flex: 1; min-width: 0; padding: 6px 10px; border-radius: 8px;
        border: 1px solid var(--xs-border, #d8d0c2); background: var(--xs-bg, #fff);
        color: var(--xs-text, #1a1816); font-size: 12px; outline: none; font-family: inherit;
      }
      .xah-search-input:focus { border-color: var(--xs-accent, #2d6a4f); }
      .xah-hl { background: var(--xs-accent-soft, rgba(45,106,79,0.22)); color: var(--xs-accent, #1b4332); padding: 0 2px; border-radius: 3px; font-weight: 600; }
      .xin-ai-msg-actions {
        display: flex; align-items: center; gap: 6px; margin-top: 2px;
        opacity: 0.78; transition: opacity 0.15s ease;
      }
      .xin-ai-msg-actions:hover { opacity: 1; }
      .xin-ai-copy-btn {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 3px 9px; border-radius: 6px; font-size: 11.5px; line-height: 1.5;
        border: 1px solid var(--xs-border, rgba(128,128,128,0.28));
        background: var(--xs-side, rgba(245,242,235,0.85)); color: var(--xs-muted, #5c564d);
        cursor: pointer; transition: all 0.15s ease; font-family: inherit;
      }
      .xin-ai-copy-btn:hover { border-color: var(--xs-accent, #2d6a4f); color: var(--xs-accent, #2d6a4f); }
      .xin-ai-copy-btn.copied { border-color: var(--xs-accent, #2d6a4f); color: var(--xs-accent, #2d6a4f); background: var(--xs-accent-soft, rgba(45,106,79,0.12)); }
      .xin-svg-ico {
        width: 13px; height: 13px; flex-shrink: 0;
        stroke: currentColor; fill: none; stroke-width: 1.7;
        stroke-linecap: round; stroke-linejoin: round;
      }
      .xin-user-ctx-wrap {
        margin-bottom: 5px;
      }
      .xin-user-ctx-chip {
        display: inline-flex; align-items: center; gap: 4px;
        max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        padding: 2px 7px; border-radius: 999px;
        font-size: 11px; line-height: 1.4; font-weight: 500;
        color: var(--xs-accent, #2d6a4f);
        background: var(--xs-bg, #fbfaf6);
        border: 1px solid var(--xs-border, #d8d0c2);
        cursor: pointer; user-select: none;
        transition: border-color 0.15s ease;
      }
      .xin-user-ctx-chip:hover {
        border-color: var(--xs-accent, #2d6a4f);
      }
      .xin-user-ctx-snippet {
        display: none;
        margin-top: 5px; padding: 6px 8px; border-radius: 7px;
        font-size: 11.5px; line-height: 1.5;
        color: var(--xs-muted, #5c564d);
        background: var(--xs-bg, #fbfaf6);
        border: 1px solid var(--xs-border, #e2dcd0);
        border-left: 2px solid var(--xs-accent, #2d6a4f);
        white-space: pre-wrap; word-break: break-word;
        max-height: 120px; overflow-y: auto;
      }
      .xin-user-ctx-snippet.open { display: block; }
      .xin-steps-toggle {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        width: 100%; padding: 6px 10px; border: none;
        background: var(--xs-side, #f3efe6); color: var(--xs-muted, #6b6358);
        font-family: inherit; font-size: 11.5px; font-weight: 500;
        cursor: pointer; text-align: left;
        border-bottom: 1px solid var(--xs-border, #e2dcd0);
        transition: color 0.15s ease, background-color 0.15s ease;
      }
      .xin-steps-toggle:hover {
        color: var(--xs-accent, #2d6a4f);
        background: var(--xs-accent-soft, rgba(45,106,79,0.08));
      }
      .xin-steps-collapsed > .xin-steps-toggle {
        border-bottom: none !important;
      }
      .xin-steps-collapsed > :not(.xin-steps-toggle) {
        display: none !important;
      }
    `;
    document.head.appendChild(style);
  }

  function mountUI() {
    if (document.getElementById('xin-ai-hist-fab') || !document.querySelector('meta[name="ol-ExposedSettings"]')) return;
    injectStyles();

    const COPY_SVG = '<svg class="xin-svg-ico" viewBox="0 0 16 16"><rect x="5" y="5" width="8.5" height="8.5" rx="1.5"/><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5"/></svg>';

    const newFab = document.createElement('button');
    newFab.id = 'xin-ai-new-fab';
    newFab.type = 'button';
    newFab.title = isZhLocale() ? '开始新的 AI 对话' : 'Start a new AI chat';
    newFab.textContent = isZhLocale() ? '新对话' : 'New';

    const fab = document.createElement('button');
    fab.id = 'xin-ai-hist-fab';
    fab.type = 'button';
    fab.title = isZhLocale() ? '查看本项目 MongoDB 持久化 AI 历史会话' : 'View MongoDB-synced AI chat history';
    fab.textContent = isZhLocale() ? '历史' : 'History';

    const drawer = document.createElement('div');
    drawer.id = 'xin-ai-hist-drawer';
    drawer.innerHTML = `
      <div class="xah-head">
        <span id="xah-title">${isZhLocale() ? '历史会话' : 'History'}</span>
        <div style="display:flex;gap:5px;align-items:center;flex-shrink:0;">
          <button id="xah-close" class="xah-btn" type="button">${isZhLocale() ? '返回' : 'Back'}</button>
        </div>
      </div>
      <div id="xah-banner" class="xah-banner" style="display:none;"></div>
      <div id="xah-search-wrap" class="xah-search-wrap">
        <input id="xah-search" class="xah-search-input" type="search" placeholder="${isZhLocale() ? '搜索历史会话标题或聊天内容…' : 'Search history titles or messages…'}" autocomplete="off" />
        <button id="xah-search-clear" class="xah-btn" type="button" style="display:none;">${isZhLocale() ? '清空' : 'Clear'}</button>
      </div>
      <div id="xah-body" class="xah-body"></div>
    `;

    function dockInsideAssistantPanel() {
      const panel = document.querySelector('[data-assistant-panel]');
      if (!panel) return false;
      const actions = panel.querySelector('.rail-panel-header-actions');
      if (actions) {
        if (fab.parentElement !== actions) actions.insertBefore(fab, actions.firstChild);
        if (newFab.parentElement !== actions) actions.insertBefore(newFab, fab);
      }
      if (drawer.parentElement !== panel) {
        panel.appendChild(drawer);
      }
      // Keep native "Start new chat" button synced in case it is triggered programmatically
      const nativeNewBtn = panel.querySelector('.rail-panel-header-actions button[aria-label*="新聊天"], .rail-panel-header-actions button[aria-label*="新建"], .rail-panel-header-actions button[aria-label*="new chat" i]');
      if (nativeNewBtn && !nativeNewBtn.dataset.xinBound) {
        nativeNewBtn.dataset.xinBound = '1';
        nativeNewBtn.addEventListener('click', () => {
          userExplicitlyStartedNew = true;
          loadedContextThread = null;
          currentThreadId = genId();
          sessionStorage.setItem(THREAD_KEY, currentThreadId);
          drawer.classList.remove('open');
          fab.classList.remove('open');
          updateBanner();
        });
      }
      return true;
    }
    let autoRestoreState = 'idle'; // 'idle' | 'loading' | 'done'
    let userExplicitlyStartedNew = false;

    async function tryAutoRestoreLatest() {
      if (autoRestoreState !== 'idle' || userExplicitlyStartedNew) return;
      const chat = findNativeChat();
      if (!chat) return;
      if (Array.isArray(chat.messages) && chat.messages.length > 0) {
        autoRestoreState = 'done';
        return;
      }
      autoRestoreState = 'loading';
      try {
        const listResp = await origFetch(`/workbench/threads?projectId=${PROJECT_ID}`, { cache: 'no-store' });
        if (!listResp.ok) { autoRestoreState = 'done'; return; }
        const listData = await listResp.json();
        const threads = listData.threads || [];
        if (!threads.length || userExplicitlyStartedNew) { autoRestoreState = 'done'; return; }
        const latest = threads[0];
        const detailResp = await origFetch(`/workbench/threads/${encodeURIComponent(latest.threadId)}?projectId=${PROJECT_ID}`, { cache: 'no-store' });
        if (!detailResp.ok) { autoRestoreState = 'done'; return; }
        const { thread } = await detailResp.json();
        if (!thread || !Array.isArray(thread.messages) || thread.messages.length === 0 || userExplicitlyStartedNew) {
          autoRestoreState = 'done';
          return;
        }
        const liveChat = findNativeChat();
        if (liveChat && (!Array.isArray(liveChat.messages) || liveChat.messages.length === 0)) {
          loadedContextThread = thread;
          currentThreadId = thread.threadId;
          sessionStorage.setItem(THREAD_KEY, currentThreadId);
          setNativeChatMessages(thread.messages);
          updateBanner();
        }
        autoRestoreState = 'done';
      } catch (_) {
        autoRestoreState = 'done';
      }
    }

    dockInsideAssistantPanel();
    tryAutoRestoreLatest();
    const dockObserver = new MutationObserver(() => {
      dockInsideAssistantPanel();
      if (autoRestoreState === 'idle') tryAutoRestoreLatest();
    });
    dockObserver.observe(document.body, { childList: true, subtree: true });

    const bodyEl = drawer.querySelector('#xah-body');
    const titleEl = drawer.querySelector('#xah-title');
    const bannerEl = drawer.querySelector('#xah-banner');
    const searchWrap = drawer.querySelector('#xah-search-wrap');
    const searchInput = drawer.querySelector('#xah-search');
    const searchClear = drawer.querySelector('#xah-search-clear');
    let searchTimer = null;
    let currentQuery = '';

    function highlightText(text, q) {
      const safe = escHtml(text || '');
      if (!q) return safe;
      const escQ = escHtml(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return safe.replace(new RegExp(`(${escQ})`, 'gi'), '<mark class="xah-hl">$1</mark>');
    }

    async function copyToClipboard(text) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          return true;
        }
      } catch (_) {}
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        return true;
      } catch (_) {
        return false;
      }
    }

    function getMessageForTurn(turnEl) {
      try {
        const f = getFiberFromEl(turnEl);
        const msgId = f && f.key;
        const chat = findNativeChat();
        if (chat && Array.isArray(chat.messages)) {
          let msg = msgId ? chat.messages.find(m => m && String(m.id) === String(msgId)) : null;
          if (!msg) {
            const parent = turnEl.parentElement;
            if (parent) {
              const idx = Array.from(parent.children).indexOf(turnEl);
              if (idx >= 0 && chat.messages[idx]) msg = chat.messages[idx];
            }
          }
          if (msg) return msg;
        }
      } catch (_) {}
      return null;
    }

    function getRawAssistantTextForTurn(turnEl) {
      const msg = getMessageForTurn(turnEl);
      if (msg && msg.role === 'assistant') {
        const raw = extractMsgText(msg);
        if (raw) return raw;
      }
      const mdNodes = turnEl.querySelectorAll('[style*="overflow-wrap"]');
      if (mdNodes.length) {
        return Array.from(mdNodes).map(n => n.innerText.trim()).filter(Boolean).join('\n\n');
      }
      return (turnEl.innerText || '').trim();
    }

    function updateStepsToggleLabel(stepsBox, toggle) {
      const zh = isZhLocale();
      const count = Array.from(stepsBox.children).filter(el => !el.classList.contains('xin-steps-toggle')).length;
      const collapsed = stepsBox.classList.contains('xin-steps-collapsed');
      const left = zh ? `思考与检索（${count} 步）` : `Steps (${count})`;
      const right = collapsed ? (zh ? '展开 ▾' : 'Expand ▾') : (zh ? '折叠 ▴' : 'Collapse ▴');
      const nextHtml = `<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${left}</span><span style="flex-shrink:0;white-space:nowrap;opacity:.85;">${right}</span>`;
      if (toggle.innerHTML !== nextHtml) toggle.innerHTML = nextHtml;
    }

    function injectAiCopyButtons() {
      const panel = document.querySelector('[data-assistant-panel]');
      if (!panel) return;
      const scrollBox = panel.querySelector('.overflow-auto');
      if (!scrollBox) return;
      const zh = isZhLocale();
      Array.from(scrollBox.children).forEach(turnEl => {
        if (!turnEl || turnEl.nodeType !== 1) return;
        if (turnEl.classList.contains('mt-auto')) return; // StarterPrompts

        // 1. UserMessage: show attached selection file + line chip (click to preview selected text)
        const userBubble = turnEl.querySelector('.align-self-end');
        if (userBubble) {
          if (!userBubble.querySelector('.xin-user-ctx-wrap')) {
            const msg = getMessageForTurn(turnEl);
            const ctx = parseEditorContext(msg);
            if (ctx) {
              const wrap = document.createElement('div');
              wrap.className = 'xin-user-ctx-wrap';
              const chip = document.createElement('span');
              chip.className = 'xin-user-ctx-chip';
              chip.title = `${ctx.fullPath} (${zh ? '点击展开/收起划词原文' : 'Click to toggle selected text'})`;
              chip.textContent = `${ctx.fileName} · ${zh ? '第' + ctx.lineLabel + '行' : 'L' + ctx.lineLabel}`;
              const snip = document.createElement('div');
              snip.className = 'xin-user-ctx-snippet';
              snip.textContent = ctx.snippet;
              chip.addEventListener('click', (e) => {
                e.stopPropagation();
                snip.classList.toggle('open');
              });
              wrap.appendChild(chip);
              if (ctx.snippet) wrap.appendChild(snip);
              userBubble.insertBefore(wrap, userBubble.firstChild);
            }
          }
          return;
        }

        // 2. AssistantMessage: add collapsible toggle on reasoning/tool steps cards
        turnEl.querySelectorAll('.rounded.overflow-hidden').forEach(stepsBox => {
          // Skip SourceLinks cards inside a ToolCard (nested)
          if (stepsBox.parentElement && stepsBox.parentElement.closest('.rounded.overflow-hidden')) return;
          const stepRows = Array.from(stepsBox.children).filter(el => !el.classList.contains('xin-steps-toggle'));
          if (stepRows.length === 0) return;
          const isRunning = !!stepsBox.querySelector('.spinner-border') || (stepsBox.textContent || '').includes('思考中');
          let toggle = stepsBox.querySelector(':scope > .xin-steps-toggle');
          if (!toggle) {
            toggle = document.createElement('button');
            toggle.type = 'button';
            toggle.className = 'xin-steps-toggle';
            toggle.addEventListener('click', (e) => {
              e.stopPropagation();
              stepsBox.dataset.xinUserToggled = '1';
              stepsBox.classList.toggle('xin-steps-collapsed');
              updateStepsToggleLabel(stepsBox, toggle);
            });
            stepsBox.insertBefore(toggle, stepsBox.firstChild);
          }
          // Auto-collapse multi-step thinking cards once reply prose exists and not running (never auto-hide edit proposals)
          const hasProseNow = !!turnEl.querySelector('[style*="overflow-wrap"], p, pre, ul, ol');
          const hasEditProposal = !!stepsBox.querySelector('[data-tool-call="propose_edit"]');
          if (!stepsBox.dataset.xinUserToggled && !isRunning && !hasEditProposal && hasProseNow && stepRows.length >= 2) {
            stepsBox.classList.add('xin-steps-collapsed');
          }
          updateStepsToggleLabel(stepsBox, toggle);
        });

        // 3. AssistantMessage: inject copy button
        const hasProse = turnEl.querySelector('[style*="overflow-wrap"], p, pre, ul, ol');
        if (!hasProse) return;
        if (turnEl.querySelector('.xin-ai-msg-actions')) return;

        const bar = document.createElement('div');
        bar.className = 'xin-ai-msg-actions';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'xin-ai-copy-btn';
        btn.title = zh ? '复制此条 AI 回复（保留原始 Markdown / LaTeX 公式）' : 'Copy AI response (raw Markdown / LaTeX)';
        btn.innerHTML = `${COPY_SVG}<span>${zh ? '复制回复' : 'Copy'}</span>`;
        btn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const text = getRawAssistantTextForTurn(turnEl);
          if (!text) return;
          const ok = await copyToClipboard(text);
          if (ok) {
            const lbl = btn.querySelector('span');
            btn.classList.add('copied');
            if (lbl) lbl.textContent = zh ? '已复制' : 'Copied';
            setTimeout(() => {
              btn.classList.remove('copied');
              if (lbl) lbl.textContent = zh ? '复制回复' : 'Copy';
            }, 1600);
          }
        });
        bar.appendChild(btn);
        turnEl.appendChild(bar);
      });
    }

    function startCopyButtonObserver() {
      let scheduled = false;
      const run = () => {
        scheduled = false;
        injectAiCopyButtons();
      };
      const mo = new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(run);
      });
      mo.observe(document.body, { childList: true, subtree: true });
      run();
    }

    function updateBanner() {
      if (loadedContextThread) {
        fab.classList.add('linked');
        bannerEl.style.display = 'flex';
        bannerEl.innerHTML = `<span>已挂载续聊：${escHtml(loadedContextThread.title)}</span><button id="xah-unlink" class="xah-btn" type="button">解除</button>`;
        bannerEl.querySelector('#xah-unlink').onclick = () => {
          userExplicitlyStartedNew = true;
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

    async function loadList(qOverride) {
      if (typeof qOverride === 'string') currentQuery = qOverride;
      searchWrap.style.display = 'flex';
      searchClear.style.display = currentQuery ? 'inline-block' : 'none';
      titleEl.textContent = isZhLocale() ? '历史会话' : 'History';
      bodyEl.innerHTML = '<div style="opacity:.65;text-align:center;padding:24px;">正在读取历史会话…</div>';
      try {
        const qs = currentQuery ? `&q=${encodeURIComponent(currentQuery)}` : '';
        const r = await origFetch(`/workbench/threads?projectId=${PROJECT_ID}${qs}`);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const data = await r.json();
        const threads = data.threads || [];
        if (threads.length === 0) {
          bodyEl.innerHTML = currentQuery
            ? `<div style="opacity:.65;text-align:center;padding:30px;">未找到包含「${escHtml(currentQuery)}」的历史会话。</div>`
            : '<div style="opacity:.65;text-align:center;padding:30px;">暂无历史会话。<br/>在右侧 AI 助手发一条消息，即会自动存入 MongoDB 跨设备同步。</div>';
          return;
        }
        bodyEl.innerHTML = threads.map(t => `
          <div class="xah-item ${t.threadId === currentThreadId ? 'active' : ''}" data-tid="${escHtml(t.threadId)}">
            <div class="xah-item-top">
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${highlightText(t.title, currentQuery)}</span>
              <span style="display:flex;gap:4px;flex-shrink:0;">
                <button class="xah-btn xah-ren" data-tid="${escHtml(t.threadId)}" title="重命名">重命名</button>
                <button class="xah-btn xah-del" data-tid="${escHtml(t.threadId)}" title="删除">删除</button>
              </span>
            </div>
            <div class="xah-item-prev">${highlightText(t.preview || '', currentQuery)}</div>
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
      searchWrap.style.display = 'none';
      bodyEl.innerHTML = '<div style="opacity:.65;text-align:center;padding:24px;">正在加载对话详情…</div>';
      try {
        const r = await origFetch(`/workbench/threads/${encodeURIComponent(tid)}?projectId=${PROJECT_ID}`);
        const { thread } = await r.json();
        titleEl.textContent = thread.title || '历史会话';
        const msgs = (thread.messages || []).map(msg => ({ role: msg.role, text: extractMsgText(msg), ctx: parseEditorContext(msg) })).filter(x => x.text);
        const lastRaw = (thread.messages || []).at(-1);
        const wasInterrupted = !!(lastRaw && lastRaw.role === 'assistant' && Array.isArray(lastRaw.parts) && (
          lastRaw.parts.some(p => p && ((typeof p.type === 'string' && p.type.startsWith('tool-')) || p.type === 'dynamic-tool') && p.state !== 'output-available' && p.state !== 'output-error' && p.state !== 'output-denied')
          || !extractMsgText(lastRaw)
        ));
        const msgsHtml = msgs.map((m, idx) => {
          const ctxHtml = (m.role === 'user' && m.ctx)
            ? `<div class="xin-user-ctx-wrap"><span class="xin-user-ctx-chip" title="${escHtml(m.ctx.fullPath)}">${escHtml(m.ctx.fileName)} · 第${escHtml(m.ctx.lineLabel)}行</span></div>`
            : '';
          return `<div class="xah-msg ${m.role === 'user' ? 'user' : 'assistant'}">${ctxHtml}<div class="xah-msg-text">${highlightText(m.text, currentQuery)}</div>${m.role === 'assistant' ? `<div style="margin-top:6px;display:flex;justify-content:flex-end;"><button class="xah-btn xah-copy-msg" data-idx="${idx}" type="button">复制</button></div>` : ''}</div>`;
        }).join('');

        bodyEl.innerHTML = `
          <div style="display:flex;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
            <button id="xah-back" class="xah-btn" type="button">← 返回列表</button>
            <button id="xah-continue" class="xah-btn primary" type="button" style="flex:1;">${wasInterrupted ? '恢复中断并继续' : '带入此上下文续聊'}</button>
          </div>
          ${wasInterrupted ? '<div style="font-size:11.5px;color:var(--xs-accent,#2d6a4f);background:var(--xs-accent-soft,rgba(45,106,79,0.1));padding:6px 9px;border-radius:8px;margin-bottom:4px;">检测到上次输出中途中断，点击上方按钮将自动修复中断步骤并继续生成。</div>' : ''}
          ${msgsHtml || '<div style="opacity:.6;">（上次在工具读取阶段中断，尚未输出正文）</div>'}
        `;
        bodyEl.querySelector('#xah-back').onclick = () => loadList();
        bodyEl.querySelectorAll('.xah-copy-msg').forEach(btn => {
          btn.addEventListener('click', async () => {
            const idx = Number(btn.dataset.idx);
            const ok = await copyToClipboard(msgs[idx]?.text || '');
            if (ok) {
              btn.textContent = '已复制';
              setTimeout(() => { btn.textContent = '复制'; }, 1400);
            }
          });
        });
        bodyEl.querySelector('#xah-continue').onclick = () => {
          loadedContextThread = thread;
          currentThreadId = thread.threadId;
          sessionStorage.setItem(THREAD_KEY, currentThreadId);
          const triggerResume = () => {
            if (!wasInterrupted) return;
            const chat = findNativeChat();
            if (chat && typeof chat.sendMessage === 'function') {
              setTimeout(() => {
                try {
                  chat.sendMessage({ text: isZhLocale() ? '请接着刚才中断的地方继续完成。' : 'Please continue from where you were interrupted.', files: [] });
                } catch (_) {}
              }, 150);
            }
          };
          const hydrated = setNativeChatMessages(thread.messages || []);
          if (!hydrated) {
            const aiBtn = document.querySelector('button[aria-label*="AI" i], button[title*="AI" i]');
            if (aiBtn) {
              aiBtn.click();
              setTimeout(() => {
                setNativeChatMessages(thread.messages || []);
                triggerResume();
              }, 280);
            }
          } else {
            triggerResume();
          }
          updateBanner();
          drawer.classList.remove('open');
          fab.classList.remove('open');
        };
      } catch (err) {
        bodyEl.innerHTML = `<div style="color:#c0392b;padding:16px;">加载失败：${escHtml(err.message)}</div>`;
      }
    }

    newFab.addEventListener('click', (e) => {
      e.stopPropagation();
      userExplicitlyStartedNew = true;
      loadedContextThread = null;
      currentThreadId = genId();
      sessionStorage.setItem(THREAD_KEY, currentThreadId);
      setNativeChatMessages([]);
      const nativeNewBtn = document.querySelector('[data-assistant-panel] .rail-panel-header-actions button[aria-label*="新聊天"], [data-assistant-panel] .rail-panel-header-actions button[aria-label*="new chat" i]');
      if (nativeNewBtn) nativeNewBtn.click();
      updateBanner();
      drawer.classList.remove('open');
      fab.classList.remove('open');
    });
    fab.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !drawer.classList.contains('open');
      drawer.classList.toggle('open', willOpen);
      fab.classList.toggle('open', willOpen);
      if (willOpen) loadList();
    });
    drawer.querySelector('#xah-close').onclick = () => {
      drawer.classList.remove('open');
      fab.classList.remove('open');
    };
    drawer.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', (e) => {
      if (!drawer.contains(e.target) && !fab.contains(e.target)) {
        drawer.classList.remove('open');
        fab.classList.remove('open');
      }
    });
    window.addEventListener('xin-ai-history-refresh', () => {
      if (drawer.classList.contains('open')) loadList();
    });

    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      const val = searchInput.value.trim();
      searchClear.style.display = val ? 'inline-block' : 'none';
      searchTimer = setTimeout(() => loadList(val), 220);
    });
    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      loadList('');
      searchInput.focus();
    });

    updateBanner();
    startAiI18nObserver();
    startCopyButtonObserver();
    mountBottomDock();
  }

  // === Unified Bottom Dock: (1) AI Assistant Bottom Docking + (2) Second .tex Reference Split ===
  function mountBottomDock() {
    if (document.getElementById('xin-bottom-dock')) return;
    const zh = isZhLocale();
    const HEIGHT_KEY = `xin_bottom_dock_h_${PROJECT_ID}`;
    const REF_DOC_KEY = `xin_bottom_ref_doc_${PROJECT_ID}`;

    const splitter = document.createElement('div');
    splitter.id = 'xin-bottom-splitter';
    splitter.title = zh ? '上下拖动调节高度' : 'Drag to resize height';

    const dock = document.createElement('div');
    dock.id = 'xin-bottom-dock';
    const savedH = localStorage.getItem(HEIGHT_KEY);
    if (savedH) dock.style.height = savedH;

    dock.innerHTML = `
      <div id="xin-bottom-tabs">
        <button type="button" class="xbd-tab" data-btab="ai">${zh ? 'AI 助手' : 'AI Assistant'}</button>
        <button type="button" class="xbd-tab" data-btab="ref">${zh ? '对照文件' : 'Reference'}</button>
      </div>
      <div id="xin-bottom-ai-slot"></div>
      <div id="xin-bottom-ref-pane">
        <div class="xbr-head">
          <select id="xbr-select" class="xbr-select" title="${zh ? '选择要在底部对照查看的文件' : 'Choose reference file'}"></select>
          <input id="xbr-search" class="xbr-search" type="search" placeholder="${zh ? '搜索此文件…' : 'Search file…'}" autocomplete="off" />
          <span style="flex:1;"></span>
          <button id="xbr-edit" class="xbr-btn" type="button" title="${zh ? '在上方主编辑器中打开此文件' : 'Open in main editor'}">${zh ? '编辑' : 'Edit'}</button>
          <button id="xbr-refresh" class="xbr-btn" type="button">${zh ? '刷新' : 'Reload'}</button>
          <button id="xbr-copy" class="xbr-btn" type="button">${zh ? '复制' : 'Copy'}</button>
          <button id="xbr-close" class="xbr-btn" type="button" title="${zh ? '关闭底部对照' : 'Close'}">✕</button>
        </div>
        <div id="xbr-code" class="xbr-code"></div>
      </div>
    `;

    const tabsEl = dock.querySelector('#xin-bottom-tabs');
    const aiSlot = dock.querySelector('#xin-bottom-ai-slot');
    const refPane = dock.querySelector('#xin-bottom-ref-pane');
    const selectEl = dock.querySelector('#xbr-select');
    const searchEl = dock.querySelector('#xbr-search');
    const codeEl = dock.querySelector('#xbr-code');

    let aiDockedBottom = false;
    let refOpen = false;
    let activeTab = 'ref'; // 'ai' | 'ref'
    let savedAiParent = null;
    let savedAiHost = null;
    let currentRefText = '';
    let docsCache = [];

    function ensureDockMounted() {
      const container = document.querySelector('.ide-redesign-editor-container');
      if (!container) return false;
      if (splitter.parentElement !== container) container.appendChild(splitter);
      if (dock.parentElement !== container) container.appendChild(dock);
      return true;
    }

    function syncDockUI() {
      const anyOpen = aiDockedBottom || refOpen;
      document.documentElement.setAttribute('data-xin-bottom-open', anyOpen ? '1' : '0');
      if (!anyOpen) document.documentElement.removeAttribute('data-xin-bottom-open');
      document.documentElement.toggleAttribute('data-xin-ai-bottom', aiDockedBottom);

      if (aiDockedBottom && refOpen) {
        tabsEl.classList.add('visible');
      } else {
        tabsEl.classList.remove('visible');
        if (aiDockedBottom) activeTab = 'ai';
        else if (refOpen) activeTab = 'ref';
      }

      aiSlot.classList.toggle('active', aiDockedBottom && activeTab === 'ai');
      refPane.classList.toggle('active', refOpen && activeTab === 'ref');
      tabsEl.querySelectorAll('.xbd-tab').forEach(b => b.classList.toggle('active', b.dataset.btab === activeTab));

      const aiBtn = document.getElementById('xin-ai-dock-bottom-btn');
      if (aiBtn) aiBtn.classList.toggle('active', aiDockedBottom);
      const refBtn = document.getElementById('xin-ref-split-btn');
      if (refBtn) refBtn.classList.toggle('active', refOpen);

      setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
    }

    // --- 1. AI Assistant Bottom Docking ---
    function dockAiToBottom() {
      if (!ensureDockMounted()) return;
      const panel = document.querySelector('[data-assistant-panel]');
      if (!panel || !panel.parentElement) return;
      const host = panel.parentElement;
      if (!aiDockedBottom) {
        savedAiHost = host;
        savedAiParent = host.parentElement;
        aiSlot.appendChild(host);
        aiDockedBottom = true;
        activeTab = 'ai';
        // If AI was docked in left sidebar, switch the left sidebar cleanly to File Tree so no blank column remains
        if (savedAiParent && savedAiParent.closest('[id^="ide-redesign-sidebar-panel-"]')) {
          const ftTab =
            document.querySelector('[role="tab"][aria-label*="文件"], [role="tab"][aria-label*="File" i]') ||
            document.querySelector('.ide-rail-tab-link');
          if (ftTab) ftTab.click();
        }
        syncDockUI();
      }
    }

    function undockAiFromBottom() {
      if (!aiDockedBottom) return;
      aiDockedBottom = false;
      if (savedAiHost && savedAiParent && document.contains(savedAiParent)) {
        savedAiParent.appendChild(savedAiHost);
      } else if (savedAiHost) {
        const aiRailBtn = document.querySelector('[role="tab"][aria-label*="AI" i], button[aria-label*="AI" i]');
        if (aiRailBtn) {
          aiRailBtn.click();
          setTimeout(() => {
            const slot = document.querySelector('[id="ide-redesign-sidebar-panel-workbench"] .h-100');
            if (slot && savedAiHost) slot.appendChild(savedAiHost);
          }, 120);
        }
      }
      syncDockUI();
    }

    // --- 2. Bottom Reference File Split ---
    function collectDocsFromFiber() {
      const flatten = (folder, prefix = '') => {
        const out = [];
        for (const d of (folder.docs || [])) {
          if (d && d._id && d.name) out.push({ id: d._id, path: prefix + d.name });
        }
        for (const sub of (folder.folders || [])) {
          if (sub && sub.name) out.push(...flatten(sub, `${prefix}${sub.name}/`));
        }
        return out;
      };
      const anchors = [
        document.querySelector('.ide-redesign-editor-container'),
        document.querySelector('.ide-redesign-main'),
        document.querySelector('[data-assistant-panel]'),
      ].filter(Boolean);
      for (const el of anchors) {
        let f = getFiberFromEl(el);
        let depth = 0;
        while (f && depth < 120) {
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

    function highlightLatexLine(line, q) {
      let safe = escHtml(line);
      // Comments
      const comIdx = safe.indexOf('%');
      let body = safe, comment = '';
      if (comIdx !== -1 && (comIdx === 0 || safe[comIdx - 1] !== '\\')) {
        body = safe.slice(0, comIdx);
        comment = `<span class="xbr-com">${safe.slice(comIdx)}</span>`;
      }
      body = body.replace(/(\\[a-zA-Z@]+(?:\*)?)/g, '<span class="xbr-cmd">$1</span>');
      let out = body + comment;
      if (q) {
        const escQ = escHtml(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        out = out.replace(new RegExp(`(${escQ})`, 'gi'), '<mark class="xah-hl">$1</mark>');
      }
      return out || '&nbsp;';
    }

    function renderRefCode() {
      const q = searchEl.value.trim();
      const lines = (currentRefText || '').split('\n');
      codeEl.innerHTML = lines.map((ln, idx) =>
        `<div class="xbr-line"><span class="xbr-ln">${idx + 1}</span><span class="xbr-txt">${highlightLatexLine(ln, q)}</span></div>`
      ).join('');
      if (q) {
        const firstMark = codeEl.querySelector('mark');
        if (firstMark) firstMark.scrollIntoView({ block: 'center' });
      }
    }

    async function loadRefDoc(docId) {
      if (!docId) return;
      localStorage.setItem(REF_DOC_KEY, docId);
      codeEl.innerHTML = `<div style="padding:18px;opacity:.65;text-align:center;">${zh ? '正在加载文件内容…' : 'Loading file…'}</div>`;
      try {
        const r = await origFetch(`/project/${PROJECT_ID}/doc/${encodeURIComponent(docId)}/download`, { cache: 'no-store' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const ct = (r.headers.get('content-type') || '').toLowerCase();
        const raw = await r.text();
        if (ct.includes('application/json')) {
          try {
            const data = JSON.parse(raw);
            currentRefText = typeof data.message === 'string' ? data.message : raw;
          } catch (_) {
            currentRefText = raw;
          }
        } else {
          currentRefText = raw;
        }
        renderRefCode();
      } catch (err) {
        codeEl.innerHTML = `<div style="padding:18px;color:#c0392b;">${zh ? '加载失败：' : 'Failed: '}${escHtml(err.message)}</div>`;
      }
    }

    function populateDocSelect() {
      const docs = collectDocsFromFiber();
      if (docs.length) docsCache = docs;
      if (!docsCache.length) {
        selectEl.innerHTML = `<option value="">${zh ? '（未找到可读取文件）' : '(No docs)'}</option>`;
        return;
      }
      const prev = selectEl.value || localStorage.getItem(REF_DOC_KEY) || '';
      selectEl.innerHTML = docsCache.map(d =>
        `<option value="${escHtml(d.id)}">${escHtml(d.path)}</option>`
      ).join('');
      if (prev && docsCache.some(d => d.id === prev)) {
        selectEl.value = prev;
      } else {
        // Default to a different file than the currently active tab if possible
        const activeTabName = (document.querySelector('.editor-file-tab.tab-selected')?.textContent || '').trim();
        const other = docsCache.find(d => !activeTabName || !d.path.endsWith(activeTabName));
        selectEl.value = (other || docsCache[0]).id;
      }
    }

    function toggleRefSplit() {
      if (!ensureDockMounted()) return;
      if (refOpen && activeTab === 'ref') {
        refOpen = false;
        syncDockUI();
        return;
      }
      refOpen = true;
      activeTab = 'ref';
      syncDockUI();
      populateDocSelect();
      if (selectEl.value) loadRefDoc(selectEl.value);
    }

    // Event bindings for bottom dock
    tabsEl.querySelectorAll('.xbd-tab').forEach(b => {
      b.addEventListener('click', () => {
        activeTab = b.dataset.btab;
        syncDockUI();
      });
    });
    selectEl.addEventListener('change', () => loadRefDoc(selectEl.value));
    searchEl.addEventListener('input', () => renderRefCode());
    function openDocInMainEditor(docId) {
      if (!docId) return;
      const docObj = docsCache.find(d => d.id === docId);
      // Try native EditorManagerContext.openDoc via React Fiber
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
              v.openDoc({ _id: docId, id: docId, name: (docObj && docObj.path.split('/').pop()) || '' });
              return;
            } catch (_) {}
          }
          f = f.return;
          depth++;
        }
      }
      // Fallback: click matching file item in File Tree DOM
      if (docObj) {
        const base = docObj.path.split('/').pop();
        const items = document.querySelectorAll('.file-tree-list .entity-name');
        for (const it of items) {
          if ((it.textContent || '').trim() === base) {
            it.click();
            return;
          }
        }
      }
    }

    dock.querySelector('#xbr-edit').addEventListener('click', () => openDocInMainEditor(selectEl.value));
    dock.querySelector('#xbr-refresh').addEventListener('click', () => loadRefDoc(selectEl.value));
    dock.querySelector('#xbr-copy').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const sel = window.getSelection ? window.getSelection().toString() : '';
      const ok = await copyToClipboard(sel || currentRefText);
      if (ok) {
        btn.textContent = zh ? '已复制' : 'Copied';
        setTimeout(() => { btn.textContent = zh ? '复制' : 'Copy'; }, 1400);
      }
    });
    dock.querySelector('#xbr-close').addEventListener('click', () => {
      refOpen = false;
      syncDockUI();
    });

    // Vertical drag resizing
    let dragging = false, startY = 0, startH = 0;
    splitter.addEventListener('mousedown', (e) => {
      e.preventDefault();
      dragging = true;
      startY = e.clientY;
      startH = dock.getBoundingClientRect().height;
      splitter.classList.add('dragging');
      document.body.style.cursor = 'row-resize';
      document.body.style.userSelect = 'none';
    });
    document.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const container = dock.parentElement;
      const maxH = container ? container.getBoundingClientRect().height * 0.75 : window.innerHeight * 0.7;
      const nextH = Math.max(150, Math.min(maxH, startH + (startY - e.clientY)));
      dock.style.height = Math.round(nextH) + 'px';
    });
    document.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      splitter.classList.remove('dragging');
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      localStorage.setItem(HEIGHT_KEY, dock.style.height);
      window.dispatchEvent(new Event('resize'));
    });

    // Inject buttons:
    // (a) "底部对照分屏" button next to search/zen button in .ol-cm-toolbar
    // (b) "停靠到底部" button inside [data-assistant-panel] .rail-panel-header-actions
    const SPLIT_BOTTOM_SVG = '<svg viewBox="0 0 16 16"><rect x="2" y="2.5" width="12" height="11" rx="1.5"/><line x1="2" y1="9.5" x2="14" y2="9.5"/></svg>';
    const DOCK_BOTTOM_SVG = '<svg viewBox="0 0 16 16"><rect x="2" y="2.5" width="12" height="11" rx="1.5"/><rect x="2.5" y="9.5" width="11" height="3.5" fill="currentColor" opacity="0.35" stroke="none"/><line x1="2" y1="9.5" x2="14" y2="9.5"/></svg>';

    function injectDockButtons() {
      // (a) Editor toolbar button for Reference File Split
      const toolbar = document.querySelector('.ol-cm-toolbar');
      if (toolbar && !toolbar.querySelector('#xin-ref-split-btn')) {
        const zenBtn = toolbar.querySelector('#xin-zen-btn');
        const searchBtn = toolbar.querySelector('button[aria-label*="搜索"], button[aria-label*="查找"], button[aria-label*="Search" i], button[aria-label*="Find" i]');
        const anchor = zenBtn || searchBtn;
        const host = (anchor && anchor.parentElement) || toolbar.lastElementChild || toolbar;
        const btn = document.createElement('button');
        btn.id = 'xin-ref-split-btn';
        btn.type = 'button';
        btn.className = refOpen ? 'active' : '';
        btn.title = zh ? '底部对照分屏（同时查看另一个 .tex 文件）' : 'Bottom Reference Split';
        btn.setAttribute('aria-label', btn.title);
        btn.innerHTML = SPLIT_BOTTOM_SVG;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleRefSplit();
        });
        if (anchor && anchor.parentElement === host) {
          anchor.insertAdjacentElement('afterend', btn);
        } else {
          host.appendChild(btn);
        }
      }

      // (b) AI Assistant header button for Bottom Docking
      const panel = document.querySelector('[data-assistant-panel]');
      if (panel) {
        const actions = panel.querySelector('.rail-panel-header-actions');
        if (actions && !actions.querySelector('#xin-ai-dock-bottom-btn')) {
          const btn = document.createElement('button');
          btn.id = 'xin-ai-dock-bottom-btn';
          btn.type = 'button';
          btn.className = aiDockedBottom ? 'active' : '';
          btn.title = zh ? '停靠到底部 / 恢复侧栏' : 'Dock to bottom / restore sidebar';
          btn.setAttribute('aria-label', btn.title);
          btn.innerHTML = DOCK_BOTTOM_SVG;
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (aiDockedBottom) undockAiFromBottom();
            else dockAiToBottom();
          });
          // Insert right after our 历史 button if present
          const histBtn = actions.querySelector('#xin-ai-hist-fab');
          if (histBtn) histBtn.insertAdjacentElement('afterend', btn);
          else actions.insertBefore(btn, actions.firstChild);
        }
        // If user clicks native left/right dock or close while AI is docked bottom, cleanly undock first
        actions?.querySelectorAll('button').forEach(b => {
          if (b.id === 'xin-ai-hist-fab' || b.id === 'xin-ai-dock-bottom-btn' || b.dataset.xinUndockBound) return;
          const lbl = (b.getAttribute('aria-label') || '').toLowerCase();
          if (lbl.includes('左') || lbl.includes('右') || lbl.includes('left') || lbl.includes('right') || lbl.includes('关闭') || lbl.includes('close')) {
            b.dataset.xinUndockBound = '1';
            b.addEventListener('click', () => {
              if (aiDockedBottom) undockAiFromBottom();
            }, true);
          }
        });
      }
    }

    injectDockButtons();
    const mo = new MutationObserver(() => injectDockButtons());
    mo.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountUI);
  else mountUI();
})();
