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
