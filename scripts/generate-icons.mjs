import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

function createCrcTable() {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
}

const crcTable = createCrcTable();
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = data.length;
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(len, 0);

  const crcData = Buffer.concat([typeBuf, data]);
  const crcVal = crc32(crcData);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crcVal, 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function generatePng(width, height, isMaskable = false) {
  const header = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 6; // RGBA
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace
  const ihdrChunk = makeChunk('IHDR', ihdrData);

  // Raw pixels
  const rowSize = 1 + width * 4;
  const rawData = Buffer.alloc(height * rowSize);

  const cx = width / 2;
  const cy = height / 2;
  const radius = isMaskable ? width * 0.45 : width * 0.42;
  const innerRadius = radius * 0.75;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowSize;
    rawData[rowOffset] = 0; // Filter: None

    for (let x = 0; x < width; x++) {
      const pxOffset = rowOffset + 1 + x * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Deep navy background: #0B1930 -> 11, 25, 48
      let r = 11;
      let g = 25;
      let b = 48;
      let a = 255;

      if (!isMaskable) {
        // Rounded squircle background
        const cornerDist = Math.max(Math.abs(dx), Math.abs(dy)) + Math.min(Math.abs(dx), Math.abs(dy)) * 0.35;
        if (cornerDist > width * 0.48) {
          a = 0;
        }
      }

      if (a > 0) {
        // Draw branded letter "S" / Monogram graphic
        // Outer glowing ring
        if (dist >= innerRadius && dist <= radius) {
          // Gradient between medium blue (#174A78) and electric blue (#0067f4)
          r = Math.round(23 + (0 - 23) * ((x / width)));
          g = Math.round(74 + (103 - 74) * ((y / height)));
          b = Math.round(120 + (244 - 120) * ((x / width)));
        } else if (dist < innerRadius) {
          // Central emblem: STALO geometric letter S shape
          const normX = dx / innerRadius;
          const normY = dy / innerRadius;

          // Stylized curved graphic ribbon
          const inUpperLoop = (normY < -0.15 && normY > -0.7) && Math.abs(normX) < 0.65;
          const inLowerLoop = (normY > 0.15 && normY < 0.7) && Math.abs(normX) < 0.65;
          const inCenterSlash = Math.abs(normY + normX * 0.9) < 0.22 && Math.abs(normX) < 0.6;

          if (inUpperLoop || inLowerLoop || inCenterSlash) {
            // High contrast white-blue (#DCE8F2 / #0067f4)
            if (Math.abs(normX) > 0.35 || Math.abs(normY) > 0.45) {
              r = 0; g = 103; b = 244; // #0067f4
            } else {
              r = 220; g = 232; b = 242; // #DCE8F2
            }
          }
        }
      }

      rawData[pxOffset] = r;
      rawData[pxOffset + 1] = g;
      rawData[pxOffset + 2] = b;
      rawData[pxOffset + 3] = a;
    }
  }

  const deflated = zlib.deflateSync(rawData, { level: 9 });
  const idatChunk = makeChunk('IDAT', deflated);
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([header, ihdrChunk, idatChunk, iendChunk]);
}

const publicDir = path.resolve('public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

// Write PNG icons
fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), generatePng(192, 192, false));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), generatePng(512, 512, false));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), generatePng(512, 512, true));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), generatePng(180, 180, false));
fs.writeFileSync(path.join(publicDir, 'favicon.ico'), generatePng(32, 32, false));

console.log('PNG icons generated successfully.');
