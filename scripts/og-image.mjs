import { Resvg } from '@resvg/resvg-js';
import { DEFAULT_AUTHOR, SITE_NAME } from './site-config.mjs';

const escXml = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function wrapLines(text, maxChars, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines) break;
    } else {
      line = next;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(0, maxChars - 1))}…`;
  }
  return lines;
}

/**
 * Render a 1200x630 PNG Open Graph card matching OBVIATE's visual identity.
 */
export function generateOgPng({
  title,
  summary = '',
  category = '',
  tags = [],
  dateDisplay = '',
  reading = '',
  author = DEFAULT_AUTHOR.name,
}) {
  const titleLines = wrapLines(title || SITE_NAME, 26, 3);
  const summaryLines = wrapLines(summary, 58, 2);
  const pills = [category, ...tags].filter(Boolean).slice(0, 4);

  const checkerDots = [];
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      if ((r + c) % 2 === 0) {
        checkerDots.push(
          `<rect x="${1096 + c * 10}" y="${48 + r * 10}" width="10" height="10" fill="#7a604f" opacity="0.45"/>`,
        );
      }
    }
  }

  let pillX = 72;
  const pillSvg = pills
    .map((p) => {
      const label = p.toUpperCase();
      const width = Math.max(64, label.length * 11 + 28);
      const rect = `<g transform="translate(${pillX}, 72)">
        <rect width="${width}" height="32" fill="#0e0c0e" stroke="#7a604f" stroke-width="1.5"/>
        <text x="${width / 2}" y="21" text-anchor="middle" font-family="Liberation Mono, DejaVu Sans Mono, monospace" font-size="14" fill="#ffcda5" letter-spacing="1">${escXml(label)}</text>
      </g>`;
      pillX += width + 12;
      return rect;
    })
    .join('\n  ');

  const titleStartY = pills.length ? 182 : 152;
  const titleSvg = titleLines
    .map(
      (line, i) =>
        `<text x="72" y="${titleStartY + i * 74}" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="60" font-weight="700" fill="#fdf0ea" letter-spacing="-1">${escXml(line)}</text>`,
    )
    .join('\n  ');

  const summaryStartY = titleStartY + titleLines.length * 74 + 20;
  const summarySvg = summaryLines
    .map(
      (line, i) =>
        `<text x="72" y="${summaryStartY + i * 36}" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="26" fill="#cdbfb6">${escXml(line)}</text>`,
    )
    .join('\n  ');

  const metaParts = [author, dateDisplay, reading].filter(Boolean).join('  ·  ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#020102"/>
  <rect x="28" y="28" width="1144" height="574" fill="#0e0c0e" stroke="#4a372d" stroke-width="2"/>
  <rect x="28" y="28" width="10" height="574" fill="#ffcda5"/>
  ${checkerDots.join('\n  ')}
  ${pillSvg}
  ${titleSvg}
  ${summarySvg}
  <line x1="72" y1="518" x2="1128" y2="518" stroke="#4a372d" stroke-width="1.5"/>
  <text x="72" y="562" font-family="Liberation Mono, DejaVu Sans Mono, monospace" font-size="20" fill="#cdbfb6">${escXml(metaParts)}</text>
  <text x="1128" y="564" text-anchor="end" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="26" font-weight="700" fill="#ffcda5" letter-spacing="5">${escXml(SITE_NAME)}</text>
</svg>`;

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: 1200 },
    font: { loadSystemFonts: true, defaultFontFamily: 'DejaVu Sans' },
  });
  return resvg.render().asPng();
}
