import { Marked } from 'marked';
import katex from 'katex';
import { SITE } from './site-config.mjs';
import { highlightCode } from './highlight.mjs';
import { inspectLocalImage } from './image-meta.mjs';

const VIDEO_RE = /\.(mp4|webm|mov|m4v|ogv)$/i;
const AUDIO_RE = /\.(mp3|wav|ogg|m4a|flac|opus)$/i;
const CALLOUT_KINDS = new Set(['note', 'tip', 'info', 'warning', 'danger', 'caution', 'important']);

const CALLOUT_TITLES = {
  note: 'Note',
  tip: 'Tip',
  info: 'Info',
  warning: 'Warning',
  danger: 'Danger',
  caution: 'Caution',
  important: 'Important',
};

const CALLOUT_ICONS = {
  note: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-3.25a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0V5.5A.75.75 0 0 1 8 4.75Zm0 6.5a.875.875 0 1 1 0-1.75.875.875 0 0 1 0 1.75Z"/></svg>',
  tip: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.5c-2.363 0-4 1.69-4 3.75 0 .984.424 1.625.984 2.304l.214.253c.223.264.47.556.673.848.284.411.537.896.621 1.49a.75.75 0 0 1-1.484.211c-.04-.282-.163-.547-.37-.847a8.456 8.456 0 0 0-.542-.68c-.084-.1-.173-.205-.268-.32C3.201 7.75 2.5 6.766 2.5 5.25 2.5 2.31 4.863 0 8 0s5.5 2.31 5.5 5.25c0 1.516-.701 2.5-1.328 3.259-.095.115-.184.22-.268.319-.207.245-.383.453-.541.681-.208.3-.33.565-.37.847a.751.751 0 0 1-1.485-.212c.084-.593.337-1.078.621-1.489.203-.292.45-.584.673-.848.075-.088.147-.173.213-.253.561-.679.985-1.32.985-2.304 0-2.06-1.637-3.75-4-3.75ZM5.75 12h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5ZM6 15.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75Z"/></svg>',
  info: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.5 7.75A.75.75 0 0 1 7.25 7h1a.75.75 0 0 1 .75.75v2.75h.25a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5h.25v-2h-.25a.75.75 0 0 1-.75-.75ZM8 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"/></svg>',
  important: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v9.5A1.75 1.75 0 0 1 14.25 13H8.06l-2.573 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25Zm1.75-.25a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h6.5a.25.25 0 0 0 .25-.25v-9.5a.25.25 0 0 0-.25-.25Zm7 2.25v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"/></svg>',
  warning: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575Zm1.763.707a.25.25 0 0 0-.44 0L1.698 13.132a.25.25 0 0 0 .22.368h12.164a.25.25 0 0 0 .22-.368Zm.53 3.996v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"/></svg>',
  caution: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4.47.22A.749.749 0 0 1 5 0h6c.199 0 .389.079.53.22l4.25 4.25c.141.14.22.331.22.53v6a.749.749 0 0 1-.22.53l-4.25 4.25A.749.749 0 0 1 11 16H5a.749.749 0 0 1-.53-.22L.22 11.53A.749.749 0 0 1 0 11V5c0-.199.079-.389.22-.53Zm.84 1.28L1.5 5.31v5.38l3.81 3.81h5.38l3.81-3.81V5.31L10.69 1.5ZM8 4a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 4Zm0 8a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"/></svg>',
};
CALLOUT_ICONS.danger = CALLOUT_ICONS.caution;

export const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const decodeBasicEntities = (s) =>
  String(s)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

export const slugify = (s) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-') || 'section';

const isRelative = (href) => href && !/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(href);

function resolvePostHref(href, slug) {
  if (!isRelative(href)) return href;
  const u = new URL(href, `${SITE}/blog/${slug}/`);
  return u.pathname + u.search + u.hash;
}

function parseStart(v) {
  if (!v) return 0;
  if (/^\d+$/.test(v)) return Number(v);
  const m = v.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  return m ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0;
}

