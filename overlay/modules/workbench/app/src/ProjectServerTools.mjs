import { tool } from 'ai'
import { z } from 'zod'
import logger from '@overleaf/logger'
import AuthorizationManager from '../../../../app/src/Features/Authorization/AuthorizationManager.mjs'
import DocumentUpdaterHandler from '../../../../app/src/Features/DocumentUpdater/DocumentUpdaterHandler.mjs'
import ProjectEntityHandler from '../../../../app/src/Features/Project/ProjectEntityHandler.mjs'
import ProjectGetter from '../../../../app/src/Features/Project/ProjectGetter.mjs'

/**
 * Server-side zero-round-trip LaTeX project tools for Ayakaleaf Pro AI Assistant.
 *
 * Instead of making 15-25 slow browser <-> proxy <-> server HTTP round-trips via
 * single-file client `find_in_file` / `get_file`, these tools flush in-flight
 * real-time keystrokes via DocumentUpdaterHandler (`~30ms`) and read the entire
 * project's docs directly from Docstore (`~12ms`) inside the server process.
 */

function normalizeRelPath(p) {
  return String(p || '').replace(/^\/+/, '').replace(/\\/g, '/')
}

function globToRegExp(glob) {
  const clean = normalizeRelPath(glob).trim()
  if (!clean) return null
  const escaped = clean
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '___GLOBSTAR___')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/___GLOBSTAR___/g, '.*')
  return new RegExp(`(^|/)${escaped}$`, 'i')
}

const SKIP_BINARY_OR_STYLE_EXT = /\.(cls|bst|sty|aux|bbl|blg|log|out|toc|lof|lot)$/i

/**
 * Load a live, keystroke-consistent snapshot of all text docs in the project
 * (cached per request turn for 1.5s so parallel server tool calls share 1 snapshot).
 */
export function createProjectSnapshotLoader({ userId, projectId }) {
  let cachedPromise = null
  let cachedAt = 0

  return async function loadSnapshot() {
    if (!userId || !projectId) {
      throw new Error('Missing project or user context.')
    }
    const now = Date.now()
    if (cachedPromise && now - cachedAt < 1500) {
      return cachedPromise
    }
    cachedAt = now
    cachedPromise = (async () => {
      const canRead = await AuthorizationManager.promises.canUserReadProject(
        userId,
        projectId,
        null
      )
      if (!canRead) {
        throw new Error('Access denied to project.')
      }
      try {
        await DocumentUpdaterHandler.promises.flushProjectToMongo(projectId)
      } catch (err) {
        logger.warn({ err, projectId }, 'project tool flushProjectToMongo warning')
      }
      const [rawDocs, project] = await Promise.all([
        ProjectEntityHandler.promises.getAllDocs(projectId),
        ProjectGetter.promises.getProject(projectId, {
          name: 1,
          compiler: 1,
          rootDoc_id: 1,
        }),
      ])
      const docs = []
      let rootDocPath = null
      const rootDocIdStr = project?.rootDoc_id ? String(project.rootDoc_id) : ''
      for (const [rawPath, doc] of Object.entries(rawDocs || {})) {
        const relPath = normalizeRelPath(rawPath)
        const lines = Array.isArray(doc?.lines) ? doc.lines : []
        if (rootDocIdStr && String(doc?._id) === rootDocIdStr) {
          rootDocPath = relPath
        }
        docs.push({
          id: String(doc?._id || ''),
          path: relPath,
          lines,
          lineCount: lines.length,
        })
      }
      docs.sort((a, b) => a.path.localeCompare(b.path))
      return {
        projectName: project?.name || '',
        compiler: project?.compiler || 'pdflatex',
        rootDocPath: rootDocPath || docs.find(d => d.path === 'main.tex')?.path || null,
        docs,
      }
    })()
    return cachedPromise
  }
}

