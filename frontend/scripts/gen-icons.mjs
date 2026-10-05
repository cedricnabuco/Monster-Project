// Gera os ícones do PWA a partir do SVG fonte (public/favicon.svg), usando sharp.
//
// Produz:
//   public/pwa-192x192.png        — ícone padrão 192
//   public/pwa-512x512.png        — ícone padrão 512 (também usado como maskable)
//   public/apple-touch-icon.png   — 180x180 para iOS (fundo preto, sem transparência)
//
// Como rodar:  node scripts/gen-icons.mjs
//
// Observação: o manifest (vite.config.ts) referencia pwa-512x512.png também como
// "maskable". Para o recorte maskable não cortar o desenho, o SVG já mantém as
// garras dentro da zona central segura (~80%), então o mesmo 512 serve bem.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import sharp from 'sharp'

const __dirname = dirname(fileURLToPath(import.meta.url))
const publicDir = join(__dirname, '..', 'public')
mkdirSync(publicDir, { recursive: true })

const svg = readFileSync(join(publicDir, 'favicon.svg'))

async function render(size, outName, { background } = {}) {
  let pipeline = sharp(svg, { density: 384 }).resize(size, size, {
    fit: 'contain',
    background: background ?? { r: 0, g: 0, b: 0, alpha: 0 },
  })
  if (background) {
    pipeline = pipeline.flatten({ background })
  }
  const buf = await pipeline.png().toBuffer()
  writeFileSync(join(publicDir, outName), buf)
  console.log('wrote', outName, `(${buf.length} bytes)`)
}

const BLACK = { r: 10, g: 10, b: 10 }

await render(192, 'pwa-192x192.png')
await render(512, 'pwa-512x512.png')
// Apple touch icon: iOS ignora transparência e canto arredondado, então achatamos
// sobre preto para não aparecer fundo branco.
await render(180, 'apple-touch-icon.png', { background: BLACK })

console.log('icons generated')
