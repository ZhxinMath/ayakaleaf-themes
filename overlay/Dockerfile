ARG BASE_IMAGE=ghcr.io/ayaka-notes/overleaf-pro:6.3.4
FROM ${BASE_IMAGE}

# Overlay 1: AI-Assistant MongoDB persistent chat history + 1M Context Compaction & Quota API + Server Project Tools + MongoDB Academic Template Hub
COPY modules/workbench/app/src/ContextCompaction.mjs /overleaf/services/web/modules/workbench/app/src/ContextCompaction.mjs
COPY modules/workbench/app/src/ProjectServerTools.mjs /overleaf/services/web/modules/workbench/app/src/ProjectServerTools.mjs
COPY modules/workbench/app/src/WorkbenchHistoryController.mjs /overleaf/services/web/modules/workbench/app/src/WorkbenchHistoryController.mjs
COPY modules/workbench/app/src/WorkbenchTemplateController.mjs /overleaf/services/web/modules/workbench/app/src/WorkbenchTemplateController.mjs
COPY modules/workbench/app/src/WorkbenchRouter.mjs /overleaf/services/web/modules/workbench/app/src/WorkbenchRouter.mjs
COPY modules/workbench/app/src/WorkbenchController.mjs /overleaf/services/web/modules/workbench/app/src/WorkbenchController.mjs

# Overlay 2: Visual Editor 3-layer synchronous MathJax/PDF/SVG cache + idle pre-warming
COPY scripts/patch-visual-cache.mjs /tmp/patch-visual-cache.mjs
RUN node /tmp/patch-visual-cache.mjs && rm -f /tmp/patch-visual-cache.mjs
