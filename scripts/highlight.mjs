import { createHighlighter } from 'shiki';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const LANGS = [
  'javascript', 'typescript', 'jsx', 'tsx', 'html', 'css', 'scss',
  'json', 'jsonc', 'bash', 'shell', 'zsh', 'powershell',
  'python', 'rust', 'go', 'c', 'cpp', 'java', 'php', 'ruby',
  'sql', 'yaml', 'toml', 'markdown', 'diff', 'xml',
  'dockerfile', 'nginx', 'ini', 'regex', 'graphql', 'http', 'lua', 'zig', 'nix',
];

const highlighter = await createHighlighter({
  themes: ['vesper', 'github-light'],
  langs: LANGS,
  engine: createJavaScriptRegexEngine(),
});

const loadedLangs = new Set(highlighter.getLoadedLanguages());

const ALIAS_MAP = {
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  sh: 'bash',
  shellscript: 'bash',
  py: 'python',
  rs: 'rust',
  'c++': 'cpp',
  yml: 'yaml',
  md: 'markdown',
  docker: 'dockerfile',
  ps1: 'powershell',
  txt: 'text',
  plaintext: 'text',
};

function resolveLang(rawLang) {
  const lower = (rawLang || '').trim().toLowerCase();
  if (!lower) return 'text';
  const mapped = ALIAS_MAP[lower] || lower;
  return loadedLangs.has(mapped) ? mapped : 'text';
}

function parseMeta(metaStr) {
  const info = {
    filename: '',
    highlights: new Set(),
    showLineNumbers: null,
  };
  if (!metaStr) return info;

  const titleMatch = metaStr.match(/(?:title|filename)=(?:"([^"]+)"|'([^']+)'|(\S+))/);
  if (titleMatch) {
    info.filename = titleMatch[1] || titleMatch[2] || titleMatch[3] || '';
  }

  const rangeMatches = metaStr.matchAll(/\{([\d,\s-]+)\}/g);
  for (const m of rangeMatches) {
    for (const part of m[1].split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const dash = trimmed.indexOf('-');
      if (dash !== -1) {
        const start = Number(trimmed.slice(0, dash));
        const end = Number(trimmed.slice(dash + 1));
        if (Number.isInteger(start) && Number.isInteger(end) && start > 0 && end >= start) {
          for (let n = start; n <= end; n++) info.highlights.add(n);
        }
      } else {
        const n = Number(trimmed);
        if (Number.isInteger(n) && n > 0) info.highlights.add(n);
      }
    }
  }

  if (/\bnoLineNumbers\b/i.test(metaStr)) info.showLineNumbers = false;
  else if (/\b(showLineNumbers|linenos)\b/i.test(metaStr)) info.showLineNumbers = true;

  return info;
}

const NOTATION_RE = /\s*(?:\/\/|#|\/\*)\s*\[!code\s+(\+\+|--|highlight)\](?:\s*\*\/)?\s*$/;

function preprocessLines(code, resolvedLang) {
  const rawLines = code.replace(/\r\n/g, '\n').split('\n');
  const lineClasses = new Map();
  const cleanLines = rawLines.map((line, idx) => {
    const lineNum = idx + 1;
    let clean = line;
    const match = line.match(NOTATION_RE);
    if (match) {
      clean = line.slice(0, match.index);
      const marker = match[1];
      if (marker === '++') lineClasses.set(lineNum, 'line--add');
      else if (marker === '--') lineClasses.set(lineNum, 'line--del');
      else if (marker === 'highlight') lineClasses.set(lineNum, 'line--highlighted');
    }
    if (resolvedLang === 'diff' && !lineClasses.has(lineNum)) {
      if (clean.startsWith('+') && !clean.startsWith('+++')) lineClasses.set(lineNum, 'line--add');
      else if (clean.startsWith('-') && !clean.startsWith('---')) lineClasses.set(lineNum, 'line--del');
    }
    return clean;
  });
  return { cleanCode: cleanLines.join('\n'), lineClasses, lineCount: rawLines.length };
}

/**
 * Highlight a fenced code block at build time with dual-theme CSS variables,
 * optional filename header, line numbers, line highlights, and diff markers.
 */
export function highlightCode(code, lang = '', meta = '') {
  const rawLang = (lang || '').trim();
  const resolvedLang = resolveLang(rawLang);
  const parsed = parseMeta(meta);
  const { cleanCode, lineClasses, lineCount } = preprocessLines(code, resolvedLang);

  for (const n of parsed.highlights) {
    if (!lineClasses.has(n)) lineClasses.set(n, 'line--highlighted');
  }

  const showLineNumbers =
    parsed.showLineNumbers !== null ? parsed.showLineNumbers : lineCount >= 2;

  const html = highlighter.codeToHtml(cleanCode, {
    lang: resolvedLang,
    themes: { dark: 'vesper', light: 'github-light' },
    defaultColor: false,
    transformers: [
      {
        pre(node) {
          node.properties.tabindex = '0';
          if (showLineNumbers) this.addClassToHast(node, 'has-line-numbers');
        },
        line(node, lineNum) {
          const cls = lineClasses.get(lineNum);
          if (cls) this.addClassToHast(node, cls);
        },
      },
    ],
  });

  const displayLang = rawLang || 'text';
  const filenameHtml = parsed.filename
    ? `<span class="code-filename">${esc(parsed.filename)}</span>`
    : '';

  return (
    `<figure class="code-block" data-lang="${esc(displayLang)}">\n` +
    `<figcaption class="code-header">` +
    `${filenameHtml}` +
    `<span class="code-lang">${esc(displayLang)}</span>` +
    `<button class="code-copy" type="button" aria-label="Copy code">Copy</button>` +
    `</figcaption>\n` +
    `${html}\n` +
    `</figure>\n`
  );
}
