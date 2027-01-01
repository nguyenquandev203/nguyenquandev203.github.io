const $ = (id) => document.getElementById(id)
const all = (selector, from = document) => [...from.querySelectorAll(selector)]
const root = document.documentElement
const motion = root.classList.contains('motion')
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches
const clamp = (n, min = 0, max = 1) => Math.min(max, Math.max(min, n))
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
const save = (key, value) => { try { localStorage.setItem(key, value) } catch {} }
const el = (tag, ...children) => {
  const node = document.createElement(tag)
  node.append(...children)
  return node
}
const press = (buttons, active) => buttons.forEach((b) => b.setAttribute('aria-pressed', b === active))

/* ---------- Khung code: gõ tới đâu, phần đầu trang hiện ra tới đó ---------- */

const code = document.querySelector('#code code')
const title = document.querySelector('h1')
const built = (name, on = true) => document.querySelector(`[data-build="${name}"]`)?.classList.toggle('built', on)
let run = 0

// Tách chữ thành từng ký tự, giữ nguyên thẻ bao ngoài
function split(node, className) {
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
  const texts = []
  while (walker.nextNode()) texts.push(walker.currentNode)
  return texts.flatMap((text) => {
    const parts = Array.from(text.data, (c) => {
      if (/\s/.test(c)) return c
      const span = el('span', c)
      span.className = className
      return span
    })
    text.replaceWith(...parts)
    return parts.filter((part) => typeof part !== 'string')
  })
}

let chars = []
let letters = []
if (motion) {
  // Trình đọc màn hình đọc nguyên tên, không đọc từng chữ cái
  const name = title.textContent.replace(/\s+/g, ' ').trim()
  const visual = el('span', ...title.childNodes)
  visual.setAttribute('aria-hidden', 'true')
  const spoken = el('span', name)
  spoken.className = 'sr'
  title.append(spoken, visual)
  letters = split(visual, 'ch')
  chars = split(code, 'c')
}

async function build() {
  const id = ++run
  for (const c of [...chars, ...letters]) c.classList.remove('on', 'cur', 'idle')
  for (const name of ['role', 'company', 'stack', 'end']) built(name, false)
  built('name')

  const nameChars = chars.filter((c) => c.closest('[data-for="name"] q')).slice(1, -1)
  const lastOfLine = new Map(all('[data-for]', code).map((line) => [all('.c', line).at(-1), line.dataset.for]))
  const speed = 2500 / chars.length
  const start = performance.now() + 250
  let shown = 0
  while (shown < chars.length) {
    const now = await new Promise(requestAnimationFrame)
    if (id !== run) return
    const target = Math.min(chars.length, Math.floor((now - start) / speed))
    for (; shown < target; shown++) {
      const c = chars[shown]
      chars[shown - 1]?.classList.remove('cur')
      c.classList.add('on', 'cur')
      letters[nameChars.indexOf(c)]?.classList.add('on')
      if (lastOfLine.has(c)) built(lastOfLine.get(c))
    }
  }
  chars.at(-1).classList.add('idle')
  dots?.ripple()
}
$('replay').addEventListener('click', () => motion && build())
if (!motion) $('replay').remove()

/* ---------- Hai prop trong code điều khiển cả trang ---------- */

const ACCENTS = ['cyan', 'coral', 'amber', 'violet']
const swatches = all('.swatches button')
const say = (id, value) => { $(id).textContent = `"${value}"` }

function setAccent(name) {
  root.dataset.accent = name
  press(swatches, swatches.find((s) => s.dataset.accent === name))
  // Giữ phần code đang gõ dở: chỉ thay chữ khi màu thật sự đổi
  if ($('accent').textContent !== `"${name}"`) say('accent', name)
}
function pickAccent(name) {
  setAccent(name)
  save('accent', name)
  dots?.ripple()
}
$('accent').addEventListener('click', () => pickAccent(ACCENTS[(ACCENTS.indexOf(root.dataset.accent) + 1) % ACCENTS.length]))
for (const s of swatches) s.addEventListener('click', () => pickAccent(s.dataset.accent))

