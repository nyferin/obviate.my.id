import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseFrontMatter, renderMarkdown, build } from './build.mjs';

const fm = (body) => parseFrontMatter(`---\n${body}\n---\nText`, 'x.md');

test('front matter: quotes, arrays, booleans', () => {
  const r = fm(`title: "Hello: World"\ndate: 2026-12-01\nsummary: 'Short one'\ntags: [Faith, " Notes "]\ndraft: true\nupdated: 2026-12-02`);
  assert.equal(r.title, 'Hello: World');
  assert.equal(r.summary, 'Short one');
  assert.deepEqual(r.tags, ['faith', 'notes']);
  assert.equal(r.draft, true);
  assert.equal(r.updated, '2026-12-02');
  assert.equal(r.body, 'Text');
});

test('front matter: comma tags and defaults', () => {
  const r = fm('title: A\ndate: 2026-01-31\ntags: One, Two');
  assert.deepEqual(r.tags, ['one', 'two']);
  assert.equal(r.draft, false);
});

test('front matter: missing title and bad date throw with file and field', () => {
  assert.throws(() => fm('date: 2026-12-01'), /x\.md.*"title"/);
  assert.throws(() => fm('title: A\ndate: 2026-02-30'), /x\.md.*"date"/);
  assert.throws(() => fm('title: A\ndate: 12/01/2026'), /"date"/);
});

test('markdown: lone image becomes figure with caption', () => {
  const h = renderMarkdown('![Alt](pic.jpg "Cap")', 'p');
  assert.match(h, /<figure class="post-figure"><img src="\/blog\/p\/pic\.jpg" alt="Alt" loading="lazy" decoding="async"><figcaption>Cap<\/figcaption><\/figure>/);
  assert.doesNotMatch(h, /<p>/);
});

test('markdown: inline image stays img', () => {
  const h = renderMarkdown('See ![Alt](pic.jpg) here', 'p');
  assert.match(h, /<p>See <img src="\/blog\/p\/pic\.jpg" alt="Alt" loading="lazy" decoding="async"> here<\/p>/);
});

test('markdown: video file becomes video figure', () => {
  const h = renderMarkdown('![A clip](clip.mp4?v=1 "Cap")', 'p');
  assert.match(h, /<figure class="post-figure post-figure--video"><video src="\/blog\/p\/clip\.mp4\?v=1" controls playsinline preload="metadata" aria-label="A clip"><\/video><figcaption>Cap<\/figcaption><\/figure>/);
});

test('markdown: YouTube bare URL with t=90', () => {
  const h = renderMarkdown('https://www.youtube.com/watch?v=aqz-KE-bpKQ&t=90', 'p');
  assert.match(h, /class="post-embed post-embed--youtube"/);
  assert.match(h, /data-embed-src="https:\/\/www\.youtube-nocookie\.com\/embed\/aqz-KE-bpKQ\?autoplay=1&amp;start=90"/);
  assert.match(h, /data-embed-title="YouTube video"/);
  assert.match(h, /background-image: url\('https:\/\/i\.ytimg\.com\/vi\/aqz-KE-bpKQ\/hqdefault\.jpg'\)/);
  assert.match(h, /<span class="post-embed-play">Play video<\/span>/);
});

