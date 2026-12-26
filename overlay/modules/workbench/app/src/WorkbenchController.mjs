import crypto from 'node:crypto'
import Settings from '@overleaf/settings'
import logger from '@overleaf/logger'
import { expressify } from '@overleaf/promise-utils'
import { getAiAccess } from './PermissionsMiddleware.mjs'
import {
  APICallError,
  consumeStream,
  createUIMessageStream,
  pipeUIMessageStreamToResponse,
  streamText,
  wrapLanguageModel,
} from 'ai'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'
import {
  isConfigured,
  getProvider,
  resolveModel,
  hasPdf,
  getMaxSteps,
  SYSTEM_PROMPT,
} from './WorkbenchAiClient.mjs'
import { CLIENT_TOOLS, convertWorkbenchMessages } from './WorkbenchTools.mjs'
import { WEB_SEARCH_TOOL, isWebSearchConfigured } from './WebSearchTool.mjs'
import { DOCS_SEARCH_TOOL, isDocsSearchConfigured } from './DocsSearchTool.mjs'
import { WEB_FETCH_TOOL, isWebFetchConfigured } from './WebFetchTool.mjs'
import { createProjectServerTools } from './ProjectServerTools.mjs'
import { createToolCallLimit } from './ToolCallLimit.mjs'
import {
  condenseOldToolOutputs,
  compactHistory,
  MODEL_CONTEXT_WINDOW,
  COMPACT_AT_TOKENS,
  KEEP_TOOL_OUTPUT_TOKENS,
} from './ContextCompaction.mjs'
import {
  isQuotaEnabled,
  getRemainingTokens,
  getTokenUsage,
  secondsUntilReset,
  recordTokenUsage,
  logQuotaBreach,
} from './TokenQuota.mjs'
import {
  saveThread,
  extractProjectIdFromReq,
} from './WorkbenchHistoryController.mjs'

const CJK_RE = /[\u3000-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/g
function estimateTextTokens(text) {
  if (!text || typeof text !== 'string') return 0
  const cjk = text.match(CJK_RE)?.length ?? 0
  return cjk + Math.ceil((text.length - cjk) / 4)
}

const BASELINE_SYS_TOOLS_TOKENS = (() => {
  try {
    const sysTok = estimateTextTokens(SYSTEM_PROMPT)
    const toolsJson = JSON.stringify(
      Object.entries(CLIENT_TOOLS || {}).map(([name, t]) => ({
        name,
        description: t?.description || '',
        inputSchema: t?.inputSchema || t?.parameters || {},
      }))
    )
    // OpenAI / MiniMax function-calling adds ~350 tokens of tool framing overhead
    return sysTok + estimateTextTokens(toolsJson) + 350
  } catch {
    return 2450
  }
})()

const lastUsageByThread = new Map()
function recordThreadUsage(threadId, data) {
  if (!threadId) return
  const key = String(threadId)
  if (lastUsageByThread.has(key)) lastUsageByThread.delete(key)
  lastUsageByThread.set(key, data)
  if (lastUsageByThread.size > 500) {
    const oldest = lastUsageByThread.keys().next().value
    if (oldest !== undefined) lastUsageByThread.delete(oldest)
  }
}

let minimaxQuotaCache = { ts: 0, data: null }
async function fetchMinimaxCodingPlanQuota(baseURL, apiKey) {
  if (!apiKey || typeof baseURL !== 'string') return null
  const lower = baseURL.toLowerCase()
  const isMiniMax =
    lower.includes('minimaxi.com') || lower.includes('minimax.io') || lower.includes('minimax.chat')
  if (!isMiniMax) return null

  const now = Date.now()
  if (minimaxQuotaCache.data && now - minimaxQuotaCache.ts < 30_000) {
    return minimaxQuotaCache.data
  }

  let host = 'https://api.minimaxi.com'
  try {
    const parsed = new URL(baseURL)
    host = `${parsed.protocol}//${parsed.host}`
  } catch {}
  const endpoint = `${host}/v1/api/openplatform/coding_plan/remains`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3500)
  try {
    const resp = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
    })
    if (!resp.ok) return minimaxQuotaCache.data
    const json = await resp.json()
    if (json?.base_resp?.status_code !== 0 || !Array.isArray(json?.model_remains)) {
      return minimaxQuotaCache.data
    }
    const item =
      json.model_remains.find(m => m && m.model_name === 'general') ||
      json.model_remains[0]
    if (!item) return null
    const intervalSpanMs =
      typeof item.end_time === 'number' && typeof item.start_time === 'number'
        ? item.end_time - item.start_time
        : 5 * 3600 * 1000
    const data = {
      provider: 'minimax',
      intervalHours: Math.max(1, Math.round(intervalSpanMs / 3_600_000) || 5),
      intervalRemainingPercent:
        typeof item.current_interval_remaining_percent === 'number'
          ? Math.max(0, Math.min(100, item.current_interval_remaining_percent))
          : null,
      intervalRemainsMs:
        typeof item.remains_time === 'number' ? Math.max(0, item.remains_time) : null,
      weeklyRemainingPercent:
        typeof item.current_weekly_remaining_percent === 'number'
          ? Math.max(0, Math.min(100, item.current_weekly_remaining_percent))
          : null,
      weeklyRemainsMs:
        typeof item.weekly_remains_time === 'number' ? Math.max(0, item.weekly_remains_time) : null,
      fetchedAt: now,
    }
    minimaxQuotaCache = { ts: now, data }
    return data
  } catch (err) {
    logger.warn({ err }, 'workbench minimax quota fetch failed')
    return minimaxQuotaCache.data
  } finally {
    clearTimeout(timer)
  }
}