$('theme').addEventListener('click', (e) => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light'
  const swap = () => { root.dataset.theme = next; say('theme', next); save('theme', next) }
  if (!motion || !document.startViewTransition) return swap()
  const { left, top, width, height } = e.currentTarget.getBoundingClientRect()
  const [x, y] = [left + width / 2, top + height / 2]
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  document.startViewTransition(swap).ready.then(() => root.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
    { duration: 650, easing: 'cubic-bezier(.3, .7, .2, 1)', pseudoElement: '::view-transition-new(root)' },
  )).catch(() => {})
})

/* ---------- Nền chấm phản ứng với con trỏ ---------- */

const dots = (() => {
  const canvas = $('dots')
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const GAP = 30
  const pointer = { x: -999, y: -999, power: 0, goal: 0 }
  let waves = []
  let visible = true
  let frame = 0

  function resize() {
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = canvas.clientWidth * ratio
    canvas.height = canvas.clientHeight * ratio
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    if (!frame) draw(0)
  }

  function draw(now) {
    const { clientWidth: w, clientHeight: h } = canvas
    const style = getComputedStyle(root)
    const base = style.getPropertyValue('--dot')
    const accent = style.getPropertyValue('--accent')
    pointer.power += (pointer.goal - pointer.power) * .1
    waves = waves.filter((wave) => now - wave.at < 1800)
    ctx.clearRect(0, 0, w, h)
    for (let gx = GAP / 2; gx < w; gx += GAP) {
      for (let gy = GAP / 2; gy < h; gy += GAP) {
        const dx = gx - pointer.x
        const dy = gy - pointer.y
        const d = Math.hypot(dx, dy) || 1
        let heat = clamp(1 - d / 170) * pointer.power
        let [x, y] = [gx + dx / d * heat * 9, gy + dy / d * heat * 9]
        for (const wave of waves) {
          const age = (now - wave.at) / 1800
          const wx = gx - wave.x
          const wy = gy - wave.y
          const wd = Math.hypot(wx, wy) || 1
          const ring = clamp(1 - Math.abs(wd - age * 1100) / 80) * (1 - age)
          heat = Math.max(heat, ring)
          x += wx / wd * ring * 12
          y += wy / wd * ring * 12
        }
        const drift = motion ? .5 + .5 * Math.sin(now / 1400 + gx / 130 + gy / 90) : .5
        const size = 1.1 + heat * 2.6
        ctx.globalAlpha = heat > .03 ? .35 + heat * .65 : .2 + drift * .34
        ctx.fillStyle = heat > .03 ? accent : `rgb(${base})`
        ctx.beginPath()
        ctx.arc(x, y, size, 0, 7)
        ctx.fill()
      }
    }
    ctx.globalAlpha = 1
  }
  const loop = (now) => { draw(now); frame = visible ? requestAnimationFrame(loop) : 0 }

  new ResizeObserver(resize).observe(canvas)
  new MutationObserver(() => { if (!frame) draw(0) }).observe(root, { attributes: true })
  const ripple = (x = canvas.clientWidth * .72, y = canvas.clientHeight * .5) => {
    if (motion) waves.push({ x, y, at: performance.now() })
  }
  if (motion) {
    // Ra khỏi màn hình thì ngừng vẽ
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !frame) frame = requestAnimationFrame(loop)
    }).observe(canvas)
    const hero = canvas.parentElement
    hero.addEventListener('pointermove', (e) => {
      const box = canvas.getBoundingClientRect()
      Object.assign(pointer, { x: e.clientX - box.left, y: e.clientY - box.top, goal: 1 })
    })
    hero.addEventListener('pointerleave', () => { pointer.goal = 0 })
    hero.addEventListener('pointerdown', (e) => {
      const box = canvas.getBoundingClientRect()
      ripple(e.clientX - box.left, e.clientY - box.top)
    })
  }
  return { ripple }
})()

/* ---------- Cuộn trang ---------- */

const projects = all('.project')
projects.forEach((card, i) => card.style.setProperty('--i', i))

