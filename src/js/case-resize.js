// "One Ad, Every Size" demo band. A canned walkthrough of one real run:
// the renders, the candidate pool and the layer plan are real outputs; the
// pacing is compressed (the real run took ~6 minutes). No scores are shown —
// the selector's contribution is the shortlist, the person makes the call.
//
// Same contract as the other case widgets: feature-detect, own every
// listener/timer, clean up in destroy().
const POOL = '/projects/resize/pool/'
const LAYER = '/projects/resize/layers/'
const W = 1820
const H = 1024

// shortlist as the reward model returned it (three of the nine legal candidates)
const SHORTLIST = ['cand-004', 'cand-007', 'cand-003']
const OTHER = ['cand-001', 'cand-006', 'cand-008', 'cand-000', 'cand-005', 'cand-002']
const DRAWS = ['draw-000', 'draw-012', 'draw-024', 'draw-036', 'draw-048', 'draw-059']
const COUNT = 15

// the editable plan belongs to the first shortlisted layout (target boxes
// on the 1820×1024 artboard, painted z-ascending)
const LAYERS = [
  { id: 'bg', role: 'background', z: 0, box: [0, 0, 1820, 1024], img: 'bg.webp', locked: true },
  { id: 'l7', role: 'text 2', z: 4, box: [124, 833, 356, 957], img: '6.webp' },
  { id: 'l6', role: 'text 1', z: 5, box: [115, 60, 415, 270], img: '5.webp' },
  { id: 'l1', role: 'headline', z: 6, box: [69, 306, 871, 714], img: '0.webp' },
  { id: 'l4', role: 'subject 1', z: 7, box: [1272, 78, 1768, 482], img: '3.webp' },
  { id: 'l2', role: 'subject 2', z: 8, box: [1170, 586, 1630, 934], img: '1.webp' },
  { id: 'l3', role: 'subject 3', z: 9, box: [1233, 520, 1567, 1000], img: '2.webp' },
  { id: 'l5', role: 'subject 4', z: 10, box: [1336, 9, 1704, 551], img: '4.webp' },
]