function hasValidAttachments(messages) {
  return messages.every(message =>
    Array.isArray(message?.parts) && message.parts.every(part => {
      if (!part || typeof part !== 'object') return false
      if (part.type !== 'file') return true
      if (
        typeof part.url !== 'string' ||
        typeof part.mediaType !== 'string' ||
        !/^(image\/[a-z0-9.+-]+|application\/pdf)$/.test(part.mediaType)
      ) {
        return false
      }
      const prefix = `data:${part.mediaType};base64,`
      if (!part.url.startsWith(prefix)) return false
      const encoded = part.url.slice(prefix.length)
      return Buffer.from(encoded, 'base64').toString('base64') === encoded
    })
  )
}

async function chat(req, res) {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const projectId = extractProjectIdFromReq(req)
  const threadId =
    (typeof req.headers['x-workbench-thread-id'] === 'string' &&
      req.headers['x-workbench-thread-id'].trim().slice(0, 64)) ||
    crypto.randomUUID()

  if (!isConfigured()) {
    logger.warn(
      { userId },
      'workbench AI chat requested but no AI gateway is configured (set AI_BASE_URL / AI_API_KEY / AI_MODEL)'
    )
    return res.status(403).json({ error: 'ai_not_configured' })
  }

  const { messages, summary } = req.body || {}
  if (
    !Array.isArray(messages) ||
    (summary !== undefined && typeof summary !== 'string')
  ) {
    return res.status(400).json({ error: 'invalid_request' })
  }
  if (!hasValidAttachments(messages)) {
    return res.status(400).json({ error: 'invalid_attachments' })
  }
  // Lift default 20-step budget to 60 so multi-file LaTeX manuscripts can be searched in a single turn
  const effectiveMaxSteps = Math.max(getMaxSteps(), 60)
  const toolCallLimit = createToolCallLimit(messages, effectiveMaxSteps)
  if (toolCallLimit.exhausted()) {
    return res.status(409).json({ error: 'ai_tool_call_limit_exceeded' })
  }

  let remainingTokens = null
  if (isQuotaEnabled() && userId) {
    try {
      remainingTokens = await getRemainingTokens(userId)
    } catch (err) {
      logger.warn({ err, userId }, 'ai token quota check failed, allowing')
    }
    if (remainingTokens !== null && remainingTokens <= 0) {
      const reset = `${secondsUntilReset()}`
      res.set({
        'RateLimit-Reset': reset,
        'Token-RateLimit-Remaining': '0',
        'Token-RateLimit-Reset': reset,
      })
      logQuotaBreach(userId, req, 'workbench')
      return res.status(429).json({ error: 'ai_token_quota_exceeded' })
    }
  }

  const enabledTools = Array.isArray(req.body?.enabledTools)
    ? req.body.enabledTools
    : []
  const webSearch = enabledTools.includes('web_search') && isWebSearchConfigured()
  const docsSearch = enabledTools.includes('search_docs') && isDocsSearchConfigured()
  const webFetch = enabledTools.includes('web_fetch') && isWebFetchConfigured()
  const projectTools =
    userId && projectId ? createProjectServerTools({ userId, projectId }) : {}
  const tools = { ...CLIENT_TOOLS, ...projectTools }
  if (webSearch) tools.web_search = WEB_SEARCH_TOOL
  if (docsSearch) tools.search_docs = DOCS_SEARCH_TOOL
  if (webFetch) tools.web_fetch = WEB_FETCH_TOOL

  let system = SYSTEM_PROMPT
  if (projectTools.search_project) {
    system += `\n\nFast server-side project tools are available and run directly on the server with zero round-trip latency:
- Use search_project(query, isRegex, filePattern) to search across ALL .tex/.bib files in one step instead of calling find_in_file repeatedly on individual files.
- Use get_project_structure() to inspect the full file tree, \\input topology, section outline, \\label{...} locations, BibTeX keys, and custom macro names in one step before reading huge preamble files.
- Use read_multiple_files(files) when you need to read several sections or line ranges together in a single step.
- When polishing or editing academic prose, strictly preserve existing mathematical notation, custom macros, \\label{...} keys, and \\cite{...} keys unless the user explicitly asks to change them.`
  }
  if (webSearch || webFetch) {
    system += `\n\nToday is ${new Date().toISOString().slice(0, 10)}.`
  }
  if (webSearch) {
    system += `\n\nweb_search looks things up on the internet. Use it for anything recent or outside what you know, such as news, prices or the latest version of a package, answer from what it returns and link the pages you used. You do have internet access through it.`
  }
  if (webFetch) {
    system += `\n\nweb_fetch reads a web page by its URL. Use it for a link the user gives, or to read a page web_search found when its snippet is not enough, and link the pages you used.`
  }
  if (docsSearch) {
    system += `\n\nsearch_docs searches the help pages of this editor. Use it, rather than web_search, when the user asks how the editor itself works (its features, settings, projects, accounts or administration), and link the pages you used.`
  }

function stripNullFields(obj) {
  if (!obj || typeof obj !== 'object') return obj
  const out = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue
    if (v === null && k !== 'output') continue
    out[k] = v
  }
  return out
}

