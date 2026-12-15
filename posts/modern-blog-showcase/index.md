---
title: Modern Blog Features Showcase
subtitle: Every structural, reading UX, rich content, and technical block supported by OBVIATE
date: 2026-12-16
updated: 2026-12-16
summary: A comprehensive reference post demonstrating metadata, table of contents, callouts, tabs, code highlighting, KaTeX math, Mermaid diagrams, media, embeds, and interactive islands.
category: Engineering
series: Platform Tour
series_order: 1
tags: [meta, markdown, engineering]
cover: cover.jpg
cover_alt: Warm dithered abstract gradient banner
cover_caption: Hero cover image with alt text, explicit dimensions, and click-to-zoom lightbox.
author: Anthony Febrian Aria Sena
draft: true
---

This draft post exercises every modern blog feature built into OBVIATE[^1].

## Core Text and Formatting

Standard editorial typography supports **bold**, *italic*, ~~strikethrough~~, <mark>highlighted text</mark>, inline `code()`, superscript E = mc^2^, subscript H~2~O, and keyboard shortcuts like <kbd>Ctrl</kbd> + <kbd>K</kbd>.

### Lists and Task Checkboxes

1. Ordered step one
2. Ordered step two
   - Nested bullet A
   - Nested bullet B

- [x] Structure & metadata (header, author, dates, taxonomy, reading time, footer)
- [x] Reading UX (sticky ToC, anchor links, progress bar, light/dark themes)
- [ ] Configure Giscus repository IDs in `scripts/site-config.mjs` when ready for live comments

### Blockquote with Attribution

> Simplicity is prerequisite for reliability.
>
> — Edsger W. Dijkstra, *How Do We Tell Truths That Might Hurt?*

### Aligned Tables

| Feature | Build-Time | Client-Side |
|:---|:---:|---:|
| Shiki Highlighting | Yes | Copy button |
| KaTeX Math | Yes | Zero JS |
| Mermaid Diagrams | Fallback | Lazy SVG |

## Callouts, Accordions, Tabs, and Cards

> [!NOTE] GitHub-Style Alert
> Alerts like `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, and `[!CAUTION]` render with semantic colors and icons.

:::tip Custom Container Callout
You can also use `:::tip`, `:::info`, `:::warning`, or `:::danger` fenced containers with arbitrary markdown inside.
:::

:::details Expandable FAQ / Command Output
Inside a collapsible `<details>` block, you can tuck long logs or supplementary explanations without cluttering the main flow.
:::

::::tabs
:::tab npm
```bash
npm install
npm run dev
```
:::
:::tab pnpm
```bash
pnpm install
pnpm dev
```
:::
:::tab yarn
```bash
yarn install
yarn dev
```
:::
::::

:::card /blog/hello-obviate/
:::

:::card https://obviate.my.id/about/
title: About OBVIATE
description: Learn more about Anthony Febrian Aria Sena, experience, and communities.
:::

## Code, Math, and Diagrams

### Syntax Highlighting, Line Highlights, and Diffs

```ts title="scripts/example.ts" {2}
export function greet(name: string): string {
  const label = name.trim() || "world"; // [!code highlight]
  console.log("debug"); // [!code --]
  return `Hello, ${label}!`; // [!code ++]
}
```

```diff title="patch.diff"
- const mode = "legacy";
+ const mode = "modern";
```

### KaTeX Math

Inline math like $e^{i\pi} + 1 = 0$ sits cleanly in prose without affecting prices like $100.

$$
\hat{f}(\xi) = \int_{-\infty}^{\infty} f(x)\,e^{-2\pi i \xi x}\,dx
$$

### Mermaid Architecture Diagram

```mermaid
flowchart LR
  MD["Markdown + Front Matter"] --> Build["scripts/build.mjs"]
  Build --> HTML["Static HTML + OG PNG"]
  Build --> Feeds["RSS / Atom / JSON Feed"]
```

## Media, Galleries, and Embeds

### Responsive Gallery and Comparison Slider

:::gallery
![First photo](cover.jpg "Gallery item one")
![Second photo](photo.jpg "Gallery item two")
:::

:::compare Warm vs Deep Tone Comparison
![Before](photo.jpg)
![After](cover.jpg)
:::

### External Embeds

https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT

https://codepen.io/team/codepen/pen/PNaGbb

https://gist.github.com/octocat/6cad326836d38bd3a7ae

## Interactive Islands

:::chart
{
  "type": "bar",
  "title": "Build Output Breakdown (ms)",
  "unit": "ms",
  "labels": ["Parse", "Highlight", "KaTeX", "OG PNG"],
  "values": [12, 48, 19, 180]
}
:::

:::playground Live Badge Widget
```html
<button id="ping">Ping OBVIATE</button>
<p id="out">Waiting…</p>
```
```css
button { padding: 8px 14px; font-weight: 600; cursor: pointer; }
```
```js
document.getElementById('ping').onclick = () => {
  document.getElementById('out').textContent = 'Pong from sandboxed iframe!';
};
```
:::

:::poll
Which feature will you use first?
- Shiki code blocks & diffs
- KaTeX & Mermaid diagrams
- Tabs, callouts & interactive islands
:::

[^1]: Footnotes automatically include jump-to anchors and return links back to the reference in the text.
