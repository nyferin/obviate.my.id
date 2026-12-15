# Write a post

Each post is one folder in `posts/`. The build turns each folder into a page.

## Folder layout

```
posts/
  my-first-post/
    index.md
    cover.jpg
    photo.jpg
    clip.mp4
```

- Name the folder with lowercase letters, numbers, and hyphens. The folder name is the URL.
- Put the text in `index.md`.
- Put the images, audio, and videos for the post in the same folder.
- A folder name that starts with `_` or `.` is ignored.

## Front matter

Start `index.md` with a block between two `---` lines.

```yaml
---
title: My first post
subtitle: Optional lead subtitle below the title.
date: 2026-12-20
updated: 2026-12-22
summary: One short sentence about the post.
category: Engineering
series: Platform Tour
series_order: 1
tags: [notes, engineering]
cover: cover.jpg
cover_alt: Describe the hero image for screen readers.
cover_caption: Optional caption rendered below the hero image.
author: Anthony Febrian Aria Sena
toc: true
comments: true
draft: false
---
```

| Field | Rule |
|---|---|
| `title` | Necessary. |
| `date` | Necessary. Use `YYYY-MM-DD`. |
| `subtitle` | Optional. Secondary headline shown under the title. |
| `updated` | Optional. Use `YYYY-MM-DD`. |
| `summary` | Optional. Shows in the list and in link/OG previews. |
| `category` | Optional. Category badge in the list and post header. |
| `series` | Optional. Groups posts into an ordered series box. |
| `series_order` | Optional. Number ordering posts inside a series. |
| `tags` | Optional. A list, or words separated by commas. |
| `cover` | Optional. Local file or URL. When omitted, the build generates `/blog/<slug>/og.png` automatically. |
| `cover_alt` | Optional. Alt text for the hero image. |
| `cover_caption` | Optional. Caption below the hero image. |
| `author` / `author_bio` / `author_url` / `author_avatar` | Optional. Overrides defaults in `scripts/site-config.mjs`. |
| `toc` | Optional. Set `false` to hide the Table of Contents. Default is `true`. |
| `comments` | Optional. Set `false` to hide the Discussion section. Default is `true`. |
| `draft` | Optional. Use `true` to hide the post in production builds. Default is `false`. |

## Rich Markdown & Blocks

- **Headings:** `#` maps to `<h2>` (since the post title is `<h1>`). `h2` and `h3` headings populate the sticky Table of Contents and get hoverable `#` copy-link anchors.
- **Formatting:** Bold, italic, `~~strikethrough~~`, inline code, `^superscript^`, `~subscript~`, `<kbd>Key</kbd>`, `<mark>highlight</mark>`, nested lists, and `- [x]` task lists.
- **Footnotes:** Reference with `[^note]` and define with `[^note]: Explanation`.
- **Blockquote attribution:** End a blockquote with a paragraph starting with `— Author Name`.
- **Callouts / Admonitions:** Use GitHub alerts (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`) or containers (`:::note`, `:::tip`, `:::info`, `:::warning`, `:::danger`).
- **Collapsible sections:** `:::details Summary text` ... `:::`.
- **Tabs:** `::::tabs` with `:::tab Label` ... `:::` blocks.
- **Link Preview Cards:** `:::card /blog/other-post/` (auto-fills internal post metadata) or `:::card https://example.com` with `title:` and `description:` lines.
- **Code Blocks:** Powered by Shiki (light & dark themes) with `title="file.ts"`, line numbers (`noLineNumbers` to disable), line highlighting (`{1,3-5}` or `// [!code highlight]`), and diff highlighting (`lang="diff"` or `// [!code ++]` / `// [!code --]`).
- **Math:** Inline `$x^2$` and block `$$...$$` rendered at build time with KaTeX.
- **Diagrams:** Fenced ` ```mermaid ` blocks rendered client-side with theme-aware colors.

## Media, Embeds, and Islands

- **Images:** `![Alt text](photo.jpg "Caption")` on its own line. Sibling `.avif` and `.webp` files in the post folder are automatically emitted inside `<picture>` elements, and local dimensions are read at build time. Click any figure image to open the lightbox.
- **Gallery:** `:::gallery` containing multiple `![...](...)` images.
- **Before / After slider:** `:::compare` containing two `![...](...)` images.
- **Video & Audio:** `.mp4`/`.webm`/`.mov`/`.m4v`/`.ogv` (append `#loop` for looping muted GIF-style playback) and `.mp3`/`.wav`/`.ogg`/`.m4a`/`.flac`/`.opus`.
- **Embeds:** Bare URLs on their own line for YouTube, Vimeo, Spotify, CodePen, CodeSandbox, StackBlitz, Figma, GitHub Gist, Mastodon, Bluesky, and X. Raw `<iframe>` tags with a `title` attribute also pass through.
- **Interactive Islands:** `:::chart` (JSON bar/line chart), `:::playground` (live HTML/CSS/JS sandbox), `:::poll` (local poll), or `:::island ./widget.js`.

## Syndication & Comments

- Feeds are generated automatically at `/blog/feed.xml` (RSS 2.0), `/blog/atom.xml` (Atom 1.0), and `/blog/feed.json` (JSON Feed 1.1), plus `/sitemap.xml`.
- To enable live GitHub-backed comments and reactions via Giscus, fill in `GISCUS` in `scripts/site-config.mjs`.

## See the result

1. Run `npm install` one time.
2. Run `npm run dev`.
3. Open `http://localhost:8787` in a browser. The page shows drafts and updates when you save a file.
4. Run `npm run build` to make the final site in `dist/`. This command does not include drafts.
