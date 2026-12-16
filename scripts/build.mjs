import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  DEFAULT_AUTHOR,
  DEFAULT_IMAGE,
  DISCUSS_LINKS,
  GISCUS,
  SITE,
  SITE_DESCRIPTION,
  SITE_NAME,
} from './site-config.mjs';
import { esc, renderMarkdown, renderMarkdownDetailed } from './markdown.mjs';
import { inspectLocalImage } from './image-meta.mjs';
import { generateOgPng, generateSiteIcons, generateSiteOgPng } from './og-image.mjs';

export { renderMarkdown, renderMarkdownDetailed };

const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SKIP_TOP = new Set([
  'dist', 'node_modules', 'posts', 'scripts', '.git', '.github', '.claude', '.wrangler',
  'package.json', 'package-lock.json', 'wrangler.jsonc', '.gitignore',
]);

// ---------- front matter ----------

function unquote(v) {
  const m = v.match(/^(["'])(.*)\1$/s);
  return m ? m[2] : v;
}

function parseValue(raw) {
  const v = raw.trim();
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v.startsWith('[') && v.endsWith(']')) {
    const inner = v.slice(1, -1).trim();
    return inner ? inner.split(',').map((s) => unquote(s.trim())) : [];
  }
  return unquote(v);
}

function checkDate(value, file, field) {
  const ok = DATE_RE.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
  if (!ok) throw new Error(`${file}: field "${field}" must be a real date as YYYY-MM-DD, got "${value}"`);
}

function formatDate(iso) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function parseFrontMatter(text, file = 'post') {
  const m = text.replace(/^\uFEFF/, '').match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/);
  if (!m) throw new Error(`${file}: front matter missing (start the file with a --- block)`);
  const raw = {};
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const i = line.indexOf(':');
    if (i < 1) throw new Error(`${file}: cannot read front matter line "${line}"`);
    raw[line.slice(0, i).trim()] = parseValue(line.slice(i + 1));
  }
  const str = (field, required, aliases = []) => {
    let v = raw[field];
    if (v === undefined) {
      for (const a of aliases) {
        if (raw[a] !== undefined) {
          v = raw[a];
          break;
        }
      }
    }
    if (v === undefined || v === '') {
      if (required) throw new Error(`${file}: field "${field}" is required`);
      return '';
    }
    if (typeof v !== 'string') throw new Error(`${file}: field "${field}" must be a string`);
    return v;
  };
  const bool = (field, def) => {
    const v = raw[field];
    if (v === undefined) return def;
    if (typeof v !== 'boolean') throw new Error(`${file}: field "${field}" must be true or false`);
    return v;
  };

  const title = str('title', true);
  const date = str('date', true);
  checkDate(date, file, 'date');
  const updated = str('updated');
  if (updated) checkDate(updated, file, 'updated');

  let tags = raw.tags ?? [];
  if (typeof tags === 'string') tags = tags.split(',');
  if (!Array.isArray(tags)) throw new Error(`${file}: field "tags" must be a list`);
  tags = tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean);

  const draft = bool('draft', false);
  const toc = bool('toc', true);
  const comments = bool('comments', true);

  const rawSeriesOrder = raw.seriesOrder ?? raw.series_order;
  let seriesOrder = null;
  if (rawSeriesOrder !== undefined && rawSeriesOrder !== '') {
    const num = Number(rawSeriesOrder);
    if (!Number.isFinite(num)) throw new Error(`${file}: field "seriesOrder" must be a number`);
    seriesOrder = num;
  }

  return {
    title,
    subtitle: str('subtitle'),
    date,
    updated,
    summary: str('summary'),
    cover: str('cover'),
    coverAlt: str('coverAlt', false, ['cover_alt']),
    coverCaption: str('coverCaption', false, ['cover_caption']),
    category: str('category'),
    series: str('series'),
    seriesOrder,
    author: str('author'),
    authorBio: str('authorBio', false, ['author_bio']),
    authorUrl: str('authorUrl', false, ['author_url']),
    authorAvatar: str('authorAvatar', false, ['author_avatar']),
    tags,
    draft,
    toc,
    comments,
    body: m[2],
  };
}

// ---------- reading & relationships ----------

function resolveAssetHref(raw, slug) {
  if (!raw) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith('/')) return raw;
  return new URL(raw, `${SITE}/blog/${slug}/`).pathname;
}

