import logger from '@overleaf/logger'
import { expressify } from '@overleaf/promise-utils'
import { getCollectionInternal } from '../../../../app/src/infrastructure/mongodb.mjs'
import SessionManager from '../../../../app/src/Features/Authentication/SessionManager.mjs'

const COLLECTION = 'workbench_threads'
let indexEnsured = false

async function getCol() {
  const col = await getCollectionInternal(COLLECTION)
  if (!indexEnsured) {
    indexEnsured = true
    col
      .createIndex({ userId: 1, projectId: 1, updatedAt: -1 })
      .catch(err => logger.warn({ err }, 'workbench_threads index creation failed'))
    col
      .createIndex({ userId: 1, projectId: 1, threadId: 1 }, { unique: true })
      .catch(err => logger.warn({ err }, 'workbench_threads unique index creation failed'))
  }
  return col
}

function stripEditorContext(text) {
  if (typeof text !== 'string') return ''
  return text.replace(/<editor-context>[\s\S]*?<\/editor-context>/g, '').trim()
}

function extractTextFromMessage(msg) {
  if (!msg) return ''
  if (typeof msg.content === 'string' && msg.content.trim()) {
    return stripEditorContext(msg.content)
  }
  if (Array.isArray(msg.parts)) {
    return msg.parts
      .filter(p => p && p.type === 'text' && typeof p.text === 'string')
      .map(p => stripEditorContext(p.text))
      .filter(Boolean)
      .join('\n')
      .trim()
  }
  return ''
}

function deriveTitle(messages) {
  for (const m of messages || []) {
    if (m?.role === 'user') {
      const text = extractTextFromMessage(m).replace(/\s+/g, ' ').trim()
      if (text) return text.length > 36 ? text.slice(0, 36) + '…' : text
    }
  }
  return '新对话'
}

function derivePreview(messages) {
  for (let i = (messages || []).length - 1; i >= 0; i--) {
    const text = extractTextFromMessage(messages[i]).replace(/\s+/g, ' ').trim()
    if (text) return text.length > 80 ? text.slice(0, 80) + '…' : text
  }
  return ''
}

/** Strip null/undefined optional metadata fields that MongoDB BSON turns into null (which Zod in ai@6 rejects). */
function stripNullPartFields(part) {
  if (!part || typeof part !== 'object') return part
  const clean = {}
  for (const [k, v] of Object.entries(part)) {
    if (v === undefined) continue
    if (v === null && k !== 'output') continue
    clean[k] = v
  }
  return clean
}

/** Avoid storing huge inline base64 PDFs/images or old rendered PDF page PNGs in MongoDB history documents. */
function sanitizeMessagesForStorage(messages) {
  const list = messages || []
  let lastUserIdx = -1
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i] && list[i].role === 'user') {
      lastUserIdx = i
      break
    }
  }
  return list.map((msg, msgIdx) => {
    if (!msg || typeof msg !== 'object') return msg
    const cleanMsg = {}
    for (const [k, v] of Object.entries(msg)) {
      if (v !== undefined && v !== null) cleanMsg[k] = v
    }
    if (!Array.isArray(cleanMsg.parts)) return cleanMsg
    return {
      ...cleanMsg,
      parts: cleanMsg.parts.map(rawPart => {
        const part = stripNullPartFields(rawPart)
        if (
          part &&
          part.type === 'file' &&
          typeof part.url === 'string' &&
          part.url.length > 65536
        ) {
          return {
            type: 'text',
            text: `[已省略大型附件: ${part.filename || part.mediaType || 'file'}]`,
          }
        }
        // Strip 200KB-400KB base64 PNGs from earlier turns' render_pdf_page tool outputs (keep latest turn's preview intact!)
        const isRenderPdf =
          part &&
          (part.type === 'tool-render_pdf_page' ||
            (part.type === 'dynamic-tool' && part.toolName === 'render_pdf_page'))
        if (
          isRenderPdf &&
          msgIdx < lastUserIdx &&
          typeof part.output === 'string' &&
          part.output.length > 4096
        ) {
          return {
            ...part,
            output: `[PDF page ${part.input?.page || '?'} rendered in an earlier turn]`,
          }
        }
        return part
      }),
    }
  })
}

export function extractProjectIdFromReq(req) {
  const headerId = req.headers['x-overleaf-project-id']
  if (typeof headerId === 'string' && /^[a-f0-9]{24}$/i.test(headerId.trim())) {
    return headerId.trim()
  }
  const ref = req.headers.referer || ''
  const m = ref.match(/\/project\/([a-f0-9]{24})/i)
  return m ? m[1] : null
}

