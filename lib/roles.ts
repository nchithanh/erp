import type { RoleId } from "./types";

export const ROLE_KEY = "erp-daiaau-role";

export const ROLES: {
  id: RoleId;
  label: string;
  hint: string;
  home: string;
  demo: { username: string; password: string };
}[] = [
  { id: "ceo", label: "Ban giám đốc", hint: "Dashboard, ngoại lệ, phê duyệt", home: "#/", demo: { username: "ceo@daiaau.vn", password: "demo123" } },
  { id: "kinh_doanh", label: "Kinh doanh", hint: "Khách hàng, PO, giao hàng, công nợ", home: "#/don-hang", demo: { username: "kinhdoanh@daiaau.vn", password: "demo123" } },
  { id: "thiet_ke", label: "Thiết kế", hint: "Mẫu, duyệt KH, hồ sơ trục in", home: "#/thiet-ke", demo: { username: "thietke@daiaau.vn", password: "demo123" } },
  { id: "nhap_lieu", label: "Nhập liệu", hint: "Chuẩn hóa thông số đầu vào", home: "#/nhap-lieu", demo: { username: "nhaplieu@daiaau.vn", password: "demo123" } },
  { id: "ke_hoach", label: "Kế hoạch", hint: "LSX, nhu cầu NVL, tiến độ", home: "#/ke-hoach", demo: { username: "kehoach@daiaau.vn", password: "demo123" } },
  { id: "xuong", label: "Xưởng sản xuất", hint: "Báo cáo sản lượng trên tablet", home: "#/xuong", demo: { username: "xuong@daiaau.vn", password: "demo123" } },
  { id: "qc", label: "QC", hint: "Kiểm tra, lỗi, truy xuất", home: "#/qc", demo: { username: "qc@daiaau.vn", password: "demo123" } },
  { id: "kho", label: "Kho", hint: "NVL, BTP, thành phẩm, lô", home: "#/kho/nvl", demo: { username: "kho@daiaau.vn", password: "demo123" } },
  { id: "mua_hang", label: "Mua hàng", hint: "Đề nghị mua, NCC, nhập hàng", home: "#/mua-hang", demo: { username: "muahang@daiaau.vn", password: "demo123" } },
  { id: "ke_toan", label: "Kế toán", hint: "Doanh thu, chi phí, công nợ, báo cáo", home: "#/ke-toan", demo: { username: "ketoan@daiaau.vn", password: "demo123" } },
  { id: "admin", label: "Quản trị", hint: "Tài khoản, phân quyền, nhật ký", home: "#/nhan-su", demo: { username: "quantri@daiaau.vn", password: "demo123" } },
];

export function roleById(id: RoleId) {
  return ROLES.find((r) => r.id === id) ?? ROLES[0];
}