export function embedInfo(href) {
  let u;
  try {
    u = new URL(href);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m)\./, '');
  const parts = u.pathname.split('/').filter(Boolean);

  // YouTube
  let id = null;
  if (host === 'youtube.com') {
    if (parts[0] === 'watch') id = u.searchParams.get('v');
    else if (['shorts', 'embed'].includes(parts[0])) id = parts[1];
  } else if (host === 'youtube-nocookie.com') {
    if (parts[0] === 'embed') id = parts[1];
  } else if (host === 'youtu.be') {
    id = parts[0];
  }
  if (id !== null) {
    if (!/^[A-Za-z0-9_-]{11}$/.test(id ?? '')) return null;
    const start = parseStart(u.searchParams.get('t') || u.searchParams.get('start'));
    return {
      kind: 'youtube',
      label: 'YouTube video',
      action: 'Play video',
      src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1${start ? `&start=${start}` : ''}`,
      thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    };
  }

  // Vimeo
  let num = null;
  let hash = u.searchParams.get('h');
  if (host === 'vimeo.com' && /^\d+$/.test(parts[0] ?? '')) {
    num = parts[0];
    if (/^[0-9a-f]+$/i.test(parts[1] ?? '')) hash = parts[1];
  } else if (host === 'player.vimeo.com' && parts[0] === 'video' && /^\d+$/.test(parts[1] ?? '')) {
    num = parts[1];
  }
  if (num) {
    return {
      kind: 'vimeo',
      label: 'Vimeo video',
      action: 'Play video',
      src: `https://player.vimeo.com/video/${num}?autoplay=1&dnt=1${hash ? `&h=${hash}` : ''}`,
      thumb: '',
    };
  }

  // Spotify
  if (host === 'open.spotify.com' && ['track', 'album', 'episode', 'show', 'playlist'].includes(parts[0]) && /^[A-Za-z0-9]+$/.test(parts[1] ?? '')) {
    const compact = parts[0] === 'track' || parts[0] === 'episode';
    return {
      kind: 'spotify',
      label: `Spotify ${parts[0]}`,
      lazy: true,
      src: `https://open.spotify.com/embed/${parts[0]}/${parts[1]}`,
      thumb: '',
      compact,
    };
  }

  // CodePen
  const penIdx = parts.indexOf('pen');
  if (host === 'codepen.io' && penIdx >= 1 && /^[A-Za-z0-9_-]+$/.test(parts[penIdx + 1] ?? '')) {
    const user = parts[penIdx - 1];
    const penId = parts[penIdx + 1];
    return {
      kind: 'codepen',
      label: 'CodePen demo',
      lazy: true,
      src: `https://codepen.io/${encodeURIComponent(user)}/embed/${encodeURIComponent(penId)}?default-tab=result`,
      thumb: '',
    };
  }

  // CodeSandbox
  if (host === 'codesandbox.io' && ((parts[0] === 's' && parts[1]) || (parts[0] === 'p' && parts[1] === 'sandbox' && parts[2]))) {
    const sbId = parts[0] === 's' ? parts[1] : parts[2];
    return {
      kind: 'codesandbox',
      label: 'CodeSandbox',
      lazy: true,
      src: `https://codesandbox.io/embed/${encodeURIComponent(sbId)}?view=preview`,
      thumb: '',
    };
  }

  // StackBlitz
  if (host === 'stackblitz.com' && parts[0] === 'edit' && parts[1]) {
    return {
      kind: 'stackblitz',
      label: 'StackBlitz',
      lazy: true,
      src: `https://stackblitz.com/edit/${encodeURIComponent(parts[1])}?embed=1`,
      thumb: '',
    };
  }

  // Figma
  if (host === 'figma.com' && ['file', 'design', 'proto', 'board'].includes(parts[0]) && parts[1]) {
    return {
      kind: 'figma',
      label: 'Figma design',
      lazy: true,
      src: `https://www.figma.com/embed?embed_host=share&url=${encodeURIComponent(href)}`,
      thumb: '',
    };
  }

  // GitHub Gist (privacy-friendly card)
  if (host === 'gist.github.com' && parts[0] && /^[0-9a-f]+$/i.test(parts[1] ?? '')) {
    return {
      kind: 'gist',
      mode: 'card',
      label: 'GitHub Gist',
      handle: `@${parts[0]}`,
      meta: `gist:${parts[1].slice(0, 12)}`,
      href,
    };
  }

  // Bluesky post
  if (host === 'bsky.app' && parts[0] === 'profile' && parts[1] && parts[2] === 'post' && parts[3]) {
    return {
      kind: 'bluesky',
      mode: 'card',
      label: 'Bluesky post',
      handle: `@${parts[1]}`,
      meta: `Post ${parts[3]}`,
      href,
    };
  }

  // Mastodon post
  if (parts.length === 2 && /^@[A-Za-z0-9_.-]+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
    return {
      kind: 'mastodon',
      label: `Mastodon post by ${parts[0]}`,
      lazy: true,
      src: `${u.origin}/${parts[0]}/${parts[1]}/embed`,
      thumb: '',
    };
  }

  // X / Twitter post (privacy-first social card)
  if ((host === 'x.com' || host === 'twitter.com') && parts[0] && parts[1] === 'status' && /^\d+$/.test(parts[2] ?? '')) {
    return {
      kind: 'x',
      mode: 'card',
      label: 'Post on X',
      handle: `@${parts[0]}`,
      meta: `Status ${parts[2]}`,
      href,
    };
  }

  return null;
}

function embedHtml(info, href, alt, caption) {
  if (info.mode === 'card') {
    const text = alt || caption || `${info.label} by ${info.handle}`;
    return (
      `<figure class="post-embed post-embed--card post-embed--${info.kind}">` +
      `<a class="social-card" href="${esc(href)}" target="_blank" rel="noopener noreferrer">` +
      `<span class="social-card-head"><span class="social-card-badge">${esc(info.label)}</span>` +
      `<span class="social-card-handle">${esc(info.handle)}</span></span>` +
      `<span class="social-card-body">${esc(text)}</span>` +
      `<span class="social-card-foot">${esc(info.meta)} · Open external post ↗</span>` +
      `</a>` +
      (caption && alt ? `<figcaption>${esc(caption)}</figcaption>` : '') +
      `</figure>\n`
    );
  }
  const captionHtml = caption ? `<figcaption>${esc(caption)}</figcaption>` : '';
  const compactCls = info.compact ? ' post-embed--compact' : '';
  if (info.lazy) {
    return (
      `<figure class="post-embed post-embed--${info.kind}${compactCls}">` +
      `<iframe src="${esc(info.src)}" title="${esc(alt || info.label)}" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowfullscreen${info.kind === 'mastodon' ? ' data-embed-kind="mastodon"' : ''}></iframe>` +
      captionHtml +
      `</figure>\n`
    );
  }
  const style = info.thumb ? ` style="background-image: url('${esc(info.thumb)}')"` : '';
  return (
    `<figure class="post-embed post-embed--${info.kind}${compactCls}">` +
    `<a class="post-embed-facade" href="${esc(href)}" data-embed-src="${esc(info.src)}" data-embed-title="${esc(alt || info.label)}"${style}>` +
    `<span class="post-embed-play">${esc(info.action || 'Load embed')}</span></a>` +
    captionHtml +
    `</figure>\n`
  );
}