function readPosts(root, drafts) {
  const postsDir = path.join(root, 'posts');
  if (!fs.existsSync(postsDir)) return [];

  const entries = [];
  const postMap = new Map();

  for (const ent of fs.readdirSync(postsDir, { withFileTypes: true })) {
    if (!ent.isDirectory() || ent.name.startsWith('_') || ent.name.startsWith('.')) continue;
    const slug = ent.name;
    if (!SLUG_RE.test(slug)) throw new Error(`posts/${slug}: folder name must be a lowercase slug such as "my-first-post"`);
    const dir = path.join(postsDir, slug);
    const file = path.join(dir, 'index.md');
    if (!fs.existsSync(file)) continue;
    const fm = parseFrontMatter(fs.readFileSync(file, 'utf8'), `posts/${slug}/index.md`);
    if (fm.draft && !drafts) continue;

    const rawWords = fm.body.split(/\s+/).filter(Boolean).length;
    const u = fm.cover ? new URL(fm.cover, `${SITE}/blog/${slug}/`) : null;
    const coverSrc = u ? (/^[a-z][a-z0-9+.-]*:/i.test(fm.cover) ? fm.cover : u.pathname + u.search) : '';
    const coverAbs = u ? u.href : '';
    const display = formatDate(fm.date);
    const estReading = `${Math.max(1, Math.ceil(rawWords / 200))} min read`;

    entries.push({ fm, slug, dir, rawWords, coverSrc, coverAbs, display });
    postMap.set(slug, {
      slug,
      title: fm.title,
      summary: fm.summary,
      date: fm.date,
      display,
      reading: estReading,
      coverSrc,
      category: fm.category,
      series: fm.series,
    });
  }

  const posts = entries.map(({ fm, slug, dir, rawWords, coverSrc, coverAbs, display }) => {
    const rendered = renderMarkdownDetailed(fm.body, slug, { postDir: dir, postMap });
    const wordCount = Math.max(rendered.wordCount, rawWords > 0 ? rendered.wordCount || rawWords : 0);
    const readingMinutes = Math.max(1, Math.ceil(wordCount / 200));
    const reading = `${readingMinutes} min read`;
    const updatedDisplay = fm.updated ? formatDate(fm.updated) : '';
    const coverMeta = fm.cover ? inspectLocalImage(dir, fm.cover) : null;
    const ogSrc = coverAbs || `${SITE}/blog/${slug}/og.png`;
    const authorName = fm.author || DEFAULT_AUTHOR.name;
    const authorBio = fm.authorBio || DEFAULT_AUTHOR.bio;
    const authorUrl = fm.authorUrl || DEFAULT_AUTHOR.url;
    const authorAvatar = fm.authorAvatar ? resolveAssetHref(fm.authorAvatar, slug) : DEFAULT_AUTHOR.avatar;

    const { body, ...meta } = fm;
    return {
      ...meta,
      slug,
      dir,
      url: `${SITE}/blog/${slug}/`,
      html: rendered.html,
      headings: rendered.headings,
      hasMath: rendered.hasMath,
      hasMermaid: rendered.hasMermaid,
      wordCount,
      readingMinutes,
      reading,
      display,
      updatedDisplay,
      coverSrc,
      coverAbs,
      coverMeta,
      ogSrc,
      authorName,
      authorBio,
      authorUrl,
      authorAvatar,
    };
  });

  return posts.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

function getRelatedPosts(post, allPosts) {
  const candidates = [];
  const pTags = new Set(post.tags);
  for (const other of allPosts) {
    if (other.slug === post.slug) continue;
    let score = 0;
    if (post.series && other.series && post.series.toLowerCase() === other.series.toLowerCase()) score += 4;
    if (post.category && other.category && post.category.toLowerCase() === other.category.toLowerCase()) score += 3;
    for (const t of other.tags) {
      if (pTags.has(t)) score += 2;
    }
    if (score > 0) candidates.push({ post: other, score });
  }
  candidates.sort((a, b) => b.score - a.score || b.post.date.localeCompare(a.post.date));
  return candidates.slice(0, 3).map((c) => c.post);
}

function buildSeriesMap(posts) {
  const map = new Map();
  for (const p of posts) {
    if (!p.series) continue;
    const key = p.series.toLowerCase();
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(p);
  }
  for (const list of map.values()) {
    list.sort((a, b) => {
      if (a.seriesOrder !== null && b.seriesOrder !== null) return a.seriesOrder - b.seriesOrder;
      if (a.seriesOrder !== null) return -1;
      if (b.seriesOrder !== null) return 1;
      return a.date.localeCompare(b.date) || a.title.localeCompare(b.title);
    });
  }
  return map;
}

// ---------- HTML & head ----------

function imageMimeType(href) {
  const clean = String(href || '').split(/[?#]/)[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.gif')) return 'image/gif';
  return '';
}

function headHtml({
  title,
  description,
  url,
  type,
  image,
  imageAlt = '',
  imageWidth = null,
  imageHeight = null,
  imageType = '',
  extra = '',
}) {
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<link rel="alternate" type="application/rss+xml" title="${SITE_NAME} RSS" href="/blog/feed.xml">`,
    `<link rel="alternate" type="application/atom+xml" title="${SITE_NAME} Atom" href="/blog/atom.xml">`,
    `<link rel="alternate" type="application/feed+json" title="${SITE_NAME} JSON Feed" href="/blog/feed.json">`,
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:image" content="${esc(image)}">`,
    imageType ? `<meta property="og:image:type" content="${esc(imageType)}">` : '',
    imageWidth ? `<meta property="og:image:width" content="${imageWidth}">` : '',
    imageHeight ? `<meta property="og:image:height" content="${imageHeight}">` : '',
    imageAlt ? `<meta property="og:image:alt" content="${esc(imageAlt)}">` : '',
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:url" content="${esc(url)}">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`,
    `<meta name="twitter:image" content="${esc(image)}">`,
    imageAlt ? `<meta name="twitter:image:alt" content="${esc(imageAlt)}">` : '',
    extra,
  ]
    .filter(Boolean)
    .join('\n    ');
}

function indexHead(posts) {
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: `Blog — ${SITE_NAME}`,
    description: SITE_DESCRIPTION,
    url: `${SITE}/blog/`,
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE,
      logo: { '@type': 'ImageObject', url: `${SITE}/icon-512.png` },
    },
    blogPost: posts.slice(0, 10).map((p) => ({
      '@type': 'BlogPosting',
      headline: p.title,
      url: p.url,
      datePublished: p.date,
    })),
  }).replace(/</g, '\\u003c');
  return headHtml({
    title: `Blog — ${SITE_NAME}`,
    description: SITE_DESCRIPTION,
    url: `${SITE}/blog/`,
    type: 'website',
    image: `${SITE}/blog/og.png`,
    imageAlt: `${SITE_NAME} Blog`,
    imageWidth: 1200,
    imageHeight: 630,
    imageType: 'image/png',
    extra: `<script type="application/ld+json">${ld}</script>`,
  });
}

