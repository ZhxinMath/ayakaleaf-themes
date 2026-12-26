import crypto from 'node:crypto'
import logger from '@overleaf/logger'
import { getCollectionInternal } from '../../../../app/src/infrastructure/mongodb.mjs'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'
import AuthorizationManager from '../../../../app/src/Features/Authorization/AuthorizationManager.mjs'
import DocumentUpdaterHandler from '../../../../app/src/Features/DocumentUpdater/DocumentUpdaterHandler.mjs'
import ProjectEntityHandler from '../../../../app/src/Features/Project/ProjectEntityHandler.mjs'
import ProjectGetter from '../../../../app/src/Features/Project/ProjectGetter.mjs'
import EditorController from '../../../../app/src/Features/Editor/EditorController.mjs'
import ProjectCreationHandler from '../../../../app/src/Features/Project/ProjectCreationHandler.mjs'

const COLLECTION = 'workbench_templates'
let indexEnsured = false

async function getTemplatesCol() {
  const col = await getCollectionInternal(COLLECTION)
  if (!indexEnsured) {
    indexEnsured = true
    col
      .createIndex({ userId: 1, createdAt: -1 })
      .catch(err => logger.warn({ err }, 'workbench_templates index creation failed'))
    col
      .createIndex({ userId: 1, id: 1 }, { unique: true })
      .catch(err => logger.warn({ err }, 'workbench_templates unique index creation failed'))
  }
  return col
}

const COMMON_BIB = `@article{bakry1985diffusions,
  title   = {Diffusions hypercontractives},
  author  = {Bakry, Dominique and {\\'E}mery, Michel},
  journal = {S{\\'e}minaire de Probabilit{\\'e}s XIX 1983/84},
  pages   = {177--206},
  year    = {1985},
  publisher = {Springer}
}

@article{gross1975logarithmic,
  title   = {Logarithmic {S}obolev inequalities},
  author  = {Gross, Leonard},
  journal = {American Journal of Mathematics},
  volume  = {97},
  number  = {4},
  pages   = {1061--1083},
  year    = {1975}
}

@inproceedings{ho2020denoising,
  title     = {Denoising Diffusion Probabilistic Models},
  author    = {Ho, Jonathan and Jain, Ajay and Abbeel, Pieter},
  booktitle = {Advances in Neural Information Processing Systems (NeurIPS)},
  volume    = {33},
  pages     = {6840--6851},
  year      = {2020}
}

@article{abraham2015gromacs,
  title   = {{GROMACS}: High performance molecular simulations through multi-level parallelism from laptops to supercomputers},
  author  = {Abraham, Mark James and Murtola, Teemu and Schulz, Roland and P{\\'a}ll, Szil{\\'a}rd and Smith, Jeremy C. and Hess, Berk and Lindahl, Erik},
  journal = {SoftwareX},
  volume  = {1--2},
  pages   = {19--25},
  year    = {2015}
}
`