export function initResizeCase(panel, reducedMotion) {
  const root = panel.querySelector('[data-rz]')
  if (!root) return { destroy() {} }

  const q = (s) => root.querySelector(s)
  const screens = [...root.querySelectorAll('[data-rz-screen]')]
  const grid = q('[data-rz-grid]')
  const status = q('[data-rz-status]')
  const count = q('[data-rz-count]')
  const scan = q('[data-rz-scan]')
  const champ = q('[data-rz-champ]')
  const runners = q('[data-rz-runners]')
  const artboard = q('[data-rz-artboard]')
  const scaler = q('[data-rz-scaler]')
  const canvas = q('[data-rz-canvas]')
  const list = q('[data-rz-layers]')

  const ac = new AbortController()
  const on = (el, ev, fn) => el.addEventListener(ev, fn, { signal: ac.signal })
  let alive = true
  let running = false
  let scale = 1
  const timers = new Set()
  const wait = (ms) => new Promise((res) => {
    const t = setTimeout(() => { timers.delete(t); res() }, reducedMotion ? Math.min(ms, 80) : ms)
    timers.add(t)
  })
  const show = (name) => screens.forEach((s) => s.classList.toggle('is-active', s.dataset.rzScreen === name))

  // finalists spread through the grid, the rest fill the gaps
  function buildPool() {
    const slots = new Array(COUNT).fill(null)
    ;[1, 7, 12].forEach((at, i) => { slots[at] = SHORTLIST[i] })
    const rest = [...OTHER, ...DRAWS]
    return slots.map((s) => s || rest.shift())
  }

  async function run() {
    if (running) return
    running = true
    show('pool')
    grid.replaceChildren()
    const tiles = buildPool().map((name) => {
      const el = document.createElement('div')
      el.className = 'cs-rz-tile'
      el.dataset.name = name
      el.innerHTML = `<img src="${POOL}${name}.webp" alt="" decoding="async">`
      grid.appendChild(el)
      return el
    })
    status.textContent = 'Drafting layouts'
    for (let i = 0; i < tiles.length && alive; i++) {
      tiles[i].classList.add('is-in')
      count.textContent = `${String(i + 1).padStart(2, '0')} / ${COUNT}`
      await wait(260)
    }
    if (!alive) return
    await wait(500)
    status.textContent = 'Scoring candidates'
    scan.classList.remove('is-run'); void scan.offsetWidth; scan.classList.add('is-run')
    await wait(1900)
    if (!alive) return
    tiles.forEach((t) => t.classList.add('is-cut'))
    await wait(450)
    for (let i = 0; i < SHORTLIST.length && alive; i++) {
      const el = tiles.find((t) => t.dataset.name === SHORTLIST[i])
      el.classList.remove('is-cut')
      el.classList.add('is-pick')
      status.textContent = 'Shortlisting'
      count.textContent = `${i + 1} / ${SHORTLIST.length}`
      await wait(620)
    }
    if (!alive) return
    status.textContent = 'Shortlisted'
    await wait(1200)
    if (!alive) return
    buildPick()
    show('pick')
    running = false
  }

  function select(i) {
    champ.src = `${POOL}${SHORTLIST[i]}.webp`
    runners.querySelectorAll('.cs-rz-runner').forEach((r, k) => r.classList.toggle('is-on', k === i))
    // only the first layout ships with its layer plan
    q('[data-rz-edit]').hidden = i !== 0
  }
  function buildPick() {
    runners.replaceChildren()
    SHORTLIST.forEach((name, i) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'cs-rz-runner'
      b.setAttribute('data-cursor', '')
      b.setAttribute('aria-label', `Show shortlisted layout ${i + 1}`)
      b.innerHTML = `<img src="${POOL}${name}.webp" alt="" width="1456" height="819">`
      on(b, 'click', () => select(i))
      runners.appendChild(b)
    })
    select(0)
  }

  // ---------- editor ----------
  function selectLayer(id) {
    artboard.querySelectorAll('.cs-rz-layer').forEach((e) => e.classList.toggle('is-sel', e.dataset.id === id))
    list.querySelectorAll('li').forEach((e) => e.classList.toggle('is-sel', e.dataset.id === id))
  }
  function drag(el, onMove) {
    return (e) => {
      if (e.button !== 0) return
      e.preventDefault(); e.stopPropagation()
      selectLayer(el.closest('.cs-rz-layer').dataset.id)
      const sx = e.clientX, sy = e.clientY
      const layer = el.closest('.cs-rz-layer')
      const o = { x: parseFloat(layer.style.left), y: parseFloat(layer.style.top), w: parseFloat(layer.style.width), h: parseFloat(layer.style.height) }
      const move = (ev) => onMove(layer, o, (ev.clientX - sx) / scale, (ev.clientY - sy) / scale)
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
    }
  }
  const moveLayer = (layer, o, dx, dy) => {
    layer.style.left = `${Math.round(Math.max(0, Math.min(o.x + dx, W - o.w)))}px`
    layer.style.top = `${Math.round(Math.max(0, Math.min(o.y + dy, H - o.h)))}px`
  }
  // aspect-locked resize anchored at the opposite corner, clamped to the artboard
  const resizeLayer = (pos) => (layer, o, dx, dy) => {
    const east = pos.includes('e'), south = pos.includes('s')
    const sw = (o.w + (east ? dx : -dx)) / o.w
    const sh = (o.h + (south ? dy : -dy)) / o.h
    const maxW = east ? W - o.x : o.x + o.w
    const maxH = south ? H - o.y : o.y + o.h
    let s = Math.abs(sw - 1) >= Math.abs(sh - 1) ? sw : sh
    s = Math.max(40 / Math.min(o.w, o.h), Math.min(s, maxW / o.w, maxH / o.h))
    const w = o.w * s, h = o.h * s
    layer.style.width = `${Math.round(w)}px`
    layer.style.height = `${Math.round(h)}px`
    layer.style.left = `${Math.round(east ? o.x : o.x + o.w - w)}px`
    layer.style.top = `${Math.round(south ? o.y : o.y + o.h - h)}px`
  }

  function fit() {
    scale = Math.min((canvas.clientWidth - 24) / W, (canvas.clientHeight - 24) / H)
    artboard.style.width = `${W}px`
    artboard.style.height = `${H}px`
    artboard.style.transform = `scale(${scale})`
    scaler.style.width = `${W * scale}px`
    scaler.style.height = `${H * scale}px`
    const hs = Math.round(11 / scale)
    artboard.querySelectorAll('.cs-rz-handle').forEach((h) => { h.style.width = h.style.height = `${hs}px` })
  }
  function buildEditor() {
    artboard.replaceChildren(); list.replaceChildren()
    LAYERS.forEach((L) => {
      const [x0, y0, x1, y1] = L.box
      const el = document.createElement('div')
      el.className = `cs-rz-layer${L.locked ? '' : ' is-movable'}`
      el.dataset.id = L.id
      Object.assign(el.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px`, zIndex: L.z })
      el.innerHTML = `<img src="${LAYER}${L.img}" alt="">`
      if (!L.locked) {
        el.setAttribute('data-cursor-label', 'DRAG')
        on(el, 'pointerdown', drag(el, moveLayer))
        ;['nw', 'ne', 'sw', 'se'].forEach((pos) => {
          const h = document.createElement('span')
          h.className = `cs-rz-handle is-${pos}`
          on(h, 'pointerdown', drag(h, resizeLayer(pos)))
          el.appendChild(h)
        })
      }
      artboard.appendChild(el)
    })
    ;[...LAYERS].reverse().forEach((L) => {
      const li = document.createElement('li')
      li.dataset.id = L.id
      li.innerHTML = `<span>${L.role}</span>${L.locked ? '<span class="cs-rz-eye">LOCKED</span>' : '<button class="cs-rz-eye" type="button" data-cursor>HIDE</button>'}`
      if (!L.locked) {
        on(li, 'click', () => selectLayer(L.id))
        on(li.querySelector('button'), 'click', (e) => {
          e.stopPropagation()
          const hidden = artboard.querySelector(`[data-id="${L.id}"]`).classList.toggle('is-hidden')
          e.currentTarget.textContent = hidden ? 'SHOW' : 'HIDE'
        })
      }
      list.appendChild(li)
    })
    fit()
  }

  on(q('[data-rz-run]'), 'click', run)
  on(q('[data-rz-again]'), 'click', run)
  on(q('[data-rz-edit]'), 'click', () => { show('edit'); requestAnimationFrame(buildEditor) })
  on(q('[data-rz-back]'), 'click', () => show('pick'))
  on(q('[data-rz-reset]'), 'click', buildEditor)
  on(window, 'resize', () => { if (q('[data-rz-screen="edit"]').classList.contains('is-active')) fit() })

  return {
    destroy() {
      alive = false
      ac.abort()
      timers.forEach(clearTimeout)
    },
  }
}
