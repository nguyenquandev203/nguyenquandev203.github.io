const root = document.documentElement

document.getElementById('theme').addEventListener('click', () => {
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  root.dataset.theme = dark ? 'light' : 'dark'
  try { localStorage.setItem('theme', root.dataset.theme) } catch {}
})

// Dữ liệu mẫu, không phải tin tuyển dụng thật
const JOBS = [
  ['Kỹ sư Frontend (React)', 'Đà Nẵng'],
  ['Kỹ sư Dữ liệu', 'Hà Nội'],
  ['Kỹ sư Kiểm thử', 'TP. Hồ Chí Minh'],
  ['Kỹ sư Hệ thống', 'Cần Thơ'],
  ['Kế toán tổng hợp', 'Hà Nội'],
  ['Kế toán trưởng', 'Đà Nẵng'],
  ['Thiết kế giao diện', 'TP. Hồ Chí Minh'],
  ['Trưởng nhóm Vận hành', 'Cần Thơ'],
  ['Chăm sóc khách hàng', 'Hải Phòng'],
]
const LIMIT = 4

// Bỏ dấu từng ký tự nên độ dài không đổi: vị trí tìm thấy dùng được luôn trên chuỗi gốc
const fold = (text) =>
  Array.from(text.normalize('NFC'), (c) => c.normalize('NFD')[0].toLowerCase().replace('đ', 'd')).join('')

function highlight(text, query) {
  const span = document.createElement('span')
  const at = query ? fold(text).indexOf(query) : -1
  if (at < 0) { span.textContent = text; return span }
  const mark = document.createElement('mark')
  mark.textContent = text.slice(at, at + query.length)
  span.append(text.slice(0, at), mark, text.slice(at + query.length))
  return span
}

const input = document.getElementById('q')
const count = document.getElementById('count')
const results = document.getElementById('results')

function search() {
  const query = fold(input.value.trim().replace(/\s+/g, ' '))
  const found = JOBS.filter((job) => job.some((text) => fold(text).includes(query)))
  count.textContent = found.length
    ? `${found.length} việc${found.length > LIMIT ? `, hiện ${LIMIT} việc đầu` : ''}`
    : 'Không có việc nào khớp. Thử “thiet ke” hoặc “ha noi”.'
  results.replaceChildren(...found.slice(0, LIMIT).map((job) => {
    const li = document.createElement('li')
    li.append(...job.map((text) => highlight(text, query)))
    return li
  }))
}

input.addEventListener('input', search)
input.form.addEventListener('submit', (e) => e.preventDefault())
search()