const BUILTIN_TEMPLATES = [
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
    files: {
      'arxiv.sty': `\\NeedsTeXFormat{LaTeX2e}
\\ProvidesPackage{arxiv}[2026/01/01 Clean Modern arXiv Preprint Style]

\\RequirePackage[verbose=true,letterpaper]{geometry}
\\AtBeginDocument{
  \\newgeometry{
    textheight=9in,
    textwidth=6.4in,
    top=1in,
    headheight=14pt,
    headsep=25pt,
    footskip=30pt
  }
}

\\widowpenalty=10000
\\clubpenalty=10000
\\flushbottom
\\sloppy

\\newcommand{\\headeright}{A Preprint}
\\newcommand{\\undertitle}{A Preprint}
\\newcommand{\\shorttitle}{\\@title}

\\RequirePackage{fancyhdr}
\\fancyhf{}
\\pagestyle{fancy}
\\renewcommand{\\headrulewidth}{0.4pt}
\\fancyheadoffset{0pt}
\\rhead{\\scshape \\footnotesize \\headeright}
\\chead{\\shorttitle}
\\cfoot{\\thepage}

\\def\\keywordname{{\\bfseries \\emph{Keywords}}}%
\\def\\keywords#1{\\par\\addvspace\\medskipamount{\\rightskip=0pt plus1cm
\\def\\and{\\ifhmode\\unskip\\nobreak\\fi\\ $\\cdot$
}\\noindent\\keywordname\\enspace\\ignorespaces#1\\par}}

\\renewcommand{\\normalsize}{%
  \\@setfontsize\\normalsize\\@xpt\\@xipt
  \\abovedisplayskip      7\\p@ \\@plus 2\\p@ \\@minus 5\\p@
  \\abovedisplayshortskip \\z@ \\@plus 3\\p@
  \\belowdisplayskip      \\abovedisplayskip
  \\belowdisplayshortskip 4\\p@ \\@plus 3\\p@ \\@minus 3\\p@
}
\\normalsize

\\providecommand{\\maketitle}{}
\\renewcommand{\\maketitle}{%
  \\par
  \\begingroup
    \\renewcommand{\\thefootnote}{\\fnsymbol{footnote}}
    \\renewcommand{\\@makefnmark}{\\hbox to \\z@{$^{\\scriptscriptstyle\\@thefnmark}$\\hss}}
    \\long\\def\\@makefntext##1{%
      \\parindent 1em\\noindent
      \\hbox to 1.8em{\\hss $\\m@th ^{\\scriptscriptstyle\\@thefnmark}$}##1
    }
    \\thispagestyle{empty}
    \\@maketitle
    \\@thanks
  \\endgroup
  \\let\\maketitle\\relax
  \\let\\thanks\\relax
}

\\newcommand{\\@toptitlebar}{
  \\hrule height 2\\p@
  \\vskip 0.24in
  \\vskip -\\parskip%
}
\\newcommand{\\@bottomtitlebar}{
  \\vskip 0.26in
  \\vskip -\\parskip
  \\hrule height 2\\p@
  \\vskip 0.09in%
}

\\providecommand{\\@maketitle}{}
\\renewcommand{\\@maketitle}{%
  \\vbox{%
    \\hsize\\textwidth
    \\linewidth\\hsize
    \\vskip 0.1in
    \\@toptitlebar
    \\centering
    {\\LARGE\\scshape \\@title\\par}
    \\@bottomtitlebar
    \\textsc{\\undertitle}\\\\
    \\vskip 0.1in
    \\def\\And{%
      \\end{tabular}\\hfil\\linebreak[0]\\hfil%
      \\begin{tabular}[t]{c}\\bf\\rule{\\z@}{24\\p@}\\ignorespaces%
    }
    \\def\\AND{%
      \\end{tabular}\\hfil\\linebreak[4]\\hfil%
      \\begin{tabular}[t]{c}\\bf\\rule{\\z@}{24\\p@}\\ignorespaces%
    }
    \\begin{tabular}[t]{c}\\bf\\rule{\\z@}{24\\p@}\\@author\\end{tabular}%
    \\vskip 0.3in \\@minus 0.1in \\center{\\@date}   \\vskip 0.2in
  }
}

\\renewenvironment{abstract}
{
  \\centerline
  {\\large \\bfseries \\scshape Abstract}
  \\begin{quote}
}
{
  \\end{quote}
}
\\endinput
`,
      'main.tex': `\\documentclass[11pt]{article}
\\usepackage{arxiv}
\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage{lmodern}
\\usepackage{microtype}
\\usepackage{amsmath,amssymb,amsfonts,amsthm,mathtools}
\\usepackage{booktabs}
\\usepackage{graphicx}
\\usepackage{tikz}
\\usepackage[numbers,sort&compress]{natbib}
\\usepackage[colorlinks=true,linkcolor=blue!60!black,citecolor=teal!65!black,urlcolor=blue!60!black]{hyperref}
\\usepackage[nameinlink,capitalize]{cleveref}

% Theorem environments (compatible with Ayakaleaf Visual Mode light cards)
\\theoremstyle{plain}
\\newtheorem{theorem}{Theorem}[section]
\\newtheorem{lemma}[theorem]{Lemma}
\\newtheorem{proposition}[theorem]{Proposition}
\\newtheorem{corollary}[theorem]{Corollary}
\\theoremstyle{definition}
\\newtheorem{definition}[theorem]{Definition}
\\newtheorem{assumption}[theorem]{Assumption}
\\theoremstyle{remark}
\\newtheorem{remark}[theorem]{Remark}

% Custom mathematical macros
\\newcommand{\\R}{\\mathbb{R}}
\\newcommand{\\E}{\\mathbb{E}}
\\newcommand{\\dd}{\\,\\mathrm{d}}

\\title{Quantitative Convergence Bounds for Symmetric Markov Diffusion Semigroups}
\\renewcommand{\\shorttitle}{Convergence Bounds for Diffusion Semigroups}
\\renewcommand{\\headeright}{arXiv Preprint}

\\author{
  First Author \\\\
  Department of Mathematics \\\\
  Research Group on Analysis \\& Scientific Computing \\\\
  \\texttt{author@example.edu}
  \\And
  Co-Author Name \\\\
  Institute for Advanced Study \\\\
  \\texttt{coauthor@example.edu}
}
\\date{\\today}

\\begin{document}
\\maketitle

\\begin{abstract}
We present a clean, self-contained template for arXiv preprints featuring modern typography, modular section files, structured mathematical environments, and publication-grade tables. Using curvature-dimension inequalities \\cite{bakry1985diffusions,gross1975logarithmic}, we illustrate how sharp exponential decay bounds transfer naturally to score-based generative models \\cite{ho2020denoising}.
\\end{abstract}

\\keywords{Diffusion Semigroups \\and Logarithmic Sobolev Inequality \\and Hypercontractivity \\and arXiv Preprint}

\\input{sections/01-introduction}
\\input{sections/02-main-results}

\\bibliographystyle{unsrtnat}
\\bibliography{references}

\\end{document}
`,
      'sections/01-introduction.tex': `% !TeX root = ../main.tex
\\section{Introduction}
\\label{sec:intro}

Markov diffusion semigroups $(P_t)_{t \\ge 0}$ provide a unifying geometric and analytical language connecting partial differential equations, probability theory, and modern generative modeling \\cite{bakry1985diffusions,ho2020denoising}.

\\begin{definition}[Relative Entropy and Fisher Information]
\\label{def:entropy}
Let $\\mu$ be a probability measure on $\\R^d$. For any smooth positive density $f \\colon \\R^d \\to (0,\\infty)$ with $\\int f \\dd\\mu = 1$, define
\\begin{equation}
  \\label{eq:entropy-fisher}
  \\mathrm{Ent}_{\\mu}(f) := \\int_{\\R^d} f \\log f \\dd\\mu,
  \\qquad
  \\mathcal{I}_{\\mu}(f) := \\int_{\\R^d} \\frac{\\|\\nabla f\\|^2}{f} \\dd\\mu.
\\end{equation}
\\end{definition}
`,
      'sections/02-main-results.tex': `% !TeX root = ../main.tex
\\section{Main Theoretical Results}
\\label{sec:results}

We establish exponential entropy contraction under positive Bakry--{\\'E}mery curvature.

\\begin{theorem}[Exponential Entropy Decay]
\\label{thm:decay}
Suppose the diffusion generator $L$ satisfies the curvature-dimension condition $\\mathrm{CD}(\\rho, \\infty)$ for some $\\rho > 0$. Then for every $t \\ge 0$ and positive $f \\in \\mathcal{A}$,
\\begin{equation}
  \\label{eq:exp-decay}
  \\mathrm{Ent}_{\\mu}(P_t f) \\le e^{-2\\rho t} \\,\\mathrm{Ent}_{\\mu}(f).
\\end{equation}
\\end{theorem}

\\begin{proof}
Differentiating $\\phi(t) = \\mathrm{Ent}_{\\mu}(P_t f)$ along the semigroup yields $\\phi'(t) = -\\mathcal{I}_{\\mu}(P_t f)$. Applying the logarithmic Sobolev inequality $\\mathrm{Ent}_{\\mu}(g) \\le \\frac{1}{2\\rho} \\mathcal{I}_{\\mu}(g)$ from \\cite{gross1975logarithmic} and Gr{\\"o}nwall's lemma immediately gives \\cref{eq:exp-decay}.
\\end{proof}

\\begin{table}[htbp]
  \\centering
  \\caption{Comparison of functional inequalities and implied tail concentration.}
  \\label{tab:comparison}
  \\begin{tabular}{@{}llll@{}}
    \\toprule
    Inequality & Parameter & Semigroup Decay & Concentration Tail \\\\
    \\midrule
    Poincar{\\'e} (Spectral Gap) & $\\lambda_1 > 0$ & $\\mathrm{Var}_{\\mu}(P_t f) \\le e^{-2\\lambda_1 t}\\mathrm{Var}_{\\mu}(f)$ & Sub-exponential \\\\
    Log-Sobolev (LSI) & $\\rho > 0$ & $\\mathrm{Ent}_{\\mu}(P_t f) \\le e^{-2\\rho t}\\mathrm{Ent}_{\\mu}(f)$ & Sub-Gaussian \\\\
    \\bottomrule
  \\end{tabular}
\\end{table}
`,
      'references.bib': COMMON_BIB,
    },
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
    files: {
      'main.tex': `\\documentclass[11pt,reqno]{amsart}
\\usepackage[margin=1.18in]{geometry}
\\usepackage[T1]{fontenc}
\\usepackage{lmodern}
\\usepackage{microtype}
\\usepackage{mathtools,amssymb,amsthm,bm}
\\usepackage{enumitem}
\\usepackage[colorlinks=true,linkcolor=blue!60!black,citecolor=teal!65!black,urlcolor=blue!60!black]{hyperref}
\\usepackage[capitalize,nameinlink]{cleveref}

\\numberwithin{equation}{section}

% Standard AMS Theorem Hierarchy
\\theoremstyle{plain}
\\newtheorem{theorem}{Theorem}[section]
\\newtheorem{proposition}[theorem]{Proposition}
\\newtheorem{lemma}[theorem]{Lemma}
\\newtheorem{corollary}[theorem]{Corollary}

\\theoremstyle{definition}
\\newtheorem{definition}[theorem]{Definition}
\\newtheorem{assumption}[theorem]{Assumption}
\\newtheorem{example}[theorem]{Example}

\\theoremstyle{remark}
\\newtheorem{remark}[theorem]{Remark}

% Mathematical Operator & Delimiter Macros
\\newcommand{\\R}{\\mathbb{R}}
\\newcommand{\\C}{\\mathbb{C}}
\\newcommand{\\N}{\\mathbb{N}}
\\newcommand{\\Z}{\\mathbb{Z}}
\\newcommand{\\E}{\\mathbb{E}}
\\newcommand{\\Prob}{\\mathbb{P}}
\\newcommand{\\dd}{\\,\\mathrm{d}}
\\DeclareMathOperator{\\Ent}{Ent}
\\DeclareMathOperator{\\Var}{Var}
\\DeclareMathOperator{\\supp}{supp}
\\DeclareMathOperator{\\tr}{tr}
\\DeclarePairedDelimiter{\\norm}{\\lVert}{\\rVert}
\\DeclarePairedDelimiter{\\abs}{\\lvert}{\\rvert}
\\DeclarePairedDelimiterX{\\inner}[2]{\\langle}{\\rangle}{#1, #2}

\\title[Spectral Gaps and Hypercontractivity]{Spectral Gaps, Hypercontractivity, and Logarithmic Sobolev Inequalities}

\\author{First Author}
\\address{Department of Mathematics, University Research Institute}
\\email{author@example.edu}

\\subjclass[2020]{Primary 60J60, 47D07; Secondary 35K15, 49N90}
\\keywords{Markov semigroups, hypercontractivity, logarithmic Sobolev inequality, spectral gap}
\\date{\\today}

\\begin{document}

\\begin{abstract}
We investigate quantitative equivalence properties between logarithmic Sobolev inequalities and hypercontractive smoothing for symmetric Markov diffusion operators. Sharp constants are recovered via semigroup interpolation.
\\end{abstract}

\\maketitle

\\section{Preliminaries and Carr{\\'e} du Champ}
\\label{sec:prelim}

Let $(M, \\mu, L)$ be a symmetric Markov triple with carr{\\'e} du champ operator
\\begin{equation}
  \\label{eq:carre}
  \\Gamma(f, g) := \\frac{1}{2}\\bigl(L(fg) - f Lg - g Lf\\bigr), \\qquad f, g \\in \\mathcal{A}.
\\end{equation}

\\begin{proposition}[Gross Hypercontractivity \\cite{gross1975logarithmic}]
\\label{prop:gross}
Assume $\\Ent_{\\mu}(f^2) \\le \\frac{2}{\\rho}\\int_M \\Gamma(f,f) \\dd\\mu$ holds for all $f \\in \\mathcal{A}$. Then for every $1 < p < q < \\infty$ and $t > 0$ satisfying $e^{2\\rho t} \\ge (q-1)/(p-1)$,
\\begin{equation}
  \\norm{P_t f}_{L^q(\\mu)} \\le \\norm{f}_{L^p(\\mu)}.
\\end{equation}
\\end{proposition}

\\begin{proof}
Set $q(s) = 1 + (p-1)e^{2\\rho s}$ for $s \\in [0, t]$ and differentiate $\\log \\norm{P_s f}_{L^{q(s)}(\\mu)}$ with respect to $s$. Applying the logarithmic Sobolev inequality to $g = (P_s f)^{q(s)/2}$ shows that the derivative is non-positive.
\\end{proof}

\\begin{remark}
Linearizing \\cref{prop:gross} around constant functions $f = 1 + \\varepsilon h$ with $\\int_M h \\dd\\mu = 0$ immediately yields the Poincar{\\'e} spectral gap $\\lambda_1(-L) \\ge \\rho$ \\cite{bakry1985diffusions}.
\\end{remark}

\\bibliographystyle{amsplain}
\\bibliography{references}

\\end{document}
`,
      'references.bib': COMMON_BIB,
    },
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
    files: {
      'mlpreprint.sty': `\\NeedsTeXFormat{LaTeX2e}
\\ProvidesPackage{mlpreprint}[2026/01/01 Clean ML Conference & Preprint Style]

\\newif\\if@mlanon\\@mlanonfalse
\\DeclareOption{preprint}{\\@mlanonfalse}
\\DeclareOption{submission}{\\@mlanontrue}
\\ProcessOptions\\relax

\\RequirePackage[letterpaper,top=1.0in,bottom=1.0in,left=1.25in,right=1.25in]{geometry}
\\RequirePackage{lineno}
\\RequirePackage{fancyhdr}

\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{5.5pt}

\\if@mlanon
  \\linenumbers
\\fi

\\newcommand{\\@mlnotice}{%
  \\if@mlanon
    Anonymous submission under double-blind review.%
  \\else
    Preprint. Work in progress.%
  \\fi
}

\\renewcommand{\\maketitle}{%
  \\par
  \\begingroup
    \\thispagestyle{empty}
    \\vbox{%
      \\hsize\\textwidth
      \\linewidth\\hsize
      \\vskip 0.08in
      \\hrule height 3.2pt
      \\vskip 0.22in
      \\centering
      {\\LARGE\\bfseries \\@title\\par}
      \\vskip 0.22in
      \\hrule height 1pt
      \\vskip 0.22in
      \\if@mlanon
        {\\bf Anonymous Author(s)}\\\\
        Affiliation / Address withheld for double-blind review%
      \\else
        \\begin{tabular}[t]{c}\\bf \\@author\\end{tabular}%
      \\fi
      \\vskip 0.22in
    }
    \\renewcommand{\\thefootnote}{}
    \\footnotetext{\\@mlnotice}
    \\renewcommand{\\thefootnote}{\\arabic{footnote}}
  \\endgroup
}

\\renewenvironment{abstract}{%
  \\centerline{\\large\\bfseries Abstract}
  \\vspace{0.4ex}
  \\begin{quote}
}{%
  \\end{quote}
  \\vspace{1ex}
}
\\endinput
`,
      'main.tex': `\\documentclass[10pt]{article}
% Switch [preprint] to [submission] for double-blind anonymous review with line numbers!
\\usepackage[preprint]{mlpreprint}

\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage{lmodern}
\\usepackage{microtype}
\\usepackage{amsmath,amssymb,amsthm,mathtools,bm}
\\usepackage{booktabs,multirow}
\\usepackage{algorithm}
\\usepackage{algpseudocode}
\\usepackage{tikz}
\\usepackage[round]{natbib}
\\usepackage[colorlinks=true,linkcolor=blue!60!black,citecolor=teal!65!black,urlcolor=blue!60!black]{hyperref}
\\usepackage[capitalize]{cleveref}

\\newtheorem{theorem}{Theorem}[section]
\\newtheorem{proposition}[theorem]{Proposition}
\\newtheorem{lemma}[theorem]{Lemma}
\\theoremstyle{definition}
\\newtheorem{definition}[theorem]{Definition}
\\theoremstyle{remark}
\\newtheorem{remark}[theorem]{Remark}

\\title{Non-Asymptotic Mixing Guarantees for Discretized Langevin Monte Carlo}

\\author{
  First Author \\quad Second Author \\\\[3pt]
  \\normalfont Department of Mathematics \\& Machine Learning Lab \\\\
  \\texttt{\\{author1, author2\\}@example.edu}
}

\\begin{document}
\\maketitle

\\begin{abstract}
Sampling from high-dimensional log-concave and log-Sobolev target distributions via discretized Langevin dynamics requires balancing step-size discretization bias against exponential entropy contraction \\cite{bakry1985diffusions,ho2020denoising}. We establish sharp non-asymptotic Kullback--Leibler convergence bounds under smoothness and $\\mathrm{CD}(\\rho, \\infty)$ conditions.
\\end{abstract}

\\section{Introduction}
Overdamped Langevin Monte Carlo discretizes the stochastic differential equation $\\mathrm{d}X_t = -\\nabla U(X_t)\\,\\mathrm{d}t + \\sqrt{2}\\,\\mathrm{d}B_t$, whose invariant measure is $\\pi(x) \\propto e^{-U(x)}$ \\cite{bakry1985diffusions,gross1975logarithmic}.

\\section{Method and Algorithm}

\\begin{algorithm}[htbp]
  \\caption{Variance-Reduced Proximal Langevin Sampler}
  \\label{alg:langevin}
  \\begin{algorithmic}[1]
    \\Require Potential gradient $\\nabla U$, step size $\\eta > 0$, horizon $K$, initial draw $x_0 \\sim \\mu_0$
    \\For{$k = 0, 1, \\dots, K - 1$}
      \\State Sample isotropic Gaussian noise $\\xi_k \\sim \\mathcal{N}(0, I_d)$
      \\State Compute drift update $x_{k+1} \\gets x_k - \\eta \\nabla U(x_k) + \\sqrt{2\\eta}\\,\\xi_k$
    \\EndFor
    \\Ensure Approximate posterior sample $x_K$
  \\end{algorithmic}
\\end{algorithm}

\\begin{proposition}[One-Step KL Contraction Bound]
\\label{prop:kl-step}
Assume $\\pi \\propto e^{-U}$ satisfies a logarithmic Sobolev inequality with constant $\\rho > 0$ and $\\nabla U$ is $L$-Lipschitz. For $0 < \\eta \\le \\frac{\\rho}{4L^2}$, the iterate law $\\mu_k$ satisfies $\\mathrm{KL}(\\mu_K \\,\\|\\, \\pi) \\le e^{-\\rho \\eta K}\\,\\mathrm{KL}(\\mu_0 \\,\\|\\, \\pi) + \\frac{8 d L^2 \\eta}{\\rho}$.
\\end{proposition}

\\begin{proof}
Interpolating a single Euler--Maruyama step along a continuous auxiliary It\\^o process and applying de Bruijn's identity together with the $\\mathrm{LSI}(\\rho)$ Fisher-information bound yields the stated recurrence.
\\end{proof}

\\section{Experiments}

\\begin{table}[htbp]
  \\centering
  \\caption{Quantitative comparison across Langevin samplers on $d=128$ posterior benchmarks (mean $\\pm$ std over 5 seeds).}
  \\label{tab:ablation}
  \\begin{tabular}{@{}lccc@{}}
    \\toprule
    Sampler & Effective Sample Size ($\\uparrow$) & Sliced $W_2$ ($\\downarrow$) & Gradient Evals ($\\downarrow$) \\\\
    \\midrule
    Euler ULA ($\\eta = 10^{-2}$) & $64.2 \\pm 1.8$ & $0.146 \\pm 0.004$ & $500$ \\\\
    Midpoint ULA ($\\eta = 10^{-2}$) & $81.5 \\pm 2.1$ & $0.089 \\pm 0.003$ & $1000$ \\\\
    \\textbf{ProximalVR-LMC (Ours)} & $\\mathbf{96.4 \\pm 0.7}$ & $\\mathbf{0.042 \\pm 0.002}$ & $\\mathbf{500}$ \\\\
    \\bottomrule
  \\end{tabular}
\\end{table}

\\bibliographystyle{plainnat}
\\bibliography{references}

\\appendix
\\section{Additional Proofs}
Supplementary derivations and hyperparameter settings can be placed here.

\\end{document}
`,
      'references.bib': COMMON_BIB,
    },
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
    files: {
      'main.tex': `% Switch [journal] to [conference] for IEEE conference proceedings
\\documentclass[journal]{IEEEtran}

\\usepackage[T1]{fontenc}
\\usepackage{cite}
\\usepackage{amsmath,amssymb,amsfonts,amsthm}
\\usepackage{algorithm}
\\usepackage{algpseudocode}
\\usepackage{booktabs}
\\usepackage{tikz}
\\usetikzlibrary{arrows.meta,positioning}
\\usepackage[colorlinks=true,linkcolor=blue!60!black,citecolor=blue!60!black,urlcolor=blue!60!black]{hyperref}

\\newtheorem{theorem}{Theorem}
\\newtheorem{proposition}{Proposition}
\\newtheorem{lemma}{Lemma}
\\theoremstyle{definition}
\\newtheorem{definition}{Definition}
\\theoremstyle{remark}
\\newtheorem{remark}{Remark}

\\begin{document}

\\title{High-Throughput Distributed Simulation and Real-Time Control Architecture}

\\author{First~Author,~\\IEEEmembership{Member,~IEEE,}
        and~Second~Author,~\\IEEEmembership{Fellow,~IEEE}%
\\thanks{Manuscript prepared in Ayakaleaf Pro Workbench.}%
\\thanks{The authors are with the School of Mathematical Sciences and Computing, University Institute (e-mail: author@example.edu).}}

\\markboth{IEEE Transactions Preprint,~2026}%
{Author \\MakeLowercase{\\textit{et al.}}: High-Throughput Distributed Simulation Architecture}

\\maketitle

\\begin{abstract}
This template uses the official \\texttt{IEEEtran} two-column layout for IEEE Transactions and conferences. It demonstrates vector block diagrams, theorem-proof formatting, algorithmic listings, and clean three-line benchmark tables \\cite{abraham2015gromacs,ho2020denoising}.
\\end{abstract}

\\begin{IEEEkeywords}
Distributed systems, stochastic control, diffusion processes, high-performance computing.
\\end{IEEEkeywords}

\\section{Introduction}
\\IEEEPARstart{M}{odern} scientific computing workloads combine partial differential equation solvers, molecular simulation engines \\cite{abraham2015gromacs}, and neural surrogates \\cite{ho2020denoising}.

\\begin{figure}[htbp]
  \\centering
  \\begin{tikzpicture}[
    node distance=0.8cm,
    box/.style={draw, rounded corners=3pt, fill=blue!4, minimum height=0.75cm, minimum width=2.0cm, font=\\footnotesize\\sffamily}
  ]
    \\node[box] (in) {State $x_t$};
    \\node[box, right=of in] (ctrl) {Estimator};
    \\node[box, right=of ctrl] (out) {Control $u_t^\\star$};
    \\draw[-{Latex[length=2mm]}, thick] (in) -- (ctrl);
    \\draw[-{Latex[length=2mm]}, thick] (ctrl) -- (out);
  \\end{tikzpicture}
  \\caption{Closed-loop estimation and optimal control pipeline.}
  \\label{fig:pipeline}
\\end{figure}

\\section{Stability Analysis}

\\begin{theorem}[Mean-Square Exponential Stability]
\\label{thm:stability}
If there exists a Lyapunov function $V(x)$ satisfying $\\mathcal{L}V(x) \\le -2\\rho V(x)$ for $\\rho > 0$, then $\\mathbb{E}[V(x_t)] \\le e^{-2\\rho t} V(x_0)$ for all $t \\ge 0$ \\cite{bakry1985diffusions}.
\\end{theorem}

\\begin{proof}
Apply Dynkin's formula to $e^{2\\rho t} V(x_t)$ and take expectations.
\\end{proof}

\\begin{table}[htbp]
  \\centering
  \\caption{Throughput and Latency Across Compute Nodes}
  \\label{tab:perf}
  \\begin{tabular}{@{}lcc@{}}
    \\toprule
    Configuration & Latency (ms) & Throughput (it/s) \\\\
    \\midrule
    Baseline TCP & $14.8$ & $412$ \\\\
    Zero-Copy Shared Memory & $\\mathbf{1.9}$ & $\\mathbf{2840}$ \\\\
    \\bottomrule
  \\end{tabular}
\\end{table}

\\bibliographystyle{IEEEtran}
\\bibliography{references}

\\end{document}
`,
      'references.bib': COMMON_BIB,
    },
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
    files: {
      'main.tex': `\\documentclass[11pt,a4paper,UTF8]{ctexart}
\\usepackage[margin=2.5cm]{geometry}
\\usepackage{amsmath,amssymb,amsfonts,amsthm,mathtools,bm}
\\usepackage{booktabs}
\\usepackage{graphicx}
\\usepackage{tikz}
\\usepackage[numbers,sort&compress]{natbib}
\\usepackage[colorlinks=true,linkcolor=teal!70!black,citecolor=teal!70!black,urlcolor=blue!65!black]{hyperref}

% 定理与证明环境（完美匹配编辑器「可视化」模式彩色轻卡片渲染）
\\theoremstyle{plain}
\\newtheorem{theorem}{定理}[section]
\\newtheorem{lemma}[theorem]{引理}
\\newtheorem{proposition}[theorem]{命题}
\\newtheorem{corollary}[theorem]{推论}
\\theoremstyle{definition}
\\newtheorem{definition}[theorem]{定义}
\\newtheorem{assumption}[theorem]{假设}
\\theoremstyle{remark}
\\newtheorem{remark}[theorem]{注记}

\\newcommand{\\R}{\\mathbb{R}}
\\newcommand{\\E}{\\mathbb{E}}
\\newcommand{\\dd}{\\,\\mathrm{d}}

\\title{\\textbf{泛函不等式与马尔可夫扩散半群的定量收敛性分析}\\\\[4pt]
{\\large Quantitative Convergence Analysis of Functional Inequalities and Diffusion Semigroups}}
\\author{第一作者 \\\\[2pt] {\\small 数学与科学计算课题组}}
\\date{\\today}

\\begin{document}
\\maketitle

\\begin{abstract}
本文给出中文与中英双语学术手稿的标准 \\texttt{XeLaTeX} 排版框架。模板采用分章节组织（\\texttt{sections/}），内置定理、引理、命题、定义与证明环境，在代码模式与可视化轻卡片模式下均具备清爽的阅读体验。

\\medskip
\\noindent\\textbf{关键词：}扩散半群；对数 Sobolev 不等式；超收缩性；科学计算

\\bigskip
\\noindent\\textbf{Abstract:} This template provides a clean \\texttt{XeLaTeX} setup for Chinese and bilingual academic manuscripts, fully compatible with Visual Mode theorem light-cards.

\\medskip
\\noindent\\textbf{Keywords:} Diffusion semigroups; logarithmic Sobolev inequality; hypercontractivity
\\end{abstract}

\\input{sections/01-intro}
\\input{sections/02-theory}

\\bibliographystyle{unsrtnat}
\\bibliography{references}

\\end{document}
`,
      'sections/01-intro.tex': `% !TeX root = ../main.tex
\\section{引言与研究背景}
\\label{sec:intro}

在现代概率论、偏微分方程与机器学习生成模型的交叉领域中，对称马尔可夫扩散半群 $(P_t)_{t \\ge 0}$ 的熵耗散速率刻画了系统向平衡态收敛的本质几何特征 \\cite{bakry1985diffusions,ho2020denoising}。

\\begin{definition}[相对熵与 Fisher 信息泛函]
\\label{def:ent}
设 $(M, \\mu)$ 为概率测度空间。对任意满足 $\\int_M f \\dd\\mu = 1$ 的正光滑密度函数 $f$，定义相对熵与 Fisher 信息分别为：
\\begin{equation}
  \\label{eq:ent-def}
  \\mathrm{Ent}_{\\mu}(f) := \\int_M f \\log f \\dd\\mu,
  \\qquad
  \\mathcal{I}_{\\mu}(f) := \\int_M \\frac{\\Gamma(f, f)}{f} \\dd\\mu.
\\end{equation}
\\end{definition}
`,
      'sections/02-theory.tex': `% !TeX root = ../main.tex
\\section{核心定理与数值指标对照}
\\label{sec:theory}

\\begin{theorem}[Bakry--Émery 指数熵衰减]
\\label{thm:be}
若扩散算子满足曲率维数条件 $\\mathrm{CD}(\\rho, \\infty)$ 且常数 $\\rho > 0$，则对任意 $t \\ge 0$，恒有
\\begin{equation}
  \\label{eq:be-decay}
  \\mathrm{Ent}_{\\mu}(P_t f) \\le e^{-2\\rho t} \\,\\mathrm{Ent}_{\\mu}(f).
\\end{equation}
\\end{theorem}

\\begin{proof}
对时间变量求导可得 $\\frac{\\mathrm{d}}{\\mathrm{d}t}\\mathrm{Ent}_{\\mu}(P_t f) = -\\mathcal{I}_{\\mu}(P_t f)$。代入常数为 $\\rho$ 的对数 Sobolev 不等式 \\cite{gross1975logarithmic} 并应用 Grönwall 引理即得式 \\eqref{eq:be-decay}。
\\end{proof}

\\begin{table}[htbp]
  \\centering
  \\caption{典型泛函不等式的收敛速率与集中性质对比}
  \\label{tab:ineq}
  \\begin{tabular}{@{}llll@{}}
    \\toprule
    泛函不等式 & 控制常数 & 半群收敛速率 & 尾部集中阶 \\\\
    \\midrule
    Poincaré 不等式 & 谱隙 $\\lambda_1 > 0$ & $L^2$ 方差指数衰减 & 亚指数集中 \\\\
    对数 Sobolev 不等式 & 曲率 $\\rho > 0$ & 相对熵指数衰减 & 亚高斯集中 \\\\
    \\bottomrule
  \\end{tabular}
\\end{table}
`,
      'references.bib': COMMON_BIB,
    },
  },

  {
    id: 'research-notes',
    name: '科研推导读书笔记 / 彩色定理讲义',
    enName: 'Research Derivation Notes & Lecture Handout (tcolorbox)',
    icon: '',
    category: '笔记与讲义',
    compiler: 'xelatex',
    featuredInMenu: true,
    tags: ['tcolorbox 彩色框', '文献精读/推导本', '跨页不断裂', 'XeLaTeX'],
    description: '专为日常公式推导、文献精读与课程讲义打造，编译出的 PDF 自带护眼松石绿定理框、靛蓝定义框与琥珀要点提示框（支持自动跨页）。',
    files: {
      'main.tex': `\\documentclass[11pt,a4paper,UTF8]{ctexart}
\\usepackage[margin=2.3cm]{geometry}
\\usepackage{amsmath,amssymb,amsthm,mathtools,bm}
\\usepackage{booktabs}
\\usepackage{enumitem}
\\usepackage[most]{tcolorbox}
\\tcbuselibrary{theorems,skins,breakable}
\\usepackage[colorlinks=true,linkcolor=teal!70!black,citecolor=teal!70!black,urlcolor=blue!65!black]{hyperref}

% 护眼学术风跨页彩色框环境
\\newtcbtheorem[number within=section]{thmBox}{核心定理}{%
  enhanced, breakable,
  colback=teal!4!white, colframe=teal!62!black,
  fonttitle=\\bfseries, boxrule=0.6pt, leftrule=3.2pt, arc=3pt
}{thm}

\\newtcbtheorem[number within=section]{defBox}{基本定义}{%
  enhanced, breakable,
  colback=blue!3!white, colframe=blue!55!black,
  fonttitle=\\bfseries, boxrule=0.6pt, leftrule=3.2pt, arc=3pt
}{def}

\\newtcolorbox{keyTakeaway}[1][推导要点与直觉]{%
  enhanced, breakable,
  colback=orange!6!white, colframe=orange!70!black,
  fonttitle=\\bfseries, title={#1},
  boxrule=0.6pt, leftrule=3.2pt, arc=3pt
}

% 快捷推导算子宏
\\newcommand{\\R}{\\mathbb{R}}
\\newcommand{\\E}{\\mathbb{E}}
\\newcommand{\\dd}{\\,\\mathrm{d}}
\\newcommand{\\KL}[2]{D_{\\mathrm{KL}}\\bigl(#1 \\,\\|\\, #2\\bigr)}
\\newcommand{\\grad}{\\nabla}

\\title{\\textbf{文献精读与公式推导讲义模板}}
\\author{科研工作台笔记}
\\date{\\today}

\\begin{document}
\\maketitle
\\tableofcontents
\\bigskip

\\section{问题设定与核心直觉}

\\begin{keyTakeaway}[核心物理/几何直觉]
将随机微分方程 $\\mathrm{d}X_t = -\\grad V(X_t)\\,\\mathrm{d}t + \\sqrt{2}\\,\\mathrm{d}B_t$ 视为概率测度空间 $\\mathcal{P}_2(\\R^d)$ 上关于 Wasserstein-2 度量的相对熵最速下降流（Jordan--Kinderlehrer--Otto 梯度流）。
\\end{keyTakeaway}

\\begin{defBox}{Wasserstein 梯度流与 Fokker--Planck 方程}{fp}
设势函数 $V \\in C^2(\\R^d)$ 满足 $e^{-V} \\in L^1(\\R^d)$，不变测度为 $\\mathrm{d}\\mu = Z^{-1} e^{-V(x)}\\,\\mathrm{d}x$。密度 $\\rho_t$ 满足连续性方程：
\\begin{equation}
  \\partial_t \\rho_t = \\grad \\cdot \\bigl(\\rho_t \\grad \\log(\\rho_t / \\mu)\\bigr).
\\end{equation}
\\end{defBox}

\\section{关键一步推导记录}

\\begin{thmBox}{自由能泛函的一阶耗散恒等式}{dissipation}
沿 Fokker--Planck 演化轨道，KL 散度 $\\KL{\\rho_t}{\\mu}$ 满足精确耗散率：
\\begin{equation}
  \\frac{\\mathrm{d}}{\\mathrm{d}t} \\KL{\\rho_t}{\\mu}
  = - \\int_{\\R^d} \\bigl\\|\\grad \\log \\frac{\\rho_t}{\\mu}\\bigr\\|^2 \\,\\mathrm{d}\\rho_t.
\\end{equation}
\\end{thmBox}

\\begin{proof}
利用分部积分将 $\\partial_t \\rho_t = \\grad \\cdot (\\rho_t v_t)$（其中速度场 $v_t = -\\grad \\log(\\rho_t/\\mu)$）代入 $\\frac{\\mathrm{d}}{\\mathrm{d}t}\\int \\rho_t \\log(\\rho_t/\\mu)\\dd x$，边界项在无穷远处消去，即得上式。
\\end{proof}

\\end{document}
`,
    },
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
    files: {
      'main.tex': `\\documentclass[aspectratio=169,10pt,UTF8]{ctexbeamer}

\\usepackage{amsmath,amssymb,mathtools,bm}
\\usepackage{booktabs}
\\usepackage{tikz}

% 极简松石绿 + 暖白护眼学术配色（与 Ayakaleaf 羊皮纸主题同色系）
\\definecolor{AyakaAccent}{HTML}{2D6A4F}
\\definecolor{AyakaDark}{HTML}{242321}
\\definecolor{AyakaPaper}{HTML}{FBF8F1}
\\definecolor{AyakaSoft}{HTML}{ECE7DA}
\\definecolor{AyakaWarn}{HTML}{B45309}

\\usetheme{default}
\\usefonttheme{professionalfonts}
\\setbeamertemplate{navigation symbols}{}

\\setbeamercolor{background canvas}{bg=AyakaPaper}
\\setbeamercolor{normal text}{fg=AyakaDark}
\\setbeamercolor{structure}{fg=AyakaAccent}
\\setbeamercolor{frametitle}{fg=AyakaAccent,bg=AyakaSoft}
\\setbeamercolor{title}{fg=AyakaAccent}
\\setbeamercolor{block title}{bg=AyakaAccent,fg=white}
\\setbeamercolor{block body}{bg=AyakaSoft,fg=AyakaDark}
\\setbeamercolor{block title alerted}{bg=AyakaWarn,fg=white}
\\setbeamercolor{block body alerted}{bg=AyakaSoft,fg=AyakaDark}

\\setbeamerfont{title}{size=\\LARGE,series=\\bfseries}
\\setbeamerfont{frametitle}{size=\\large,series=\\bfseries}

% 简洁学术底栏（作者 · 短标题 · 页码）
\\setbeamertemplate{footline}{%
  \\leavevmode%
  \\hbox{%
    \\begin{beamercolorbox}[wd=.33\\paperwidth,ht=2.4ex,dp=1ex,left]{normal text}%
      \\hspace{1.2em}\\scriptsize\\color{AyakaDark!65} \\insertshortauthor
    \\end{beamercolorbox}%
    \\begin{beamercolorbox}[wd=.34\\paperwidth,ht=2.4ex,dp=1ex,center]{normal text}%
      \\scriptsize\\color{AyakaDark!65} \\insertshorttitle
    \\end{beamercolorbox}%
    \\begin{beamercolorbox}[wd=.33\\paperwidth,ht=2.4ex,dp=1ex,right]{normal text}%
      \\scriptsize\\color{AyakaAccent}\\textbf{\\insertframenumber{} / \\inserttotalframenumber}\\hspace{1.4em}
    \\end{beamercolorbox}%
  }%
  \\vskip0pt%
}

\\title[泛函不等式与扩散半群]{对数 Sobolev 不等式与马尔可夫半群超收缩性}
\\subtitle{课题组周会汇报 / Academic Seminar}
\\author[汇报人]{第一作者}
\\institute{数学与科学计算课题组}
\\date{\\today}

\\begin{document}

\\begin{frame}[plain]
  \\titlepage
\\end{frame}

\\begin{frame}{汇报提纲 / Outline}
  \\tableofcontents
\\end{frame}

\\section{核心定理与几何直觉}

\\begin{frame}{双栏对照：曲率维数条件与指数熵耗散}
  \\begin{columns}[T,onlytextwidth]
    \\begin{column}{0.52\\textwidth}
      \\begin{block}{主要定理（Bakry--Émery 指数熵衰减）}
        若对称马尔可夫扩散半群满足 $\\mathrm{CD}(\\rho, \\infty)$（$\\rho > 0$），则对任意正光滑密度 $f$ 恒有：
        \\[
          \\mathrm{Ent}_{\\mu}(P_t f) \\le e^{-2\\rho t}\\,\\mathrm{Ent}_{\\mu}(f).
        \\]
      \\end{block}
      \\medskip
      \\begin{itemize}
        \\item \\textbf{Poincaré 不等式}：控制 $L^2$ 方差衰减与次指数尾界；
        \\item \\textbf{对数 Sobolev 不等式}：给出与维数无关的次高斯集中；
        \\item \\textbf{Gross 超收缩性}：等价刻画 $L^p \\to L^q$ 正则化光滑增益。
      \\end{itemize}
    \\end{column}
    \\begin{column}{0.44\\textwidth}
      \\centering
      \\begin{tikzpicture}[scale=0.88]
        \\draw[->,thick,AyakaDark!70] (0,0) -- (4.5,0) node[right,font=\\scriptsize] {$t$};
        \\draw[->,thick,AyakaDark!70] (0,0) -- (0,3.0) node[above,font=\\scriptsize] {$\\mathrm{Ent}_\\mu(P_t f)$};
        \\draw[very thick,AyakaAccent,domain=0:4.2,samples=60] plot (\\x, {2.55*exp(-0.68*\\x)});
        \\draw[dashed,AyakaWarn,thick] (1.6,0) node[below,font=\\scriptsize] {$t_0$} -- (1.6,{2.55*exp(-0.68*1.6)});
        \\fill[AyakaWarn] (1.6,{2.55*exp(-0.68*1.6)}) circle (2.2pt);
      \\end{tikzpicture}
      \\par\\smallskip
      {\\scriptsize 图：正曲率条件下相对熵随时间 $t$ 的指数收缩曲线}
    \\end{column}
  \\end{columns}
\\end{frame}

\\section{泛函不等式谱系与总结}

\\begin{frame}{三类经典泛函不等式定量对比}
  \\centering
  \\begin{tabular}{@{}lccc@{}}
    \\toprule
    泛函不等式 & 核心参数 & 半群收敛速率 & 测度集中尾界 \\\\
    \\midrule
    Poincaré 谱隙不等式 & $\\lambda_1 > 0$ & $\\mathrm{Var}_\\mu(P_t f) \\le e^{-2\\lambda_1 t}\\mathrm{Var}_\\mu(f)$ & 次指数衰减 \\\\
    对数 Sobolev 不等式 & $\\rho > 0$ & $\\mathrm{Ent}_\\mu(P_t f) \\le e^{-2\\rho t}\\mathrm{Ent}_\\mu(f)$ & 次高斯衰减 \\\\
    \\textbf{Gross 超收缩估计} & $\\mathbf{e^{2\\rho t} \\ge \\frac{q-1}{p-1}}$ & $\\mathbf{\\|P_t f\\|_{L^q} \\le \\|f\\|_{L^p}}$ & \\textbf{维数无关正则化} \\\\
    \\bottomrule
  \\end{tabular}

  \\bigskip
  \\begin{alertblock}{Take-Home Message}
    通过代数化的 $\\Gamma_2$ 曲率维数判据，可将微分几何中的 Ricci 曲率下界无缝转化为无穷维扩散半群的尖锐熵衰减常数。
  \\end{alertblock}
\\end{frame}

\\end{document}
`,
    },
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
    files: {
      'main.tex': `\\documentclass[11pt,a4paper]{article}
\\usepackage[margin=2.3cm]{geometry}
\\usepackage[T1]{fontenc}
\\usepackage{lmodern}
\\usepackage{microtype}
\\usepackage{authblk}
\\usepackage{lineno}
\\usepackage{amsmath,amssymb,amsthm,mathtools}
\\usepackage{booktabs}
\\usepackage{graphicx}
\\usepackage[super,sort&compress,comma]{natbib}
\\usepackage[colorlinks=true,linkcolor=blue!60!black,citecolor=teal!70!black,urlcolor=blue!60!black]{hyperref}

% Uncomment next line to enable peer-review line numbers:
\\linenumbers

\\renewcommand\\Affilfont{\\small\\itshape}

\\title{\\textbf{All-Atom Free-Energy Landscapes and Multi-Scale Dynamics of Ligand Binding}}

\\author[1,2]{First Author}
\\author[2]{Collaborator Two}
\\author[1,*]{Corresponding Author}

\\affil[1]{Center for Quantitative Biology \\& Scientific Computing}
\\affil[2]{Department of Mathematics and Applied Physics}
\\affil[*]{Correspondence: \\texttt{corresponding@example.edu}}
\\date{\\today}

\\begin{document}
\\maketitle

\\begin{abstract}
\\noindent High-throughput molecular dynamics simulations \\cite{abraham2015gromacs} combined with enhanced sampling reveal rare conformational transitions with atomic resolution. This manuscript template provides standard formatting for computational biology, bioinformatics, and physical chemistry preprints, including structured Main Text, Methods, Data Availability, and Supplementary Information sections.
\\end{abstract}

\\section*{Introduction}
Conformational transitions in biomolecular complexes span femtosecond bond vibrations to millisecond allosteric rearrangements \\cite{abraham2015gromacs,bakry1985diffusions}.

\\section*{Results}
Free-energy profiles $\\Delta G(\\xi) = -k_{\\mathrm{B}} T \\ln P(\\xi)$ along the reaction coordinate $\\xi$ demonstrate two metastable basins separated by a transition barrier of $6.4~\\mathrm{kcal\\,mol^{-1}}$.

\\begin{table}[htbp]
  \\centering
  \\caption{Equilibrium and kinetic parameters across simulation systems.}
  \\label{tab:md-summary}
  \\begin{tabular}{@{}lccc@{}}
    \\toprule
    System & Simulation Time ($\\mathrm{ns}$) & RMSD (\\AA) & $\\Delta G_{\\mathrm{bind}}$ ($\\mathrm{kcal\\,mol^{-1}}$) \\\\
    \\midrule
    Apo Wild-Type & $500 \\times 3$ & $1.42 \\pm 0.15$ & --- \\\\
    Holo Complex  & $500 \\times 3$ & $\\mathbf{1.08 \\pm 0.11}$ & $-9.84 \\pm 0.42$ \\\\
    \\bottomrule
  \\end{tabular}
\\end{table}

\\section*{Methods}
\\paragraph{Molecular Dynamics Setup.}
Simulations were performed in GROMACS \\cite{abraham2015gromacs} under periodic boundary conditions at $300~\\mathrm{K}$ and $1~\\mathrm{bar}$ using PME electrostatics and a $2~\\mathrm{fs}$ integration time step.

\\section*{Data and Code Availability}
Simulation input topologies, analysis scripts, and trajectories are available at \\url{https://example.org/repository}.

\\bibliographystyle{unsrtnat}
\\bibliography{references}

% ================= Supplementary Information =================
\\clearpage
\\nolinenumbers
\\setcounter{section}{0}
\\setcounter{figure}{0}
\\setcounter{table}{0}
\\setcounter{equation}{0}
\\renewcommand{\\thesection}{S\\arabic{section}}
\\renewcommand{\\thefigure}{S\\arabic{figure}}
\\renewcommand{\\thetable}{S\\arabic{table}}
\\renewcommand{\\theequation}{S\\arabic{equation}}

\\begin{center}
  {\\LARGE\\bfseries Supplementary Information}\\\\[6pt]
  {\\large All-Atom Free-Energy Landscapes and Multi-Scale Dynamics of Ligand Binding}
\\end{center}
\\bigskip

\\section{Convergence Diagnostics of Umbrella Sampling}
Supplementary figures (\\texttt{Fig.~S1}) and validation tables (\\texttt{Table~S1}) automatically use the \\texttt{S1, S2, ...} numbering scheme.

\\end{document}
`,
      'references.bib': COMMON_BIB,
    },
  },
]

