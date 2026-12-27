#!/usr/bin/env node
/**
 * Zero-Dependency Self-Checking Modular Build & Content-Hash Pipeline for Ayakaleaf Themes
 *
 * Usage:
 *   node scripts/build.mjs
 *
 * Workflow:
 *   1. Validates CSS brace balance (`{` === `}`) across every `src/css/*.css` module
 *   2. Extracts `@xin-core-start` .. `@xin-core-end` slices -> `themes/skin-core.css` (outer routes)
 *      and concatenates all `src/css/*.css` -> `themes/skin.css` (IDE editor route)
 *   3. Concatenates `src/js/*.js` -> `themes/skin.js` and syntax-validates all JS assets via V8 `vm.Script`
 *   4. Audits public source tree for private extension coupling or hardcoded LAN addresses
 *   5. Computes deterministic 8-char SHA-256 content hash and updates `themes/build-manifest.json`
 *      + `?v=<hash>` in `nginx/overleaf.conf.example`
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_CSS_DIR = path.join(ROOT, 'src', 'css');
const SRC_JS_DIR = path.join(ROOT, 'src', 'js');
const THEMES_DIR = path.join(ROOT, 'themes');
const NGINX_EXAMPLE = path.join(ROOT, 'nginx', 'overleaf.conf.example');

function readSortedFiles(dir, ext) {
  if (!fs.existsSync(dir)) {
    throw new Error(`Missing source directory: ${dir}`);
  }
  const names = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(ext))
    .sort((a, b) => a.localeCompare(b, 'en'));
  if (!names.length) {
    throw new Error(`No ${ext} modules found in ${dir}`);
  }
  return names.map((name) => ({
    name,
    content: fs.readFileSync(path.join(dir, name), 'utf8').replace(/\r\n/g, '\n'),
  }));
}

function assertCssBraceBalance(cssText, label) {
  let depth = 0;
  let inComment = false;
  let quote = '';
  for (let i = 0; i < cssText.length; i++) {
    const ch = cssText[i];
    const next = cssText[i + 1];
    if (inComment) {
      if (ch === '*' && next === '/') {
        inComment = false;
        i++;
      }
      continue;
    }
    if (quote) {
      if (ch === '\\') {
        i++;
      } else if (ch === quote) {
        quote = '';
      }
      continue;
    }
    if (ch === '/' && next === '*') {
      inComment = true;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth < 0) {
        throw new Error(`[build] CSS brace underflow in ${label} near offset ${i}`);
      }
    }
  }
  if (inComment) {
    throw new Error(`[build] Unclosed CSS comment in ${label}`);
  }
  if (depth !== 0) {
    throw new Error(`[build] Unbalanced CSS braces in ${label}: remaining depth=${depth}`);
  }
}

function extractCoreCssSlices(cssModules) {
  const blocks = [];
  const startTag = '/* @xin-core-start */';
  const endTag = '/* @xin-core-end */';
  for (const mod of cssModules) {
    let cursor = 0;
    while (true) {
      const sIdx = mod.content.indexOf(startTag, cursor);
      if (sIdx === -1) {
        if (mod.content.indexOf(endTag, cursor) !== -1) {
          throw new Error(`[build] Orphan ${endTag} in ${mod.name}`);
        }
        break;
      }
      const bodyStart = sIdx + startTag.length;
      const eIdx = mod.content.indexOf(endTag, bodyStart);
      if (eIdx === -1) {
        throw new Error(`[build] Unclosed ${startTag} in ${mod.name}`);
      }
      if (mod.content.slice(bodyStart, eIdx).includes(startTag)) {
        throw new Error(`[build] Nested ${startTag} in ${mod.name}`);
      }
      const slice = mod.content.slice(bodyStart, eIdx).trim();
      assertCssBraceBalance(slice, `${mod.name}#core-slice`);
      blocks.push(slice);
      cursor = eIdx + endTag.length;
    }
  }
  if (!blocks.length) {
    throw new Error('[build] No @xin-core-start slices found across CSS modules');
  }
  return blocks.join('\n\n') + '\n';
}

function auditPublicBoundary() {
  const patterns = [
    '192\\.168\\.\\d+\\.\\d+',
    ...(process.env.AYAKALEAF_EXTRA_FORBIDDEN_RE ? [process.env.AYAKALEAF_EXTRA_FORBIDDEN_RE] : []),
  ];
  const forbiddenRe = new RegExp(patterns.join('|'), 'i');
  const scanTargets = ['src', 'nginx', 'overlay', 'docs', 'README.md'];
  const walk = (rel) => {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) return;
    const st = fs.statSync(abs);
    if (st.isDirectory()) {
      for (const child of fs.readdirSync(abs)) {
        if (child.startsWith('.')) continue;
        walk(path.join(rel, child));
      }
      return;
    }
    if (!/\.(css|js|mjs|json|md|conf|example|sh)$/i.test(rel)) return;
    const txt = fs.readFileSync(abs, 'utf8');
    const m = txt.match(forbiddenRe);
    if (m) {
      throw new Error(`[build] Public boundary check failed in ${rel}: matched "${m[0]}"`);
    }
  };
  for (const t of scanTargets) walk(t);
}

