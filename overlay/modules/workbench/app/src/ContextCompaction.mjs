import { streamText } from 'ai'
import Settings from '@overleaf/settings'
import { getProvider, resolveModel } from './WorkbenchAiClient.mjs'
import { recordTokenUsage } from './TokenQuota.mjs'

/**
 * Keeps long chats within the model's context window while taking full
 * advantage of 1M-context models (e.g. MiniMax-M4, Gemini 2.5/3).
 *
 * - MODEL_CONTEXT_WINDOW: full advertised context capacity (1,000,000 tokens for M4 / 1M models).
 * - COMPACT_AT_TOKENS: high-watermark threshold (800,000 tokens on 1M models) leaving 200K
 *   headroom for single-turn multi-file tool reads + long reasoning & output generation.
 * - KEEP_TOOL_OUTPUT_TOKENS: tool-output retention budget (200,000 tokens on 1M models vs 20K
 *   upstream) so cross-chapter LaTeX files read in earlier turns remain in memory without
 *   redundant re-reads, UNLESS a subsequent propose_edit modified that exact file path!
 * - KEEP_RECENT_TOKENS: verbatim tail kept intact when automatic or manual compaction runs (160,000).
 */

function detectModelContextWindow() {
  const envVal = parseInt(process.env.AI_CONTEXT_WINDOW || '', 10)
  if (Number.isFinite(envVal) && envVal >= 32_000) return envVal
  const model = String(Settings.workbenchAi?.model || process.env.AI_MODEL || '').toLowerCase()
  if (
    model.includes('m4') ||
    model.includes('minimax') ||
    model.includes('gemini') ||
    model.includes('1m') ||
    model.includes('claude-opus-4-6') ||
    model.includes('claude-sonnet-4-6')
  ) {
    return 1_000_000
  }
  if (model.includes('gpt-5') || model.includes('o3') || model.includes('o4') || model.includes('claude')) {
    return 200_000
  }
  return 128_000
}

export const MODEL_CONTEXT_WINDOW = detectModelContextWindow()

// Trigger auto-compaction at 80% of 1M (800K), leaving 200K safe headroom for tool steps & output.
export const COMPACT_AT_TOKENS =
  parseInt(process.env.AI_COMPACT_AT_TOKENS || '', 10) ||
  (MODEL_CONTEXT_WINDOW >= 1_000_000
    ? 800_000
    : Math.floor(MODEL_CONTEXT_WINDOW * 0.8))

// Recent turns kept verbatim when compaction triggers (160K on 1M models).
export const KEEP_RECENT_TOKENS =
  MODEL_CONTEXT_WINDOW >= 1_000_000
    ? 160_000
    : Math.max(20_000, Math.floor(MODEL_CONTEXT_WINDOW * 0.2))

// Tool output kept verbatim, newest first (200K on 1M models so entire multi-file papers stay loaded).
export const KEEP_TOOL_OUTPUT_TOKENS =
  MODEL_CONTEXT_WINDOW >= 1_000_000
    ? 200_000
    : Math.max(20_000, Math.floor(MODEL_CONTEXT_WINDOW * 0.2))

// Condensed tool output and transcript excerpts clipped to a generous 6,000 chars on 1M models.
const TOOL_RESULT_CHARS = MODEL_CONTEXT_WINDOW >= 1_000_000 ? 6_000 : 2_000

// An attached image or PDF, or a rendered PDF page, roughly.
const IMAGE_TOKENS = 1_500