function postHead(p) {
  const image = p.ogSrc || DEFAULT_IMAGE;
  const imageAlt = p.coverAlt || p.title;
  const isGeneratedOg = !p.coverAbs;
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: p.title,
    ...(p.subtitle ? { alternativeHeadline: p.subtitle } : {}),
    ...(p.summary ? { description: p.summary } : {}),
    datePublished: p.date,
    dateModified: p.updated || p.date,
    image,
    url: p.url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': p.url },
    wordCount: p.wordCount,
    timeRequired: `PT${p.readingMinutes}M`,
    ...(p.category ? { articleSection: p.category } : {}),
    ...(p.tags.length ? { keywords: p.tags.join(', ') } : {}),
    author: {
      '@type': 'Person',
      name: p.authorName,
      url: p.authorUrl.startsWith('http') ? p.authorUrl : `${SITE}${p.authorUrl}`,
    },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE,
      logo: { '@type': 'ImageObject', url: `${SITE}/icon-512.png` },
    },
  }).replace(/</g, '\\u003c');

  const articleMeta = [
    `<meta property="article:published_time" content="${p.date}">`,
    p.updated ? `<meta property="article:modified_time" content="${p.updated}">` : '',
    `<meta property="article:author" content="${esc(p.authorName)}">`,
    p.category ? `<meta property="article:section" content="${esc(p.category)}">` : '',
    ...p.tags.map((t) => `<meta property="article:tag" content="${esc(t)}">`),
    `<script type="application/ld+json">${ld}</script>`,
  ]
    .filter(Boolean)
    .join('\n    ');

  return headHtml({
    title: `${p.title} — ${SITE_NAME}`,
    description: p.summary || p.subtitle || SITE_DESCRIPTION,
    url: p.url,
    type: 'article',
    image,
    imageAlt,
    imageWidth: isGeneratedOg ? 1200 : (p.coverMeta?.width || null),
    imageHeight: isGeneratedOg ? 630 : (p.coverMeta?.height || null),
    imageType: isGeneratedOg ? 'image/png' : imageMimeType(image),
    extra: articleMeta,
  });
}

