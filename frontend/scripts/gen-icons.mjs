// One-off generator for placeholder PWA icons (solid black square with a
// neon-green border). Produces valid single-color PNGs with zero deps using
// Node's zlib. Run: node scripts/gen-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

function crc32(buf) {
  let c = ~0
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return (~c) >>> 0
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii')
  const lenBuf = Buffer.alloc(4)
  lenBuf.writeUInt32BE(data.length, 0)
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf])
}

function makePng(size) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // color type RGB
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const border = Math.max(2, Math.round(size * 0.08))
  const raw = Buffer.alloc((size * 3 + 1) * size)
  let pos = 0
  for (let y = 0; y < size; y++) {
    raw[pos++] = 0 // filter type none
    for (let x = 0; x < size; x++) {
      const edge =
        x < border || y < border || x >= size - border || y >= size - border
      if (edge) {
        raw[pos++] = 0x39
        raw[pos++] = 0xff
        raw[pos++] = 0x14
      } else {
        raw[pos++] = 0x05
        raw[pos++] = 0x05
        raw[pos++] = 0x05
      }
    }
  }

  const idat = deflateSync(raw)
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync('public', { recursive: true })
writeFileSync('public/pwa-192x192.png', makePng(192))
writeFileSync('public/pwa-512x512.png', makePng(512))
console.log('icons generated')