const CJK = /[\u3000-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/g

const SUMMARY_PROMPT = `You summarize the earlier part of a conversation between a user and an AI assistant working in their LaTeX project, so that the assistant can continue the conversation from your summary alone.

Write the summary in Markdown with these sections:
- Goal: what the user is working on and wants to achieve.
- Instructions: the user's requests, preferences and constraints.
- Notation & Macros: custom LaTeX macros, theorem environments, symbol definitions, labels (\\label{...}) and citation keys discovered in the project.
- Edits: each change proposed to the project, with its file path, line range and what it changed, and whether the user accepted or rejected it.
- Findings: what was learned about the project, such as compile errors, its file structure and cross-section dependencies.
- Open tasks: what is unfinished or was asked for next.

Keep file paths, line numbers, LaTeX commands, labels and citation keys exactly as they appear. Leave out what does not matter for continuing the work. Only state what the transcript shows. Write in the language the user writes in.`

// About 4 characters per token, and a token per CJK character.
export function textTokens(text) {
  if (!text || typeof text !== 'string') return 0
  const cjk = text.match(CJK)?.length ?? 0
  return cjk + Math.ceil((text.length - cjk) / 4)
}

function isToolPart(part) {
  return (
    part &&
    typeof part.type === 'string' &&
    (part.type.startsWith('tool-') || part.type === 'dynamic-tool')
  )
}

function toolName(part) {
  return part.type === 'dynamic-tool' ? part.toolName : part.type.slice(5)
}

function partTokens(part) {
  if (!part || typeof part !== 'object') return 0
  if (part.type === 'text' || part.type === 'reasoning') {
    return textTokens(part.text || '')
  }
  if (part.type === 'file') return IMAGE_TOKENS
  if (isToolPart(part)) {
    const input = textTokens(JSON.stringify(part.input ?? ''))
    if (toolName(part) === 'render_pdf_page') return input + IMAGE_TOKENS
    return input + textTokens(JSON.stringify(part.output ?? part.errorText ?? ''))
  }
  return 0
}

export function messageTokens(message) {
  if (!message || !Array.isArray(message.parts)) return 0
  return message.parts.reduce((sum, part) => sum + partTokens(part), 0)
}

/**
 * Deduplicate identical consecutive <editor-context> blocks in earlier user
 * turns while ALWAYS keeping the latest user message's <editor-context> intact.
 * Prevents repeated open-file/selection headers from polluting history.
 */
const EDITOR_CTX_RE = /<editor-context>([\s\S]*?)<\/editor-context>/
export function deduplicateOlderEditorContexts(messages) {
  if (!Array.isArray(messages) || messages.length < 2) return messages
  const lastUserIdx = messages.findLastIndex(m => m && m.role === 'user')
  let prevCtxSig = ''
  return messages.map((msg, idx) => {
    if (!msg || msg.role !== 'user' || !Array.isArray(msg.parts)) return msg
    let changed = false
    const nextParts = msg.parts.map(part => {
      if (!part || part.type !== 'text' || typeof part.text !== 'string') return part
      const m = part.text.match(EDITOR_CTX_RE)
      if (!m) return part
      const sig = m[1].trim()
      if (idx < lastUserIdx && sig === prevCtxSig) {
        changed = true
        return { ...part, text: part.text.replace(EDITOR_CTX_RE, '').trim() }
      }
      prevCtxSig = sig
      return part
    })
    return changed ? { ...msg, parts: nextParts } : msg
  })
}

function findCut(messages, keepBudget = KEEP_RECENT_TOKENS) {
  let tail = 0
  let cut = -1
  for (let i = messages.length - 1; i > 0; i--) {
    tail += messageTokens(messages[i])
    if (messages[i].role !== 'user') continue
    if (cut !== -1 && tail > keepBudget) break
    cut = i
  }
  return cut
}

function clip(text) {
  return text.length > TOOL_RESULT_CHARS
    ? `${text.slice(0, TOOL_RESULT_CHARS)} [clipped ${text.length - TOOL_RESULT_CHARS} characters]`
    : text
}

const FILE_READS = new Set(['get_lines', 'get_file', 'find_in_file', 'read_multiple_files'])

function condenseOutput(name, input, output, invalidatedByEdit = false) {
  if (name === 'web_fetch') {
    return `[The page ${input?.url || ''}, read in an earlier turn. Left out to save space; read it again if needed.]`
  }
  if (name === 'render_pdf_page') {
    return `[PDF page ${input?.page || '?'} rendered in an earlier turn. Call render_pdf_page again if you need to re-inspect the updated page.]`
  }
  if (FILE_READS.has(name)) {
    const what = {
      get_lines: `Lines ${input?.start}-${input?.end} of ${input?.path}`,
      get_file: input?.path || 'file',
      find_in_file: `Search for "${input?.text}" in ${input?.path}`,
      read_multiple_files: Array.isArray(input?.files)
        ? `Files (${input.files.map(f => f?.path).filter(Boolean).join(', ')})`
        : 'Multiple files',
    }[name]
    const reason = invalidatedByEdit
      ? 'Invalidated because a file in this read was subsequently edited; read updated lines before proposing edits.'
      : 'Left out because the file may have changed since; read it again if needed.'
    return `[${what}, read in an earlier turn. ${reason}]`
  }
  let kept = output
  if (name === 'run_compile' || name === 'get_problems') {
    kept = {
      ...output,
      diagnostics: Array.isArray(output?.diagnostics)
        ? output.diagnostics.map(({ raw, ...entry }) => entry)
        : [],
    }
  } else if (name === 'web_search') {
    kept = { action: output?.action, sources: output?.sources }
  } else if (name === 'search_docs') {
    kept = Array.isArray(output?.content)
      ? output.content
          .map(item =>
            String(item?.text || '')
              .split('\n')
              .filter(line => /^(Title|Link): /.test(line))
              .join('\n')
          )
          .join('\n\n')
      : ''
  }
  return clip(typeof kept === 'string' ? kept : JSON.stringify(kept ?? ''))
}

/**
 * Condenses older tool outputs once newer tool outputs exceed KEEP_TOOL_OUTPUT_TOKENS,
 * AND proactively invalidates stale get_file / get_lines outputs whenever a newer
 * propose_edit was applied to the exact same file path (preventing line-number drift!).
 */
export function condenseOldToolOutputs(messages) {
  const deduped = deduplicateOlderEditorContexts(messages)
  const lastUser = deduped.findLastIndex(message => message.role === 'user')
  let budget = KEEP_TOOL_OUTPUT_TOKENS
  const editedPathsSeenNewer = new Set()
  const condensed = [...deduped]

  for (let i = deduped.length - 1; i >= 0; i--) {
    if (deduped[i].role !== 'assistant' || !Array.isArray(deduped[i].parts)) continue
    const parts = [...deduped[i].parts]
    for (let j = parts.length - 1; j >= 0; j--) {
      const part = parts[j]
      if (!isToolPart(part)) continue
      const name = toolName(part)

      // Track files modified by an applied propose_edit as we walk backward from newest -> oldest
      if (name === 'propose_edit' && part.input?.path && part.state === 'output-available') {
        const outStr = JSON.stringify(part.output ?? '').toLowerCase()
        if (!outStr.includes('declined') && !outStr.includes('rejected') && !outStr.includes('not applied')) {
          editedPathsSeenNewer.add(String(part.input.path))
        }
      }

      if (part.state !== 'output-available') {
        continue
      }

      // 0. Strip multi-hundred-KB base64 PNGs from earlier turns' render_pdf_page calls
      if (name === 'render_pdf_page') {
        if (i < lastUser && typeof part.output === 'string' && part.output.length > 1024) {
          parts[j] = {
            ...part,
            output: condenseOutput(name, part.input, part.output, false),
          }
        }
        continue
      }

      // 1. Stale-read invalidation: if this file was edited in a newer step/turn, drop stale lines immediately!
      const readTouchesEditedPath =
        ((name === 'get_file' || name === 'get_lines') &&
          part.input?.path &&
          editedPathsSeenNewer.has(String(part.input.path))) ||
        (name === 'read_multiple_files' &&
          Array.isArray(part.input?.files) &&
          part.input.files.some(f => f?.path && editedPathsSeenNewer.has(String(f.path))))
      if (i <= lastUser && readTouchesEditedPath) {
        parts[j] = {
          ...part,
          output: condenseOutput(name, part.input, part.output, true),
        }
        continue
      }

      // 2. Budget-based condensation (200K tokens on M4 1M window)
      const tokens = textTokens(JSON.stringify(part.output))
      if (i > lastUser || tokens <= budget) {
        budget = Math.max(0, budget - tokens)
        continue
      }
      budget = 0
      parts[j] = {
        ...part,
        output: condenseOutput(name, part.input, part.output, false),
      }
    }
    condensed[i] = { ...deduped[i], parts }
  }
  return condensed
}

function transcript(messages, summary) {
  const lines = []
  if (summary) {
    lines.push('Summary of the conversation before this transcript:', summary, '')
  }
  for (const message of messages) {
    lines.push(`## ${message.role === 'user' ? 'User' : 'Assistant'}`)
    for (const part of message.parts || []) {
      if (part.type === 'text') {
        lines.push(part.text)
      } else if (part.type === 'file') {
        lines.push(part.mediaType === 'application/pdf' ? '[PDF attached]' : '[image attached]')
      } else if (isToolPart(part)) {
        const name = toolName(part)
        const output =
          name === 'render_pdf_page'
            ? '[rendered PDF page]'
            : clip(JSON.stringify(part.output ?? part.errorText ?? null))
        lines.push(`[tool ${name} ${JSON.stringify(part.input ?? {})}] -> ${output}`)
      }
    }
    lines.push('')
  }
  return lines.join('\n')
}

/**
 * Summarizes older turns either automatically when total >= COMPACT_AT_TOKENS (800K on M4),
 * or on-demand when force === true (manual 1-click compaction from the UI popover).
 */
export async function compactHistory({ messages, summary, userId, force = false }) {
  const total =
    messages.reduce((sum, message) => sum + messageTokens(message), 0) +
    (summary ? textTokens(summary) : 0)
  if (!force && total < COMPACT_AT_TOKENS) return null

  // For manual compaction on shorter chats, keep the latest ~25% of current tokens (min 1 turn)
  const keepBudget = force
    ? Math.min(KEEP_RECENT_TOKENS, Math.max(4_000, Math.floor(total * 0.28)))
    : KEEP_RECENT_TOKENS
  const cut = findCut(messages, keepBudget)
  if (cut === -1) return null

  const head = messages.slice(0, cut)
  const result = streamText({
    model: getProvider()(resolveModel()),
    system: SUMMARY_PROMPT,
    prompt: transcript(head, summary),
    onError() {},
  })
  const text = await result.text
  if (userId) {
    await recordTokenUsage(userId, (await result.totalUsage)?.totalTokens)
  }
  if (!text.trim()) return null
  return {
    summary: text,
    upToMessageId: head.at(-1).id,
    messages: messages.slice(cut),
    beforeTokens: total,
    afterTokens:
      messages.slice(cut).reduce((sum, m) => sum + messageTokens(m), 0) + textTokens(text),
  }
}

export default {
  MODEL_CONTEXT_WINDOW,
  COMPACT_AT_TOKENS,
  KEEP_RECENT_TOKENS,
  KEEP_TOOL_OUTPUT_TOKENS,
  condenseOldToolOutputs,
  compactHistory,
}