const progress = document.querySelector('.progress')
function onScroll() {
  progress.style.setProperty('--p', clamp(scrollY / (root.scrollHeight - innerHeight)))
  // Thẻ đang bị thẻ sau che tới đâu thì thu nhỏ và tối đi tới đó
  projects.forEach((card, i) => {
    const next = projects[i + 1]
    if (!next || getComputedStyle(card).position !== 'sticky') return card.style.setProperty('--k', 0)
    const gap = next.getBoundingClientRect().top - card.getBoundingClientRect().top
    card.style.setProperty('--k', clamp(1 - gap / card.offsetHeight).toFixed(3))
  })
}
let queued = false
const schedule = () => {
  if (queued) return
  queued = true
  requestAnimationFrame(() => { queued = false; onScroll() })
}
addEventListener('scroll', schedule, { passive: true })
addEventListener('resize', schedule)
onScroll()

// Gạt nền của thanh điều hướng tới mục đang xem
const pill = document.querySelector('.pill')
const links = new Map(all('.bar nav a').map((a) => [a.hash.slice(1), a]))
const spy = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) links.get(target.id).toggleAttribute('aria-current', isIntersecting)
  const active = [...links.values()].find((a) => a.hasAttribute('aria-current'))
  pill.classList.toggle('on', Boolean(active))
  if (!active) return
  pill.style.setProperty('--l', `${active.offsetLeft}px`)
  pill.style.setProperty('--w', `${active.offsetWidth}px`)
}, { rootMargin: '-45% 0px -55%' })
for (const id of links.keys()) spy.observe($(id))

if (motion) {
  for (const heading of all('h2, .bye span')) {
    const words = heading.textContent.trim().split(/\s+/)
    heading.replaceChildren(...words.flatMap((text, i) => {
      const word = el('span', el('span', text))
      word.className = 'word'
      word.style.setProperty('--i', i)
      return i ? [' ', word] : [word]
    }))
  }
  all('.tile').forEach((tile, i) => tile.style.setProperty('--i', i % 3))
  const rising = all('.post, .tile, .older')
  rising.forEach((node) => node.classList.add('rise'))
  const reveal = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue
      target.classList.add('in')
      reveal.unobserve(target)
    }
  }, { rootMargin: '0px 0px -12%' })
  for (const node of [...rising, ...all('h2, .bye')]) reveal.observe(node)

  for (const list of all('.belt ul')) {
    for (let i = 0; i < 3; i++) {
      const copy = list.cloneNode(true)
      copy.setAttribute('aria-hidden', 'true')
      list.after(copy)
    }
    // Chạy sau khi đủ bản sao để chúng cùng nhịp, không hở mép nối
    list.parentElement.classList.add('run')
  }
}

/* ---------- Phản hồi theo con trỏ ---------- */

if (finePointer) {
  for (const tile of all('.tile')) {
    tile.addEventListener('pointermove', (e) => {
      const box = tile.getBoundingClientRect()
      tile.style.setProperty('--x', `${e.clientX - box.left}px`)
      tile.style.setProperty('--y', `${e.clientY - box.top}px`)
    })
  }
}
if (finePointer && motion) {
  for (const node of all('.tilt')) {
    const area = node.closest('.project') ?? node
    const max = Number(node.dataset.tilt)
    area.addEventListener('pointermove', (e) => {
      const box = area.getBoundingClientRect()
      node.classList.add('live')
      node.style.setProperty('--ry', `${((e.clientX - box.left) / box.width - .5) * max}deg`)
      node.style.setProperty('--rx', `${(.5 - (e.clientY - box.top) / box.height) * max}deg`)
    })
    area.addEventListener('pointerleave', () => {
      node.classList.remove('live')
      node.style.removeProperty('--rx')
      node.style.removeProperty('--ry')
    })
  }
  for (const node of all('.magnetic')) {
    node.addEventListener('pointermove', (e) => {
      const box = node.getBoundingClientRect()
      node.style.setProperty('--mx', `${clamp((e.clientX - box.left - box.width / 2) * .18, -14, 14)}px`)
      node.style.setProperty('--my', `${clamp((e.clientY - box.top - box.height / 2) * .25, -10, 10)}px`)
    })
    node.addEventListener('pointerleave', () => {
      node.style.removeProperty('--mx')
      node.style.removeProperty('--my')
    })
  }
}

