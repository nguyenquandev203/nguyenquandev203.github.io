const $ = (id) => document.getElementById(id)
const root = document.documentElement

$('theme').addEventListener('click', () => {
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  root.dataset.theme = dark ? 'light' : 'dark'
  try { localStorage.setItem('theme', root.dataset.theme) } catch {}
})

// Gạch chân mục đang xem trên thanh đầu trang
const links = new Map([...document.querySelectorAll('.bar nav a')].map((a) => [a.hash.slice(1), a]))
const watcher = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) links.get(target.id)?.toggleAttribute('aria-current', isIntersecting)
}, { rootMargin: '-45% 0px -55%' })
for (const id of links.keys()) watcher.observe($(id))

// ---- Ô tìm việc thu nhỏ: URL là nơi duy nhất giữ bộ lọc ----

// Dữ liệu mẫu, không phải tin tuyển dụng thật
const CITIES = { 'ha-noi': 'Hà Nội', 'da-nang': 'Đà Nẵng', 'tp-hcm': 'TP. Hồ Chí Minh' }
const JOBS = [
  ['Kỹ sư Frontend (React)', 'da-nang', 'Từ xa', '25 – 40 triệu'],
  ['Kỹ sư Dữ liệu', 'ha-noi', 'Kết hợp', '30 – 45 triệu'],
  ['Kỹ sư Kiểm thử', 'tp-hcm', 'Tại văn phòng', '18 – 28 triệu'],
  ['Kỹ sư Hệ thống', 'ha-noi', 'Tại văn phòng', '28 – 42 triệu'],
  ['Kế toán tổng hợp', 'ha-noi', 'Tại văn phòng', '14 – 20 triệu'],
  ['Kế toán trưởng', 'da-nang', 'Tại văn phòng', '25 – 35 triệu'],
  ['Thiết kế giao diện', 'tp-hcm', 'Từ xa', '20 – 32 triệu'],
  ['Trưởng nhóm Vận hành', 'da-nang', 'Kết hợp', '30 – 45 triệu'],
  ['Chăm sóc khách hàng', 'tp-hcm', 'Kết hợp', '10 – 15 triệu'],
]
const LIMIT = 3

// Bỏ dấu từng ký tự nên độ dài không đổi: vị trí tìm thấy dùng được luôn trên chuỗi gốc
const fold = (text) =>
  Array.from(text.normalize('NFC'), (c) => c.normalize('NFD')[0].toLowerCase().replace('đ', 'd')).join('')

const el = (tag, ...children) => {
  const node = document.createElement(tag)
  node.append(...children)
  return node
}

function highlight(text, query) {
  const at = query ? fold(text).indexOf(query) : -1
  if (at < 0) return el('strong', text)
  const end = at + query.length
  return el('strong', text.slice(0, at), el('mark', text.slice(at, end)), text.slice(end))
}

const input = $('q')
const form = input.form

$('cities').append(...[['', 'Mọi nơi'], ...Object.entries(CITIES)].map(([value, name]) => {
  const radio = Object.assign(document.createElement('input'), { type: 'radio', name: 'noi', value })
  return el('label', radio, el('span', name))
}))

const fromUrl = new URLSearchParams(location.search)
const shared = fromUrl.has('q') || fromUrl.has('noi')
input.value = shared ? fromUrl.get('q') ?? '' : 'ky su'
const place = Object.hasOwn(CITIES, fromUrl.get('noi') ?? '') ? fromUrl.get('noi') : ''
for (const radio of form.elements.noi) radio.checked = radio.value === place

function filterUrl() {
  const params = new URLSearchParams()
  const q = input.value.trim().replace(/\s+/g, ' ')
  if (q) params.set('q', q)
  if (form.elements.noi.value) params.set('noi', form.elements.noi.value)
  const url = new URL(location.pathname, location.href)
  url.search = params
  return url
}

function render() {
  const url = filterUrl()
  const query = fold(url.searchParams.get('q') ?? '')
  const city = url.searchParams.get('noi')
  const found = JOBS.filter(([title, place]) => fold(title).includes(query) && (!city || place === city))

  $('url').replaceChildren(el('span', url.host), url.pathname, el('b', decodeURIComponent(url.search)))
  $('count').textContent = found.length
    ? `${found.length} việc${found.length > LIMIT ? `, hiện ${LIMIT} việc đầu` : ''}`
    : 'Không có việc nào khớp. Thử “thiet ke” hoặc chọn Mọi nơi.'
  $('results').replaceChildren(...found.slice(0, LIMIT).map(([title, place, mode, pay]) =>
    el('li', highlight(title, query), el('small', `${CITIES[place]}, ${mode.toLowerCase()}`), el('em', pay))))
}

function apply() {
  history.replaceState(null, '', filterUrl())
  render()
}

let timer
input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(apply, 180) })
$('cities').addEventListener('change', apply)
form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); apply() })

$('copy').addEventListener('click', async () => {
  const button = $('copy')
  try {
    await navigator.clipboard.writeText(filterUrl().href)
    button.textContent = 'Đã chép'
  } catch {
    button.textContent = 'Không chép được'
  }
  setTimeout(() => { button.textContent = 'Chép link' }, 1800)
})

render()
