ARG BASE_IMAGE=ghcr.io/ayaka-notes/overleaf-pro:6.3.4
FROM ${BASE_IMAGE}

# Overlay: AI-Assistant MongoDB persistent chat history
COPY modules/workbench/app/src/WorkbenchHistoryController.mjs /overleaf/services/web/modules/workbench/app/src/WorkbenchHistoryController.mjs
COPY modules/workbench/app/src/WorkbenchRouter.mjs /overleaf/services/web/modules/workbench/app/src/WorkbenchRouter.mjs
COPY modules/workbench/app/src/WorkbenchController.mjs /overleaf/services/web/modules/workbench/app/src/WorkbenchController.mjs
