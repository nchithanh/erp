# Tools (demo)

- Đổi vai trò: Đăng xuất ở chân sidebar → chọn vai trò ở màn đăng nhập (sidebar không còn select đổi vai trò)
- Tìm nhanh: PO, mã hàng, mã lô, tên khách
- Click dòng bảng → chi tiết
- Báo cáo xưởng: chọn LSX → kế thừa → xác nhận sản lượng (state local, mất khi reload)
- Kế toán: đăng nhập vai trò **Kế toán** (`ketoan@daiaau.vn` / `demo123`) → vào `#/ke-toan` (menu chỉ gồm Tổng quan + Kế toán). Đổi kỳ Tháng / Quý / Năm và năm 2026/2025/2024 ở góc phải tiêu đề; bảng lọc theo quý, trạng thái, NCC / tuổi nợ, tìm kiếm, phân trang, xuất Excel; tab Phải thu / Phải trả ở trang công nợ; CTA "Lập hóa đơn bán", "Ghi nhận chi phí", "Ghi nhận thu tiền", "Ghi nhận trả NCC", "Lập phiếu thu / chi", "Kết xuất báo cáo" chỉ mở hộp thoại demo
- Dữ liệu kế toán là minh họa kế toán quản trị nội bộ (`lib/accounting.ts`), không ghi backend / không thay sổ sách kế toán tài chính hay tờ khai thuế
- Không chat agent, không API
