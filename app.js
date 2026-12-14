'use strict'
const one = (selector, scope = document) => scope.querySelector(selector)
const many = (selector, scope = document) => Array.from(scope.querySelectorAll(selector))
const menu = one('.menu')
const nav = one('#navigation')
const narrow = matchMedia('(max-width:960px)')
const reduced = matchMedia('(prefers-reduced-motion:reduce)')
const viewer = one('#viewer')
const hero = one('[data-slider]')

function menuState(open, focus = false) {
  menu.setAttribute('aria-expanded', String(open))
  document.body.classList.toggle('menu-open', open)
  for (const element of many('main,footer')) element.inert = open
  if (open) one('a', nav).focus({ preventScroll: true })
  else if (focus) menu.focus({ preventScroll: true })
}
menu.onclick = () => menuState(!document.body.classList.contains('menu-open'))
narrow.addEventListener('change', () => menuState(false))
nav.addEventListener('click', () => menuState(false))
addEventListener('pageshow', () => menuState(false))
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('menu-open')) menuState(false, true)
})
let queued = false
function scrollState() {
  queued = false
  document.body.classList.toggle('scrolled', scrollY > 35)
  if (hero && scrollY <= innerHeight * 1.2)
    hero.style.setProperty('--parallax', reduced.matches ? '0px' : Math.max(0, scrollY) * 0.13 + 'px')
}
addEventListener(
  'scroll',
  () => {
    if (!queued) {
      queued = true
      requestAnimationFrame(scrollState)
    }
  },
  { passive: true },
)
reduced.addEventListener('change', scrollState)
scrollState()

function swipe(node, step) {
  let start
  node.addEventListener(
    'touchstart',
    (e) => {
      start = e.touches.length === 1 ? e.touches[0] : null
    },
    { passive: true },
  )
  node.addEventListener('touchcancel', () => {
    start = null
  })
  node.addEventListener(
    'touchend',
    (e) => {
      if (!start) return
      const dx = e.changedTouches[0].pageX - start.pageX
      const dy = e.changedTouches[0].pageY - start.pageY
      start = null
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        if (e.cancelable) e.preventDefault()
        step(dx < 0 ? 1 : -1)
      }
    },
    { passive: false },
  )
}
function keys(event, step) {
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    step(event.key === 'ArrowRight' ? 1 : -1)
  }
}
function arrows(node, step) {
  one('.prev', node).onclick = () => step(-1)
  one('.next', node).onclick = () => step(1)
}
function sequence(count, draw) {
  let index = 0
  const set = (n) => {
    index = (n + count) % count
    draw(index)
  }
  return { set, step: (delta) => set(index + delta) }
}
const two = (n) => String(n).padStart(2, '0')
const languageLinks = many('.languages a')
function languageHash(hash) {
  for (const a of languageLinks) a.hash = hash
}
languageHash(location.hash)
addEventListener('hashchange', () => languageHash(location.hash))
if (hero) {
  const slides = many('.slide', hero)
  const buttons = many('.steps button', hero)
  const slider = sequence(slides.length, (n) => {
    slides.forEach((slide, i) => {
      slide.classList.toggle('active', i === n)
      slide.inert = i !== n
      slide.setAttribute('aria-hidden', String(i !== n))
      buttons[i].setAttribute('aria-pressed', String(i === n))
    })
    one('.current', hero).textContent = two(n + 1)
    languageHash(n ? 'slide-' + (n + 1) : '')
  })
  const hashSlide = location.hash.match(/^#slide-([123])$/)
  if (hashSlide) slider.set(Number(hashSlide[1]) - 1)
  buttons.forEach((b, i) => (b.onclick = () => slider.set(i)))
  arrows(hero, slider.step)
  swipe(hero, slider.step)
  addEventListener('keydown', (event) => {
    if (!viewer.open && !one('.menu-open') && scrollY < innerHeight * 0.48) keys(event, slider.step)
  })
}
for (const gallery of many('[data-gallery]')) {
  const frames = many('.frame', gallery)
  const selectors = many('.gallery-controls button', gallery)
  const views = sequence(frames.length, (n) => {
    frames.forEach((frame, i) => {
      frame.classList.toggle('active', i === n)
      selectors[i].setAttribute('aria-pressed', String(i === n))
    })
    one('.view-caption', gallery).textContent = frames[n].dataset.caption
    languageHash('view-' + gallery.closest('.car').id + '-' + (n + 1))
  })
  const fromHash = location.hash.match(/^#view-(.+)-(\d+)$/)
  if (fromHash && fromHash[1] === gallery.closest('.car').id) views.set(Number(fromHash[2]) - 1)
  selectors.forEach((b, i) => (b.onclick = () => views.set(i)))
  gallery.addEventListener('keydown', (e) =>
    keys(e, (d) => {
      views.step(d)
      one('.gallery-controls [aria-pressed=true]', gallery).focus()
    }),
  )
  swipe(one('.frames', gallery), views.step)
}

const zooms = many('.zoom')
let photos
function openViewer(trigger) {
  const items = trigger.dataset.group
    ? zooms.filter((b) => b.dataset.group === trigger.dataset.group)
    : [trigger]
  photos = sequence(items.length, (index) => {
    const item = items[index].dataset
    const img = one('.zoom-area img', viewer)
    img.src = item.file
    img.alt = item.caption
    one('.caption', viewer).textContent = item.caption
    one('.counter', viewer).textContent = two(index + 1) + ' / ' + two(items.length)
  })
  one('.viewer-bar', viewer).classList.toggle('single', items.length === 1)
  photos.set(items.indexOf(trigger))
  viewer.showModal()
}
zooms.forEach((trigger) => (trigger.onclick = () => openViewer(trigger)))
arrows(viewer, (delta) => photos.step(delta))
swipe(one('.zoom-area'), (delta) => photos.step(delta))
viewer.addEventListener('keydown', (e) => keys(e, photos.step))
one('.close', viewer).onclick = () => viewer.close()
viewer.onclick = (event) => {
  if (event.target === one('.viewer-inner')) viewer.close()
}
