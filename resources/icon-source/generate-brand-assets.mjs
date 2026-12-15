#!/usr/bin/env node
// Generates Pih's π-mark brand assets (SVG marks, app/classic/dev icons, tray templates, previews).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { PNG } from 'pngjs'
import { composeMacAppIconBitmap } from '../../src/main/window/desktop-integration/mac-app-icon-template.ts'
import {
  buildWindowsIcoFromPng,
  cropImage,
  decodePng,
  findOpaqueBounds,
  resizeImage,
  squareWithMargin
} from '../../config/scripts/desktop-distribution/windows/trim-windows-icon-source.mjs'

const scriptDir = import.meta.dirname
const projectDir = dirname(dirname(scriptDir))
const resourcesDir = join(projectDir, 'resources')

// Pi π glyph from `PiIcon` (pi.dev favicon, viewBox 0 0 800 800).
const PI_EVENODD =
  'M165.29 165.29 H517.36 V400 H400 V517.36 H282.65 V634.72 H165.29 Z M282.65 282.65 V400 H400 V282.65 Z'
const PI_BLOCK = 'M517.36 400 H634.72 V634.72 H517.36 Z'

function piPaths(fill = '#ffffff') {
  return `<path fill="${fill}" fill-rule="evenodd" d="${PI_EVENODD}" />
  <path fill="${fill}" d="${PI_BLOCK}" />`
}

function renderSvg(svg, width, height) {
  const dir = mkdtempSync(join(tmpdir(), 'pih-brand-'))
  const svgPath = join(dir, 'asset.svg')
  const pngPath = join(dir, 'asset.png')
  try {
    writeFileSync(svgPath, svg)
    execFileSync(
      'sips',
      ['-s', 'format', 'png', '--resampleWidth', String(width), svgPath, '--out', pngPath],
      {
        stdio: 'pipe'
      }
    )
    const image = decodePng(readFileSync(pngPath))
    if (image.width === width && image.height === height) {
      return image
    }
    return resizeImage(image, width, height)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function writePng(path, image) {
  const png = new PNG({ width: image.width, height: image.height })
  png.data.set(image.data)
  writeFileSync(path, PNG.sync.write(png))
}

function writeText(path, text) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text.endsWith('\n') ? text : `${text}\n`)
}

function renderLogoAssets() {
  const exactSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <title>Pih</title>
  ${piPaths()}
</svg>`
  writeText(join(resourcesDir, 'logo.svg'), exactSvg)
  writeText(join(projectDir, 'docs', 'site', 'public', 'docs', 'logo.svg'), exactSvg)

  const markSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="128" height="128">
  <title>Pih</title>
  <rect width="800" height="800" rx="180" fill="#0b0c0e" />
  <g transform="translate(-60 -60) scale(1.15)">
    ${piPaths()}
  </g>
</svg>`
  writeText(join(projectDir, 'docs', 'assets', 'pih-mark.svg'), markSvg)

  const composerSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <title>Pih</title>
  <g transform="translate(-24 -24) scale(1.34)">
    ${piPaths()}
  </g>
</svg>`
  writeText(join(scriptDir, 'icon.icon', 'Assets', 'logo.svg'), composerSvg)
}

function renderClassicIcon() {
  const tileSide = 824
  const tileSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 824 824" width="824" height="824">
  <title>Pih</title>
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4a4a4a" />
      <stop offset="0.55" stop-color="#262626" />
      <stop offset="1" stop-color="#0c0c0c" />
    </linearGradient>
  </defs>
  <rect width="824" height="824" fill="url(#g)" />
  <rect x="14" y="14" width="796" height="796" rx="200" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="4" />
  <g transform="translate(-16 -16) scale(1.07)">
    ${piPaths()}
  </g>
</svg>`
  const tile = renderSvg(tileSvg, tileSide, tileSide)
  const composed = composeMacAppIconBitmap(tile.data, { side: 1024, tileOffset: 100, tileSide })
  const icon = { width: 1024, height: 1024, data: composed }
  writePng(join(resourcesDir, 'build', 'icon.png'), icon)
  writePng(join(resourcesDir, 'icon.png'), resizeImage(icon, 256, 256))
  writeFileSync(
    join(resourcesDir, 'build', 'icon.ico'),
    buildWindowsIcoFromPng(PNG.sync.write(pngOf(icon)))
  )

  const iconset = join(scriptDir, 'icon.iconset')
  mkdirSync(iconset, { recursive: true })
  const entries = [
    ['icon_16x16.png', 16, true],
    ['icon_16x16@2x.png', 32, true],
    ['icon_32x32.png', 32, true],
    ['icon_32x32@2x.png', 64, true],
    ['icon_128x128.png', 128, false],
    ['icon_128x128@2x.png', 256, false],
    ['icon_256x256.png', 256, false],
    ['icon_256x256@2x.png', 512, false],
    ['icon_512x512.png', 512, false],
    ['icon_512x512@2x.png', 1024, false]
  ]
  const bounds = findOpaqueBounds(icon, 24)
  const cropped = squareWithMargin(cropImage(icon, bounds), 0)
  for (const [name, size, trim] of entries) {
    const source = trim ? cropped : icon
    writePng(join(iconset, name), resizeImage(source, size, size))
  }
  execFileSync(
    'iconutil',
    ['-c', 'icns', iconset, '-o', join(resourcesDir, 'build', 'icon.icns')],
    {
      stdio: 'pipe'
    }
  )
  rmSync(iconset, { recursive: true, force: true })
  return icon
}

