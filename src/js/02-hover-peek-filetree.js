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