export async function saveThread({ userId, projectId, threadId, messages, summary }) {
  if (!userId || !projectId || !threadId || !Array.isArray(messages) || messages.length === 0) {
    return
  }
  try {
    const col = await getCol()
    const now = new Date()
    const cleanMessages = sanitizeMessagesForStorage(messages)
    const autoTitle = deriveTitle(cleanMessages)
    const preview = derivePreview(cleanMessages)
    const existing = await col.findOne(
      { userId: String(userId), projectId: String(projectId), threadId: String(threadId) },
      { projection: { title: 1, customTitle: 1 } }
    )
    const title = existing?.customTitle ? existing.title : autoTitle

    await col.updateOne(
      { userId: String(userId), projectId: String(projectId), threadId: String(threadId) },
      {
        $set: {
          title,
          preview,
          messages: cleanMessages,
          summary: typeof summary === 'string' ? summary : '',
          messageCount: cleanMessages.length,
          updatedAt: now,
        },
        $setOnInsert: {
          userId: String(userId),
          projectId: String(projectId),
          threadId: String(threadId),
          customTitle: false,
          createdAt: now,
        },
      },
      { upsert: true }
    )
  } catch (err) {
    logger.warn({ err, userId, projectId, threadId }, 'workbench history saveThread failed')
  }
}

function escapeRegex(s) {
  return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildMatchSnippet(doc, q) {
  const lower = q.toLowerCase()
  for (const m of doc.messages || []) {
    const text = extractTextFromMessage(m).replace(/\s+/g, ' ').trim()
    const idx = text.toLowerCase().indexOf(lower)
    if (idx !== -1) {
      const start = Math.max(0, idx - 24)
      const end = Math.min(text.length, idx + q.length + 56)
      return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '')
    }
  }
  return doc.preview || ''
}

const listThreads = expressify(async (req, res) => {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const projectId =
    (typeof req.query?.projectId === 'string' && req.query.projectId.trim()) ||
    extractProjectIdFromReq(req)
  if (!userId || !projectId) {
    return res.status(400).json({ error: 'missing_project_id' })
  }
  const q = typeof req.query?.q === 'string' ? req.query.q.trim().slice(0, 100) : ''
  const col = await getCol()
  const filter = { userId: String(userId), projectId: String(projectId) }
  const projection = {
    _id: 0,
    threadId: 1,
    title: 1,
    preview: 1,
    messageCount: 1,
    updatedAt: 1,
    createdAt: 1,
  }
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i')
    filter.$or = [
      { title: rx },
      { preview: rx },
      { 'messages.parts.text': rx },
      { 'messages.content': rx },
    ]
    projection.messages = 1
  }
  const docs = await col
    .find(filter, { projection })
    .sort({ updatedAt: -1 })
    .limit(50)
    .toArray()
  const threads = q
    ? docs.map(({ messages, ...rest }) => ({
        ...rest,
        preview: buildMatchSnippet({ messages, preview: rest.preview }, q),
      }))
    : docs
  res.set('Cache-Control', 'no-store')
  return res.json({ threads, query: q })
})

const getThread = expressify(async (req, res) => {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const projectId =
    (typeof req.query?.projectId === 'string' && req.query.projectId.trim()) ||
    extractProjectIdFromReq(req)
  const { threadId } = req.params
  if (!userId || !projectId || !threadId) {
    return res.status(400).json({ error: 'invalid_params' })
  }
  const col = await getCol()
  const doc = await col.findOne(
    { userId: String(userId), projectId: String(projectId), threadId: String(threadId) },
    { projection: { _id: 0 } }
  )
  if (!doc) return res.status(404).json({ error: 'not_found' })
  if (Array.isArray(doc.messages)) {
    doc.messages = sanitizeMessagesForStorage(doc.messages)
  }
  res.set('Cache-Control', 'no-store')
  return res.json({ thread: doc })
})

const renameThread = expressify(async (req, res) => {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const projectId =
    (typeof req.body?.projectId === 'string' && req.body.projectId.trim()) ||
    extractProjectIdFromReq(req)
  const { threadId } = req.params
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : ''
  if (!userId || !projectId || !threadId || !title) {
    return res.status(400).json({ error: 'invalid_params' })
  }
  const col = await getCol()
  await col.updateOne(
    { userId: String(userId), projectId: String(projectId), threadId: String(threadId) },
    { $set: { title, customTitle: true, updatedAt: new Date() } }
  )
  return res.json({ ok: true, title })
})

const deleteThread = expressify(async (req, res) => {
  const userId = SessionManager.getLoggedInUserId(req.session)
  const projectId =
    (typeof req.query?.projectId === 'string' && req.query.projectId.trim()) ||
    extractProjectIdFromReq(req)
  const { threadId } = req.params
  if (!userId || !projectId || !threadId) {
    return res.status(400).json({ error: 'invalid_params' })
  }
  const col = await getCol()
  await col.deleteOne({
    userId: String(userId),
    projectId: String(projectId),
    threadId: String(threadId),
  })
  return res.json({ ok: true })
})

export default {
  saveThread,
  extractProjectIdFromReq,
  listThreads,
  getThread,
  renameThread,
  deleteThread,
}
