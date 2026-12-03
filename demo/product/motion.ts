import { animate } from 'motion'
import Lenis from 'lenis'

export function setupMotion() {
  const preference = matchMedia('(prefers-reduced-motion: reduce)')
  if (preference.matches) return () => undefined
  const lenis = new Lenis({ autoRaf: true, anchors: { offset: -86 }, smoothWheel: false })
  const seen = new WeakSet<HTMLElement>()
  const viewport = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      viewport.unobserve(entry.target)
      if (preference.matches) continue
      const node = entry.target as HTMLElement
      if (node.dataset.enter !== undefined) {
        animate(node, { opacity: [.62, 1], y: [16, 0] }, { duration: .42, ease: 'easeOut' })
      }
      const value = Number(node.dataset.counter)
      if (value) {
        const digits = value % 1 ? 1 : 0
        animate(value * .84, value, { duration: .42, ease: 'easeOut', onUpdate: current => {
          node.textContent = current.toLocaleString('ru-RU', {maximumFractionDigits: digits, minimumFractionDigits: digits})
        } })
      }
    }
  }, {rootMargin:'0px 0px -30px 0px'})
  function observe() {
    document.querySelectorAll<HTMLElement>('[data-enter],[data-counter]').forEach(node => {
      if (!seen.has(node)) { seen.add(node); viewport.observe(node) }
    })
  }
  observe()
  const mutation = new MutationObserver(observe)
  const root = document.getElementById('main')
  if (root) mutation.observe(root, {childList:true,subtree:true})
  const cta = document.querySelector<HTMLElement>('[data-magnetic]')
  function move(event: PointerEvent) {
    if (preference.matches || event.pointerType !== 'mouse' || !cta) return
    const { x, y, width, height } = cta.getBoundingClientRect()
    cta.style.setProperty('--mag-x', (event.clientX - x - width / 2) * .1 + 'px')
    cta.style.setProperty('--mag-y', (event.clientY - y - height / 2) * .16 + 'px')
  }
  function reset() { cta?.style.removeProperty('--mag-x'); cta?.style.removeProperty('--mag-y') }
  cta?.addEventListener('pointermove', move)
  cta?.addEventListener('pointerleave', reset)
  return () => { lenis.destroy(); viewport.disconnect(); mutation.disconnect(); cta?.removeEventListener('pointermove', move); cta?.removeEventListener('pointerleave', reset); reset() }
}