function buildPictureOrImg(href, alt, localMeta, slug, rawHref) {
  const attrs = [
    `src="${esc(href)}"`,
    `alt="${esc(alt)}"`,
    localMeta?.width ? `width="${localMeta.width}"` : '',
    localMeta?.height ? `height="${localMeta.height}"` : '',
    `loading="lazy"`,
    `decoding="async"`,
  ]
    .filter(Boolean)
    .join(' ');
  const imgTag = `<img ${attrs}>`;

  if (!localMeta || (!localMeta.avif && !localMeta.webp)) return imgTag;
  const sources = [];
  if (localMeta.avif) sources.push(`<source srcset="${esc(resolvePostHref(localMeta.avif, slug))}" type="image/avif">`);
  if (localMeta.webp) sources.push(`<source srcset="${esc(resolvePostHref(localMeta.webp, slug))}" type="image/webp">`);
  return `<picture>${sources.join('')}${imgTag}</picture>`;
}

function mediaHtml({ href, title, text, rawHref }, ctx, slug) {
  const info = embedInfo(href);
  if (info) return embedHtml(info, href, text, title);
  const cap = title ? `<figcaption>${esc(title)}</figcaption>` : '';
  const pathPart = href.split(/[?#]/)[0];
  if (VIDEO_RE.test(pathPart)) {
    const isLoop = /#(loop|gif)\b/i.test(href);
    const loopAttrs = isLoop ? ' class="post-video-loop" autoplay loop muted' : '';
    return `<figure class="post-figure post-figure--video"><video${loopAttrs} src="${esc(href)}" controls playsinline preload="metadata" aria-label="${esc(text)}"></video>${cap}</figure>\n`;
  }
  if (AUDIO_RE.test(pathPart)) {
    return `<figure class="post-figure post-figure--audio"><audio src="${esc(href)}" controls preload="metadata" aria-label="${esc(text)}"></audio>${cap}</figure>\n`;
  }
  const localMeta = ctx.postDir ? inspectLocalImage(ctx.postDir, rawHref || href) : null;
  const imgMarkup = buildPictureOrImg(href, text, localMeta, slug, rawHref);
  return `<figure class="post-figure">${imgMarkup}${cap}</figure>\n`;
}

// ---------- Footnotes pre-pass ----------

function extractFootnotes(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  const defs = new Map();
  let fence = '';
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const fenceMatch = line.match(/^[ \t]*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!fence) fence = marker;
      else if (marker[0] === fence[0] && marker.length >= fence.length && line.trim() === marker) fence = '';
      out.push(line);
      i++;
      continue;
    }

    if (!fence) {
      const fnMatch = line.match(/^\[\^([^\]]+)\]:[ \t]*(.*)$/);
      if (fnMatch) {
        const id = fnMatch[1].trim();
        const bodyLines = [fnMatch[2]];
        i++;
        while (i < lines.length) {
          const next = lines[i];
          if (/^(?: {2,}|\t)/.test(next)) {
            bodyLines.push(next.replace(/^(?: {2,4}|\t)/, ''));
            i++;
          } else if (!next.trim() && i + 1 < lines.length && /^(?: {2,}|\t)/.test(lines[i + 1])) {
            bodyLines.push('');
            i++;
          } else {
            break;
          }
        }
        defs.set(id, bodyLines.join('\n').trim());
        continue;
      }
    }

    out.push(line);
    i++;
  }

  return { cleaned: out.join('\n'), defs };
}

// ---------- Container blocks (:::) ----------