test('markdown: youtu.be, shorts and 1m30s start', () => {
  assert.match(renderMarkdown('https://youtu.be/aqz-KE-bpKQ?t=1m30s', 'p'), /embed\/aqz-KE-bpKQ\?autoplay=1&amp;start=90"/);
  assert.match(renderMarkdown('https://www.youtube.com/shorts/aqz-KE-bpKQ', 'p'), /embed\/aqz-KE-bpKQ\?autoplay=1"/);
});

test('markdown: Vimeo with hash, no thumb', () => {
  const h = renderMarkdown('https://vimeo.com/1084537/abc123def', 'p');
  assert.match(h, /post-embed--vimeo/);
  assert.match(h, /data-embed-src="https:\/\/player\.vimeo\.com\/video\/1084537\?autoplay=1&amp;dnt=1&amp;h=abc123def"/);
  assert.doesNotMatch(h, /style=/);
});

test('markdown: image-syntax YouTube with caption', () => {
  const h = renderMarkdown('![My video](https://youtu.be/aqz-KE-bpKQ "A caption")', 'p');
  assert.match(h, /data-embed-title="My video"/);
  assert.match(h, /<figcaption>A caption<\/figcaption>/);
});

test('markdown: unknown URL stays a link, raw iframe passes through', () => {
  const h = renderMarkdown('https://example.com/video', 'p');
  assert.match(h, /<p><a href="https:\/\/example\.com\/video">/);
  assert.doesNotMatch(h, /post-embed/);
  assert.match(renderMarkdown('<iframe src="https://x.test/e" title="Map"></iframe>', 'p'), /<iframe src="https:\/\/x\.test\/e" title="Map"><\/iframe>/);
});

test('markdown: relative links are rewritten, absolute ones are not', () => {
  const h = renderMarkdown('[a](file.pdf#x) [b](/abs) [c](#top) [d](mailto:a@b.c) [e](https://e.com)', 'my-post');
  assert.match(h, /href="\/blog\/my-post\/file\.pdf#x"/);
  assert.match(h, /href="\/abs"/);
  assert.match(h, /href="#top"/);
  assert.match(h, /href="mailto:a@b\.c"/);
  assert.match(h, /href="https:\/\/e\.com"/);
});

test('markdown: headings map # to h2 with unique ids, never post-title', () => {
  const h = renderMarkdown('# Intro\n\n## Intro\n\n### Intro\n\n# Post title', 'p');
  assert.match(h, /<h2 id="intro">Intro<\/h2>/);
  assert.match(h, /<h2 id="intro-2">Intro<\/h2>/);
  assert.match(h, /<h3 id="intro-3">Intro<\/h3>/);
  assert.doesNotMatch(h, /id="post-title"/);
  assert.match(h, /id="post-title-2"/);
  assert.doesNotMatch(h, /<h1/);
});

// ---------- build() on a fixture ----------

function makeFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'obviate-'));
  const put = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  };
  put('blog/index.html', '<html><head>{{head}}</head><body><main>{{list}}</main><dialog{{drawer-open}}>{{article}}</dialog></body></html>');
  put('index.html', '<h1>Home</h1>');
  put('styles.css', 'body{}');
  put('README.md', 'denied');
  put('package.json', '{}');
  put('scripts/x.js', 'denied');
  put('posts/README.md', 'not a post');
  put('posts/_hidden/index.md', 'not a post');
  put('posts/old-post/index.md', '---\ntitle: Old\ndate: 2026-01-05\ntags: [a]\ncover: cover.jpg\nsummary: Old <one>\n---\nOld body ![x](pic.png)\n');
  put('posts/old-post/cover.jpg', 'jpg');
  put('posts/new-post/index.md', '---\ntitle: New\ndate: 2026-02-05\n---\nSee [asset](/img/a.png) and ![x](pic.png)\n');
  put('posts/new-post/pic.png', 'png');
  put('posts/wip/index.md', '---\ntitle: Wip\ndate: 2026-03-05\ndraft: true\n---\nSecret\n');
  put('posts/wip/secret.png', 'png');
  return root;
}