function listHtml(posts) {
  if (!posts.length) return '<p class="post-list-empty">No posts yet. New writing will show here.</p>';
  const items = posts.map((p) => {
    const search = [p.title, p.subtitle, p.summary, p.category, p.series, ...p.tags].filter(Boolean).join(' ').toLowerCase();
    return (
      `<li class="post-item" data-slug="${esc(p.slug)}" data-tags="${esc(p.tags.join(' '))}" data-category="${esc(p.category.toLowerCase())}" data-series="${esc(p.series.toLowerCase())}" data-search="${esc(search)}">` +
      `<a class="post-link" href="/blog/${p.slug}/">` +
      (p.coverSrc ? `<span class="post-cover"><img src="${esc(p.coverSrc)}" alt="" loading="lazy" decoding="async"></span>` : '') +
      `<span class="post-card-top">` +
      `<time class="post-date" datetime="${p.date}">${p.display}</time>` +
      (p.category ? `<span class="post-card-category">${esc(p.category)}</span>` : '') +
      `</span>` +
      `<span class="post-title">${esc(p.title)}</span>` +
      (p.summary ? `<span class="post-summary">${esc(p.summary)}</span>` : '') +
      `<span class="post-reading">${p.reading}</span>` +
      (p.tags.length ? `<span class="post-tags">${p.tags.map((t) => `<span class="post-tag">${esc(t)}</span>`).join('')}</span>` : '') +
      `</a></li>`
    );
  });
  return `<ol class="post-list">\n${items.join('\n')}\n</ol>`;
}

function heroHtml(p) {
  if (!p.coverSrc) return '';
  const attrs = [
    `src="${esc(p.coverSrc)}"`,
    `alt="${esc(p.coverAlt)}"`,
    p.coverMeta?.width ? `width="${p.coverMeta.width}"` : '',
    p.coverMeta?.height ? `height="${p.coverMeta.height}"` : '',
    `fetchpriority="high"`,
    `decoding="async"`,
  ]
    .filter(Boolean)
    .join(' ');
  const imgTag = `<img ${attrs}>`;
  let media = imgTag;
  if (p.coverMeta && (p.coverMeta.avif || p.coverMeta.webp)) {
    const sources = [];
    if (p.coverMeta.avif) sources.push(`<source srcset="${esc(resolveAssetHref(p.coverMeta.avif, p.slug))}" type="image/avif">`);
    if (p.coverMeta.webp) sources.push(`<source srcset="${esc(resolveAssetHref(p.coverMeta.webp, p.slug))}" type="image/webp">`);
    media = `<picture>${sources.join('')}${imgTag}</picture>`;
  }
  const cap = p.coverCaption ? `<figcaption>${esc(p.coverCaption)}</figcaption>` : '';
  return `<figure class="post-hero">${media}${cap}</figure>\n`;
}

function tocHtml(headings) {
  const items = headings
    .map(
      (h) =>
        `<li class="post-toc-item post-toc-item--h${h.level}">` +
        `<a class="post-toc-link" href="#${esc(h.id)}">${esc(h.text)}</a>` +
        `</li>`,
    )
    .join('\n');
  return (
    `<aside class="post-toc-wrap" aria-label="Table of contents">\n` +
    `<details class="post-toc">\n` +
    `<summary class="post-toc-toggle">On this page</summary>\n` +
    `<nav class="post-toc-nav" aria-label="On this page">\n` +
    `<ol class="post-toc-list">\n${items}\n</ol>\n` +
    `</nav>\n</details>\n</aside>\n`
  );
}

function seriesNavHtml(p, seriesPosts) {
  if (!seriesPosts || seriesPosts.length < 2) return '';
  const idx = seriesPosts.findIndex((s) => s.slug === p.slug);
  const items = seriesPosts
    .map((s, i) => {
      const current = s.slug === p.slug;
      return current
        ? `<li class="post-series-item is-current" aria-current="page"><span class="post-series-num">${i + 1}.</span> <span>${esc(s.title)}</span></li>`
        : `<li class="post-series-item"><a class="post-series-link" href="/blog/${s.slug}/"><span class="post-series-num">${i + 1}.</span> <span>${esc(s.title)}</span></a></li>`;
    })
    .join('\n');
  return (
    `<nav class="post-series" aria-label="Series: ${esc(p.series)}">\n` +
    `<p class="post-series-heading">Series · ${esc(p.series)} (${idx + 1} of ${seriesPosts.length})</p>\n` +
    `<ol class="post-series-list">\n${items}\n</ol>\n` +
    `</nav>\n`
  );
}