function scanContainer(src) {
  const firstBreak = src.indexOf('\n');
  const firstLine = (firstBreak === -1 ? src : src.slice(0, firstBreak)).replace(/\r$/, '');
  const openMatch = firstLine.match(/^(:{3,})[ \t]*([a-zA-Z][a-zA-Z0-9_-]*)(?:[ \t]+(.*))?$/);
  if (!openMatch) return null;

  const openColons = openMatch[1].length;
  const kind = openMatch[2].toLowerCase();
  const arg = (openMatch[3] || '').trim();
  if (firstBreak === -1) return null;

  const lines = src.slice(firstBreak + 1).split('\n');
  let depth = 1;
  let codeFence = '';
  const innerLines = [];
  let consumedChars = firstBreak + 1;

  for (let idx = 0; idx < lines.length; idx++) {
    const rawLine = lines[idx];
    const line = rawLine.replace(/\r$/, '');
    consumedChars += rawLine.length + (idx < lines.length - 1 ? 1 : 0);

    const fMatch = line.match(/^[ \t]*(`{3,}|~{3,})/);
    if (fMatch) {
      const m = fMatch[1];
      if (!codeFence) codeFence = m;
      else if (m[0] === codeFence[0] && m.length >= codeFence.length && line.trim() === m) codeFence = '';
      innerLines.push(line);
      continue;
    }

    if (!codeFence) {
      const nestedOpen = line.match(/^(:{3,})[ \t]*[a-zA-Z][a-zA-Z0-9_-]*(?:[ \t]+.*)?$/);
      if (nestedOpen) {
        depth++;
        innerLines.push(line);
        continue;
      }
      const closeMatch = line.match(/^(:{3,})[ \t]*$/);
      if (closeMatch) {
        if (depth === 1 && closeMatch[1].length >= openColons) {
          return {
            raw: src.slice(0, consumedChars),
            kind,
            arg,
            body: innerLines.join('\n'),
          };
        }
        depth = Math.max(0, depth - 1);
        if (depth === 0) {
          return {
            raw: src.slice(0, consumedChars),
            kind,
            arg,
            body: innerLines.join('\n'),
          };
        }
        innerLines.push(line);
        continue;
      }
    }

    innerLines.push(line);
  }

  return null;
}

function parseKeyValues(body) {
  const data = {};
  const rest = [];
  for (const line of body.split('\n')) {
    const m = line.match(/^([a-zA-Z_][a-zA-Z0-9_-]*):\s*(.+)$/);
    if (m && ['title', 'description', 'image', 'meta'].includes(m[1].toLowerCase())) {
      data[m[1].toLowerCase()] = m[2].trim().replace(/^["']|["']$/g, '');
    } else if (line.trim()) {
      rest.push(line);
    }
  }
  return { data, rest: rest.join(' ').trim() };
}

function parseTabSections(body) {
  // Mode 1: nested :::tab Label ... :::
  const tabs = [];
  let cursor = body.trimStart();
  while (cursor.startsWith(':::')) {
    const sub = scanContainer(cursor);
    if (!sub || sub.kind !== 'tab') break;
    tabs.push({ label: sub.arg || `Tab ${tabs.length + 1}`, content: sub.body.trim() });
    cursor = cursor.slice(sub.raw.length).trimStart();
  }
  if (tabs.length) return tabs;

  // Mode 2: === Label delimiter inside :::tabs
  const lines = body.split('\n');
  let cur = null;
  let fence = '';
  for (const line of lines) {
    const fMatch = line.match(/^[ \t]*(`{3,}|~{3,})/);
    if (fMatch) {
      const m = fMatch[1];
      if (!fence) fence = m;
      else if (m[0] === fence[0] && m.length >= fence.length && line.trim() === m) fence = '';
    }
    const sec = !fence && line.match(/^===\s+(.+?)\s*$/);
    if (sec) {
      if (cur) tabs.push(cur);
      cur = { label: sec[1], content: [] };
    } else if (cur) {
      cur.content.push(line);
    }
  }
  if (cur) tabs.push(cur);
  return tabs.map((t) => ({ label: t.label, content: Array.isArray(t.content) ? t.content.join('\n').trim() : t.content }));
}

function extractImageMatches(body) {
  const items = [];
  const re = /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    items.push({ alt: m[1], href: m[2], title: m[3] || '' });
  }
  return items;
}

function renderChartSvg(rawJson) {
  let cfg;
  try {
    cfg = JSON.parse(rawJson);
  } catch {
    return `<div class="post-island-error">Invalid chart JSON configuration.</div>`;
  }
  const labels = Array.isArray(cfg.labels) ? cfg.labels : [];
  const values = Array.isArray(cfg.values) ? cfg.values.map(Number).filter(Number.isFinite) : [];
  if (!labels.length || !values.length) {
    return `<div class="post-island-error">Chart requires non-empty labels and numeric values.</div>`;
  }
  const n = Math.min(labels.length, values.length);
  const type = cfg.type === 'line' ? 'line' : 'bar';
  const title = cfg.title || '';
  const unit = cfg.unit || '';
  const maxVal = Math.max(1, ...values.slice(0, n));
  const w = 640;
  const h = 260;
  const padL = 44;
  const padR = 20;
  const padT = 24;
  const padB = 42;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map((t) => {
      const y = (padT + plotH * (1 - t)).toFixed(1);
      const val = Math.round(maxVal * t);
      return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" class="chart-grid"/><text x="${padL - 8}" y="${Number(y) + 4}" text-anchor="end" class="chart-axis-label">${val}</text>`;
    })
    .join('');

  let seriesSvg = '';
  const step = plotW / n;
  if (type === 'bar') {
    const barW = Math.max(12, step * 0.56);
    seriesSvg = values
      .slice(0, n)
      .map((v, i) => {
        const bh = (v / maxVal) * plotH;
        const x = (padL + step * i + (step - barW) / 2).toFixed(1);
        const y = (padT + plotH - bh).toFixed(1);
        const cx = (padL + step * i + step / 2).toFixed(1);
        return (
          `<g class="chart-datum" tabindex="0" data-label="${esc(labels[i])}" data-value="${esc(`${v}${unit ? ` ${unit}` : ''}`)}">` +
          `<rect x="${x}" y="${y}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" class="chart-bar"/>` +
          `<text x="${cx}" y="${h - 14}" text-anchor="middle" class="chart-x-label">${esc(labels[i])}</text>` +
          `</g>`
        );
      })
      .join('');
  } else {
    const pts = values.slice(0, n).map((v, i) => {
      const x = padL + step * i + step / 2;
      const y = padT + plotH - (v / maxVal) * plotH;
      return { x, y, v, label: labels[i] };
    });
    const polyline = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const dots = pts
      .map(
        (p) =>
          `<g class="chart-datum" tabindex="0" data-label="${esc(p.label)}" data-value="${esc(`${p.v}${unit ? ` ${unit}` : ''}`)}">` +
          `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" class="chart-point"/>` +
          `<text x="${p.x.toFixed(1)}" y="${h - 14}" text-anchor="middle" class="chart-x-label">${esc(p.label)}</text>` +
          `</g>`,
      )
      .join('');
    seriesSvg = `<polyline fill="none" points="${polyline}" class="chart-line"/>${dots}`;
  }

  return (
    `<figure class="post-island post-chart" data-island="chart">` +
    (title ? `<figcaption class="post-chart-title">${esc(title)}</figcaption>` : '') +
    `<div class="post-chart-stage">` +
    `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title || 'Data chart')}">${gridLines}${seriesSvg}</svg>` +
    `<div class="post-chart-tooltip" role="status" aria-live="polite"></div>` +
    `</div></figure>\n`
  );
}

