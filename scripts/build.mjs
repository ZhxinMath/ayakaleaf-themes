#!/usr/bin/env node
/**
 * Zero-Dependency Modular Build & Content-Hash Pipeline for Ayakaleaf Themes
 *
 * Usage:
 *   node scripts/build.mjs
 *
 * Workflow:
 *   1. Concatenates modular `src/css/*.css` -> `themes/skin.css`
 *   2. Concatenates modular `src/js/*.js`   -> `themes/skin.js`
 *   3. Syntax-validates `themes/skin.js`, `themes/ai-history.js`, and `themes/sw.js` via V8 `vm.Script`
 *   4. Computes deterministic 8-char SHA-256 content hash across `skin.css`, `skin.js`, `ai-history.js`
 *   5. Writes `themes/build-manifest.json` and updates `?v=<hash>` in `nginx/overleaf.conf.example`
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

const cssModules = readSortedFiles(SRC_CSS_DIR, '.css');
const jsModules = readSortedFiles(SRC_JS_DIR, '.js');

const cssBundle = cssModules.map((m) => m.content).join('\n');
const jsBundle = jsModules.map((m) => m.content).join('\n');

// Syntax-validate all JS assets before writing output
new vm.Script(jsBundle, { filename: 'themes/skin.js' });
for (const extraJs of ['ai-history.js', 'sw.js']) {
  const p = path.join(THEMES_DIR, extraJs);
  if (fs.existsSync(p)) {
    new vm.Script(fs.readFileSync(p, 'utf8'), { filename: `themes/${extraJs}` });
  }
}

fs.writeFileSync(path.join(THEMES_DIR, 'skin.css'), cssBundle, 'utf8');
fs.writeFileSync(path.join(THEMES_DIR, 'skin.js'), jsBundle, 'utf8');

const aiHistoryContent = fs.existsSync(path.join(THEMES_DIR, 'ai-history.js'))
  ? fs.readFileSync(path.join(THEMES_DIR, 'ai-history.js'), 'utf8').replace(/\r\n/g, '\n')
  : '';

const hash = crypto
  .createHash('sha256')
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
    .replace(/(\/__theme\/skin\.css\?)v=[a-zA-Z0-9_-]+/g, `$1${versionTag}`)
    .replace(/(\/__theme\/skin\.js\?)v=[a-zA-Z0-9_-]+/g, `$1${versionTag}`)
    .replace(/(\/__theme\/ai-history\.js\?)v=[a-zA-Z0-9_-]+/g, `$1${versionTag}`);
  if (updated !== conf) {
    fs.writeFileSync(NGINX_EXAMPLE, updated, 'utf8');
  }
}

console.log(
  `[build] Built themes/skin.css (${manifest.sizes['skin.css']} B from ${cssModules.length} modules) ` +
  `& themes/skin.js (${manifest.sizes['skin.js']} B from ${jsModules.length} modules) -> ?${versionTag}`
);
