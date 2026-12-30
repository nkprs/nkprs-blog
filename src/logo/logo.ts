import { renderer, settings } from './renderer'

function mount(host: HTMLElement) {
  const link = host.querySelector('a')!
  const canvas = host.querySelector('canvas')!
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const mouse = matchMedia('(hover: hover) and (pointer: fine)')
  const controller = new AbortController()
  const options = { signal: controller.signal }
  let gpu: ReturnType<typeof renderer>
  let visible = false,
    loaded = false,
    dirty = true,
    frame = 0,
    last = 0
  let x = 0.5,
    y = 0.5,
    tx = 0.5,
    ty = 0.5
  function stop() {
    cancelAnimationFrame(frame)
    frame = last = 0
  }
  function reset() {
    stop()
    link.removeAttribute('data-ready')
    gpu?.dispose()
    gpu = undefined
    dirty = true
    x = y = tx = ty = 0.5
  }
  function schedule() {
    if (!frame && loaded && visible && !document.hidden && !motion.matches)
      frame = requestAnimationFrame(render)
  }
  function render(now: number) {
    frame = 0
    try {
      gpu ??= renderer(canvas, link)
      if (!gpu) return
      if (dirty) {
        gpu.resize()
        dirty = false
      }
      const k = 1 - Math.exp(-(last ? now - last : 16) / settings.decayMs)
      x += (tx - x) * k
      y += (ty - y) * k
      const moving = Math.hypot(tx - x, ty - y) > 0.0005
      if (!moving) {
        x = tx
        y = ty
      }
      gpu.draw(x, y)
      link.dataset.ready = ''
      last = moving ? now : 0
      if (moving) schedule()
    } catch {
      reset()
    }
  }
  function home() {
    tx = ty = 0.5
    schedule()
  }
  if (host.dataset.follow === 'true') {
    link.addEventListener(
      'pointermove',
      (e) => {
        if (!mouse.matches || e.pointerType !== 'mouse' || motion.matches)
          return
        const b = link.getBoundingClientRect()
        tx = 0.5 + settings.shiftX * ((2 * (e.clientX - b.left)) / b.width - 1)
        ty = 0.5 + settings.shiftY * ((2 * (e.clientY - b.top)) / b.height - 1)
        schedule()
      },
      options,
    )
    link.addEventListener('pointerleave', home, options)
    mouse.addEventListener('change', home, options)
  }
  function invalidate() {
    dirty = true
    schedule()
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener(
    'change',
    invalidate,
    options,
  )
  const resize = new ResizeObserver(invalidate)
  resize.observe(link)
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) schedule()
    else {
      stop()
      tx = ty = 0.5
    }
  })
  observer.observe(link)
  document.addEventListener(
    'visibilitychange',
    () => (document.hidden ? stop() : home()),
    options,
  )
  motion.addEventListener(
    'change',
    () => (motion.matches ? reset() : schedule()),
    options,
  )
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault()
      reset()
    },
    options,
  )
  canvas.addEventListener('webglcontextrestored', schedule, options)
  document.fonts
    .load(
      getComputedStyle(link).fontWeight + ' 48px Playfair',
      link.textContent!,
    )
    .then((faces) => {
      loaded = faces.length > 0 && !controller.signal.aborted
      schedule()
    })
    .catch(() => {})
  return () => {
    controller.abort()
    resize.disconnect()
    observer.disconnect()
    visible = false
    reset()
  }
}
customElements.define(
  'fisheye-logo',
  class extends HTMLElement {
    cleanup?: () => void
    connectedCallback() {
      this.cleanup = mount(this)
    }
    disconnectedCallback() {
      this.cleanup?.()
    }
  },
)
