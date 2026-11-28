import gsap from 'gsap'

// MiniMax-H3 case: the five-configuration race. Every lane fills at the same
// rate, so a lane's finishing time on screen is proportional to its real
// sampling time (20.7 min plays in ~8 s). Runs once on entry; replayable.
const SLOWEST_S = 8

export function initMinimaxCase(panel, reducedMotion, observers) {
  const race = panel.querySelector('[data-race]')
  if (!race) return { destroy() {} }

  const lanes = [...race.querySelectorAll('.cs-race-lane')].map((el) => ({
    el,
    fill: el.querySelector('.cs-race-fill'),
    min: parseFloat(el.dataset.min),
  }))
  const max = Math.max(...lanes.map((l) => l.min))
  let tl = null

  const settle = () => lanes.forEach((l) => {
    gsap.set(l.fill, { scaleX: l.min / max })
    l.el.classList.add('is-done')
  })

  function run() {
    tl?.kill()
    if (reducedMotion) { settle(); return }
    tl = gsap.timeline()
    lanes.forEach((l) => {
      l.el.classList.remove('is-done')
      // bar length = time taken; constant speed across lanes
      tl.fromTo(l.fill, { scaleX: 0 }, {
        scaleX: l.min / max,
        duration: (l.min / max) * SLOWEST_S,
        ease: 'none',
        onComplete: () => l.el.classList.add('is-done'),
      }, 0)
    })
  }

  const again = race.querySelector('[data-race-again]')
  again?.addEventListener('click', run)

  if (reducedMotion) {
    settle()
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return
        io.disconnect()
        run()
      })
    }, { root: panel, threshold: 0.5 })
    io.observe(race)
    observers.push(io)
  }

  return {
    destroy() {
      tl?.kill()
      again?.removeEventListener('click', run)
    },
  }
}
