import gsap from 'gsap'
import { initHeroScene } from './js/hero-scene.js'
import { initCursor } from './js/cursor.js'

// Landing page behind the password gate (worker/index.js serves this page to
// anyone without the access cookie). The check itself happens on the server:
// this script only posts the password and plays the transition.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]

const form = $('[data-gate-form]')
const field = $('[data-gate-field]')
const input = form.querySelector('input')
const button = form.querySelector('button')
const msg = $('[data-gate-msg]')
const status = $('[data-gate-status]')
const locks = $$('[data-gate-lock]')
const helpHtml = msg.innerHTML

initHeroScene(reducedMotion, $('.gate-canvas'))
initCursor()

// ---------- intro ----------
const lines = $$('.gate .line-inner')
const reveals = $$('[data-gate-reveal]')
if (reducedMotion) {
  gsap.set(lines, { y: 0, yPercent: 0 })
  gsap.set('.gate-canvas', { opacity: 1 })
} else {
  gsap.set(lines, { yPercent: 115, y: 0 })
  gsap.set(reveals, { opacity: 0, y: 12 })
  document.fonts.ready.then(() => {
    gsap.timeline({ defaults: { ease: 'power4.out' } })
      .to(lines, { yPercent: 0, duration: 1.4, stagger: 0.09 }, 0.1)
      .to('.gate-canvas', { opacity: 1, duration: 1.6, ease: 'power2.inOut' }, 0.5)
      .to(reveals, { opacity: 1, y: 0, duration: 0.9, stagger: 0.07, ease: 'power3.out' }, 0.7)
      .add(() => { if (window.matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true }) })
  })
}

// ---------- unlock ----------
let busy = false
input.addEventListener('input', () => {
  field.classList.remove('is-wrong')
  if (msg.dataset.state === 'wrong') { msg.innerHTML = helpHtml; delete msg.dataset.state }
})

function wrong() {
  field.classList.add('is-wrong')
  msg.textContent = 'That password didn’t match. Try again.'
  msg.dataset.state = 'wrong'
  input.value = ''
  input.focus({ preventScroll: true })
  if (!reducedMotion) gsap.fromTo(field, { x: -9 }, { x: 0, duration: 0.6, ease: 'elastic.out(1.1, 0.3)' })
}

function enter() {
  status.textContent = 'Access granted'
  document.querySelector('.gate').classList.add('is-open')
  msg.textContent = 'Opening the portfolio.'
  const go = () => window.location.replace('/')
  if (reducedMotion) { locks.forEach((l) => { l.textContent = 'Open' }); return go() }
  const tl = gsap.timeline({ onComplete: go })
  locks.forEach((l, i) => {
    tl.to(l, { opacity: 0, duration: 0.14, ease: 'none' }, i * 0.09)
      .add(() => { l.textContent = 'Open'; l.classList.add('is-open') }, i * 0.09 + 0.14)
      .to(l, { opacity: 1, duration: 0.14, ease: 'none' }, i * 0.09 + 0.14)
  })
  tl.to('[data-gate-wipe]', { scaleY: 1, duration: 0.9, ease: 'power4.inOut' }, '+=0.25')
}

form.addEventListener('submit', async (e) => {
  e.preventDefault()
  if (busy) return
  if (!input.value) { input.focus(); return }
  busy = true
  button.disabled = true
  try {
    const res = await fetch('/__unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: input.value }),
      credentials: 'same-origin',
    })
    // the Vite dev server has no gate worker: there the endpoint 404s, and the
    // page just plays the transition so the design can be worked on
    if (res.status === 204 || (import.meta.env.DEV && res.status === 404)) return enter()
    wrong()
  } catch {
    msg.textContent = 'Couldn’t reach the server. Check your connection and try again.'
    msg.dataset.state = 'wrong'
  }
  busy = false
  button.disabled = false
})
