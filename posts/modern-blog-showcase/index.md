---
title: Modern Blog Features Showcase
subtitle: Every feature of the OBVIATE blog renderer in one reference post
summary: This post shows every feature of the blog renderer with a short syntax note for each one.
date: 2026-12-16
updated: 2026-12-16
category: Engineering
series: Platform Tour
series_order: 1
tags: [meta, markdown, engineering]
cover: cover.jpg
cover_alt: Warm dithered abstract gradient banner
cover_caption: Hero cover image with alt text, explicit dimensions, and a click-to-zoom lightbox.
author: Anthony Febrian Aria Sena
toc: true
comments: true
draft: false
---

This post shows each feature of the blog renderer. Each section gives the syntax first. Then the feature renders below it.[^1]

# Text and Formatting

## Inline Styles

The `**text**` syntax makes **bold** text. The `*text*` syntax makes *italic* text. The `~~text~~` syntax makes ~~strikethrough~~ text. The `` `code` `` syntax makes `inline code`.

The `^text^` syntax makes superscript, for example E = mc^2^. The `~text~` syntax makes subscript, for example H~2~O. The `<kbd>` tag shows a key, for example <kbd>Ctrl</kbd> + <kbd>K</kbd>. The `<mark>` tag highlights text, for example <mark>this phrase</mark>.