/* ---------- Bảng việc: URL giữ bộ lọc, chỉ thẻ thay đổi mới render lại ---------- */

// Dữ liệu mẫu, không phải tin tuyển dụng thật
const PLACES = { 'ha-noi': 'Hà Nội', 'da-nang': 'Đà Nẵng', 'tp-hcm': 'TP. Hồ Chí Minh' }
const MODES = { 'tu-xa': 'Từ xa', 'ket-hop': 'Kết hợp', 'van-phong': 'Tại văn phòng' }
const JOBS = [
  ['Kỹ sư Frontend', 'da-nang', 'tu-xa', 25, 40],
  ['Kỹ sư Dữ liệu', 'ha-noi', 'ket-hop', 30, 45],
  ['Kỹ sư Kiểm thử', 'tp-hcm', 'van-phong', 18, 28],
  ['Kỹ sư Hệ thống', 'ha-noi', 'van-phong', 28, 42],
  ['Thiết kế giao diện', 'tp-hcm', 'tu-xa', 20, 32],
  ['Trưởng nhóm Vận hành', 'da-nang', 'ket-hop', 30, 45],
  ['Kế toán trưởng', 'da-nang', 'van-phong', 25, 35],
  ['Chăm sóc khách hàng', 'tp-hcm', 'ket-hop', 10, 15],
  ['Quản lý sản phẩm', 'ha-noi', 'tu-xa', 30, 50],
].map(([name, noi, kieu, min, max]) => ({ name, noi, kieu, min, max }))
const LIMIT = matchMedia('(max-width: 640px)').matches ? 4 : 6
const MIN_PAY = 10
const MAX_PAY = 30

const findJobs = ({ noi, kieu, luong }) => JOBS.filter((job) =>
  (!noi.length || noi.includes(job.noi)) && (!kieu.length || kieu.includes(job.kieu)) && job.min >= luong)

function toQuery({ noi, kieu, luong }) {
  const params = new URLSearchParams()
  if (noi.length) params.set('noi', noi)
  if (kieu.length) params.set('kieu', kieu)
  if (luong > MIN_PAY) params.set('luong', luong)
  return params.toString().replaceAll('%2C', ',')
}
function fromQuery(query) {
  const params = new URLSearchParams(query)
  // Đi theo thứ tự có sẵn nên giá trị lạ hoặc lặp lại tự rơi ra
  const pick = (key, known) => Object.keys(known).filter((value) => params.get(key)?.split(',').includes(value))
  const luong = Math.round(Number(params.get('luong')) / 5) * 5
  return { noi: pick('noi', PLACES), kieu: pick('kieu', MODES), luong: clamp(luong || MIN_PAY, MIN_PAY, MAX_PAY) }
}

// Như React.memo: chỉ render khi props khác lần trước
const needsRender = (before, after) => !before || Object.keys(after).some((key) => before[key] !== after[key])

const form = $('find')
const slider = $('luong')
for (const [id, options] of [['noi', PLACES], ['kieu', MODES]]) {
  $(id).append(...Object.entries(options).map(([value, name]) =>
    el('label', Object.assign(document.createElement('input'), { type: 'checkbox', value }), el('span', name))))
}
const checked = (id) => all('input:checked', $(id)).map((box) => box.value)
const current = () => ({ noi: checked('noi'), kieu: checked('kieu'), luong: Number(slider.value) })

const saved = new Set()
const cards = new Map()
let memo = true
let ran = 0
let naive = 0

function drawCard(card, { job, kept }) {
  const heart = el('button')
  heart.type = 'button'
  heart.className = 'heart'
  heart.setAttribute('aria-pressed', kept)
  heart.setAttribute('aria-label', `Lưu việc ${job.name}`)
  heart.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4.2 12.8a5 5 0 0 1 7.1-7.1l.7.8.7-.8a5 5 0 0 1 7.1 7.1z"/></svg>'
  heart.addEventListener('click', () => {
    saved.has(job.name) ? saved.delete(job.name) : saved.add(job.name)
    render()
  })
  card.node.replaceChildren(el('strong', job.name), el('small', `${PLACES[job.noi]}, ${MODES[job.kieu].toLowerCase()}`), el('em', `${job.min} – ${job.max} triệu`), heart)
}

