import crypto from 'node:crypto'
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
import { createToolCallLimit } from './ToolCallLimit.mjs'
import { condenseOldToolOutputs, compactHistory } from './ContextCompaction.mjs'
import {
  isQuotaEnabled,
  getRemainingTokens,
  secondsUntilReset,
  recordTokenUsage,
  logQuotaBreach,
} from './TokenQuota.mjs'
import {
  saveThread,
  extractProjectIdFromReq,
} from './WorkbenchHistoryController.mjs'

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
  const tools = { ...CLIENT_TOOLS }
  if (webSearch) tools.web_search = WEB_SEARCH_TOOL
  if (docsSearch) tools.search_docs = DOCS_SEARCH_TOOL
  if (webFetch) tools.web_fetch = WEB_FETCH_TOOL

  let system = SYSTEM_PROMPT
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
          await saveThread({
            userId,
            projectId,
            threadId,
            messages: finalMessages,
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
  chat,
}
