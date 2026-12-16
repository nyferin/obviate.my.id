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

const EMBLEM_PATHS = `
  <path fill="none" stroke-width="2.6" stroke-linejoin="miter" d="m 50,40.86 -5.4,9.4 5.4,9.4 5.4,-9.4 z"/>
  <path transform="translate(0.656 -0.659)" d="m 50.7,31.6 9.8,-1.4 -3.9,11.7 z"/>
  <path transform="translate(-0.654 -0.657)" d="m 49.2,31.6 -9.8,-1.4 4,11.6 z"/>
  <path d="M 50,29.3 56.7,25.5 50,0 43.2,25.5 Z"/>
  <path d="M 50,71.1 43.2,74.8 50,99.9 56.7,74.8 Z"/>
  <path transform="translate(0.661 0.658)" d="m 50.7,68.8 9.8,1.4 -4,-11.6 z"/>
  <path transform="translate(-0.658 0.657)" d="m 43.4,58.7 -4,11.6 9.8,-1.5 z"/>
  <path d="M 91.9,27.2 66.3,38.6 h 16.5 z"/>
  <path d="m 92.1,38.7 h 7.8 l -15.6,9.9 z"/>
  <path d="M 100,61.8 H 92.2 L 84.4,51.9 Z"/>
  <path d="M 33.6,38.6 8.2,27.2 l 9,11.4 z"/>
  <path d="M 7.8,38.6 H 0 l 15.6,9.9 z"/>
  <path d="M 33.6,61.8 H 17.1 L 8.2,73.3 Z"/>
  <path d="M 7.9,61.7 15.7,51.8 0,61.7 Z"/>
  <path transform="translate(0.66 0)" d="m 66.857,41.5 -5.7,8 -4.561,-8.259 z"/>
  <path transform="translate(0.655 0)" d="M 61.157,50.9 56.506,59.258 66.757,58.8 Z"/>
  <path d="M 42.746,41.143 32.383,41.5 l 5.6,8 z"/>
  <path d="M 38.083,50.9 42.742,59.357 32.383,58.8 Z"/>
  <path d="m 78.9,48.6 -1.2,1.6 1.2,1.6 1.9,-1.6 z"/>
  <path d="m 21.2,48.6 1.2,1.6 -1.2,1.6 -1.9,-1.6 z"/>
  <path d="M 66.3,61.8 91.9,73.3 82.8,61.8 Z"/>`;

function emblemGroupSvg({ transform = '', color = '#fdf0ea' } = {}) {
  const tf = transform ? ` transform="${escXml(transform)}"` : '';
  return `<g${tf} fill="${color}" stroke="${color}" stroke-width="1" stroke-linejoin="round">${EMBLEM_PATHS}\n</g>`;
}

export function renderSvgToPng(svg, width) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { loadSystemFonts: true, defaultFontFamily: 'DejaVu Sans' },
  });
  return resvg.render().asPng();
}

/**
 * Package PNG-encoded icon sizes into a standard multi-resolution .ico buffer.
 */
export function generateFaviconIco(entries) {
  const headerSize = 6;
  const dirEntrySize = 16;
  let offset = headerSize + entries.length * dirEntrySize;
  const chunks = [];

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  chunks.push(header);

  const dirBuffers = [];
  for (const { size, png } of entries) {
    const dir = Buffer.alloc(dirEntrySize);
    dir.writeUInt8(size >= 256 ? 0 : size, 0);
    dir.writeUInt8(size >= 256 ? 0 : size, 1);
    dir.writeUInt8(0, 2);
    dir.writeUInt8(0, 3);
    dir.writeUInt16LE(1, 4);
    dir.writeUInt16LE(32, 6);
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirBuffers.push(dir);
    offset += png.length;
  }

  chunks.push(...dirBuffers, ...entries.map((e) => Buffer.from(e.png)));
  return Buffer.concat(chunks);
}

/**
 * Generate raster favicons, Apple Touch icon, PWA icons, and favicon.ico from favicon.svg.
 */