A normal link uses the `[text](url)` syntax. For example, [the about page](https://obviate.my.id/about/) uses this syntax.

### Lists and Tasks

The numbered list uses `1.` at the start of each line. A nested item has two more spaces of indent than the item above it.

1. First step
2. Second step
   - Nested bullet A
   - Nested bullet B

The `- [x]` syntax marks a finished task. The `- [ ]` syntax marks an open task.

- [x] Render the post
- [ ] Review the post

### Quotes and Tables

The `>` character starts a blockquote. A paragraph that starts with an em dash gives the author. The attribution paragraph uses the `— Name` form.

> Simplicity is a prerequisite for reliability.
>
> — Edsger W. Dijkstra

A table uses pipes. The colons in the separator row set the column alignment. A colon on the left aligns the column to the left. A colon on both sides centers the column. A colon on the right aligns the column to the right.

| Left column | Center column | Right column |
|:---|:---:|---:|
| Text | Text | 100 |
| Longer text | Centered | 2048 |

## Footnotes

The footnote syntax places an id in square brackets. The renderer gives each footnote a number and a return link.[^note] The definition sits at the end of the post.[^1]

# Callouts and Containers

## GitHub Alerts

The `> [!NOTE]` marker starts a GitHub-style alert. Text after the marker sets a custom title.

> [!NOTE]
> A note gives more information that the reader can skip.

> [!TIP] Custom tip title
> A tip gives a method that saves time.

> [!IMPORTANT]
> Important text gives information that the reader must know.

> [!INFO]
> Info text gives background facts.

> [!WARNING]
> Warning text describes a risk of injury.

> [!CAUTION]
> Caution text describes a risk of damage, for example data loss.

> [!DANGER]
> Danger text describes a severe risk.

## Container Callouts

The `:::note`, `:::tip`, `:::info`, `:::warning`, `:::danger`, `:::caution`, and `:::important` containers make callouts. Each container closes with a line that has only `:::`.

:::note
A note container gives information with full Markdown inside.
:::

:::tip
A tip container gives a short method.
:::

:::info
An info container gives background facts.
:::

:::warning
A warning container describes a risk of injury.
:::

:::danger
A danger container describes a severe risk.
:::

:::caution
A caution container describes a risk of damage.
:::

:::important
An important container gives information that the reader must know.
:::

## Collapsible Sections

The `:::details Summary text` container hides its body until the reader opens it.

:::details Example command output
The body of a details container holds long logs or more explanations. The reader opens it when needed.
:::

## Tabs

The `::::tabs` container holds `:::tab Label` blocks. Each tab has its own label. The first tab opens by default.

::::tabs
:::tab npm
```bash noLineNumbers
npm install
npm run dev
```
:::
:::tab pnpm
```bash noLineNumbers
pnpm install
pnpm dev
```
:::
:::tab yarn
```bash noLineNumbers
yarn install
yarn dev
```
:::
::::

The `:::tabs` container uses `=== Label` lines to split the tabs. This form works well for short sections.

:::tabs
=== Summary
The summary tab gives the short version of a topic.
=== Details
The details tab gives the full version of the same topic.
:::

## Link Cards

The `:::card` container with an internal path makes a card for another post. The card reads the title and summary of that post. This example links to this post.

:::card /blog/modern-blog-showcase/
:::

The `:::card` container with a full URL makes an external card. Lines with `title:` and `description:` go inside the container.

:::card https://obviate.my.id/about/
title: About OBVIATE
description: This page describes Anthony Febrian Aria Sena, their experience, and their communities.
:::

# Code and Math

## Code Blocks

The language name after the opening fence sets the syntax colors. A `title="file name"` part after the language name shows a file name. The `{2}` part highlights line 2. The `// [!code highlight]` marker highlights one line. The `// [!code ++]` marker marks an added line. The `// [!code --]` marker marks a removed line.

```ts title="scripts/greet.ts" {2}
export function greet(name: string): string {
  const label = name.trim() || "world";
  console.log("debug"); // [!code --]
  const suffix = "!"; // [!code ++]
  return `Hello, ${label}${suffix}`; // [!code highlight]
}
```

A `diff` block shows added and removed lines. The `diff` language name sets the colors.

```diff title="patch.diff"
- const mode = "legacy";
+ const mode = "modern";
```

The `noLineNumbers` word in the meta part hides the line numbers. This shell block shows no line numbers.

```bash noLineNumbers
npm run build
npm test
```

## Math

Inline math uses one dollar sign before and after the formula. For example, `$e^{i\pi} + 1 = 0$` renders as $e^{i\pi} + 1 = 0$ in prose. A dollar sign before a number, for example $100, stays plain text.

Block math uses two dollar signs on their own lines. The block below shows the Fourier transform.

$$
\hat{f}(\xi) = \int_{-\infty}^{\infty} f(x)\,e^{-2\pi i \xi x}\,dx
$$

## Diagrams

A fenced code block with the language name `mermaid` renders as a diagram. This flowchart shows the build flow.

```mermaid
flowchart LR
  MD["Markdown + Front Matter"] --> Build["scripts/build.mjs"]
  Build --> HTML["Static HTML + OG PNG"]
  Build --> Feeds["RSS / Atom / JSON Feed"]
```

# Media

## Images

An image on its own line uses the `![alt text](file.jpg "Caption")` syntax. The caption appears below the image. The reader clicks the image to open the lightbox.

![A warm abstract gradient with dithered texture](photo.jpg "A photo with a caption")

The post folder also holds `photo.avif` and `photo.webp` beside `photo.jpg`. The renderer detects these files and adds a `<picture>` element. The browser then uses the first format in the list that it supports.

## Gallery and Comparison

The `:::gallery` container holds several image lines. The gallery shows the images in a grid.

:::gallery
![First photo](cover.jpg "Gallery item one")
![Second photo](photo.jpg "Gallery item two")
:::

The `:::compare Title` container holds two image lines. The first image is the before image. The second image is the after image. The reader moves a slider to compare them.

:::compare Warm and deep tone comparison
![Before](photo.jpg)
![After](cover.jpg)
:::

## Video and Audio

A video file uses the same image syntax. The renderer shows video controls for `.mp4`, `.webm`, `.mov`, `.m4v`, and `.ogv` files.

![A short gradient clip](loop.mp4 "A video with controls")

The `#loop` suffix after a video file name loops the video. The video plays muted and repeats, like a GIF.

![A short gradient clip that loops](loop.mp4#loop "A looping video without controls")

An audio file uses the same image syntax. The renderer shows audio controls for `.mp3`, `.wav`, `.ogg`, `.m4a`, `.flac`, and `.opus` files.

![A 440 Hz test tone](tone.mp3 "A three second test tone")

# Embeds

## URL Embeds

A bare URL on its own line becomes an embed when the renderer knows the service. A blank line must come before and after the URL. YouTube and Vimeo embeds show a play cover, and the reader clicks it to load the video. Other embeds load by themselves when they come near the viewport.

The next line is a YouTube embed.

https://www.youtube.com/watch?v=aqz-KE-bpKQ

The next line is a Vimeo embed. It uses the image syntax and a title.

![Big Buck Bunny](https://vimeo.com/1084537 "Big Buck Bunny on Vimeo")

The next line is a Spotify track embed.

https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT

The next line is a CodePen embed.

https://codepen.io/team/codepen/pen/PNaGbb

The next line is a CodeSandbox embed.

https://codesandbox.io/s/new

The next line is a StackBlitz embed.

https://stackblitz.com/edit/vitejs-vite

The next line is a Figma file embed.

https://www.figma.com/file/LKQ4FJ4bTnCSjedbRpk931/Sample-File

The next line is a GitHub Gist card.

https://gist.github.com/octocat/6cad326836d38bd3a7ae

The next line is a Mastodon post embed.

https://mastodon.social/@Gargron/1

The next line is a Bluesky post card.

https://bsky.app/profile/bsky.app/post/3l6oveex3ii2l

The next line is an X post card.

https://x.com/jack/status/20

## Raw iframe

A raw `<iframe>` tag passes through to the page. A `title` attribute gives a name for screen readers. This map uses the OpenStreetMap embed.

<iframe src="https://www.openstreetmap.org/export/embed.html?bbox=106.80,-6.23,106.86,-6.18&layer=mapnik" title="Map of Jakarta" width="100%" height="320" loading="lazy"></iframe>

# Interactive Islands

## Charts

The `:::chart` container holds JSON with a `type` of `bar` or `line`. The JSON also holds `labels`, `values`, a `title`, and a `unit`. This bar chart shows build times.

:::chart
{
  "type": "bar",
  "title": "Build output breakdown (ms)",
  "unit": "ms",
  "labels": ["Parse", "Highlight", "KaTeX", "OG PNG"],
  "values": [12, 48, 19, 180]
}
:::

This line chart shows page views for one week.

:::chart
{
  "type": "line",
  "title": "Weekly page views",
  "unit": "views",
  "labels": ["Mon", "Tue", "Wed", "Thu", "Fri"],
  "values": [120, 140, 135, 180, 210]
}
:::

## Playground

The `:::playground Title` container holds one fenced block each for `html`, `css`, and `js`. The renderer runs the code in a sandboxed frame. The button below runs the code.

:::playground Live badge widget
```html
<button id="ping">Ping OBVIATE</button>
<p id="out">Waiting…</p>
```
```css
button { padding: 8px 14px; font-weight: 600; cursor: pointer; }
```
```js
document.getElementById('ping').onclick = () => {
  document.getElementById('out').textContent = 'Pong from the sandboxed frame!';
};
```
:::

## Polls

The `:::poll` container with a list form uses the first line as the question. Each `- option` line adds one answer option.

:::poll
Which feature will you use first?
- Code blocks and diffs
- KaTeX math and diagrams
- Tabs, callouts, and islands
:::

The `:::poll` container with a JSON form sets the `id`, `question`, and `options` fields.

:::poll
{"id": "poll-json", "question": "Which embed do you use most?", "options": ["Video", "Audio", "Map"]}
:::

## Custom Island

The `:::island ./widget.js` container loads a local module from the post folder. The JSON body becomes the `cfg` object for the module. This island uses the `label` value for its button text.

:::island ./widget.js
{"label": "Clicks"}
:::

[^1]: Footnotes add jump-to anchors and return links to the reference in the text.

[^note]: A footnote id can be any short word, for example this note.
