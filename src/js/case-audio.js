// Comparison player for the artist-LoRA case. Players are built from
// /projects/artist-lora/manifest.json (written by scripts/build-case-assets.mjs):
//   gallery    → one clip per adapter, mounted into [data-au="gallery"]
//   ablations  → one prompt, several variants; mounted into the matching
//                [data-au-set="<id>"] article
// Switching variant keeps the playhead where it is, so the only thing that
// changes is the variable under test. One player is audible at a time, audio
// is fetched on first play only, and everything stops when the case closes.
const MANIFEST = '/projects/artist-lora/manifest.json'
const ICONS = '<svg class="i-play" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 0.5v11l9.5-5.5z"/></svg><svg class="i-pause" viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 0.5h3.2v11H1.5zM7.3 0.5h3.2v11H7.3z"/></svg>'

const fmt = (s) => `0:${String(Math.floor(s)).padStart(2, '0')}`

function waveSvg(peaks) {
  const n = peaks.length
  const bars = peaks.map((p, i) => {
    const h = Math.max(2, p)
    return `<rect x="${i * 4}" y="${(100 - h) / 2}" width="2" height="${h}"/>`
  }).join('')
  return `<svg viewBox="0 0 ${n * 4} 100" preserveAspectRatio="none" aria-hidden="true"><g class="is-base">${bars}</g><g class="is-prog">${bars}</g></svg>`
}

export function initAudioCase(panel) {
  const mounts = panel.querySelectorAll('[data-au]')
  if (!mounts.length) return { destroy() {} }

  const ac = new AbortController()
  const on = (el, ev, fn, opts) => el.addEventListener(ev, fn, { signal: ac.signal, ...opts })
  const players = []
  let raf = 0

  function build(entry, mount, { heading }) {
    const el = document.createElement('div')
    el.className = 'cs-au'
    const many = entry.variants.length > 1
    el.innerHTML = `
      ${heading ? `<div class="cs-au-top"><span class="cs-au-title">${entry.title}</span><span class="cs-au-tag">${entry.tag || ''}</span><span class="cs-au-time">0:00 / ${fmt(entry.seconds)}</span></div>` : ''}
      <div class="cs-au-row">
        <button class="cs-au-play" type="button" data-cursor aria-label="Play ${entry.title}">${ICONS}</button>
        <div class="cs-au-wave" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="${entry.seconds}" aria-valuenow="0" data-cursor>${waveSvg(entry.variants[0].peaks)}</div>
        ${heading ? '' : `<span class="cs-au-time">0:00 / ${fmt(entry.seconds)}</span>`}
      </div>
      <p class="cs-au-prompt">${entry.prompt}</p>
      ${many ? `<div class="cs-au-vars" role="group" aria-label="${entry.title} variants">${entry.variants.map((v, i) =>
        `<button class="cs-au-var${i === 0 ? ' is-on' : ''}" type="button" data-cursor aria-pressed="${i === 0}">${v.label}</button>`).join('')}</div>` : ''}`
    mount.appendChild(el)

    const audio = new Audio()
    audio.preload = 'none'
    const p = { el, audio, entry, index: 0, wave: el.querySelector('.cs-au-wave'), time: el.querySelector('.cs-au-time') }
    players.push(p)

    const paint = () => {
      const t = audio.currentTime || 0
      p.wave.style.setProperty('--p', Math.min(1, t / entry.seconds))
      p.wave.setAttribute('aria-valuenow', t.toFixed(1))
      p.time.textContent = `${fmt(t)} / ${fmt(entry.seconds)}`
    }
    p.paint = paint

    const play = () => {
      players.forEach((o) => { if (o !== p) o.audio.pause() })
      if (!audio.src) audio.src = entry.variants[p.index].src
      audio.play().catch(() => {})
    }
    const seek = (t) => {
      if (!audio.src) audio.src = entry.variants[p.index].src
      const go = () => { audio.currentTime = Math.max(0, Math.min(entry.seconds - 0.05, t)); paint() }
      if (audio.readyState >= 1) go()
      else { audio.addEventListener('loadedmetadata', go, { once: true }); audio.load() }
    }

    on(el.querySelector('.cs-au-play'), 'click', () => (audio.paused ? play() : audio.pause()))
    on(audio, 'play', () => { el.classList.add('is-playing'); tick() })
    on(audio, 'pause', () => el.classList.remove('is-playing'))
    on(audio, 'ended', () => { audio.currentTime = 0; paint() })

    // scrub: click or drag along the waveform; arrows nudge five seconds
    const at = (e) => {
      const r = p.wave.getBoundingClientRect()
      return ((e.clientX - r.left) / r.width) * entry.seconds
    }
    on(p.wave, 'pointerdown', (e) => {
      p.wave.setPointerCapture(e.pointerId)
      seek(at(e))
      const move = (ev) => seek(at(ev))
      const up = () => { p.wave.removeEventListener('pointermove', move); p.wave.removeEventListener('pointerup', up) }
      p.wave.addEventListener('pointermove', move)
      p.wave.addEventListener('pointerup', up)
    })
    on(p.wave, 'keydown', (e) => {
      if (e.key === 'ArrowRight') seek((audio.currentTime || 0) + 5)
      else if (e.key === 'ArrowLeft') seek((audio.currentTime || 0) - 5)
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); audio.paused ? play() : audio.pause() }
    })

    // variant switch: same position, same play state, new take
    el.querySelectorAll('.cs-au-var').forEach((btn, i) => {
      on(btn, 'click', () => {
        if (i === p.index) { if (audio.paused) play(); return }
        const t = audio.currentTime || 0
        p.index = i
        el.querySelectorAll('.cs-au-var').forEach((b, k) => {
          b.classList.toggle('is-on', k === i)
          b.setAttribute('aria-pressed', k === i)
        })
        p.wave.innerHTML = waveSvg(entry.variants[i].peaks)
        audio.src = entry.variants[i].src
        audio.addEventListener('loadedmetadata', () => { audio.currentTime = t; paint() }, { once: true })
        play()
      })
    })
  }

  function tick() {
    cancelAnimationFrame(raf)
    const step = () => {
      let any = false
      players.forEach((p) => { if (!p.audio.paused) { p.paint(); any = true } })
      if (any) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
  }

  fetch(MANIFEST, { signal: ac.signal })
    .then((r) => r.json())
    .then((m) => {
      const gallery = panel.querySelector('[data-au="gallery"]')
      if (gallery) m.gallery.forEach((e) => build(e, gallery, { heading: true }))
      m.ablations.forEach((e) => {
        const set = panel.querySelector(`[data-au-set="${e.id}"]`)
        if (set) build(e, set, { heading: false })
      })
    })
    .catch(() => {})

  return {
    destroy() {
      ac.abort()
      cancelAnimationFrame(raf)
      players.forEach((p) => { p.audio.pause(); p.audio.removeAttribute('src'); p.audio.load() })
    },
  }
}