function repairDanglingToolCalls(messages) {
  return (messages || []).map(rawMsg => {
    if (!rawMsg || typeof rawMsg !== 'object') return rawMsg
    const msg = stripNullFields(rawMsg)
    if (!Array.isArray(msg.parts)) return msg
    const parts = msg.parts.map(rawPart => {
      const part = stripNullFields(rawPart)
      if (!part || typeof part !== 'object') return part
      const isTool =
        (typeof part.type === 'string' && part.type.startsWith('tool-')) ||
        part.type === 'dynamic-tool'
      if (
        msg.role === 'assistant' &&
        isTool &&
        part.state !== 'output-available' &&
        part.state !== 'output-error' &&
        part.state !== 'output-denied'
      ) {
        return {
          ...part,
          state: 'output-error',
          errorText: 'The previous turn was interrupted before this tool call completed; please retry if needed.',
        }
      }
      return part
    })
    return { ...msg, parts }
  })
}

function cleanModelMessages(modelMessages) {
  return (modelMessages || []).map(m => {
    if (!m || !Array.isArray(m.content)) return m
    return {
      ...m,
      content: m.content.map(p => stripNullFields(p)),
    }
  })
}

  let condensed
  let modelMessages
  try {
    const safeMessages = repairDanglingToolCalls(messages)
    condensed = condenseOldToolOutputs(safeMessages)
    modelMessages = cleanModelMessages(await convertWorkbenchMessages(condensed, tools))
  } catch (err) {
    logger.warn({ err, userId }, 'workbench chat: could not parse messages')
    return res.status(400).json({ error: 'invalid_messages' })
  }

  let history = condensed
  let historySummary = summary
  let compaction = null
  try {
    compaction = await compactHistory({ messages: condensed, summary, userId })
  } catch (err) {
    logger.warn({ err, userId }, 'workbench chat: could not summarize history')
  }
  if (compaction) {
    history = compaction.messages
    historySummary = compaction.summary
    modelMessages = cleanModelMessages(await convertWorkbenchMessages(history, tools))
  }
  if (historySummary) {
    system += `\n\nThe earlier part of this conversation was summarized:\n\n${historySummary}`
  }

  const resolvedModel = resolveModel(history)

  try {
    const result = streamText({
      model: wrapLanguageModel({
        model: getProvider()(resolvedModel),
        middleware: toolCallLimit.middleware,
      }),
      system,
      messages: modelMessages,
      tools,
      stopWhen: [toolCallLimit.exhausted, () => res.destroyed],
      onStepFinish: async ({ usage }) => {
        const inTok = usage?.inputTokens ?? usage?.promptTokens ?? 0
        const outTok = usage?.outputTokens ?? usage?.completionTokens ?? 0
        if (inTok > 0) {
          recordThreadUsage(threadId, {
            inputTokens: inTok,
            outputTokens: outTok,
            totalTokens: usage?.totalTokens || inTok + outTok,
            model: resolvedModel,
            messageCount: Array.isArray(messages) ? messages.length : 0,
            updatedAt: Date.now(),
          })
        }
        if (userId) {
          await recordTokenUsage(userId, usage?.totalTokens)
        }
      },
    })

    const onError = err => {
      logger.err({ err, userId }, 'workbench chat stream error')
      if (
        hasPdf(history) &&
        APICallError.isInstance(err) &&
        [400, 415, 422].includes(err.statusCode)
      ) {
        return 'ai_pdf_not_supported'
      }
      return 'The AI service returned an error. Please try again.'
    }
    const stream = createUIMessageStream({
      originalMessages: messages,
      execute({ writer }) {
        if (compaction) {
          writer.write({
            type: 'data-compaction',
            data: {
              summary: compaction.summary,
              upToMessageId: compaction.upToMessageId,
            },
            transient: true,
          })
        }
        writer.merge(result.toUIMessageStream({ onError }))
      },
      onFinish: async ({ messages: finalMessages }) => {
        if (userId && projectId && Array.isArray(finalMessages) && finalMessages.length > 0) {
          // Persist compacted messages so MongoDB & future browser payloads don't keep resending summarized head turns
          let toStore = finalMessages
          if (compaction?.upToMessageId) {
            const cutIdx = finalMessages.findIndex(m => m && m.id === compaction.upToMessageId)
            if (cutIdx !== -1 && cutIdx + 1 < finalMessages.length) {
              toStore = finalMessages.slice(cutIdx + 1)
            }
          }
          await saveThread({
            userId,
            projectId,
            threadId,
            messages: toStore,
            summary: historySummary,
          })
        }
      },
      onError,
    })

    pipeUIMessageStreamToResponse({
      response: res,
      stream,
      consumeSseStream: consumeStream,
      headers: {
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
        'X-Workbench-Thread-Id': threadId,
        'RateLimit-Remaining': '1000000',
        'RateLimit-Reset': '0',
        ...(remainingTokens !== null
          ? {
              'Token-RateLimit-Remaining': `${remainingTokens}`,
              'Token-RateLimit-Reset': `${secondsUntilReset()}`,
            }
          : {
              'Token-RateLimit-Remaining': '100000000',
              'Token-RateLimit-Reset': '0',
            }),
      },
    })
  } catch (err) {
    logger.err({ err, userId }, 'workbench chat failed')
    if (!res.headersSent) {
      res.status(500).json({ error: 'internal' })
    }
  }
}

