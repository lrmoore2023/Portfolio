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

// ---- resize: one artboard, four aspect ratios, layers re-laid-out each time
const FORMATS = [
  { label: '4:5', w: 480, h: 600, layers: [[0.08, 0.08, 0.5, 0.1], [0.08, 0.36, 0.84, 0.3], [0.5, 0.06, 0.42, 0.26], [0.08, 0.72, 0.4, 0.2], [0.62, 0.8, 0.3, 0.1]] },
  { label: '16:9', w: 640, h: 360, layers: [[0.05, 0.1, 0.26, 0.12], [0.05, 0.3, 0.5, 0.42], [0.62, 0.1, 0.32, 0.5], [0.72, 0.5, 0.24, 0.4], [0.05, 0.8, 0.2, 0.1]] },
  { label: '1:1', w: 520, h: 520, layers: [[0.08, 0.08, 0.4, 0.1], [0.08, 0.3, 0.84, 0.28], [0.54, 0.06, 0.38, 0.2], [0.5, 0.62, 0.42, 0.3], [0.08, 0.82, 0.3, 0.1]] },
  { label: '9:16', w: 360, h: 640, layers: [[0.1, 0.06, 0.6, 0.07], [0.1, 0.2, 0.8, 0.2], [0.1, 0.44, 0.8, 0.24], [0.3, 0.7, 0.6, 0.18], [0.1, 0.9, 0.36, 0.05]] },
]
function resize(ctx, t, W, H) {
  const seg = LOOP / FORMATS.length
  const i = Math.floor(t / seg) % FORMATS.length
  const k = ease(Math.min(1, ((t % seg) / seg) / 0.45))
  const a = FORMATS[i], b = FORMATS[(i + 1) % FORMATS.length]
  // hold on `a` for the back half of the previous segment: morph a→b up front
  const w = lerp(a.w, b.w, k), h = lerp(a.h, b.h, k)
  const x = (W - w) / 2, y = (H - h) / 2

  // pasteboard guides through the artboard edges
  ctx.strokeStyle = `rgba(${PAPER}, 0.07)`
  ctx.lineWidth = 1
  ctx.beginPath()
  for (const gx of [x, x + w]) { ctx.moveTo(Math.round(gx) + 0.5, 0); ctx.lineTo(Math.round(gx) + 0.5, H) }
  for (const gy of [y, y + h]) { ctx.moveTo(0, Math.round(gy) + 0.5); ctx.lineTo(W, Math.round(gy) + 0.5) }
  ctx.stroke()

  ctx.fillStyle = '#191918'
  ctx.fillRect(x, y, w, h)
  a.layers.forEach((la, n) => {
    const lb = b.layers[n]
    const r = la.map((v, j) => lerp(v, lb[j], k))
    const lx = x + r[0] * w, ly = y + r[1] * h, lw = r[2] * w, lh = r[3] * h
    if (n === 1) { ctx.fillStyle = `rgba(${PAPER}, 0.92)`; ctx.fillRect(lx, ly, lw, lh) }
    else if (n === 2 || n === 3) {
      ctx.fillStyle = `rgba(${PAPER}, ${n === 2 ? 0.2 : 0.11})`; ctx.fillRect(lx, ly, lw, lh)
      ctx.strokeStyle = `rgba(${PAPER}, 0.4)`; ctx.strokeRect(lx + 0.5, ly + 0.5, lw - 1, lh - 1)
    } else { ctx.fillStyle = `rgba(${PAPER}, 0.5)`; ctx.fillRect(lx, ly, lw, lh) }
  })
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
  ctx.fillText(`${Math.round(w * 3)} × ${Math.round(h * 3)}`, W / 2, y + h + 34)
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

export function drawCover(canvas, name, t) {
  const ctx = canvas.getContext('2d')
  const W = canvas.width, H = canvas.height
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  SCENES[name](ctx, ((t % LOOP) + LOOP) % LOOP, W, H)
  ctx.restore()
}