function render({ quiet = false } = {}) {
  const filter = current()
  const query = toQuery(filter)
  const found = findJobs(filter)
  const shown = found.slice(0, LIMIT)
  $('url').replaceChildren(el('span', location.host), '/', el('b', query && `?${query}`))
  $('from').textContent = `${filter.luong} triệu`
  $('count').textContent = found.length
    ? `${found.length} việc phù hợp${found.length > LIMIT ? `, hiện ${LIMIT}` : ''}`
    : 'Không có việc nào khớp. Thử bỏ bớt tiêu chí.'

  const focused = [...cards.values()].find(({ node }) => node.contains(document.activeElement))
  const before = new Map([...cards].map(([name, { node }]) => [name, node.getBoundingClientRect()]))
  for (const name of cards.keys()) if (!shown.some((job) => job.name === name)) cards.delete(name)
  const drawn = []
  for (const job of shown) {
    const card = cards.get(job.name) ?? { node: el('li') }
    const props = { job, kept: saved.has(job.name) }
    const changed = needsRender(card.props, props)
    if (changed || !memo) {
      drawCard(card, props)
      drawn.push([card.node, changed])
    }
    card.props = props
    cards.set(job.name, card)
  }
  $('results').replaceChildren(...shown.map((job) => cards.get(job.name).node))
  // Gắn lại thẻ làm mất focus, trả về đúng nút vừa bấm
  focused?.node.querySelector('.heart')?.focus({ preventScroll: true })
  if (quiet) return

  ran += drawn.length
  naive += shown.length
  $('ran').textContent = ran
  $('naive').textContent = naive
  for (const [node, useful] of drawn) {
    const color = useful ? 'var(--accent)' : 'var(--waste)'
    node.animate({ boxShadow: [`inset 0 0 0 2px ${color}`, 'inset 0 0 0 2px transparent'] }, { duration: 900, easing: 'ease-out' })
  }
  if (!motion) return
  // Thẻ còn lại trượt tới chỗ mới, thẻ mới phóng ra
  for (const [name, { node }] of cards) {
    const from = before.get(name)
    const to = node.getBoundingClientRect()
    if (!from) node.animate({ opacity: [0, 1], scale: ['.9', '1'] }, { duration: 320, easing: 'ease-out' })
    else if (from.left !== to.left || from.top !== to.top) {
      node.animate({ translate: [`${from.left - to.left}px ${from.top - to.top}px`, '0 0'] }, { duration: 460, easing: 'cubic-bezier(.2, .8, .2, 1)' })
    }
  }
}

let timer
form.addEventListener('input', () => {
  render()
  // Kéo thanh lương bắn rất nhiều sự kiện, đợi dừng tay mới ghi vào URL
  clearTimeout(timer)
  timer = setTimeout(() => {
    const query = toQuery(current())
    history.replaceState(null, '', query ? `?${query}` : location.pathname)
  }, 250)
})
form.addEventListener('submit', (e) => e.preventDefault())
$('memo').addEventListener('click', () => {
  memo = !memo
  $('memo').setAttribute('aria-checked', memo)
})
$('copy').addEventListener('click', async () => {
  const query = toQuery(current())
  const link = `${location.origin}${location.pathname}${query && `?${query}`}#find`
  const done = await navigator.clipboard.writeText(link).then(() => 'Đã chép', () => 'Không chép được')
  $('copy').textContent = done
  setTimeout(() => { $('copy').textContent = 'Chép link' }, 1800)
})

const shared = fromQuery(location.search)
for (const box of all('input[type=checkbox]', form)) box.checked = [...shared.noi, ...shared.kieu].includes(box.value)
slider.value = shared.luong
render({ quiet: true })

