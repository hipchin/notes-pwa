import sharp from 'sharp'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const svg = readFileSync(new URL('../public/icon.svg', import.meta.url))

await Promise.all(
  [192, 512].map((size) =>
    sharp(svg, { density: 384 })
      .resize(size, size)
      .png()
      .toFile(fileURLToPath(new URL(`../public/icon-${size}.png`, import.meta.url))),
  ),
)

console.log('Icons generated: icon-192.png, icon-512.png')