const cssModules = readSortedFiles(SRC_CSS_DIR, '.css');
const jsModules = readSortedFiles(SRC_JS_DIR, '.js');

for (const mod of cssModules) {
  assertCssBraceBalance(mod.content, `src/css/${mod.name}`);
}

const cssCoreBundle = extractCoreCssSlices(cssModules);
const cssBundle = cssModules.map((m) => m.content.replace(/\/\* @xin-core-(?:start|end) \*\/\n?/g, '')).join('\n');
const jsBundle = jsModules.map((m) => m.content).join('\n');

assertCssBraceBalance(cssCoreBundle, 'themes/skin-core.css');
assertCssBraceBalance(cssBundle, 'themes/skin.css');

// Syntax-validate all JS assets before writing output
new vm.Script(jsBundle, { filename: 'themes/skin.js' });
for (const extraJs of ['ai-history.js', 'sw.js']) {
  const p = path.join(THEMES_DIR, extraJs);
  if (fs.existsSync(p)) {
    new vm.Script(fs.readFileSync(p, 'utf8'), { filename: `themes/${extraJs}` });
  }
}

auditPublicBoundary();

fs.mkdirSync(THEMES_DIR, { recursive: true });
fs.writeFileSync(path.join(THEMES_DIR, 'skin-core.css'), cssCoreBundle, 'utf8');
fs.writeFileSync(path.join(THEMES_DIR, 'skin.css'), cssBundle, 'utf8');
fs.writeFileSync(path.join(THEMES_DIR, 'skin.js'), jsBundle, 'utf8');

const aiHistoryContent = fs.existsSync(path.join(THEMES_DIR, 'ai-history.js'))
  ? fs.readFileSync(path.join(THEMES_DIR, 'ai-history.js'), 'utf8').replace(/\r\n/g, '\n')
  : '';

const hash = crypto
  .createHash('sha256')
  .update(cssCoreBundle)
  .update('\0')
  .update(cssBundle)
  .update('\0')
  .update(jsBundle)
  .update('\0')
  .update(aiHistoryContent)
  .digest('hex')
  .slice(0, 8);

const versionTag = `v=${hash}`;

const manifest = {
  version: hash,
  builtAt: new Date().toISOString(),
  cssModules: cssModules.map((m) => m.name),
  jsModules: jsModules.map((m) => m.name),
  sizes: {
    'skin-core.css': Buffer.byteLength(cssCoreBundle, 'utf8'),
    'skin.css': Buffer.byteLength(cssBundle, 'utf8'),
    'skin.js': Buffer.byteLength(jsBundle, 'utf8'),
    'ai-history.js': Buffer.byteLength(aiHistoryContent, 'utf8'),
  },
};

fs.writeFileSync(
  path.join(THEMES_DIR, 'build-manifest.json'),
  JSON.stringify(manifest, null, 2) + '\n',
  'utf8'
);

if (fs.existsSync(NGINX_EXAMPLE)) {
  const conf = fs.readFileSync(NGINX_EXAMPLE, 'utf8');
  const updated = conf
    .replace(/(\/__theme\/skin-core\.css\?)v=[a-zA-Z0-9_-]+/g, `$1${versionTag}`)
    .replace(/(\/__theme\/skin\.css\?)v=[a-zA-Z0-9_-]+/g, `$1${versionTag}`)
    .replace(/(\/__theme\/skin\.js\?)v=[a-zA-Z0-9_-]+/g, `$1${versionTag}`)
    .replace(/(\/__theme\/ai-history\.js\?)v=[a-zA-Z0-9_-]+/g, `$1${versionTag}`);
  if (updated !== conf) {
    fs.writeFileSync(NGINX_EXAMPLE, updated, 'utf8');
  }
}

console.log(
  `[build] Built themes/skin-core.css (${manifest.sizes['skin-core.css']} B), ` +
  `themes/skin.css (${manifest.sizes['skin.css']} B from ${cssModules.length} modules) ` +
  `& themes/skin.js (${manifest.sizes['skin.js']} B from ${jsModules.length} modules) -> ?${versionTag}`
);