function shareHtml(p) {
  const encUrl = encodeURIComponent(p.url);
  const encTitle = encodeURIComponent(p.title);
  return (
    `<section class="post-share" aria-label="Share this post">\n` +
    `<span class="post-share-label">Share</span>\n` +
    `<div class="post-share-actions">\n` +
    `<button class="post-share-btn post-share-copy" type="button">Copy link</button>\n` +
    `<button class="post-share-btn post-share-native" type="button" hidden>Share…</button>\n` +
    `<a class="post-share-btn" href="https://twitter.com/intent/tweet?url=${encUrl}&amp;text=${encTitle}" target="_blank" rel="noopener noreferrer">X</a>\n` +
    `<a class="post-share-btn" href="https://bsky.app/intent/compose?text=${encTitle}%20${encUrl}" target="_blank" rel="noopener noreferrer">Bluesky</a>\n` +
    `<a class="post-share-btn" href="https://www.linkedin.com/sharing/share-offsite/?url=${encUrl}" target="_blank" rel="noopener noreferrer">LinkedIn</a>\n` +
    `<a class="post-share-btn" href="mailto:?subject=${encTitle}&amp;body=${encUrl}">Email</a>\n` +
    `</div>\n</section>\n`
  );
}

function commentsHtml(p) {
  if (!p.comments) return '';
  if (GISCUS.repo && GISCUS.repoId && GISCUS.categoryId) {
    return (
      `<section class="post-comments" aria-label="Comments and reactions" ` +
      `data-giscus-repo="${esc(GISCUS.repo)}" ` +
      `data-giscus-repo-id="${esc(GISCUS.repoId)}" ` +
      `data-giscus-category="${esc(GISCUS.category)}" ` +
      `data-giscus-category-id="${esc(GISCUS.categoryId)}" ` +
      `data-giscus-mapping="${esc(GISCUS.mapping)}" ` +
      `data-giscus-reactions="${esc(GISCUS.reactionsEnabled)}">\n` +
      `<h2 class="post-footer-heading">Discussion</h2>\n` +
      `<div class="post-comments-mount"></div>\n` +
      `</section>\n`
    );
  }
  const links = DISCUSS_LINKS.map(
    (l) => `<a class="post-share-btn" href="${esc(l.href)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>`,
  ).join('\n');
  return (
    `<section class="post-comments post-comments--fallback" aria-label="Discussion">\n` +
    `<h2 class="post-footer-heading">Discussion</h2>\n` +
    `<p class="post-comments-note">Have thoughts, corrections, or questions about this post? Reach out directly:</p>\n` +
    `<div class="post-share-actions">${links}</div>\n` +
    `</section>\n`
  );
}

function relatedHtml(related) {
  if (!related.length) return '';
  const items = related
    .map(
      (r) =>
        `<li class="post-related-item">` +
        `<a class="post-related-link" href="/blog/${r.slug}/">` +
        `<span class="post-related-meta"><time datetime="${r.date}">${r.display}</time> · ${r.reading}</span>` +
        `<span class="post-related-title">${esc(r.title)}</span>` +
        (r.summary ? `<span class="post-related-summary">${esc(r.summary)}</span>` : '') +
        `</a></li>`,
    )
    .join('\n');
  return (
    `<section class="post-related" aria-label="Related posts">\n` +
    `<h2 class="post-footer-heading">Related reading</h2>\n` +
    `<ul class="post-related-list">\n${items}\n</ul>\n` +
    `</section>\n`
  );
}

