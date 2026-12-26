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
