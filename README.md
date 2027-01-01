# nguyenquandev203.github.io

Trang portfolio, xem tại https://nguyenquandev203.github.io. HTML, CSS và JavaScript thuần, không có bước build.

## Chạy trên máy

```bash
npx http-server . -p 8080 -c-1
```

## Sửa nội dung

- Chữ và dự án: `index.html`
- Màu, cỡ chữ, chuyển động: `assets/style.css` (màu nằm ở đầu file: nền tối, nền sáng và bốn màu nhấn)
- Khung code tự gõ, nền chấm, ô tìm việc, phép thử, chế độ Inspect: `assets/main.js`, chia mục theo chú thích
- Ảnh: `assets/img/`. Đổi ảnh khác tỉ lệ thì sửa `width`, `height` trong `index.html`.

Đầu trang được dựng theo khung code: gõ xong dòng nào thì phần có `data-build` trùng với `data-for` của dòng đó hiện ra. Máy bật chế độ giảm chuyển động hoặc tắt JavaScript thì mọi thứ hiện sẵn, đứng yên.

Push lên `main` là GitHub Pages tự cập nhật.

Phông chữ [Archivo](https://github.com/Omnibus-Type/Archivo) và [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) dùng giấy phép SIL OFL, kèm trong `assets/fonts/`. Logo công nghệ lấy từ [Simple Icons](https://simpleicons.org) (CC0).
