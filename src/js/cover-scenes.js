// Deterministic canvas scenes for the research-case covers. Each is a pure
// function of t (seconds) and exactly periodic over LOOP, so an offline capture
// (scripts/capture-covers.mjs via the ?cover=<name> dev harness) loops seamlessly.
// Compositions keep their subject in the centre so the same clip survives both
// the 4:3 / 3:4 grid crops and the 16:9 case hero.
export const LOOP = 8
const INK = '#121211'
const PAPER = '245, 243, 244'
const TAU = Math.PI * 2
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
const lerp = (a, b, k) => a + (b - a) * k

// ---- resize: real campaign ads, each shown in the two shapes a designer made.
// The frame changes shape inside a pair and holds its shape between pairs, so
// the only thing that moves at any moment is either the layout or the ad.
const ADS = ['redheads-9x16', 'redheads-1x1', 'sleep-1x1', 'sleep-16x9', 'audio-16x9', 'audio-9x16', 'brandfirst-mobile', 'brandfirst-tablet']
const adImgs = []
function loadAds() {
  return Promise.all(ADS.map((n, i) => new Promise((res, rej) => {
    const im = new Image()
    im.onload = () => { adImgs[i] = im; res() }
    im.onerror = rej
    im.src = `/projects/resize/ads/${n}.webp`
  })))
}
const fitBox = (im) => {
  const a = im.naturalWidth / im.naturalHeight
  // the 3:4 grid card only shows the middle ~640 px of the 1600-wide frame
  const h = Math.min(560, 480 / a)
  return [h * a, h]
}
function coverDraw(ctx, im, x, y, w, h, alpha) {
  const s = Math.max(w / im.naturalWidth, h / im.naturalHeight)
  const sw = w / s, sh = h / s
  ctx.globalAlpha = alpha
  ctx.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, w, h)
  ctx.globalAlpha = 1
}
function resize(ctx, t, W, H) {
  if (adImgs.length < ADS.length) return
  const seg = LOOP / ADS.length
  const i = Math.floor(t / seg) % ADS.length
  // hold for the first 45% of the segment, then move to the next image
  const k = ease(Math.max(0, Math.min(1, ((t % seg) / seg - 0.45) / 0.55)))
  const A = adImgs[i], B = adImgs[(i + 1) % ADS.length]
  const [aw, ah] = fitBox(A), [bw, bh] = fitBox(B)
  const w = lerp(aw, bw, k), h = lerp(ah, bh, k)
  const x = (W - w) / 2, y = (H - h) / 2 - 12

  // pasteboard guides through the artboard edges
  ctx.strokeStyle = `rgba(${PAPER}, 0.08)`
  ctx.lineWidth = 1
  ctx.beginPath()
  for (const gx of [x, x + w]) { ctx.moveTo(Math.round(gx) + 0.5, 0); ctx.lineTo(Math.round(gx) + 0.5, H) }
  for (const gy of [y, y + h]) { ctx.moveTo(0, Math.round(gy) + 0.5); ctx.lineTo(W, Math.round(gy) + 0.5) }
  ctx.stroke()

  coverDraw(ctx, A, x, y, w, h, 1)
  if (k > 0) coverDraw(ctx, B, x, y, w, h, k)

  // selection frame + handles
  ctx.strokeStyle = `rgba(${PAPER}, 0.9)`
  ctx.lineWidth = 1.5
  ctx.strokeRect(x, y, w, h)
  ctx.fillStyle = INK
  for (const [hx, hy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.fillRect(hx - 5, hy - 5, 10, 10)
    ctx.strokeRect(hx - 5, hy - 5, 10, 10)
  }
  ctx.fillStyle = `rgba(${PAPER}, 0.6)`
  ctx.font = '500 15px "Cascadia Mono", Consolas, monospace'
  ctx.textAlign = 'center'
  const cur = k < 0.5 ? A : B
  ctx.fillText(`${cur.naturalWidth} × ${cur.naturalHeight}`, W / 2, y + h + 34)
}

// ---- artist LoRAs: ridgelines of a signal that keeps changing character
function lora(ctx, t, W, H) {
  const rows = 34, top = 150, gap = (H - 300) / (rows - 1)
  const ph = (t / LOOP) * TAU
  ctx.lineWidth = 1.5
  for (let r = 0; r < rows; r++) {
    const y0 = top + r * gap
    const u = r / (rows - 1)
    ctx.beginPath()
    ctx.moveTo(0, y0)
    for (let x = 0; x <= W; x += 4) {
      const v = (x - W / 2) / 330
      const env = Math.exp(-v * v * (1.1 + 0.6 * Math.sin(ph + u * 5)))
      const n = Math.sin(v * 9 + u * 14 + ph * 2) * 0.5
        + Math.sin(v * 21 - u * 9 - ph * 3) * 0.3
        + Math.sin(v * 37 + u * 31 + ph) * 0.2 * (0.5 + 0.5 * Math.sin(ph + u * TAU))
      const amp = 62 * env * (0.45 + 0.55 * Math.abs(Math.sin(u * 3.1 + ph)))
      ctx.lineTo(x, y0 - Math.abs(n) * amp - env * 8)
    }
    ctx.lineTo(W, y0)
    ctx.lineTo(W, y0 + gap + 2); ctx.lineTo(0, y0 + gap + 2); ctx.closePath()
    ctx.fillStyle = INK
    ctx.fill()
    ctx.strokeStyle = `rgba(${PAPER}, ${0.28 + 0.62 * Math.sin(u * Math.PI)})`
    ctx.beginPath()
    for (let x = 0; x <= W; x += 4) {
      const v = (x - W / 2) / 330
      const env = Math.exp(-v * v * (1.1 + 0.6 * Math.sin(ph + u * 5)))
      const n = Math.sin(v * 9 + u * 14 + ph * 2) * 0.5
        + Math.sin(v * 21 - u * 9 - ph * 3) * 0.3
        + Math.sin(v * 37 + u * 31 + ph) * 0.2 * (0.5 + 0.5 * Math.sin(ph + u * TAU))
      const amp = 62 * env * (0.45 + 0.55 * Math.abs(Math.sin(u * 3.1 + ph)))
      const y = y0 - Math.abs(n) * amp - env * 8
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
}

// ---- MiniMax: one long sequence, eight lanes working through it at once
function minimax(ctx, t, W, H) {
  const lanes = 8, cols = 44, cell = 15, gapX = 6, gapY = 26
  const gw = cols * cell + (cols - 1) * gapX
  const gh = lanes * cell + (lanes - 1) * gapY
  const x0 = (W - gw) / 2, y0 = (H - gh) / 2
  const fill = Math.min(1, t / 5)                 // 0–5 s: fill
  const fade = t > 6.4 ? 1 - (t - 6.4) / 1.6 : 1   // 6.4–8 s: clear
  for (let l = 0; l < lanes; l++) {
    const lag = ((l * 5) % lanes) / lanes * 0.12   // lanes finish slightly apart
    const done = Math.max(0, Math.min(1, (fill - lag) / (1 - 0.12))) * cols
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * (cell + gapX), y = y0 + l * (cell + gapY)
      const lit = Math.max(0, Math.min(1, done - c))
      ctx.strokeStyle = `rgba(${PAPER}, 0.16)`
      ctx.lineWidth = 1
      ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1)
      if (lit > 0) {
        const head = done - c < 1.5 ? 1 : 0.78
        ctx.fillStyle = `rgba(${PAPER}, ${lit * head * fade})`
        ctx.fillRect(x, y, cell, cell)
      }
    }
  }
}

export const SCENES = { resize, 'artist-lora': lora, minimax }

// scenes that draw images need them loaded before the first frame
export const preloadCover = (name) => (name === 'resize' ? loadAds() : Promise.resolve())

export function drawCover(canvas, name, t) {
  const ctx = canvas.getContext('2d')
  const W = canvas.width, H = canvas.height
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  SCENES[name](ctx, ((t % LOOP) + LOOP) % LOOP, W, H)
  ctx.restore()
}