function renderPlayground(arg, body) {
  const blocks = { html: '', css: '', js: '' };
  const fenceRe = /```(html|css|js|javascript)\s*\r?\n([\s\S]*?)\r?\n```/gi;
  let m;
  while ((m = fenceRe.exec(body)) !== null) {
    const key = m[1].toLowerCase() === 'javascript' ? 'js' : m[1].toLowerCase();
    blocks[key] = m[2];
  }
  const title = arg || 'Live Playground';
  const payload = JSON.stringify(blocks).replace(/</g, '\\u003c');
  return (
    `<div class="post-island post-playground" data-island="playground" data-title="${esc(title)}">` +
    `<div class="post-playground-bar"><span class="post-playground-title">${esc(title)}</span>` +
    `<span class="post-playground-hint">Interactive playground</span></div>` +
    `<script type="application/json" class="island-data">${payload}</script>` +
    `<noscript><p>Enable JavaScript to run this interactive playground.</p></noscript>` +
    `</div>\n`
  );
}

function renderPoll(arg, body, nextId) {
  let cfg = null;
  const trimmed = body.trim();
  if (trimmed.startsWith('{')) {
    try {
      cfg = JSON.parse(trimmed);
    } catch {
      cfg = null;
    }
  }
  if (!cfg) {
    const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);
    const question = arg || (lines[0] && !lines[0].startsWith('-') ? lines.shift() : 'Quick poll');
    const options = lines
      .map((l) => l.replace(/^[-*]\s+/, '').trim())
      .filter(Boolean);
    cfg = { id: `poll-${nextId}`, question, options };
  }
  const pollId = cfg.id || `poll-${nextId}`;
  const payload = JSON.stringify({
    id: pollId,
    question: cfg.question || arg || 'Poll',
    options: Array.isArray(cfg.options) ? cfg.options : [],
  }).replace(/</g, '\\u003c');
  return (
    `<div class="post-island post-poll" data-island="poll" data-poll-id="${esc(pollId)}">` +
    `<p class="post-poll-question">${esc(cfg.question || arg || 'Poll')}</p>` +
    `<script type="application/json" class="island-data">${payload}</script>` +
    `</div>\n`
  );
}

/**
 * Render markdown to HTML plus metadata needed for TOC, KaTeX, Mermaid, and word count.
 */