export function createProjectServerTools({ userId, projectId }) {
  if (!userId || !projectId) return {}
  const loadSnapshot = createProjectSnapshotLoader({ userId, projectId })

  const search_project = tool({
    description:
      'Search across ALL editable project documents (.tex, .bib, .md, latexmkrc, etc.) in a single step ' +
      '(supports literal substring or regular expression, optional file glob, and surrounding context lines). ' +
      'ALWAYS prefer search_project over calling find_in_file repeatedly on multiple files.',
    inputSchema: z.object({
      query: z
        .string()
        .min(1)
        .describe('Substring or regular expression pattern to search for across the project.'),
      isRegex: z
        .boolean()
        .optional()
        .describe('Set true to treat query as a regular expression; default false (literal substring).'),
      caseSensitive: z
        .boolean()
        .optional()
        .describe('Case-sensitive matching; default false.'),
      filePattern: z
        .string()
        .optional()
        .describe('Optional path glob filter, e.g. "sections/*.tex" or "*.bib". Omit to search all manuscript & bib files at once.'),
      includeStyleFiles: z
        .boolean()
        .optional()
        .describe('Set true ONLY if you explicitly need to search vendor .cls / .bst / .sty style files (default false).'),
      contextLines: z
        .number()
        .int()
        .min(0)
        .max(5)
        .optional()
        .describe('Number of lines before/after each match to include (0..5, default 1).'),
      maxMatches: z
        .number()
        .int()
        .min(1)
        .max(120)
        .optional()
        .describe('Maximum matches to return across the project (default 50).'),
    }),
    execute: async ({
      query,
      isRegex = false,
      caseSensitive = false,
      filePattern = '',
      includeStyleFiles = false,
      contextLines = 1,
      maxMatches = 50,
    }) => {
      try {
        const snap = await loadSnapshot()
        const globRx = filePattern ? globToRegExp(filePattern) : null
        const flags = caseSensitive ? '' : 'i'
        let matcher
        if (isRegex) {
          let rx
          try {
            rx = new RegExp(query, flags)
          } catch (err) {
            return { error: `Invalid regular expression: ${err.message}`, matches: [] }
          }
          matcher = line => rx.test(line)
        } else if (caseSensitive) {
          matcher = line => line.includes(query)
        } else {
          const needle = query.toLowerCase()
          matcher = line => line.toLowerCase().includes(needle)
        }

        const matches = []
        const skippedStyleFiles = []
        let totalMatches = 0
        let searchedFiles = 0

        for (const doc of snap.docs) {
          if (globRx) {
            if (!globRx.test(doc.path)) continue
          } else if (!includeStyleFiles && SKIP_BINARY_OR_STYLE_EXT.test(doc.path)) {
            skippedStyleFiles.push(doc.path)
            continue
          }
          searchedFiles++
          const lines = doc.lines
          for (let idx = 0; idx < lines.length; idx++) {
            if (!matcher(lines[idx])) continue
            totalMatches++
            if (matches.length < maxMatches) {
              const from = Math.max(0, idx - contextLines)
              const to = Math.min(lines.length - 1, idx + contextLines)
              const excerpt = []
              for (let k = from; k <= to; k++) {
                excerpt.push(`${k + 1}${k === idx ? ':' : '|'} ${lines[k]}`)
              }
              matches.push({
                path: doc.path,
                line: idx + 1,
                excerpt: excerpt.join('\n'),
              })
            }
          }
        }

        return {
          query,
          filePattern: filePattern || null,
          searchedFiles,
          totalDocsInProject: snap.docs.length,
          skippedStyleFiles,
          totalMatches,
          truncated: totalMatches > matches.length,
          matches,
        }
      } catch (err) {
        logger.warn({ err, projectId, query }, 'search_project failed')
        return { error: err.message || 'search_project_failed', matches: [] }
      }
    },
    toModelOutput: ({ output }) => {
      if (typeof output === 'string') return { type: 'text', value: output }
      if (output?.error) return { type: 'text', value: `Error: ${output.error}` }
      const list = output?.matches || []
      const scopeNote = output?.skippedStyleFiles?.length
        ? ` (searched all ${output.searchedFiles} manuscript/.tex/.bib/.md files; skipped ${output.skippedStyleFiles.length} vendor style file(s): ${output.skippedStyleFiles.join(', ')})`
        : ` (searched ${output?.searchedFiles || 0} files${output?.filePattern ? ` matching "${output.filePattern}"` : ''})`
      if (!list.length) {
        return {
          type: 'text',
          value: `No matches for "${output?.query || ''}"${scopeNote}.`,
        }
      }
      const head = `Complete project search result: found ${output.totalMatches} match(es)${scopeNote}${
        output.truncated ? `, showing first ${list.length}` : ''
      }:`
      const body = list
        .map(m => `### ${m.path}:${m.line}\n${m.excerpt}`)
        .join('\n\n')
      return { type: 'text', value: `${head}\n\n${body}` }
    },
  })

  const read_multiple_files = tool({
    description:
      'Read multiple project documents (or specific line ranges of them) in a single server step ' +
      'with 1-based line numbers, saving multiple get_file / get_lines round-trips.',
    inputSchema: z.object({
      files: z
        .array(
          z.object({
            path: z.string().min(1).describe('Document path, e.g. "sections/02-formulation.tex".'),
            startLine: z.number().int().min(1).optional().describe('Optional 1-based start line (default 1).'),
            endLine: z.number().int().min(1).optional().describe('Optional 1-based end line (default startLine + 499).'),
          })
        )
        .min(1)
        .max(8)
        .describe('Up to 8 files or line ranges to read at once.'),
    }),
    execute: async ({ files }) => {
      try {
        const snap = await loadSnapshot()
        const byPath = new Map(snap.docs.map(d => [d.path, d]))
        const results = files.map(req => {
          const norm = normalizeRelPath(req.path)
          const doc = byPath.get(norm)
          if (!doc) {
            return { path: norm, error: 'File not found in project.' }
          }
          const start = Math.max(1, Math.min(req.startLine || 1, Math.max(1, doc.lineCount)))
          const end = Math.min(
            doc.lineCount,
            Math.max(start, req.endLine || start + 499),
            start + 799
          )
          const slice = []
          for (let i = start; i <= end; i++) {
            slice.push(`${i}: ${doc.lines[i - 1] ?? ''}`)
          }
          return {
            path: doc.path,
            lineCount: doc.lineCount,
            startLine: start,
            endLine: end,
            content: slice.join('\n'),
          }
        })
        return { files: results }
      } catch (err) {
        logger.warn({ err, projectId }, 'read_multiple_files failed')
        return { error: err.message || 'read_multiple_files_failed', files: [] }
      }
    },
    toModelOutput: ({ output }) => {
      if (typeof output === 'string') return { type: 'text', value: output }
      if (output?.error) return { type: 'text', value: `Error: ${output.error}` }
      const blocks = (output?.files || []).map(f =>
        f.error
          ? `### ${f.path}\nError: ${f.error}`
          : `### ${f.path} (lines ${f.startLine}-${f.endLine} of ${f.lineCount})\n${f.content}`
      )
      return { type: 'text', value: blocks.join('\n\n') }
    },
  })

  const get_project_structure = tool({
    description:
      'Return a fast structural map of the entire LaTeX project in one step: ' +
      'root document, compiler, all files with line counts, \\input/\\include topology, ' +
      'section headings (\\section/\\subsection), \\label{...} locations, BibTeX keys, ' +
      'and custom macro/theorem names (without dumping 50KB of preamble text). ' +
      'Call this first when orienting yourself in a multi-file manuscript.',
    inputSchema: z.object({
      includeLabels: z
        .boolean()
        .optional()
        .describe('Include all \\label{...} keys with file & line number (default true).'),
      includeBibKeys: z
        .boolean()
        .optional()
        .describe('Include citation keys from .bib files (default true).'),
    }),
    execute: async ({ includeLabels = true, includeBibKeys = true }) => {
      try {
        const snap = await loadSnapshot()
        const fileSummary = []
        const outline = []
        const labels = []
        const macros = []
        const bibKeys = []

        const SEC_RE = /\\(part|chapter|section|subsection|subsubsection)\*?\{([^}]*)\}/
        const INPUT_RE = /\\(input|include|subfile)\{([^}]+)\}/g
        const LABEL_RE = /\\label\{([^}]+)\}/g
        const MACRO_RE =
          /\\(?:newcommand|renewcommand|providecommand|DeclareMathOperator)\*?\{\\([a-zA-Z@]+)\}/g
        const THM_RE = /\\newtheorem\*?\{([a-zA-Z@*]+)\}(?:\[[^\]]*\])?\{([^}]*)\}/g
        const BIB_ENTRY_RE = /^\s*@[a-zA-Z]+\s*\{\s*([^,\s]+)\s*,/

        for (const doc of snap.docs) {
          fileSummary.push({ path: doc.path, lines: doc.lineCount })
          if (SKIP_BINARY_OR_STYLE_EXT.test(doc.path)) continue

          if (/\.bib$/i.test(doc.path)) {
            if (includeBibKeys) {
              for (let i = 0; i < doc.lines.length; i++) {
                const bm = doc.lines[i].match(BIB_ENTRY_RE)
                if (bm && bibKeys.length < 150) {
                  bibKeys.push({ key: bm[1], path: doc.path, line: i + 1 })
                }
              }
            }
            continue
          }

          for (let i = 0; i < doc.lines.length; i++) {
            const raw = doc.lines[i]
            // Strip unescaped % comments for structural parsing
            const cIdx = raw.search(/(?<!\\)%/)
            const line = cIdx === -1 ? raw : raw.slice(0, cIdx)
            if (!line.trim()) continue

            const sm = line.match(SEC_RE)
            if (sm && outline.length < 160) {
              outline.push({
                kind: sm[1],
                title: sm[2].trim(),
                path: doc.path,
                line: i + 1,
              })
            }

            let im
            INPUT_RE.lastIndex = 0
            while ((im = INPUT_RE.exec(line)) !== null) {
              if (outline.length < 160) {
                outline.push({
                  kind: im[1],
                  target: im[2].trim(),
                  path: doc.path,
                  line: i + 1,
                })
              }
            }

            if (includeLabels) {
              let lm
              LABEL_RE.lastIndex = 0
              while ((lm = LABEL_RE.exec(line)) !== null) {
                if (labels.length < 220) {
                  labels.push({ label: lm[1].trim(), path: doc.path, line: i + 1 })
                }
              }
            }

            let mm
            MACRO_RE.lastIndex = 0
            while ((mm = MACRO_RE.exec(line)) !== null) {
              if (macros.length < 160) {
                macros.push(`\\${mm[1]} (${doc.path}:${i + 1})`)
              }
            }

            let tm
            THM_RE.lastIndex = 0
            while ((tm = THM_RE.exec(line)) !== null) {
              if (macros.length < 160) {
                macros.push(`env:${tm[1]}="${tm[2]}" (${doc.path}:${i + 1})`)
              }
            }
          }
        }

        return {
          projectName: snap.projectName,
          compiler: snap.compiler,
          rootDocPath: snap.rootDocPath,
          fileCount: fileSummary.length,
          files: fileSummary,
          outline,
          labels,
          macros,
          bibKeys,
        }
      } catch (err) {
        logger.warn({ err, projectId }, 'get_project_structure failed')
        return { error: err.message || 'get_project_structure_failed' }
      }
    },
    toModelOutput: ({ output }) => {
      if (typeof output === 'string') return { type: 'text', value: output }
      if (output?.error) return { type: 'text', value: `Error: ${output.error}` }
      const parts = [
        `Project: ${output.projectName || '(untitled)'} | Root: ${output.rootDocPath || 'unknown'} | Compiler: ${output.compiler}`,
        `\n## Files (${output.fileCount})\n` +
          (output.files || []).map(f => `- ${f.path} (${f.lines} lines)`).join('\n'),
      ]
      if (output.outline?.length) {
        parts.push(
          `\n## Outline & \\input Topology\n` +
            output.outline
              .map(o =>
                o.target
                  ? `- [${o.path}:${o.line}] \\${o.kind}{${o.target}}`
                  : `- [${o.path}:${o.line}] \\${o.kind}{${o.title}}`
              )
              .join('\n')
        )
      }
      if (output.labels?.length) {
        parts.push(
          `\n## Labels (${output.labels.length})\n` +
            output.labels.map(l => `- ${l.label} -> ${l.path}:${l.line}`).join('\n')
        )
      }
      if (output.macros?.length) {
        parts.push(
          `\n## Custom Macros & Theorem Environments (${output.macros.length})\n` +
            output.macros.join(', ')
        )
      }
      if (output.bibKeys?.length) {
        parts.push(
          `\n## BibTeX Citation Keys (${output.bibKeys.length})\n` +
            output.bibKeys.map(b => `${b.key} (${b.path}:${b.line})`).join(', ')
        )
      }
      return { type: 'text', value: parts.join('\n') }
    },
  })

  return {
    search_project,
    read_multiple_files,
    get_project_structure,
  }
}

export default {
  createProjectSnapshotLoader,
  createProjectServerTools,
}