export function generateSiteIcons(faviconSvg) {
  const favicon16 = renderSvgToPng(faviconSvg, 16);
  const favicon32 = renderSvgToPng(faviconSvg, 32);
  const icon192 = renderSvgToPng(faviconSvg, 192);
  const icon512 = renderSvgToPng(faviconSvg, 512);

  const appleSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 128 128">
  <rect width="128" height="128" fill="#020102"/>
  ${emblemGroupSvg({ transform: 'translate(14 14)', color: '#fdf0ea' })}
</svg>`;
  const appleTouchIcon = renderSvgToPng(appleSvg, 180);

  const faviconIco = generateFaviconIco([
    { size: 16, png: favicon16 },
    { size: 32, png: favicon32 },
  ]);

  return { favicon16, favicon32, appleTouchIcon, icon192, icon512, faviconIco };
}

/**
 * Render a 1200x630 PNG Open Graph card for top-level site pages (landing, about).
 */
export function generateSiteOgPng({
  title = SITE_NAME,
  subtitle = '',
  eyebrow = '',
  urlLabel = 'obviate.my.id',
}) {
  const isWordmarkOnly = !eyebrow && title.trim() === SITE_NAME;
  const titleLines = wrapLines(title || SITE_NAME, isWordmarkOnly ? 12 : 16, 2);
  const subtitleLines = wrapLines(subtitle, 36, 3);

  const pillWidth = eyebrow ? Math.max(76, eyebrow.trim().length * 12 + 32) : 0;
  const pillSvg = eyebrow
    ? `<g transform="translate(78, 86)">
    <rect width="${pillWidth}" height="34" fill="#0e0c0e" stroke="#7a604f" stroke-width="1.5"/>
    <text x="${pillWidth / 2}" y="22" text-anchor="middle" font-family="Liberation Mono, DejaVu Sans Mono, monospace" font-size="15" fill="#ffcda5" letter-spacing="1.5">${escXml(eyebrow.toUpperCase())}</text>
  </g>`
    : '';

  const titleSize = isWordmarkOnly ? 86 : 64;
  const titleStep = isWordmarkOnly ? 96 : 78;
  const titleStartY = eyebrow ? 196 : 210;
  const titleLetterSpacing = isWordmarkOnly ? 8 : -1;
  const titleSvg = titleLines
    .map(
      (line, i) =>
        `<text x="78" y="${titleStartY + i * titleStep}" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="${titleSize}" font-weight="700" fill="#fdf0ea" letter-spacing="${titleLetterSpacing}">${escXml(line)}</text>`,
    )
    .join('\n  ');

  const subtitleStartY = titleStartY + (titleLines.length - 1) * titleStep + 56;
  const subtitleSvg = subtitleLines
    .map(
      (line, i) =>
        `<text x="78" y="${subtitleStartY + i * 38}" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="27" fill="#cdbfb6">${escXml(line)}</text>`,
    )
    .join('\n  ');

  const cx = 920;
  const cy = 273;
  const rings = [
    { r: 84, width: 1.35, opacity: 0.45, angleDeg: -45, dotR: 3.8 },
    { r: 110.5, width: 1.2, opacity: 0.4, angleDeg: 135, dotR: 3.6 },
    { r: 134.7, width: 1.05, opacity: 0.35, angleDeg: 15, dotR: 3.4 },
    { r: 157.1, width: 0.9, opacity: 0.3, angleDeg: -65, dotR: 3.2 },
    { r: 177.6, width: 0.78, opacity: 0.25, angleDeg: -105, dotR: 3.0 },
    { r: 196.1, width: 0.65, opacity: 0.2, angleDeg: -135, dotR: 2.8 },
  ];
  const orbitalSvg = rings
    .map(({ r, width, opacity, angleDeg, dotR }) => {
      const rad = (angleDeg * Math.PI) / 180;
      const dx = (cx + r * Math.cos(rad)).toFixed(1);
      const dy = (cy + r * Math.sin(rad)).toFixed(1);
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#fdf0ea" stroke-opacity="${opacity}" stroke-width="${width}"/>
  <circle cx="${dx}" cy="${dy}" r="${dotR}" fill="#ffcda5"/>`;
    })
    .join('\n  ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#020102"/>
  <rect x="28" y="28" width="1144" height="574" fill="#0e0c0e" stroke="#4a372d" stroke-width="2"/>
  <rect x="28" y="28" width="10" height="574" fill="#ffcda5"/>
  ${orbitalSvg}
  ${emblemGroupSvg({ transform: `translate(${cx - 43} ${cy - 43}) scale(0.86)`, color: '#fdf0ea' })}
  ${pillSvg}
  ${titleSvg}
  ${subtitleSvg}
  <line x1="78" y1="518" x2="1128" y2="518" stroke="#4a372d" stroke-width="1.5"/>
  <text x="78" y="562" font-family="Liberation Mono, DejaVu Sans Mono, monospace" font-size="20" fill="#cdbfb6">${escXml(urlLabel)}</text>
  <text x="1128" y="564" text-anchor="end" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="24" font-weight="700" fill="#ffcda5" letter-spacing="5">${escXml(SITE_NAME)}</text>
</svg>`;

  return renderSvgToPng(svg, 1200);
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
  <text x="1084" y="564" text-anchor="end" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="26" font-weight="700" fill="#ffcda5" letter-spacing="5">${escXml(SITE_NAME)}</text>
  ${emblemGroupSvg({ transform: 'translate(1096 539) scale(0.32)', color: '#ffcda5' })}
</svg>`;

  return renderSvgToPng(svg, 1200);
}