function articleHtml(p, newer, older, seriesPosts, related) {
  const hasToc = p.toc && p.headings.length >= 2;
  const pager = (post, cls, rel, label) =>
    post
      ? `<a class="post-pager-link post-pager-link--${cls}" rel="${rel}" href="/blog/${post.slug}/"><span class="post-pager-label">${label}</span><span class="post-pager-title">${esc(post.title)}</span></a>`
      : '';

  const taxonomy =
    p.category || p.series
      ? `<div class="post-taxonomy">` +
        (p.category
          ? `<a class="post-category" href="/blog/?category=${encodeURIComponent(p.category.toLowerCase())}">${esc(p.category)}</a>`
          : '') +
        (p.series
          ? `<a class="post-series-badge" href="/blog/?series=${encodeURIComponent(p.series.toLowerCase())}">Series: ${esc(p.series)}</a>`
          : '') +
        `</div>\n`
      : '';

  const byline =
    `<div class="post-byline">\n` +
    `<a class="post-author" href="${esc(p.authorUrl)}">` +
    `<img class="post-author-avatar" src="${esc(p.authorAvatar)}" alt="" width="32" height="32">` +
    `<span class="post-author-name">${esc(p.authorName)}</span>` +
    `</a>\n` +
    `<div class="post-dates">` +
    `<time class="post-date" datetime="${p.date}">${p.display}</time>` +
    (p.updated ? `<time class="post-updated" datetime="${p.updated}">Updated ${p.updatedDisplay}</time>` : '') +
    `</div>\n` +
    `</div>\n`;

  const authorCard =
    `<section class="post-author-card" aria-label="About the author">\n` +
    `<img class="post-author-card-avatar" src="${esc(p.authorAvatar)}" alt="" width="48" height="48">\n` +
    `<div class="post-author-card-body">\n` +
    `<p class="post-author-card-name"><a href="${esc(p.authorUrl)}">${esc(p.authorName)}</a></p>\n` +
    `<p class="post-author-card-bio">${esc(p.authorBio)}</p>\n` +
    `</div>\n</section>\n`;

  const cta =
    `<section class="post-cta" aria-label="Subscribe">\n` +
    `<div class="post-cta-copy">` +
    `<p class="post-cta-title">Follow along</p>` +
    `<p class="post-cta-desc">Subscribe to new posts with your favorite feed reader.</p>` +
    `</div>\n` +
    `<div class="post-cta-links">` +
    `<a class="post-share-btn" href="/blog/feed.xml">RSS</a>` +
    `<a class="post-share-btn" href="/blog/atom.xml">Atom</a>` +
    `<a class="post-share-btn" href="/blog/feed.json">JSON Feed</a>` +
    `</div>\n</section>\n`;

  return (
    `<article class="post" data-slug="${esc(p.slug)}"${hasToc ? ' data-has-toc="true"' : ''}>\n` +
    `<header class="post-header">\n` +
    taxonomy +
    `<h1 class="post-title" id="post-title">${esc(p.title)}</h1>\n` +
    (p.subtitle ? `<p class="post-subtitle">${esc(p.subtitle)}</p>\n` : '') +
    (p.summary ? `<p class="post-summary">${esc(p.summary)}</p>\n` : '') +
    byline +
    `<p class="post-meta">` +
    `<span class="post-reading">${p.reading}</span>` +
    `<span class="post-words">${p.wordCount.toLocaleString('en-US')} words</span>` +
    (p.tags.length
      ? `<span class="post-tags">${p.tags.map((t) => `<a class="post-tag" href="/blog/?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</span>`
      : '') +
    `</p>\n</header>\n` +
    heroHtml(p) +
    seriesNavHtml(p, seriesPosts) +
    `<div class="post-layout">\n` +
    (hasToc ? tocHtml(p.headings) : '') +
    `<div class="post-body">\n${p.html}</div>\n` +
    `</div>\n` +
    `<footer class="post-footer">\n` +
    shareHtml(p) +
    authorCard +
    cta +
    commentsHtml(p) +
    relatedHtml(related) +
    `<nav class="post-pager" aria-label="More posts">${pager(newer, 'newer', 'prev', 'Newer')}${pager(older, 'older', 'next', 'Older')}</nav>\n` +
    `</footer>\n` +
    `</article>`
  );
}

// ---------- feeds & sitemap ----------

const absHtml = (h) => h.replace(/\b(src|href)="\/(?!\/)/g, `$1="${SITE}/`);

function feedXml(posts) {
  const items = posts.map((p) => {
    const cdata = absHtml(p.html).replaceAll(']]>', ']]]]><![CDATA[>');
    const cats = [p.category, ...p.tags].filter(Boolean).map((c) => `      <category>${esc(c)}</category>`).join('\n');
    return (
      `    <item>\n      <title>${esc(p.title)}</title>\n      <link>${p.url}</link>\n` +
      `      <guid isPermaLink="true">${p.url}</guid>\n` +
      `      <pubDate>${new Date(`${p.date}T00:00:00Z`).toUTCString()}</pubDate>\n` +
      `      <dc:creator>${esc(p.authorName)}</dc:creator>\n` +
      (cats ? `${cats}\n` : '') +
      `      <description>${esc(p.summary || p.subtitle)}</description>\n` +
      `      <content:encoded><![CDATA[${cdata}]]></content:encoded>\n    </item>`
    );
  });
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">\n  <channel>\n` +
    `    <title>${SITE_NAME}</title>\n    <link>${SITE}/blog/</link>\n    <description>${SITE_DESCRIPTION}</description>\n` +
    `    <atom:link href="${SITE}/blog/feed.xml" rel="self" type="application/rss+xml"/>\n` +
    (items.length ? `${items.join('\n')}\n` : '') +
    `  </channel>\n</rss>\n`
  );
}