function pngOf(image) {
  const png = new PNG({ width: image.width, height: image.height })
  png.data.set(image.data)
  return png
}

function compositeOver(base, overlay) {
  const out = { width: base.width, height: base.height, data: Buffer.from(base.data) }
  for (let i = 0; i < out.data.length; i += 4) {
    const a = overlay.data[i + 3] / 255
    if (a === 0) {
      continue
    }
    for (let c = 0; c < 3; c++) {
      out.data[i + c] = Math.round(overlay.data[i + c] * a + out.data[i + c] * (1 - a))
    }
    out.data[i + 3] = Math.round(overlay.data[i + 3] + out.data[i + 3] * (1 - a))
  }
  return out
}

function renderDevIcons(classicIcon) {
  const base = resizeImage(classicIcon, 256, 256)
  const badgeSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
  <title>Pih dev</title>
  <circle cx="194" cy="194" r="45" fill="#e8802a" stroke="#ffffff" stroke-width="3" />
  <text x="194" y="214" text-anchor="middle" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="58" font-weight="700" fill="#ffffff">D</text>
</svg>`
  const badge = renderSvg(badgeSvg, 256, 256)
  const dev = compositeOver(base, badge)
  writePng(join(resourcesDir, 'icon-dev.png'), dev)
  writePng(join(resourcesDir, 'icon-dev-mac.png'), dev)
}

function renderAppIcons() {
  const blueSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <title>Pih Blue</title>
  <defs>
    <linearGradient id="b" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#86b9ff" />
      <stop offset="0.55" stop-color="#4f8cf6" />
      <stop offset="1" stop-color="#2d5fe4" />
    </linearGradient>
  </defs>
  <rect x="52" y="52" width="920" height="920" rx="210" fill="url(#b)" />
  <rect x="66" y="66" width="892" height="892" rx="198" fill="none" stroke="#ffffff" stroke-opacity="0.28" stroke-width="5" />
  <g transform="translate(72 72) scale(1.1)">
    ${piPaths()}
  </g>
</svg>`
  const blue = renderSvg(blueSvg, 1024, 1024)
  writePng(join(resourcesDir, 'app-icons', 'pih-blue.png'), blue)

  const watercolorSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <title>Pih Watercolor</title>
  <defs>
    <radialGradient id="a" cx="24%" cy="20%" r="75%">
      <stop offset="0" stop-color="#8bd8ff" />
      <stop offset="0.55" stop-color="#4c6fe0" />
      <stop offset="1" stop-color="#3343a8" />
    </radialGradient>
    <radialGradient id="b" cx="78%" cy="18%" r="62%">
      <stop offset="0" stop-color="#b2a4ff" stop-opacity="0.85" />
      <stop offset="0.55" stop-color="#5b63dc" stop-opacity="0.4" />
      <stop offset="1" stop-color="#5b63dc" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="c" cx="50%" cy="86%" r="60%">
      <stop offset="0" stop-color="#3fd0c4" stop-opacity="0.9" />
      <stop offset="0.6" stop-color="#3992b8" stop-opacity="0.35" />
      <stop offset="1" stop-color="#3992b8" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect x="52" y="52" width="920" height="920" rx="210" fill="url(#a)" />
  <rect x="52" y="52" width="920" height="920" rx="210" fill="url(#b)" />
  <rect x="52" y="52" width="920" height="920" rx="210" fill="url(#c)" />
  <rect x="66" y="66" width="892" height="892" rx="198" fill="none" stroke="#ffffff" stroke-opacity="0.32" stroke-width="5" />
  <g transform="translate(72 72) scale(1.1)">
    ${piPaths()}
  </g>
</svg>`
  const watercolor = renderSvg(watercolorSvg, 1024, 1024)
  writePng(join(resourcesDir, 'app-icons', 'pih-watercolor.png'), watercolor)

  const macTileSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 824 824" width="824" height="824">
  <title>Pih Watercolor</title>
  <defs>
    <radialGradient id="a" cx="24%" cy="20%" r="75%">
      <stop offset="0" stop-color="#8bd8ff" />
      <stop offset="0.55" stop-color="#4c6fe0" />
      <stop offset="1" stop-color="#3343a8" />
    </radialGradient>
    <radialGradient id="b" cx="78%" cy="18%" r="62%">
      <stop offset="0" stop-color="#b2a4ff" stop-opacity="0.85" />
      <stop offset="0.55" stop-color="#5b63dc" stop-opacity="0.4" />
      <stop offset="1" stop-color="#5b63dc" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="c" cx="50%" cy="86%" r="60%">
      <stop offset="0" stop-color="#3fd0c4" stop-opacity="0.9" />
      <stop offset="0.6" stop-color="#3992b8" stop-opacity="0.35" />
      <stop offset="1" stop-color="#3992b8" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="824" height="824" fill="url(#a)" />
  <rect width="824" height="824" fill="url(#b)" />
  <rect width="824" height="824" fill="url(#c)" />
  <rect x="14" y="14" width="796" height="796" rx="200" fill="none" stroke="#ffffff" stroke-opacity="0.32" stroke-width="4" />
  <g transform="translate(-16 -16) scale(1.07)">
    ${piPaths()}
  </g>
</svg>`
  const macTile = renderSvg(macTileSvg, 824, 824)
  const macComposed = composeMacAppIconBitmap(macTile.data, {
    side: 1024,
    tileOffset: 100,
    tileSide: 824
  })
  writePng(join(resourcesDir, 'app-icons', 'pih-watercolor-mac.png'), {
    width: 1024,
    height: 1024,
    data: macComposed
  })

  const previewDir = join(projectDir, 'src', 'renderer', 'src', 'assets', 'app-icons')
  writePng(join(previewDir, 'pih-blue-preview.png'), resizeImage(blue, 256, 256))
  writePng(join(previewDir, 'pih-watercolor-preview.png'), resizeImage(watercolor, 256, 256))
  for (const stale of ['pih-blue-preview.webp', 'pih-watercolor-preview.webp']) {
    const path = join(previewDir, stale)
    if (existsSync(path)) {
      rmSync(path)
    }
  }
}

function renderTrayIcons() {
  const traySvg = (
    size
  ) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="140 140 520 520" width="${size}" height="${size}">
  <title>Pih</title>
  ${piPaths('#000000')}
</svg>`
  const dir = join(resourcesDir, 'tray')
  writePng(join(dir, 'pih-menu-barTemplate.png'), renderSvg(traySvg(22), 22, 22))
  writePng(join(dir, 'pih-menu-barTemplate@2x.png'), renderSvg(traySvg(44), 44, 44))
}

renderLogoAssets()
const classicIcon = renderClassicIcon()
renderDevIcons(classicIcon)
renderAppIcons()
renderTrayIcons()
console.log('Generated Pih π brand assets.')