function stripFilesForListing(tpl, isCustom = false) {
  return {
    id: tpl.id,
    name: tpl.name,
    enName: tpl.enName || '',
    icon: '',
    category: tpl.category || (isCustom ? '我的自定义模板' : '论文与预印本'),
    compiler: tpl.compiler || 'pdflatex',
    featuredInMenu: isCustom ? true : Boolean(tpl.featuredInMenu),
    isCustom,
    tags: Array.isArray(tpl.tags) ? tpl.tags : [],
    description: tpl.description || '',
    fileList: Object.keys(tpl.files || {}),
  }
}


export default {
  async listTemplates(req, res) {
    try {
      const userId = String(SessionManager.getLoggedInUserId(req.session) || '')
      let customList = []
      if (userId) {
        try {
          const col = await getTemplatesCol()
          customList = await col.find({ userId }).sort({ createdAt: -1 }).toArray()
        } catch (err) {
          logger.warn({ err }, 'workbench_templates list failed')
        }
      }
      const items = [
        ...customList.map((t) => stripFilesForListing(t, true)),
        ...BUILTIN_TEMPLATES.map((t) => stripFilesForListing(t, false)),
      ]
      res.json({ ok: true, templates: items })
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message || String(err) })
    }
  },

  async createFromTemplate(req, res) {
    try {
      const userId = SessionManager.getLoggedInUserId(req.session)
      if (!userId) return res.status(401).json({ ok: false, error: '未登录' })

      const body = req.body || {}
      const templateId = String(body.templateId || '').trim()
      if (!templateId) return res.status(400).json({ ok: false, error: '请选择一个模板' })

      let tpl = BUILTIN_TEMPLATES.find((t) => t.id === templateId) || null
      if (!tpl) {
        const col = await getTemplatesCol()
        tpl = await col.findOne({ userId: String(userId), id: templateId })
      }
      if (!tpl || !tpl.files) {
        return res.status(404).json({ ok: false, error: `未找到模板: ${templateId}` })
      }

      const rawName = String(body.projectName || tpl.name || 'New Academic Project')
        .replace(/[\\/*\u0000-\u001f]/g, '-')
        .trim()
        .slice(0, 120) || tpl.name

      const project = await ProjectCreationHandler.promises.createBlankProject(userId, rawName)
      const projectId = String(project._id)

      let mainDocId = null
      const fileEntries = Object.entries(tpl.files)
      for (const [relPath, content] of fileEntries) {
        const cleanRel = String(relPath).replace(/^\/+/, '')
        const lines = String(content || '').replace(/\r\n/g, '\n').split('\n')
        const upRes = await EditorController.promises.upsertDocWithPath(
          projectId,
          `/${cleanRel}`,
          lines,
          'editor',
          userId
        )
        if (cleanRel === 'main.tex' && upRes?.doc?._id) {
          mainDocId = String(upRes.doc._id)
        }
      }

      const compiler = ['pdflatex', 'xelatex', 'lualatex', 'latex'].includes(tpl.compiler)
        ? tpl.compiler
        : 'pdflatex'
      await EditorController.promises.setCompiler(projectId, compiler)
      if (mainDocId) {
        await EditorController.promises.setRootDoc(projectId, mainDocId)
      }
      await DocumentUpdaterHandler.promises.flushProjectToMongo(projectId).catch(() => {})

      res.json({
        ok: true,
        projectId,
        projectName: rawName,
        compiler,
        projectUrl: `/project/${projectId}`,
      })
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message || String(err) })
    }
  },

  async saveCustomTemplate(req, res) {
    try {
      const userId = SessionManager.getLoggedInUserId(req.session)
      if (!userId) return res.status(401).json({ ok: false, error: '未登录' })

      const body = req.body || {}
      const sourceProjectId = String(body.sourceProjectId || '').trim()
      const name = String(body.name || '').trim().slice(0, 60)
      const description = String(body.description || '保存自个人 Overleaf 项目的自定义模板').trim().slice(0, 180)
      if (!sourceProjectId || !name) {
        return res.status(400).json({ ok: false, error: '请填写模板名称并指定来源项目' })
      }

      const canRead = await AuthorizationManager.promises.canUserReadProject(userId, sourceProjectId, null)
      if (!canRead) return res.status(403).json({ ok: false, error: '无权读取该项目' })

      await DocumentUpdaterHandler.promises.flushProjectToMongo(sourceProjectId).catch(() => {})
      const [rawDocs, projMeta] = await Promise.all([
        ProjectEntityHandler.promises.getAllDocs(sourceProjectId),
        ProjectGetter.promises.getProject(sourceProjectId, { compiler: 1, name: 1 }),
      ])

      const files = {}
      for (const [rawP, d] of Object.entries(rawDocs || {})) {
        const cleanP = String(rawP || '').replace(/^\/+/, '')
        if (!cleanP) continue
        files[cleanP] = (Array.isArray(d?.lines) ? d.lines : []).join('\n')
      }
      if (Object.keys(files).length === 0) {
        return res.status(400).json({ ok: false, error: '来源项目中没有可保存的文本文件' })
      }

      const customTpl = {
        userId: String(userId),
        id: 'custom-' + crypto.randomUUID().slice(0, 8),
        name,
        enName: `Saved from ${projMeta?.name || 'Project'}`,
        icon: '',
        category: '我的自定义模板',
        compiler: projMeta?.compiler || 'xelatex',
        tags: ['个人自定义', (projMeta?.compiler || 'xelatex').toUpperCase()],
        description,
        files,
        createdAt: new Date(),
      }

      const col = await getTemplatesCol()
      await col.deleteMany({ userId: String(userId), name })
      await col.insertOne(customTpl)
      res.json({ ok: true, template: { id: customTpl.id, name: customTpl.name } })
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message || String(err) })
    }
  },

  async deleteCustomTemplate(req, res) {
    try {
      const userId = SessionManager.getLoggedInUserId(req.session)
      if (!userId) return res.status(401).json({ ok: false, error: '未登录' })
      const id = String(req.params.templateId || '').trim()
      const col = await getTemplatesCol()
      await col.deleteOne({ userId: String(userId), id })
      res.json({ ok: true, id })
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message || String(err) })
    }
  },
}