function atomXml(posts) {
  const updated = posts.length
    ? `${posts[0].updated || posts[0].date}T00:00:00Z`
    : '2026-01-01T00:00:00Z';
  const entries = posts.map((p) => {
    const html = absHtml(p.html).replaceAll(']]>', ']]]]><![CDATA[>');
    const cats = [p.category, ...p.tags].filter(Boolean).map((c) => `    <category term="${esc(c)}"/>`).join('\n');
    return (
      `  <entry>\n` +
      `    <title>${esc(p.title)}</title>\n` +
      `    <link href="${p.url}" rel="alternate" type="text/html"/>\n` +
      `    <id>${p.url}</id>\n` +
      `    <published>${p.date}T00:00:00Z</published>\n` +
      `    <updated>${p.updated || p.date}T00:00:00Z</updated>\n` +
      `    <author><name>${esc(p.authorName)}</name></author>\n` +
      (cats ? `${cats}\n` : '') +
      (p.summary ? `    <summary>${esc(p.summary)}</summary>\n` : '') +
      `    <content type="html"><![CDATA[${html}]]></content>\n` +
      `  </entry>`
    );
  });
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<feed xmlns="http://www.w3.org/2005/Atom">\n` +
    `  <title>${SITE_NAME}</title>\n` +
    `  <subtitle>${SITE_DESCRIPTION}</subtitle>\n` +
    `  <link href="${SITE}/blog/atom.xml" rel="self" type="application/atom+xml"/>\n` +
    `  <link href="${SITE}/blog/" rel="alternate" type="text/html"/>\n` +
    `  <id>${SITE}/blog/</id>\n` +
    `  <updated>${updated}</updated>\n` +
    (entries.length ? `${entries.join('\n')}\n` : '') +
    `</feed>\n`
  );
}

function feedJson(posts) {
  return JSON.stringify(
    {
      version: 'https://jsonfeed.org/version/1.1',
      title: SITE_NAME,
      home_page_url: `${SITE}/blog/`,
      feed_url: `${SITE}/blog/feed.json`,
      description: SITE_DESCRIPTION,
      authors: [
        {
          name: DEFAULT_AUTHOR.name,
          url: `${SITE}${DEFAULT_AUTHOR.url}`,
        },
      ],
      items: posts.map((p) => ({
        id: p.url,
        url: p.url,
        title: p.title,
        ...(p.summary ? { summary: p.summary } : {}),
        content_html: absHtml(p.html),
        date_published: `${p.date}T00:00:00Z`,
        date_modified: `${p.updated || p.date}T00:00:00Z`,
        image: p.ogSrc,
        authors: [{ name: p.authorName }],
        tags: [p.category, ...p.tags].filter(Boolean),
      })),
    },
    null,
    2,
  );
}

function sitemapXml(posts) {
  const url = (loc, lastmod) => `  <url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`;
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    [url(`${SITE}/`), url(`${SITE}/about/`), url(`${SITE}/blog/`), ...posts.map((p) => url(p.url, p.updated || p.date))].join('\n') +
    `\n</urlset>\n`
  );
}

// ---------- filesystem helpers ----------

// fs.cpSync refuses a target inside the source, and dist/ sits inside the root.
function copyTree(from, to, keep, rel = '') {
  for (const ent of fs.readdirSync(path.join(from, rel), { withFileTypes: true })) {
    const r = path.join(rel, ent.name);
    if (!keep(r)) continue;
    if (ent.isDirectory()) copyTree(from, to, keep, r);
    else {
      fs.mkdirSync(path.dirname(path.join(to, r)), { recursive: true });
      fs.copyFileSync(path.join(from, r), path.join(to, r));
    }
  }
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function copyVendorAssets(outDir) {
  const katexSrc = path.join(PKG_ROOT, 'node_modules', 'katex', 'dist');
  const katexDst = path.join(outDir, 'assets', 'katex');
  if (fs.existsSync(katexSrc)) {
    write(path.join(katexDst, 'katex.min.css'), fs.readFileSync(path.join(katexSrc, 'katex.min.css')));
    const fontsSrc = path.join(katexSrc, 'fonts');
    if (fs.existsSync(fontsSrc)) {
      copyTree(fontsSrc, path.join(katexDst, 'fonts'), () => true);
    }
  }
  const mermaidSrc = path.join(PKG_ROOT, 'node_modules', 'mermaid', 'dist', 'mermaid.min.js');
  if (fs.existsSync(mermaidSrc)) {
    write(path.join(outDir, 'assets', 'mermaid.min.js'), fs.readFileSync(mermaidSrc));
  }
}

export function build({ root, outDir, drafts = false }) {
  root = path.resolve(root);
  outDir = path.resolve(outDir);
  if (outDir === root) throw new Error('outDir must not be the project root');
  const posts = readPosts(root, drafts);
  const seriesMap = buildSeriesMap(posts);
  const template = fs.readFileSync(path.join(root, 'blog', 'index.html'), 'utf8');

  fs.rmSync(outDir, { recursive: true, force: true });
  copyTree(root, outDir, (rel) => {
    const top = rel.split(path.sep)[0];
    if (SKIP_TOP.has(top)) return false;
    if (rel === top && top.endsWith('.md')) return false;
    return rel !== path.join('blog', 'index.html');
  });
  for (const p of posts) copyTree(p.dir, path.join(outDir, 'blog', p.slug), (rel) => rel !== 'index.md');
  copyVendorAssets(outDir);

  const rootFaviconPath = path.join(root, 'favicon.svg');
  const fallbackFaviconPath = path.join(PKG_ROOT, 'favicon.svg');
  const faviconSvg = fs.readFileSync(
    fs.existsSync(rootFaviconPath) ? rootFaviconPath : fallbackFaviconPath,
    'utf8',
  );
  const icons = generateSiteIcons(faviconSvg);
  write(path.join(outDir, 'favicon-16x16.png'), icons.favicon16);
  write(path.join(outDir, 'favicon-32x32.png'), icons.favicon32);
  write(path.join(outDir, 'apple-touch-icon.png'), icons.appleTouchIcon);
  write(path.join(outDir, 'icon-192.png'), icons.icon192);
  write(path.join(outDir, 'icon-512.png'), icons.icon512);
  write(path.join(outDir, 'favicon.ico'), icons.faviconIco);

  const homeOg = generateSiteOgPng({
    title: SITE_NAME,
    subtitle: 'The old has gone, the new is here!',
    urlLabel: 'obviate.my.id',
  });
  write(path.join(outDir, 'og.png'), homeOg);
  write(path.join(outDir, 'Obviate.png'), homeOg);
  write(
    path.join(outDir, 'about', 'og.png'),
    generateSiteOgPng({
      eyebrow: 'About',
      title: `About — ${SITE_NAME}`,
      subtitle: 'Learn about OBVIATE, a space for new creations and honest reflection.',
      urlLabel: 'obviate.my.id/about',
    }),
  );

  const list = listHtml(posts);
  // One pass, so text inside a post cannot trigger another placeholder.
  const page = (vars) => template.replace(/\{\{(head|list|drawer-open|article)\}\}/g, (_, k) => vars[k]);
  write(
    path.join(outDir, 'blog', 'index.html'),
    page({
      head: indexHead(posts),
      list,
      'drawer-open': '',
      article: '',
    }),
  );
  write(
    path.join(outDir, 'blog', 'og.png'),
    generateOgPng({
      title: `${SITE_NAME} Blog`,
      summary: SITE_DESCRIPTION,
      category: 'Writing',
      dateDisplay: posts[0]?.display || '',
      reading: `${posts.length} ${posts.length === 1 ? 'post' : 'posts'}`,
    }),
  );

  posts.forEach((p, i) => {
    const seriesPosts = p.series ? seriesMap.get(p.series.toLowerCase()) || [] : [];
    const related = getRelatedPosts(p, posts);
    write(
      path.join(outDir, 'blog', p.slug, 'index.html'),
      page({
        head: postHead(p),
        list,
        'drawer-open': ' open',
        article: articleHtml(p, posts[i - 1], posts[i + 1], seriesPosts, related),
      }),
    );
    if (!p.cover) {
      write(
        path.join(outDir, 'blog', p.slug, 'og.png'),
        generateOgPng({
          title: p.title,
          summary: p.summary || p.subtitle,
          category: p.category,
          tags: p.tags,
          dateDisplay: p.display,
          reading: p.reading,
          author: p.authorName,
        }),
      );
    }
  });
  write(path.join(outDir, 'blog', 'feed.xml'), feedXml(posts));
  write(path.join(outDir, 'blog', 'atom.xml'), atomXml(posts));
  write(path.join(outDir, 'blog', 'feed.json'), feedJson(posts));
  write(path.join(outDir, 'sitemap.xml'), sitemapXml(posts));
  return posts;
}

// ---------- CLI ----------

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const outDir = path.join(root, 'dist');
  const dev = process.argv.includes('--dev');
  const drafts = dev || process.argv.includes('--drafts');
  const run = () => {
    const posts = build({ root, outDir, drafts });
    console.log(`Built ${posts.length} post(s) into dist/`);
  };

  if (!dev) {
    try { run(); } catch (e) { console.error(e.message); process.exit(1); }
    return;
  }

  try { run(); } catch (e) { console.error(e.message); }
  const child = spawn(path.join(root, 'node_modules', '.bin', 'wrangler'), ['dev'], { cwd: root, stdio: 'inherit' });
  const stop = () => child.kill();
  process.on('exit', stop);
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { stop(); process.exit(0); });

  const ignored = new Set(['dist', 'node_modules', '.git', '.wrangler']);
  let timer;
  fs.watch(root, { recursive: true }, (_, name) => {
    if (!name || ignored.has(name.split(path.sep)[0])) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      try { run(); } catch (e) { console.error(e.message); }
    }, 150);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
