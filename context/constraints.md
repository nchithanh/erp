# Constraints

- Số liệu PO / sản lượng / tồn / giá / định mức / hạn mức công nợ / thông số máy / điều khoản thanh toán trên UI = **hardcode demo trong `lib/seed.ts`** cho đầy đủ màn hình
- TODO số liệu thật (kế toán / nhà máy cung cấp) chỉ ghi trong **comment code** và **tài liệu**; không hiển thị chữ TODO / "chờ số liệu" trên UI
- Không bịa số liệu thật rồi trình bày như chuẩn nhà máy: giá trị hardcode luôn là dữ liệu minh họa
- Repo riêng `nchithanh/erp`; không commit vào repo marketing (`eco` vẫn gitignore folder này)
- Công nhân không thấy quản trị, danh mục sâu, công nợ
- Không form 40–50 trường cùng lúc; bảng mặc định ít cột
- Sửa dữ liệu đã qua công đoạn: demo chỉ xem + cảnh báo, không mở sửa tự do
- Phân quyền demo mới ở mức menu theo `ROLE_GROUPS` (`lib/nav.ts`), chưa chặn route hash gõ trực tiếp (không có backend); không tự thêm luật chặn để tránh đổi phân quyền và vỡ liên kết chéo hồ sơ
