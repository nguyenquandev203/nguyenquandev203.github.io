# nguyenquandev203.github.io

Trang portfolio, xem tại https://nguyenquandev203.github.io. HTML, CSS và JavaScript thuần, không có bước build.

## Chạy trên máy

```bash
npx http-server . -p 8080 -c-1
```

## Sửa nội dung

- Chữ và dự án: `index.html`
- Màu, cỡ chữ, chuyển động: `assets/style.css` (màu nằm ở đầu file, có bộ sáng và bộ tối)
- Ô tìm không dấu: `assets/main.js`
- Ảnh: `assets/img/`. Đổi ảnh khác tỉ lệ thì sửa `width`, `height` trong `index.html`.

Tên ở đầu trang là nét chữ Phudu chuyển thành SVG, mỗi dấu là một nét riêng để rơi vào chỗ của nó khi mở trang. Trang tắt chuyển động nếu máy bật chế độ giảm chuyển động.

Push lên `main` là GitHub Pages tự cập nhật.

Phông chữ [Phudu](https://github.com/duongtrtype/DTPhudu) và [Be Vietnam Pro](https://github.com/bettergui/BeVietnamPro) dùng giấy phép SIL OFL, kèm trong `assets/fonts/`.
