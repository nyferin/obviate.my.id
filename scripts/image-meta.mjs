import fs from 'node:fs';
import path from 'node:path';

function readPngSize(buf) {
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function readGifSize(buf) {
  if (buf.length < 10 || buf.toString('ascii', 0, 3) !== 'GIF') return null;
  return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
}

function readWebpSize(buf) {
  if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
    return null;
  }
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X' && buf.length >= 30) {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height };
  }
  if (chunk === 'VP8L' && buf.length >= 25) {
    const b0 = buf[21];
    const b1 = buf[22];
    const b2 = buf[23];
    const b3 = buf[24];
    const width = 1 + (((b1 & 0x3f) << 8) | b0);
    const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
    return { width, height };
  }
  if (chunk === 'VP8 ' && buf.length >= 30) {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  return null;
}

function readJpegSize(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 3 < buf.length) {
    if (buf[i] !== 0xff) {
      i++;
      continue;
    }
    const marker = buf[i + 1];
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    if (i + 3 >= buf.length) break;
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) break;
    if ((marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf)) {
      if (i + 8 < buf.length) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
    }
    i += 2 + len;
  }
  return null;
}

/**
 * Inspect a local image file inside `postDir` for dimensions and sibling .avif/.webp files.
 */
export function inspectLocalImage(postDir, relPath) {
  if (!postDir || !relPath) return null;
  const cleanRel = relPath.split(/[?#]/)[0];
  if (!cleanRel || /^([a-z][a-z0-9+.-]*:|\/|#)/i.test(cleanRel)) return null;
  const root = path.resolve(postDir);
  const full = path.resolve(root, cleanRel);
  if (full !== root && !full.startsWith(root + path.sep)) return null;
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return null;

  let dims = null;
  try {
    const buf = fs.readFileSync(full);
    dims = readPngSize(buf) || readGifSize(buf) || readWebpSize(buf) || readJpegSize(buf);
  } catch {
    dims = null;
  }

  const parsed = path.parse(full);
  const extLower = parsed.ext.toLowerCase();
  const avifPath = path.join(parsed.dir, `${parsed.name}.avif`);
  const webpPath = path.join(parsed.dir, `${parsed.name}.webp`);

  const relParsed = path.posix.parse(cleanRel.replace(/\\/g, '/'));
  const relDir = relParsed.dir ? `${relParsed.dir}/` : '';

  return {
    width: dims?.width || null,
    height: dims?.height || null,
    avif: extLower !== '.avif' && fs.existsSync(avifPath) ? `${relDir}${relParsed.name}.avif` : '',
    webp: extLower !== '.webp' && fs.existsSync(webpPath) ? `${relDir}${relParsed.name}.webp` : '',
  };
}
