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

const cards = all('.project')
cards.forEach((card, i) => card.style.setProperty('--i', i))

const progress = document.querySelector('.progress')
function onScroll() {
  progress.style.setProperty('--p', clamp(scrollY / (root.scrollHeight - innerHeight)))
  // Thẻ đang bị thẻ sau che tới đâu thì thu nhỏ và tối đi tới đó
  cards.forEach((card, i) => {
    const next = cards[i + 1]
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

/* ---------- Ô tìm việc: URL là nơi duy nhất giữ bộ lọc ---------- */

// Dữ liệu mẫu, không phải tin tuyển dụng thật
const CITIES = { 'ha-noi': 'Hà Nội', 'da-nang': 'Đà Nẵng', 'tp-hcm': 'TP. Hồ Chí Minh' }
const JOBS = [
  ['Kỹ sư Frontend (React)', 'da-nang', 'từ xa', '25 – 40 triệu'],
  ['Kỹ sư Dữ liệu', 'ha-noi', 'kết hợp', '30 – 45 triệu'],
  ['Kỹ sư Kiểm thử', 'tp-hcm', 'tại văn phòng', '18 – 28 triệu'],
  ['Kỹ sư Hệ thống', 'ha-noi', 'tại văn phòng', '28 – 42 triệu'],
  ['Kế toán tổng hợp', 'ha-noi', 'tại văn phòng', '14 – 20 triệu'],
  ['Kế toán trưởng', 'da-nang', 'tại văn phòng', '25 – 35 triệu'],
  ['Thiết kế giao diện', 'tp-hcm', 'từ xa', '20 – 32 triệu'],
  ['Trưởng nhóm Vận hành', 'da-nang', 'kết hợp', '30 – 45 triệu'],
  ['Chăm sóc khách hàng', 'tp-hcm', 'kết hợp', '10 – 15 triệu'],
]
const LIMIT = 4
const DELAY = 300

// Bỏ dấu từng ký tự nên độ dài không đổi: vị trí tìm thấy dùng được luôn trên chuỗi gốc
const fold = (text) =>
  Array.from(text.normalize('NFC'), (c) => c.normalize('NFD')[0].toLowerCase().replace('đ', 'd')).join('')

const findJobs = ({ q, noi }) =>
  JOBS.filter(([name, place]) => fold(name).includes(fold(q)) && (!noi || place === noi))

function toQuery({ q, noi }) {
  const params = new URLSearchParams()
  const text = q.trim().replace(/\s+/g, ' ')
  if (text) params.set('q', text)
  if (noi) params.set('noi', noi)
  return params.toString()
}
function fromQuery(query) {
  const params = new URLSearchParams(query)
  const noi = params.get('noi') ?? ''
  return { q: params.get('q') ?? '', noi: Object.hasOwn(CITIES, noi) ? noi : '' }
}

const form = $('find')
const input = $('q')
$('cities').append(...[['', 'Mọi nơi'], ...Object.entries(CITIES)].map(([value, name]) =>
  el('label', Object.assign(document.createElement('input'), { type: 'radio', name: 'noi', value }), el('span', name))))
const radios = all('input', $('cities'))
const current = () => fromQuery(toQuery({ q: input.value, noi: radios.find((r) => r.checked)?.value }))

function highlight(text, query) {
  const at = query ? fold(text).indexOf(query) : -1
  if (at < 0) return el('strong', text)
  const end = at + query.length
  return el('strong', text.slice(0, at), el('mark', text.slice(at, end)), text.slice(end))
}

const rows = new Map()
function render() {
  const filter = current()
  const query = toQuery(filter)
  const found = findJobs(filter)
  $('url').replaceChildren(el('span', location.host), '/', el('b', query && `?${decodeURIComponent(query)}`))
  $('count').textContent = found.length
    ? `${found.length} việc${found.length > LIMIT ? `, hiện ${LIMIT} việc đầu` : ''}`
    : 'Không có việc nào khớp. Thử “thiet ke” hoặc chọn Mọi nơi.'

  // Dòng còn lại trượt tới chỗ mới, dòng mới hiện dần
  const before = new Map([...rows].map(([name, row]) => [name, row.getBoundingClientRect().top]))
  const shown = found.slice(0, LIMIT)
  const fresh = shown.filter(([name]) => !rows.has(name)).map(([name]) => name)
  for (const name of rows.keys()) if (!shown.some((job) => job[0] === name)) rows.delete(name)
  $('results').replaceChildren(...shown.map(([name, place, mode, pay]) => {
    const row = rows.get(name) ?? el('li')
    row.replaceChildren(highlight(name, fold(filter.q)), el('small', `${CITIES[place]}, ${mode}`), el('em', pay))
    rows.set(name, row)
    return row
  }))
  if (!motion) return
  for (const [name, row] of rows) {
    if (fresh.includes(name)) row.animate({ opacity: [0, 1], transform: ['translateX(-14px)', 'none'] }, { duration: 320, easing: 'ease-out' })
    else {
      const shift = before.get(name) - row.getBoundingClientRect().top
      if (shift) row.animate({ transform: [`translateY(${shift}px)`, 'none'] }, { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)' })
    }
  }
}

// Ô debounce bên cạnh đếm đúng những gì xảy ra ở đây
let typed = 0
let ran = 0
function tick(hit) {
  const bar = el('i')
  if (hit) bar.className = 'hit'
  $('keys').append(bar)
  while ($('keys').childElementCount > 40) $('keys').firstChild.remove()
  $('typed').textContent = hit ? typed : ++typed
  $('ran').textContent = hit ? ++ran : ran
}

let timer
function apply({ share = true } = {}) {
  clearTimeout(timer)
  const query = toQuery(current())
  if (share) history.replaceState(null, '', query ? `?${query}` : location.pathname)
  render()
}
function onType(options) {
  tick()
  clearTimeout(timer)
  timer = setTimeout(() => { tick(true); apply(options) }, DELAY)
}
input.addEventListener('input', () => onType())
$('cities').addEventListener('change', () => apply())
form.addEventListener('submit', (e) => { e.preventDefault(); apply() })
$('copy').addEventListener('click', async () => {
  const query = toQuery(current())
  const link = `${location.origin}${location.pathname}${query && `?${query}`}#find`
  const done = await navigator.clipboard.writeText(link).then(() => 'Đã chép', () => 'Không chép được')
  $('copy').textContent = done
  setTimeout(() => { $('copy').textContent = 'Chép link' }, 1800)
})

const shared = fromQuery(location.search)
input.value = shared.q
for (const radio of radios) radio.checked = radio.value === shared.noi
render()

// Chưa ai đụng vào thì tự gõ thử một lần khi cuộn tới
let touched = Boolean(toQuery(shared))
form.addEventListener('pointerdown', () => { touched = true })
form.addEventListener('focusin', () => { touched = true })
async function autoType() {
  for (const c of 'ky su') {
    if (touched) return
    input.value += c
    onType({ share: false })
    await wait(130)
  }
}

/* ---------- Bốn phép thử chạy thật trên các hàm ở trên ---------- */

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const TESTS = [
  ['gõ “ke toan” ra Kế toán', () => findJobs({ q: 'ke toan', noi: '' }).length === 2],
  ['bỏ dấu không lệch vị trí chữ', () => JOBS.every(([name]) => fold(name).length === name.length)],
  ['link giữ đúng bộ lọc', () => {
    const filter = { q: 'kỹ sư', noi: 'ha-noi' }
    return same(fromQuery(toQuery(filter)), filter)
  }],
  ['nơi làm việc lạ bị bỏ qua', () => fromQuery('noi=constructor').noi === ''],
]
let testing = false
async function runTests() {
  if (testing) return
  testing = true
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

function onSeen(node, action) {
  const watch = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    watch.disconnect()
    action()
  }, { threshold: .5 })
  watch.observe(node)
}
onSeen($('tests').parentElement, runTests)
if (motion) onSeen(input, () => setTimeout(autoType, 700))

/* ---------- Đường cong chuyển động và Storybook thu nhỏ ---------- */

const eases = all('[data-ease]')
const ball = document.querySelector('.track i')
for (const b of eases) b.addEventListener('click', () => {
  press(eases, b)
  ball.style.setProperty('--ease', b.dataset.ease)
})

const stories = all('[data-story]')
const LABELS = { default: 'Ứng tuyển', loading: '', done: 'Đã nộp', disabled: 'Hết hạn' }
function setStory(state) {
  const button = $('specimen')
  button.dataset.state = state
  button.firstElementChild.textContent = LABELS[state]
  button.setAttribute('aria-label', LABELS[state] || 'Đang gửi')
  button.setAttribute('aria-disabled', state === 'disabled')
  press(stories, stories.find((b) => b.dataset.story === state))
}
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