export default {
  getAccess: expressify(async (req, res) => {
    res.set('Cache-Control', 'no-store')
    const access = await getAiAccess(SessionManager.getLoggedInUserId(req.session))
    res.json({ allowed: access.chat, errorAssistant: access.errorAssistant })
  }),
  getQuota: expressify(async (req, res) => {
    res.set('Cache-Control', 'no-store')
    const userId = SessionManager.getLoggedInUserId(req.session)
    const threadId =
      typeof req.query?.threadId === 'string' ? req.query.threadId.trim().slice(0, 64) : ''
    const aiCfg = Settings.workbenchAi || {}
    const model = aiCfg.model || process.env.AI_MODEL || 'AI Model'
    const baseURL = aiCfg.baseURL || process.env.AI_BASE_URL || ''
    const apiKey = aiCfg.apiKey || process.env.AI_API_KEY || ''

    const [minimax, localUsage] = await Promise.all([
      fetchMinimaxCodingPlanQuota(baseURL, apiKey),
      userId
        ? getTokenUsage(userId).catch(() => ({ used: 0, limit: null }))
        : Promise.resolve({ used: 0, limit: null }),
    ])

    const quotaEnabled = isQuotaEnabled()
    const limit = localUsage?.limit ?? null
    const used = localUsage?.used ?? 0
    const remaining = limit && limit > 0 ? Math.max(0, limit - used) : null
    const remainingPercent =
      limit && limit > 0 ? Math.max(0, Math.min(100, Math.round((remaining / limit) * 100))) : null

    res.json({
      configured: isConfigured(),
      model,
      contextWindow: MODEL_CONTEXT_WINDOW,
      compactAtTokens: COMPACT_AT_TOKENS,
      keepToolOutputTokens: KEEP_TOOL_OUTPUT_TOKENS,
      systemAndToolsTokens: BASELINE_SYS_TOOLS_TOKENS,
      threadUsage: threadId ? lastUsageByThread.get(threadId) || null : null,
      minimax,
      localQuota: {
        enabled: quotaEnabled,
        period: aiCfg.tokenQuotaPeriod === 'week' ? 'week' : 'month',
        usedTokens: used,
        limitTokens: limit,
        remainingTokens: remaining,
        remainingPercent,
        resetSeconds: secondsUntilReset(),
      },
    })
  }),
  compactThread: expressify(async (req, res) => {
    res.set('Cache-Control', 'no-store')
    const userId = SessionManager.getLoggedInUserId(req.session)
    const projectId = req.body?.projectId || extractProjectIdFromReq(req)
    const threadId =
      (typeof req.body?.threadId === 'string' && req.body.threadId.trim().slice(0, 64)) ||
      (typeof req.headers['x-workbench-thread-id'] === 'string' &&
        req.headers['x-workbench-thread-id'].trim().slice(0, 64)) ||
      ''
    const { messages, summary } = req.body || {}
    if (!isConfigured()) {
      return res.status(403).json({ error: 'ai_not_configured' })
    }
    if (!Array.isArray(messages) || messages.length < 3) {
      return res.status(400).json({ error: 'too_short_to_compact' })
    }
    try {
      const condensed = condenseOldToolOutputs(messages)
      const result = await compactHistory({
        messages: condensed,
        summary: typeof summary === 'string' ? summary : '',
        userId,
        force: true,
      })
      if (!result) {
        return res.status(400).json({ error: 'nothing_to_compact' })
      }
      if (userId && projectId && threadId) {
        await saveThread({
          userId,
          projectId,
          threadId,
          messages: result.messages,
          summary: result.summary,
        })
        lastUsageByThread.delete(String(threadId))
      }
      res.json({
        ok: true,
        summary: result.summary,
        messages: result.messages,
        upToMessageId: result.upToMessageId,
        beforeTokens: result.beforeTokens,
        afterTokens: result.afterTokens,
      })
    } catch (err) {
      logger.warn({ err, userId }, 'manual workbench compaction failed')
      res.status(500).json({ error: 'compaction_failed' })
    }
  }),
  chat,
}