// Chưa ai đụng vào thì tự chạy thử một lượt khi cuộn tới
let touched = Boolean(toQuery(shared))
const board = form.parentElement
for (const type of ['pointerdown', 'keydown']) board.addEventListener(type, () => { touched = true })
async function demo() {
  const steps = [
    () => { slider.value = 20 }, () => { slider.value = 25 },
    () => { all('input', $('kieu'))[0].checked = true }, () => { all('input', $('kieu'))[1].checked = true },
    () => { saved.add('Kỹ sư Frontend') },
  ]
  for (const step of steps) {
    await wait(750)
    if (touched) return
    step()
    render()
  }
}

/* ---------- Bốn phép thử chạy thật trên trang này ---------- */

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
// Công thức độ tương phản của WCAG 2
function contrast(a, b) {
  const light = (color) => {
    const [r, g, b] = color.match(/[\d.]+/g).map((n) => n / 255).map((n) => (n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4))
    return .2126 * r + .7152 * g + .0722 * b
  }
  const [dark, bright] = [light(a), light(b)].sort((x, y) => x - y)
  return (bright + .05) / (dark + .05)
}
const TESTS = [
  ['lọc nhiều tiêu chí cùng lúc', () =>
    same(findJobs({ noi: ['ha-noi', 'da-nang'], kieu: ['tu-xa'], luong: 30 }).map((job) => job.name), ['Quản lý sản phẩm'])],
  ['link giữ đúng bộ lọc', () => {
    const filter = { noi: ['ha-noi', 'tp-hcm'], kieu: ['ket-hop'], luong: 25 }
    return same(fromQuery(toQuery(filter)), filter) && same(fromQuery('noi=constructor&luong=abc'), fromQuery(''))
  }],
  ['lưu một việc chỉ render một thẻ', () => {
    const list = (kept) => JOBS.map((job) => ({ job, kept: job.name === kept }))
    const [before, after] = [list(), list(JOBS[0].name)]
    return after.filter((props, i) => needsRender(before[i], props)).length === 1
  }],
  ['màu nhấn đạt tương phản AA', () =>
    contrast(getComputedStyle($('ran')).color, getComputedStyle(document.body).backgroundColor) >= 4.5],
]
let testing = false
let tested = false
async function runTests() {
  if (testing) return
  testing = tested = true
  const lines = TESTS.map(([name]) => el('li', name))
  $('tests').replaceChildren(...lines)
  $('verdict').textContent = ''
  let passed = 0
  let spent = 0
  for (const [i, [, check]] of TESTS.entries()) {
    if (motion) await wait(260)
    const start = performance.now()
    let ok = false
    try { ok = check() } catch {}
    spent += performance.now() - start
    passed += ok
    lines[i].className = ok ? 'ok' : 'bad'
  }
  $('verdict').textContent = `${passed}/${TESTS.length} đạt, ${spent.toFixed(1)} ms`
  testing = false
}
$('rerun').addEventListener('click', runTests)
// Đổi màu hay đổi nền thì thử lại, sau khi màu chuyển xong
new MutationObserver(() => tested && setTimeout(runTests, 700)).observe(root, { attributeFilter: ['data-accent', 'data-theme'] })

function onSeen(node, action) {
  const watch = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    watch.disconnect()
    action()
  }, { threshold: .5 })
  watch.observe(node)
}
onSeen($('tests').parentElement, runTests)
if (motion) onSeen($('results'), demo)

/* ---------- Khung co giãn theo trạng thái hồ sơ ---------- */

const island = $('island')
const faces = all('.face', island)
let advancing = true
function setStep(step) {
  island.dataset.step = step
  faces.forEach((face, i) => { face.setAttribute('aria-hidden', i !== step) })
  const { offsetWidth, offsetHeight } = faces[step]
  island.style.width = `${offsetWidth}px`
  island.style.height = `${offsetHeight}px`
  $('step').textContent = `${step + 1}/${faces.length}`
}
const nextStep = () => setStep((Number(island.dataset.step) + 1) % faces.length)
$('next').addEventListener('click', () => { advancing = false; nextStep() })
// Đo lại khi phông chữ tải xong, lúc đó chữ mới đúng bề rộng
setStep(0)
document.fonts.ready.then(() => setStep(Number(island.dataset.step)))
if (motion) onSeen(island, async () => {
  for (let i = 1; i < faces.length; i++) {
    await wait(1700)
    if (!advancing) return
    nextStep()
  }
})

