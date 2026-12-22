# Pages (hash)

| Hash | Màn hình |
| --- | --- |
| `#/` | Dashboard điều hành (xưởng → `#/xuong`) |
| `#/bao-cao` | Báo cáo quản trị |
| `#/thong-bao` | Thông báo |
| `#/viec` | Công việc cần xử lý |
| `#/tai-lieu` | Thư viện tài liệu dùng chung |
| (ngoài shell) | Đăng nhập + checklist tài khoản test theo vai trò |
| `#/khach-hang` `/khach-hang/:id` | Khách hàng (chi tiết: tab Đơn hàng / Báo giá / Công nợ / Thiết kế & mẫu) |
| `#/don-hang` `/don-hang/:id` | Hồ sơ đơn hàng (chi tiết: tab Lệnh SX / Thiết kế / NVL & mua hàng / Kho & lô / Chất lượng / Giao hàng & công nợ) |
| `#/bao-gia` | Báo giá & hợp đồng |
| `#/giao-hang` | Tiến độ giao hàng |
| `#/cong-no` | Công nợ & phản hồi |
| `#/ke-toan` | Tổng quan kế toán (KPI, biểu đồ, tuổi nợ, kết quả kinh doanh theo kỳ) |
| `#/ke-toan/doanh-thu` | Doanh thu bán hàng (theo kỳ, khách hàng, hóa đơn bán ra) |
| `#/ke-toan/chi-phi` | Chi phí & nhà cung cấp (cơ cấu chi phí, hóa đơn mua vào) |
| `#/ke-toan/cong-no` | Công nợ phải thu / trả (tuổi nợ, tab khách hàng / NCC) |
| `#/ke-toan/chung-tu` | Phiếu thu / chi (dòng tiền, sổ chứng từ) |
| `#/ke-toan/bao-cao` | Báo cáo kế toán (P&L, tổng hợp VAT, kết xuất demo) |
| `#/thiet-ke` `/thiet-ke/:id` | Hồ sơ thiết kế (chi tiết: tab Đơn hàng / Mặt hàng / Tài liệu / Lịch sử) |
| `#/nhap-lieu` | Nhập liệu chuẩn hóa |
| `#/mua-hang` | Đề nghị / đơn mua |
| `#/ke-hoach` | Kế hoạch sản xuất |
| `#/lenh-san-xuat` `/lenh-san-xuat/:id` | Lệnh SX (chi tiết: tab Đơn hàng / NVL / NCC / Kho & lô / QC / Máy & thông số / Lịch sử) |
| `#/nhu-cau-nvl` | Nhu cầu nguyên liệu |
| `#/tien-do` | Theo dõi tiến độ |
| `#/san-xuat/thoi` `chia-cuon` `in` `cat` | Công đoạn |
| `#/xuong` | Báo cáo xưởng tablet |
| `#/kho/nvl` `btp` `tp` `phieu` `lo` | Kho |
| `#/qc` `qc/loi` `qc/xu-ly` `qc/truy-xuat` | Chất lượng |
| `#/mat-hang` `/mat-hang/:id` | Danh mục mặt hàng (chi tiết: tab Quy cách / Sản xuất / Đơn hàng / NVL & NCC / Kho & lô / QC / Thông số máy / Tài liệu / Lịch sử) |
| `#/nvl` `#/may` `#/thong-so` `#/bom` `#/ncc` | Danh mục |
| `#/nhan-su` `#/phan-quyen` `#/phe-duyet` `#/nhat-ky` `#/cau-hinh` | Quản trị |

- Chi tiết `#/don-hang/:id` và `#/lenh-san-xuat/:id`: thẻ **Bàn giao & bước tiếp theo** (bước hiện tại, bộ phận, việc tiếp theo + nút mở, điều kiện chuyển bước, vướng mắc, lịch sử gần nhất).
- Đơn nhiều mặt hàng: chi tiết PO có bảng mặt hàng (số lượng, đơn giá, thành tiền, đã giao, ghi chú), thông tin thương mại & thanh toán, lịch sử giao hàng và tổng hợp giao theo dòng; ghi nhận giao hàng ở chi tiết PO và `#/giao-hang` chọn dòng hàng → lọc lô TP đúng dòng → kiểm sản lượng còn lại của dòng, chặn lô chưa QC đạt / vượt tồn lô / vượt sản lượng dòng.
- Danh sách đơn hàng / giao hàng / dashboard / chi tiết khách hàng / chi tiết mặt hàng hiển thị nhãn đa mặt hàng và số dòng hàng; tìm kiếm đơn hàng khớp mọi mặt hàng trong PO; xuất CSV liệt kê đầy đủ dòng hàng.
- Bảng đơn hàng / kho / QC: cột **Bước tiếp** kèm bộ phận phụ trách; lọc / sắp xếp / ẩn cột / xuất CSV giữ theo phiên.
- `#/qc/truy-xuat`: chỉ tổng hợp phiếu QC theo PO + lô trong dữ liệu demo, chưa có phả hệ lô NVL → BTP → TP.
- Bảng danh sách (`DataTable`) responsive: ≤700px tự hiển thị dạng thẻ (nhóm thông tin chính / phụ / “Thông tin thêm”), ≤1024px ẩn cột phụ `detail` và có nút chuyển Dạng bảng / Dạng thẻ; `#/` trên mobile giữ cảnh báo + tối đa 5 đơn cần chú ý, các khối phân tích phụ thu gọn có nút mở.