export function renderMarkdownDetailed(markdown, slug, ctx = {}) {
  const base = `${SITE}/blog/${slug}/`;
  const used = new Set(['post-title']);
  const headings = [];
  let hasMath = false;
  let hasMermaid = false;
  let tabGroupSeq = 0;
  let pollSeq = 0;

  const { cleaned, defs } = extractFootnotes(markdown);
  const fnOrder = [];
  const fnIndex = new Map();

  function registerFootnote(id) {
    if (!fnIndex.has(id)) {
      const idx = fnOrder.length + 1;
      fnIndex.set(id, idx);
      fnOrder.push(id);
    }
    return fnIndex.get(id);
  }

  let markedInstance;

  const parseSubBlock = (src) => markedInstance.parse(src, { async: false });
  const parseSubInline = (src) => markedInstance.parseInline(src, { async: false });

  markedInstance = new Marked({
    gfm: true,
    walkTokens(token) {
      if (token.type === 'image') {
        token.rawHref = token.href;
      }
      if ((token.type === 'image' || token.type === 'link') && isRelative(token.href)) {
        token.href = resolvePostHref(token.href, slug);
      }
    },
    extensions: [
      {
        name: 'containerBlock',
        level: 'block',
        start(src) {
          return src.indexOf(':::');
        },
        tokenizer(src) {
          const scanned = scanContainer(src);
          if (!scanned) return undefined;
          return {
            type: 'containerBlock',
            raw: scanned.raw,
            kind: scanned.kind,
            arg: scanned.arg,
            body: scanned.body,
          };
        },
        renderer(token) {
          const { kind, arg, body } = token;

          if (CALLOUT_KINDS.has(kind)) {
            const title = arg || CALLOUT_TITLES[kind] || kind;
            const icon = CALLOUT_ICONS[kind] || CALLOUT_ICONS.note;
            return (
              `<aside class="callout callout--${kind}" role="note">\n` +
              `<p class="callout-title">${icon}<span>${parseSubInline(title)}</span></p>\n` +
              `<div class="callout-body">\n${parseSubBlock(body)}</div>\n` +
              `</aside>\n`
            );
          }

          if (kind === 'details') {
            const summary = arg || 'Details';
            return (
              `<details class="post-details">\n` +
              `<summary class="post-details-summary">${parseSubInline(summary)}</summary>\n` +
              `<div class="post-details-body">\n${parseSubBlock(body)}</div>\n` +
              `</details>\n`
            );
          }

          if (kind === 'tabs') {
            const sections = parseTabSections(body);
            if (!sections.length) return parseSubBlock(body);
            tabGroupSeq++;
            const gid = `tabs-${tabGroupSeq}`;
            const tabButtons = sections
              .map(
                (t, i) =>
                  `<button class="post-tab" type="button" role="tab" id="${gid}-t${i}" aria-controls="${gid}-p${i}" aria-selected="${i === 0 ? 'true' : 'false'}" tabindex="${i === 0 ? '0' : '-1'}" data-tab-label="${esc(t.label)}">${esc(t.label)}</button>`,
              )
              .join('');
            const tabPanels = sections
              .map(
                (t, i) =>
                  `<div class="post-tabpanel" role="tabpanel" id="${gid}-p${i}" aria-labelledby="${gid}-t${i}"${i === 0 ? '' : ' hidden'}>\n${parseSubBlock(t.content)}</div>`,
              )
              .join('\n');
            return (
              `<div class="post-tabs" data-tabs-id="${gid}">\n` +
              `<div class="post-tabs-list" role="tablist">${tabButtons}</div>\n` +
              `${tabPanels}\n</div>\n`
            );
          }

          if (kind === 'card') {
            const rawUrl = arg.trim();
            const resolvedUrl = resolvePostHref(rawUrl, slug);
            const { data, rest } = parseKeyValues(body);
            let title = data.title || '';
            let description = data.description || rest || '';
            let image = data.image ? resolvePostHref(data.image, slug) : '';
            let meta = data.meta || '';
            let internal = false;

            const blogMatch = resolvedUrl.match(/^\/blog\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
            if (blogMatch) {
              internal = true;
              const target = ctx.postMap?.get(blogMatch[1]);
              if (target) {
                if (!title) title = target.title;
                if (!description) description = target.summary;
                if (!image && target.coverSrc) image = target.coverSrc;
                if (!meta) meta = `${target.display} · ${target.reading}`;
              }
            }
            if (!meta) {
              try {
                meta = new URL(resolvedUrl, SITE).hostname.replace(/^www\./, '');
              } catch {
                meta = resolvedUrl;
              }
            }
            if (!title) title = resolvedUrl;
            const extAttrs = internal ? '' : ' target="_blank" rel="noopener noreferrer"';
            const thumb = image ? `<span class="link-card-thumb"><img src="${esc(image)}" alt="" loading="lazy" decoding="async"></span>` : '';
            return (
              `<a class="link-card${internal ? ' link-card--internal' : ''}" href="${esc(resolvedUrl)}"${extAttrs}>` +
              `<span class="link-card-body">` +
              `<span class="link-card-title">${esc(title)}</span>` +
              (description ? `<span class="link-card-desc">${esc(description)}</span>` : '') +
              `<span class="link-card-meta">${esc(meta)}</span>` +
              `</span>${thumb}</a>\n`
            );
          }

          if (kind === 'gallery') {
            const imgs = extractImageMatches(body);
            if (!imgs.length) return '';
            const items = imgs
              .map((im) => {
                const href = resolvePostHref(im.href, slug);
                return mediaHtml({ href, title: im.title, text: im.alt, rawHref: im.href }, ctx, slug).trim();
              })
              .join('\n');
            return `<div class="post-gallery" data-count="${imgs.length}">\n${items}\n</div>\n`;
          }

          if (kind === 'compare') {
            const imgs = extractImageMatches(body);
            if (imgs.length < 2) return parseSubBlock(body);
            const [before, after] = imgs;
            const beforeHref = resolvePostHref(before.href, slug);
            const afterHref = resolvePostHref(after.href, slug);
            const cap = arg || after.title || before.title || '';
            return (
              `<figure class="post-compare" style="--split: 50%">\n` +
              `<div class="post-compare-stage">` +
              `<img class="post-compare-after" src="${esc(afterHref)}" alt="${esc(after.alt || 'After')}" loading="lazy" decoding="async">` +
              `<img class="post-compare-before" src="${esc(beforeHref)}" alt="${esc(before.alt || 'Before')}" loading="lazy" decoding="async">` +
              `<span class="post-compare-label post-compare-label--before">${esc(before.alt || 'Before')}</span>` +
              `<span class="post-compare-label post-compare-label--after">${esc(after.alt || 'After')}</span>` +
              `<span class="post-compare-divider" aria-hidden="true"></span>` +
              `<input class="post-compare-range" type="range" min="0" max="100" value="50" aria-label="Before and after comparison">` +
              `</div>\n` +
              (cap ? `<figcaption>${esc(cap)}</figcaption>\n` : '') +
              `</figure>\n`
            );
          }

          if (kind === 'chart') {
            return renderChartSvg(body);
          }

          if (kind === 'playground') {
            return renderPlayground(arg, body);
          }

          if (kind === 'poll') {
            pollSeq++;
            return renderPoll(arg, body, pollSeq);
          }

          if (kind === 'island') {
            const rel = arg.trim();
            if (!rel || /^([a-z][a-z0-9+.-]*:|\/|#)/i.test(rel) || rel.includes('..')) {
              return `<div class="post-island-error">Custom island module must be a local post path.</div>\n`;
            }
            const modUrl = resolvePostHref(rel, slug);
            let cfg = '{}';
            if (body.trim()) {
              try {
                cfg = JSON.stringify(JSON.parse(body.trim()));
              } catch {
                cfg = '{}';
              }
            }
            return `<div class="post-island" data-island="custom" data-module="${esc(modUrl)}" data-config="${esc(cfg)}"></div>\n`;
          }

          return parseSubBlock(body);
        },
      },
      {
        name: 'blockMath',
        level: 'block',
        start(src) {
          return src.indexOf('$$');
        },
        tokenizer(src) {
          const multi = src.match(/^\$\$[ \t]*\r?\n([\s\S]*?)\r?\n\$\$[ \t]*(?:\r?\n|$)/);
          if (multi) {
            return { type: 'blockMath', raw: multi[0], text: multi[1].trim() };
          }
          const single = src.match(/^\$\$([^\n]+?)\$\$[ \t]*(?:\r?\n|$)/);
          if (single) {
            return { type: 'blockMath', raw: single[0], text: single[1].trim() };
          }
          return undefined;
        },
        renderer(token) {
          hasMath = true;
          const rendered = katex.renderToString(token.text, { displayMode: true, throwOnError: false });
          return `<div class="math-block" role="math">${rendered}</div>\n`;
        },
      },
      {
        name: 'inlineMath',
        level: 'inline',
        start(src) {
          return src.indexOf('$');
        },
        tokenizer(src) {
          const match = src.match(/^\$(?!\$)(?!\s)((?:\\\$|[^$\n])+?)(?<!\s)\$(?!\d)/);
          if (!match) return undefined;
          return { type: 'inlineMath', raw: match[0], text: match[1] };
        },
        renderer(token) {
          hasMath = true;
          const rendered = katex.renderToString(token.text, { displayMode: false, throwOnError: false });
          return `<span class="math-inline">${rendered}</span>`;
        },
      },
      {
        name: 'superscript',
        level: 'inline',
        start(src) {
          return src.indexOf('^');
        },
        tokenizer(src) {
          const m = src.match(/^\^([^\s^][^^\n]*?)\^/);
          if (!m) return undefined;
          return { type: 'superscript', raw: m[0], tokens: this.lexer.inlineTokens(m[1]) };
        },
        renderer(token) {
          return `<sup>${this.parser.parseInline(token.tokens)}</sup>`;
        },
      },
      {
        name: 'subscript',
        level: 'inline',
        start(src) {
          return src.indexOf('~');
        },
        tokenizer(src) {
          const m = src.match(/^~(?!~)([^\s~][^~\n]*?)(?<!~)~(?!~)/);
          if (!m) return undefined;
          return { type: 'subscript', raw: m[0], tokens: this.lexer.inlineTokens(m[1]) };
        },
        renderer(token) {
          return `<sub>${this.parser.parseInline(token.tokens)}</sub>`;
        },
      },
      {
        name: 'footnoteRef',
        level: 'inline',
        start(src) {
          return src.indexOf('[^');
        },
        tokenizer(src) {
          const m = src.match(/^\[\^([^\]]+)\]/);
          if (!m) return undefined;
          const id = m[1].trim();
          if (!defs.has(id)) return undefined;
          return { type: 'footnoteRef', raw: m[0], id };
        },
        renderer(token) {
          const num = registerFootnote(token.id);
          const safeId = slugify(token.id);
          return `<sup class="footnote-ref"><a id="fnref-${safeId}" href="#fn-${safeId}">${num}</a></sup>`;
        },
      },
    ],
    renderer: {
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        const text = decodeBasicEntities(inner.replace(/<[^>]*>/g, '')).trim();
        const root = slugify(inner.replace(/<[^>]*>/g, '').replace(/&[a-z#0-9]+;/gi, ' '));
        let id = root;
        for (let n = 2; used.has(id); n++) id = `${root}-${n}`;
        used.add(id);
        const level = depth === 1 ? 2 : depth;
        if (level === 2 || level === 3) {
          headings.push({ level, id, text });
        }
        return `<h${level} id="${id}">${inner}</h${level}>\n`;
      },
      code({ text, lang }) {
        const raw = (lang || '').trim();
        const spaceIdx = raw.search(/\s/);
        const language = spaceIdx === -1 ? raw : raw.slice(0, spaceIdx);
        const meta = spaceIdx === -1 ? '' : raw.slice(spaceIdx + 1).trim();
        if (language.toLowerCase() === 'mermaid') {
          hasMermaid = true;
          return (
            `<figure class="post-diagram">` +
            `<div class="mermaid-block" data-mermaid="${esc(text)}">` +
            `<pre class="mermaid-fallback"><code>${esc(text)}</code></pre>` +
            `</div></figure>\n`
          );
        }
        return highlightCode(text, language, meta);
      },
      blockquote({ tokens }) {
        // GitHub-style alerts: > [!NOTE] Optional title
        if (tokens.length && tokens[0].type === 'paragraph' && tokens[0].tokens?.length) {
          const firstInline = tokens[0].tokens[0];
          if (firstInline?.type === 'text') {
            const alertMatch = firstInline.raw.match(/^\[!(NOTE|TIP|IMPORTANT|INFO|WARNING|CAUTION|DANGER)\](?:[ \t]+([^\n]+))?(?:\r?\n|$)/i);
            if (alertMatch) {
              const kind = alertMatch[1].toLowerCase();
              const customTitle = alertMatch[2]?.trim();
              const restFirst = firstInline.raw.slice(alertMatch[0].length);
              const clonedTokens = tokens.map((t, i) => (i === 0 ? { ...t, tokens: [...t.tokens] } : t));
              if (restFirst) {
                clonedTokens[0].tokens[0] = {
                  ...firstInline,
                  raw: restFirst,
                  text: restFirst,
                  tokens: markedInstance.Lexer.lexInline(restFirst, markedInstance.defaults),
                };
              } else {
                clonedTokens[0].tokens.shift();
                if (!clonedTokens[0].tokens.length) clonedTokens.shift();
              }
              const icon = CALLOUT_ICONS[kind] || CALLOUT_ICONS.note;
              const label = customTitle || CALLOUT_TITLES[kind] || kind;
              const body = this.parser.parse(clonedTokens);
              return (
                `<aside class="callout callout--${kind}" role="note">\n` +
                `<p class="callout-title">${icon}<span>${esc(label)}</span></p>\n` +
                `<div class="callout-body">\n${body}</div>\n` +
                `</aside>\n`
              );
            }
          }
        }

        // Blockquote attribution: trailing paragraph starting with "— " or "-- "
        let attrHtml = '';
        let bodyTokens = tokens;
        if (tokens.length >= 2) {
          const last = tokens[tokens.length - 1];
          if (last.type === 'paragraph' && last.raw && /^(?:—|--)\s+/.test(last.raw.trim())) {
            const cloned = {
              ...last,
              tokens: last.tokens.map((t, i) => {
                if (i === 0 && t.type === 'text') {
                  const stripped = t.raw.replace(/^(?:—|--)\s+/, '');
                  return {
                    ...t,
                    raw: stripped,
                    text: stripped,
                    tokens: markedInstance.Lexer.lexInline(stripped, markedInstance.defaults),
                  };
                }
                return t;
              }),
            };
            attrHtml = `<footer class="blockquote-attribution"><cite>${this.parser.parseInline(cloned.tokens)}</cite></footer>\n`;
            bodyTokens = tokens.slice(0, -1);
          }
        }

        return `<blockquote>\n${this.parser.parse(bodyTokens)}${attrHtml}</blockquote>\n`;
      },
      table(token) {
        const headCells = token.header
          .map((cell) => {
            const align = cell.align ? ` style="text-align:${cell.align}"` : '';
            return `<th${align}>${this.parser.parseInline(cell.tokens)}</th>`;
          })
          .join('');
        const bodyRows = token.rows
          .map((row) => {
            const cells = row
              .map((cell) => {
                const align = cell.align ? ` style="text-align:${cell.align}"` : '';
                return `<td${align}>${this.parser.parseInline(cell.tokens)}</td>`;
              })
              .join('');
            return `<tr>${cells}</tr>`;
          })
          .join('\n');
        return (
          `<div class="table-wrap" tabindex="0" role="region" aria-label="Scrollable table">\n` +
          `<table>\n<thead>\n<tr>${headCells}</tr>\n</thead>\n` +
          (bodyRows ? `<tbody>\n${bodyRows}\n</tbody>\n` : '') +
          `</table>\n</div>\n`
        );
      },
      listitem(item) {
        let body = '';
        if (item.task) {
          const checkbox = `<input type="checkbox" disabled${item.checked ? ' checked' : ''}>`;
          if (item.loose) {
            body = this.parser.parse(item.tokens, true);
            if (body.startsWith('<p>')) {
              body = `<p>${checkbox} ${body.slice(3)}`;
            } else {
              body = `${checkbox} ${body}`;
            }
          } else {
            const inner = this.parser.parse(item.tokens, false);
            body = `${checkbox} ${inner}`;
          }
          return `<li class="task-list-item">${body}</li>\n`;
        }
        body = this.parser.parse(item.tokens, !!item.loose);
        return `<li>${body}</li>\n`;
      },
      paragraph({ tokens }) {
        const real = tokens.filter((t) => !(t.type === 'text' && !t.raw.trim()));
        if (real.length === 1) {
          const [t] = real;
          if (t.type === 'image') return mediaHtml(t, ctx, slug);
          if (t.type === 'link' && t.text === t.href) {
            const info = embedInfo(t.href);
            if (info) return embedHtml(info, t.href, '', '');
          }
        }
        return `<p>${this.parser.parseInline(tokens)}</p>\n`;
      },
      image({ href, text, rawHref }) {
        const localMeta = ctx.postDir ? inspectLocalImage(ctx.postDir, rawHref || href) : null;
        return buildPictureOrImg(href, text, localMeta, slug, rawHref);
      },
    },
  });

  let html = markedInstance.parse(cleaned, { async: false });

  if (fnOrder.length) {
    const items = fnOrder
      .map((id) => {
        const num = fnIndex.get(id);
        const safeId = slugify(id);
        const rendered = parseSubBlock(defs.get(id) || '').trim();
        const backref = `<a class="footnote-backref" href="#fnref-${safeId}" aria-label="Back to reference ${num}">↩</a>`;
        const content = rendered.endsWith('</p>')
          ? `${rendered.slice(0, -4)} ${backref}</p>`
          : `${rendered}\n${backref}`;
        return `<li id="fn-${safeId}">${content}</li>`;
      })
      .join('\n');
    html +=
      `\n<section class="footnotes" aria-labelledby="footnotes-label">\n` +
      `<h2 id="footnotes-label" class="footnotes-heading">Footnotes</h2>\n` +
      `<ol class="footnotes-list">\n${items}\n</ol>\n` +
      `</section>\n`;
  }

  const plainText = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const wordCount = plainText ? plainText.split(' ').length : 0;

  return { html, headings, wordCount, hasMath, hasMermaid };
}

export function renderMarkdown(markdown, slug, ctx = {}) {
  return renderMarkdownDetailed(markdown, slug, ctx).html;
}
