import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

/**
 * Menghasilkan PNG ikon industrial #121211 + bezel #363330 + dial #E07A2E
 * tanpa ketergantungan native canvas.
 */
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function createIndustrialIconPng(size) {
  const rows = [];
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.36;
  const innerR = size * 0.27;
  const borderWidth = Math.max(2, Math.floor(size * 0.03));

  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 4);
    row[0] = 0; // filter None
    for (let x = 0; x < size; x++) {
      const offset = 1 + x * 4;
      let r = 0x12;
      let g = 0x12;
      let b = 0x11;

      const isOuterFrame =
        x < borderWidth ||
        x >= size - borderWidth ||
        y < borderWidth ||
        y >= size - borderWidth;

      if (isOuterFrame) {
        r = 0x36;
        g = 0x33;
        b = 0x30;
      } else {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);

        // Ring speedometer
        if (dist <= outerR && dist >= innerR) {
          r = 0xe0;
          g = 0x7a;
          b = 0x2e;
        } else if (dist < innerR) {
          r = 0x1c;
          g = 0x1b;
          b = 0x19;
          // Jarum speedometer diagonal ke kanan-atas
          const angle = Math.atan2(dy, dx);
          if (dist > size * 0.05 && Math.abs(angle + Math.PI / 4) < 0.14) {
            r = 0xea;
            g = 0xe6;
            b = 0xdf;
          }
          // Poros tengah
          if (dist <= size * 0.06) {
            r = 0xe0;
            g = 0x7a;
            b = 0x2e;
          }
        }
      }

      row[offset] = r;
      row[offset + 1] = g;
      row[offset + 2] = b;
      row[offset + 3] = 255;
    }
    rows.push(row);
  }

  const raw = Buffer.concat(rows);
  const compressed = deflateSync(raw);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = join(process.cwd(), 'public', 'icons');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'icon-192.png'), createIndustrialIconPng(192));
writeFileSync(join(outDir, 'icon-512.png'), createIndustrialIconPng(512));
writeFileSync(join(outDir, 'apple-touch-icon.png'), createIndustrialIconPng(180));
console.log('Generated PNG icons in public/icons/');