test('build: drafts excluded by default, pages and assets', () => {
  const root = makeFixture();
  const out = path.join(root, 'dist');
  build({ root, outDir: out });
  const read = (p) => fs.readFileSync(path.join(out, p), 'utf8');
  assert.ok(!fs.existsSync(path.join(out, 'blog/wip')));
  assert.ok(fs.existsSync(path.join(out, 'blog/new-post/pic.png')));
  assert.ok(!fs.existsSync(path.join(out, 'blog/new-post/index.md')));
  for (const gone of ['posts', 'scripts', 'package.json', 'README.md', 'dist']) assert.ok(!fs.existsSync(path.join(out, gone)), gone);
  assert.ok(fs.existsSync(path.join(out, 'styles.css')));

  const list = read('blog/index.html');
  assert.doesNotMatch(list, /<dialog open/);
  assert.ok(list.indexOf('data-slug="new-post"') < list.indexOf('data-slug="old-post"'));
  assert.match(list, /Old &lt;one&gt;/);

  const post = read('blog/new-post/index.html');
  assert.match(post, /<dialog open>/);
  assert.match(post, /<article class="post" data-slug="new-post">/);
  assert.match(post, /post-pager-link--older" rel="next" href="\/blog\/old-post\/"/);
  assert.doesNotMatch(post, /post-pager-link--newer/);
  assert.match(post, /data-slug="old-post"/);

  const feed = read('blog/feed.xml');
  assert.match(feed, /<!\[CDATA\[[\s\S]*href="https:\/\/obviate\.my\.id\/img\/a\.png"[\s\S]*src="https:\/\/obviate\.my\.id\/blog\/new-post\/pic\.png"[\s\S]*\]\]>/);
  const sitemap = read('sitemap.xml');
  assert.match(sitemap, /https:\/\/obviate\.my\.id\/blog\/new-post\//);
  assert.match(sitemap, /https:\/\/obviate\.my\.id\/blog\/old-post\//);
  assert.doesNotMatch(sitemap, /wip/);
});

test('build: drafts option includes drafts', () => {
  const root = makeFixture();
  const out = path.join(root, 'dist');
  build({ root, outDir: out, drafts: true });
  assert.ok(fs.existsSync(path.join(out, 'blog/wip/index.html')));
  assert.ok(fs.existsSync(path.join(out, 'blog/wip/secret.png')));
  const list = fs.readFileSync(path.join(out, 'blog/index.html'), 'utf8');
  assert.ok(list.indexOf('data-slug="wip"') < list.indexOf('data-slug="new-post"'));
});

test('build: invalid slug throws and names the folder', () => {
  const root = makeFixture();
  fs.mkdirSync(path.join(root, 'posts/Bad_Slug'));
  fs.writeFileSync(path.join(root, 'posts/Bad_Slug/index.md'), '---\ntitle: A\ndate: 2026-01-01\n---\n');
  assert.throws(() => build({ root, outDir: path.join(root, 'dist') }), /Bad_Slug/);
});

// ---------- modern blog features ----------

test('front matter: modern metadata fields and validation', () => {
  const r = fm(
    [
      'title: Deep Dive',
      'subtitle: Sub headline',
      'date: 2026-12-01',
      'updated: 2026-12-03',
      'category: Engineering',
      'series: Systems',
      'series_order: 2',
      'cover: hero.jpg',
      'cover_alt: Hero diagram',
      'cover_caption: Fig 1',
      'author: Jane Doe',
      'toc: false',
      'comments: false',
    ].join('\n'),
  );
  assert.equal(r.subtitle, 'Sub headline');
  assert.equal(r.category, 'Engineering');
  assert.equal(r.series, 'Systems');
  assert.equal(r.seriesOrder, 2);
  assert.equal(r.coverAlt, 'Hero diagram');
  assert.equal(r.coverCaption, 'Fig 1');
  assert.equal(r.author, 'Jane Doe');
  assert.equal(r.toc, false);
  assert.equal(r.comments, false);
  assert.throws(() => fm('title: A\ndate: 2026-01-01\nseriesOrder: abc'), /"seriesOrder"/);
});

test('markdown: formatting, task lists, blockquote attribution, footnotes, tables', () => {
  const md = [
    'Water is H~2~O and E = mc^2^ and ~~old~~.<kbd>Esc</kbd>[^n1]',
    '',
    '- [x] Done',
    '- [ ] Todo',
    '',
    '> Quote line.',
    '>',
    '> — Ada Lovelace',
    '',
    '| Left | Center | Right |',
    '|:---|:---:|---:|',
    '| a | b | c |',
    '',
    '[^n1]: Footnote body.',
  ].join('\n');
  const h = renderMarkdown(md, 'p');
  assert.match(h, /H<sub>2<\/sub>O/);
  assert.match(h, /mc<sup>2<\/sup>/);
  assert.match(h, /<del>old<\/del>/);
  assert.match(h, /<kbd>Esc<\/kbd>/);
  assert.match(h, /class="task-list-item"><input type="checkbox" disabled checked>/);
  assert.match(h, /<footer class="blockquote-attribution"><cite>Ada Lovelace<\/cite><\/footer>/);
  assert.match(h, /class="table-wrap"/);
  assert.match(h, /style="text-align:center"/);
  assert.match(h, /style="text-align:right"/);
  assert.match(h, /class="footnote-ref"><a id="fnref-n1" href="#fn-n1">1<\/a>/);
  assert.match(h, /class="footnotes-list"[\s\S]*id="fn-n1"[\s\S]*class="footnote-backref" href="#fnref-n1"/);
});

test('markdown: callouts, details, tabs, cards, gallery, compare', () => {
  const postMap = new Map([
    ['other', { title: 'Other Post', summary: 'Other summary', display: '1 Jan 2026', reading: '2 min read', coverSrc: '/blog/other/c.jpg' }],
  ]);
  const md = [
    '> [!WARNING]',
    '> Watch out for **sharp** edges.',
    '',
    ':::tip Pro Tip',
    'Use shortcuts.',
    ':::',
    '',
    ':::details Show log',
    'Line 1',
    ':::',
    '',
    '::::tabs',
    ':::tab npm',
    'npm i',
    ':::',
    ':::tab pnpm',
    'pnpm i',
    ':::',
    '::::',
    '',
    ':::card /blog/other/',
    ':::',
    '',
    ':::gallery',
    '![One](a.jpg "Cap 1")',
    '![Two](b.jpg "Cap 2")',
    ':::',
    '',
    ':::compare',
    '![Before](a.jpg)',
    '![After](b.jpg)',
    ':::',
  ].join('\n');
  const h = renderMarkdown(md, 'p', { postMap });
  assert.match(h, /class="callout callout--warning"/);
  assert.match(h, /<strong>sharp<\/strong>/);
  assert.match(h, /class="callout callout--tip"[\s\S]*Pro Tip/);
  assert.match(h, /class="post-details"[\s\S]*Show log/);
  assert.match(h, /role="tablist"[\s\S]*role="tab"[^>]*>npm<\/button>[\s\S]*role="tabpanel"/);
  assert.match(h, /class="link-card link-card--internal" href="\/blog\/other\/"[\s\S]*Other Post[\s\S]*Other summary/);
  assert.match(h, /class="post-gallery" data-count="2"/);
  assert.match(h, /class="post-compare"[\s\S]*class="post-compare-range"/);
});

test('markdown: shiki highlighting, filename, line numbers, highlights, diffs', () => {
  const md = [
    '```ts title="app.ts" {2}',
    'const a = 1;',
    'const b = 2;',
    'const c = 3; // [!code ++]',
    'const d = 4; // [!code --]',
    '```',
  ].join('\n');
  const h = renderMarkdown(md, 'p');
  assert.match(h, /class="code-block" data-lang="ts"/);
  assert.match(h, /class="code-filename">app\.ts<\/span>/);
  assert.match(h, /class="code-copy"/);
  assert.match(h, /--shiki-dark:/);
  assert.match(h, /--shiki-light:/);
  assert.match(h, /has-line-numbers/);
  assert.match(h, /line--highlighted/);
  assert.match(h, /line--add/);
  assert.match(h, /line--del/);
  assert.doesNotMatch(h, /\[!code/);
});

test('markdown: katex math and mermaid diagrams, currency untouched', () => {
  const md = [
    'Price is $100 and $200, while $x^2 + y^2 = z^2$ is math.',
    '',
    '$$',
    '\\sum_{i=1}^n i',
    '$$',
    '',
    '```mermaid',
    'flowchart LR',
    '  A --> B',
    '```',
  ].join('\n');
  const h = renderMarkdown(md, 'p');
  assert.match(h, /Price is \$100 and \$200/);
  assert.match(h, /class="math-inline"[\s\S]*class="katex"/);
  assert.match(h, /class="math-block"[\s\S]*class="katex-display"/);
  assert.match(h, /class="mermaid-block" data-mermaid="flowchart LR/);
});

test('markdown: audio, loop video, embeds, and interactive islands', () => {
  const md = [
    '![Podcast](ep.mp3 "Episode 1")',
    '',
    '![Loop](clip.mp4#loop)',
    '',
    'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
    '',
    'https://codepen.io/team/codepen/pen/PNaGbb',
    '',
    'https://codesandbox.io/s/abc123',
    '',
    'https://stackblitz.com/edit/vitejs-vite-abc',
    '',
    'https://www.figma.com/design/AbC123/Demo',
    '',
    'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
    '',
    'https://gist.github.com/octocat/6cad326836d38bd3a7ae',
    '',
    'https://social.gnuweeb.org/@nyferin/123456',
    '',
    ':::chart',
    '{"type":"bar","title":"Stats","labels":["A","B"],"values":[10,20]}',
    ':::',
    '',
    ':::playground Demo',
    '```html',
    '<p>Hi</p>',
    '```',
    ':::',
    '',
    ':::poll',
    'Best editor?',
    '- Neovim',
    '- VS Code',
    ':::',
    '',
    ':::island ../evil.js',
    ':::',
  ].join('\n');
  const h = renderMarkdown(md, 'p');
  assert.match(h, /class="post-figure post-figure--audio"><audio src="\/blog\/p\/ep\.mp3"/);
  assert.match(h, /class="post-video-loop" autoplay loop muted src="\/blog\/p\/clip\.mp4#loop"/);
  assert.match(h, /post-embed--spotify post-embed--compact"><iframe src="https:\/\/open\.spotify\.com\/embed\/track\/[^"]*" title="[^"]+" loading="lazy"/);
  assert.match(h, /post-embed--spotify"><iframe src="https:\/\/open\.spotify\.com\/embed\/playlist\/[^"]*" title="[^"]+" loading="lazy"/);
  assert.match(h, /post-embed--codepen"><iframe /);
  assert.match(h, /post-embed--codesandbox"><iframe /);
  assert.match(h, /post-embed--stackblitz"><iframe /);
  assert.match(h, /post-embed--figma"><iframe /);
  assert.doesNotMatch(h, /post-embed-facade/);
  assert.match(h, /post-embed--gist[\s\S]*social-card/);
  assert.match(h, /post-embed--mastodon"><iframe src="[^"]*\/embed"[^>]*data-embed-kind="mastodon"/);
  assert.match(h, /data-island="chart"[\s\S]*<svg/);
  assert.match(h, /data-island="playground" data-title="Demo"/);
  assert.match(h, /data-island="poll"[\s\S]*Best editor\?/);
  assert.match(h, /post-island-error/);
});

test('build: modern outputs — ToC, series, related, OG PNG, feeds, JSON-LD, vendor assets', () => {
  const root = makeFixture();
  fs.writeFileSync(
    path.join(root, 'posts/new-post/index.md'),
    [
      '---',
      'title: New Post',
      'subtitle: Deeper look',
      'date: 2026-02-05',
      'updated: 2026-02-10',
      'category: Engineering',
      'series: Tour',
      'series_order: 2',
      'tags: [a]',
      'summary: Summary here',
      '---',
      '## First Section',
      'Text',
      '## Second Section',
      'More text',
    ].join('\n'),
  );
  fs.writeFileSync(
    path.join(root, 'posts/old-post/index.md'),
    [
      '---',
      'title: Old Post',
      'date: 2026-01-05',
      'category: Engineering',
      'series: Tour',
      'series_order: 1',
      'tags: [a]',
      'cover: cover.jpg',
      'summary: Old summary',
      '---',
      'Body',
    ].join('\n'),
  );
  const out = path.join(root, 'dist');
  build({ root, outDir: out });

  const newHtml = fs.readFileSync(path.join(out, 'blog/new-post/index.html'), 'utf8');
  assert.match(newHtml, /data-has-toc="true"/);
  assert.match(newHtml, /class="post-toc-link" href="#first-section"/);
  assert.match(newHtml, /class="post-subtitle">Deeper look<\/p>/);
  assert.match(newHtml, /class="post-updated" datetime="2026-02-10"/);
  assert.match(newHtml, /class="post-series"[\s\S]*Old Post[\s\S]*New Post/);
  assert.match(newHtml, /class="post-related"[\s\S]*\/blog\/old-post\//);
  assert.match(newHtml, /"alternativeHeadline":"Deeper look"/);
  assert.match(newHtml, /"wordCount":/);
  assert.match(newHtml, /og:image" content="https:\/\/obviate\.my\.id\/blog\/new-post\/og\.png"/);

  const ogPng = fs.readFileSync(path.join(out, 'blog/new-post/og.png'));
  assert.equal(ogPng.subarray(0, 4).toString('hex'), '89504e47');
  assert.ok(fs.existsSync(path.join(out, 'blog/og.png')));
  assert.ok(fs.existsSync(path.join(out, 'assets/katex/katex.min.css')));
  assert.ok(fs.existsSync(path.join(out, 'assets/mermaid.min.js')));

  const atom = fs.readFileSync(path.join(out, 'blog/atom.xml'), 'utf8');
  assert.match(atom, /<feed xmlns="http:\/\/www\.w3\.org\/2005\/Atom">/);
  assert.match(atom, /<title>New Post<\/title>/);

  const jsonFeed = JSON.parse(fs.readFileSync(path.join(out, 'blog/feed.json'), 'utf8'));
  assert.equal(jsonFeed.version, 'https://jsonfeed.org/version/1.1');
  assert.equal(jsonFeed.items.length, 2);
});

test('build: site OG cards, raster icons, favicon.ico, and OG image meta tags', () => {
  const root = makeFixture();
  const out = path.join(root, 'dist');
  build({ root, outDir: out });

  const assertPngDims = (rel, expectedWidth, expectedHeight) => {
    const buf = fs.readFileSync(path.join(out, rel));
    assert.equal(buf.subarray(0, 4).toString('hex'), '89504e47', `${rel} should be PNG`);
    assert.equal(buf.readUInt32BE(16), expectedWidth, `${rel} width`);
    assert.equal(buf.readUInt32BE(20), expectedHeight, `${rel} height`);
  };

  assertPngDims('og.png', 1200, 630);
  assertPngDims('Obviate.png', 1200, 630);
  assertPngDims('about/og.png', 1200, 630);
  assertPngDims('blog/og.png', 1200, 630);
  assertPngDims('favicon-16x16.png', 16, 16);
  assertPngDims('favicon-32x32.png', 32, 32);
  assertPngDims('apple-touch-icon.png', 180, 180);
  assertPngDims('icon-192.png', 192, 192);
  assertPngDims('icon-512.png', 512, 512);

  const ico = fs.readFileSync(path.join(out, 'favicon.ico'));
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 2);

  const blogIndex = fs.readFileSync(path.join(out, 'blog/index.html'), 'utf8');
  assert.match(blogIndex, /<meta property="og:image:type" content="image\/png">/);
  assert.match(blogIndex, /<meta property="og:image:width" content="1200">/);
  assert.match(blogIndex, /<meta property="og:image:height" content="630">/);

  const newPost = fs.readFileSync(path.join(out, 'blog/new-post/index.html'), 'utf8');
  assert.match(newPost, /<meta property="og:image:type" content="image\/png">/);
  assert.match(newPost, /<meta property="og:image:width" content="1200">/);
  assert.match(newPost, /<meta property="og:image:height" content="630">/);
});