/* ---------- Storybook thu nhỏ ---------- */

const stories = all('[data-story]')
const LABELS = { default: 'Ứng tuyển', loading: '', done: 'Đã nộp', disabled: 'Hết hạn' }
function setStory(state) {
  const button = $('specimen')
  button.dataset.state = state
  button.firstElementChild.textContent = LABELS[state]
  button.setAttribute('aria-label', LABELS[state] || 'Đang gửi')
  button.setAttribute('aria-disabled', state === 'disabled')
  press(stories, stories.find((b) => b.dataset.story === state))
  showProps()
}
function showProps() {
  const radius = $('radius').value
  $('specimen').style.borderRadius = `${radius}px`
  $('radiusValue').textContent = `${radius}px`
  $('props').textContent = `<Button state="${$('specimen').dataset.state}" radius={${radius}} />`
}
$('radius').addEventListener('input', showProps)
showProps()
for (const b of stories) b.addEventListener('click', () => setStory(b.dataset.story))
$('specimen').addEventListener('click', async () => {
  const { state } = $('specimen').dataset
  if (state === 'done') return setStory('default')
  if (state !== 'default') return
  setStory('loading')
  await wait(1100)
  if ($('specimen').dataset.state === 'loading') setStory('done')
})

/* ---------- Chế độ soi phần tử như DevTools ---------- */

const probe = $('probe')
const [marginBox, paddingBox, tag] = probe.children
const mouse = { x: 0, y: 0 }
let inspecting = false

function inspect() {
  const hit = document.elementFromPoint(mouse.x, mouse.y)
  if (!hit) return
  // Chữ bị tách thành từng ký tự để làm chuyển động: soi cả khối chứ không soi từng chữ
  const node = hit.closest('h1, h2, .bye a, .l') ?? hit
  const box = node.getBoundingClientRect()
  const style = getComputedStyle(node)
  const sides = (name) => ['Top', 'Right', 'Bottom', 'Left'].map((side) => Math.max(0, parseFloat(style[name + side]) || 0))
  const [mt, mr, mb, ml] = sides('margin')
  const place = (target, x, y, w, h, edges) => Object.assign(target.style, {
    transform: `translate(${x}px, ${y}px)`, width: `${w}px`, height: `${h}px`, borderWidth: edges.map((n) => `${n}px`).join(' '),
  })
  place(marginBox, box.left - ml, box.top - mt, box.width + ml + mr, box.height + mt + mb, [mt, mr, mb, ml])
  place(paddingBox, box.left, box.top, box.width, box.height, sides('padding'))
  const name = node.tagName.toLowerCase() + (node.id ? `#${node.id}` : node.classList[0] ? `.${node.classList[0]}` : '')
  tag.textContent = `${name}  ${Math.round(box.width)} × ${Math.round(box.height)}`
  const x = clamp(box.left, 8, innerWidth - tag.offsetWidth - 8)
  const y = box.top > 44 ? box.top - 34 : Math.min(box.bottom + 8, innerHeight - 40)
  tag.style.transform = `translate(${x}px, ${y}px)`
}
function setInspect(on) {
  inspecting = on
  probe.hidden = !on
  root.classList.toggle('inspecting', on)
  $('inspect').setAttribute('aria-pressed', on)
}
$('inspect').addEventListener('click', (e) => { Object.assign(mouse, { x: e.clientX, y: e.clientY }); setInspect(!inspecting); if (inspecting) inspect() })
addEventListener('pointermove', (e) => { Object.assign(mouse, { x: e.clientX, y: e.clientY }); if (inspecting) inspect() })
addEventListener('scroll', () => inspecting && inspect(), { passive: true })
addEventListener('keydown', (e) => e.key === 'Escape' && inspecting && setInspect(false))

/* ---------- Khởi động ---------- */

const ready = motion ? build() : Promise.resolve()
setAccent(ACCENTS.includes(root.dataset.accent) ? root.dataset.accent : 'cyan')
if (root.dataset.theme === 'light') say('theme', 'light')
ready.catch(() => ['name', 'role', 'company', 'stack', 'end'].forEach((name) => built(name)))
