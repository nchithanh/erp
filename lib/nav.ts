import type { NavGroup, RoleId } from "./types";

export const NAV: NavGroup[] = [
  {
    id: "tong-quan",
    label: "Tổng quan",
    items: [
      { href: "#/", label: "Dashboard điều hành", icon: "dashboard" },
      { href: "#/bao-cao", label: "Báo cáo quản trị", icon: "report" },
      { href: "#/thong-bao", label: "Thông báo", icon: "bell" },
      { href: "#/viec", label: "Công việc cần xử lý", icon: "tasks" },
      { href: "#/tai-lieu", label: "Thư viện tài liệu", icon: "docs" },
    ],
  },
  {
    id: "kinh-doanh",
    label: "Kinh doanh",
    items: [
      { href: "#/khach-hang", label: "Khách hàng", icon: "users" },
      { href: "#/don-hang", label: "Hồ sơ đơn hàng", icon: "orders" },
      { href: "#/bao-gia", label: "Báo giá & hợp đồng", icon: "quote" },
      { href: "#/giao-hang", label: "Tiến độ giao hàng", icon: "truck" },
      { href: "#/cong-no", label: "Công nợ & phản hồi", icon: "wallet" },
    ],
  },
  {
    id: "ke-toan",
    label: "Kế toán",
    items: [
      { href: "#/ke-toan", label: "Tổng quan kế toán", icon: "accounting" },
      { href: "#/ke-toan/doanh-thu", label: "Doanh thu bán hàng", icon: "revenue" },
      { href: "#/ke-toan/chi-phi", label: "Chi phí & nhà cung cấp", icon: "expense" },
      { href: "#/ke-toan/cong-no", label: "Công nợ phải thu / trả", icon: "debt" },
      { href: "#/ke-toan/chung-tu", label: "Phiếu thu / chi", icon: "voucher" },
      { href: "#/ke-toan/bao-cao", label: "Báo cáo kế toán", icon: "acc-report" },
    ],
  },
  {
    id: "thiet-ke",
    label: "Thiết kế",
    items: [
      { href: "#/thiet-ke", label: "Hồ sơ thiết kế", icon: "design" },
      { href: "#/duyet-mau", label: "Duyệt mẫu khách hàng", icon: "approve" },
    ],
  },
  {
    id: "nhap-lieu",
    label: "Nhập liệu",
    items: [{ href: "#/nhap-lieu", label: "Chuẩn hóa dữ liệu đầu vào", icon: "entry" }],
  },
  {
    id: "mua-hang",
    label: "Mua hàng",
    items: [
      { href: "#/mua-hang", label: "Đề nghị / đơn mua", icon: "buy" },
      { href: "#/ncc", label: "Nhà cung cấp", icon: "supplier" },
    ],
  },
  {
    id: "ke-hoach",
    label: "Kế hoạch",
    items: [
      { href: "#/ke-hoach", label: "Kế hoạch sản xuất", icon: "plan" },
      { href: "#/lenh-san-xuat", label: "Lệnh sản xuất", icon: "lsx" },
      { href: "#/nhu-cau-nvl", label: "Nhu cầu nguyên liệu", icon: "material" },
      { href: "#/tien-do", label: "Theo dõi tiến độ", icon: "progress" },
    ],
  },
  {
    id: "san-xuat",
    label: "Sản xuất",
    items: [
      { href: "#/xuong", label: "Báo cáo xưởng (tablet)", icon: "floor" },
      { href: "#/san-xuat/thoi", label: "Thổi", icon: "blow" },
      { href: "#/san-xuat/chia-cuon", label: "Chia cuộn / Xếp", icon: "slit" },
      { href: "#/san-xuat/in", label: "In (nếu có)", icon: "print" },
      { href: "#/san-xuat/cat", label: "Cắt", icon: "cut" },
    ],
  },
  {
    id: "kho",
    label: "Kho",
    items: [
      { href: "#/kho/nvl", label: "Kho nguyên liệu", icon: "wh-nvl" },
      { href: "#/kho/btp", label: "Kho bán thành phẩm", icon: "wh-btp" },
      { href: "#/kho/tp", label: "Kho thành phẩm", icon: "wh-tp" },
      { href: "#/kho/phieu", label: "Nhập / Xuất / Chuyển kho", icon: "move" },
      { href: "#/kho/lo", label: "Quản lý lô", icon: "lot" },
    ],
  },
  {
    id: "qc",
    label: "Chất lượng",
    items: [
      { href: "#/qc", label: "Kiểm tra QC", icon: "qc" },
      { href: "#/qc/loi", label: "Ghi nhận lỗi", icon: "defect" },
      { href: "#/qc/xu-ly", label: "Xử lý hàng lỗi", icon: "fix" },
      { href: "#/qc/truy-xuat", label: "Truy xuất chất lượng", icon: "trace" },
    ],
  },
  {
    id: "danh-muc",
    label: "Danh mục",
    items: [
      { href: "#/mat-hang", label: "Mặt hàng", icon: "sku" },
      { href: "#/nvl", label: "Nguyên vật liệu", icon: "resin" },
      { href: "#/may", label: "Máy móc", icon: "machine" },
      { href: "#/thong-so", label: "Thông số kỹ thuật", icon: "spec" },
      { href: "#/bom", label: "BOM / Định mức", icon: "bom" },
    ],
  },
  {
    id: "quan-tri",
    label: "Quản trị",
    items: [
      { href: "#/nhan-su", label: "Nhân sự & tài khoản", icon: "staff" },
      { href: "#/phan-quyen", label: "Phân quyền", icon: "acl" },
      { href: "#/phe-duyet", label: "Quy trình phê duyệt", icon: "approval" },
      { href: "#/nhat-ky", label: "Nhật ký hệ thống", icon: "audit" },
      { href: "#/cau-hinh", label: "Cấu hình", icon: "config" },
    ],
  },
];

const ROLE_GROUPS: Record<RoleId, string[] | "all"> = {
  ceo: "all",
  admin: "all",
  kinh_doanh: ["tong-quan", "kinh-doanh", "thiet-ke"],
  thiet_ke: ["tong-quan", "thiet-ke", "kinh-doanh"],
  nhap_lieu: ["tong-quan", "nhap-lieu", "danh-muc"],
  ke_hoach: ["tong-quan", "ke-hoach", "san-xuat", "kho", "mua-hang"],
  xuong: ["tong-quan", "san-xuat"],
  qc: ["tong-quan", "qc", "san-xuat", "kho"],
  kho: ["tong-quan", "kho", "mua-hang"],
  mua_hang: ["tong-quan", "mua-hang", "kho"],
  ke_toan: ["tong-quan", "ke-toan"],
};

export function navForRole(role: RoleId): NavGroup[] {
  const allow = ROLE_GROUPS[role];
  if (allow === "all") return NAV;
  return NAV.filter((g) => allow.includes(g.id)).map((g) => {
    if (role === "xuong") {
      return {
        ...g,
        items: g.items.filter((i) => i.href !== "#/" && i.href !== "#/bao-cao"),
      };
    }
    if (role === "kinh_doanh" && g.id === "thiet-ke") {
      return { ...g, items: g.items.filter((i) => i.href === "#/thiet-ke") };
    }
    if (role === "nhap_lieu" && g.id === "danh-muc") {
      return { ...g, items: g.items.filter((i) => i.href === "#/mat-hang" || i.href === "#/bom") };
    }
    return g;
  });
}

export function findNavLabel(hash: string): { group: string; label: string } {
  const path = hash.replace(/^#/, "") || "/";
  let best: { len: number; group: string; label: string } | null = null;
  for (const g of NAV) {
    for (const item of g.items) {
      const href = item.href.replace(/^#/, "") || "/";
      if (path === href || (href !== "/" && path.startsWith(href + "/"))) {
        if (!best || href.length > best.len) {
          best = { len: href.length, group: g.label, label: item.label };
        }
      }
    }
  }
  if (best) return { group: best.group, label: best.label };
  if (path.startsWith("/don-hang/")) return { group: "Kinh doanh", label: "Hồ sơ đơn hàng" };
  if (path.startsWith("/mat-hang/")) return { group: "Danh mục", label: "Mặt hàng" };
  if (path.startsWith("/lenh-san-xuat/")) return { group: "Kế hoạch", label: "Lệnh sản xuất" };
  if (path.startsWith("/khach-hang/")) return { group: "Kinh doanh", label: "Khách hàng" };
  if (path.startsWith("/thiet-ke/")) return { group: "Thiết kế", label: "Hồ sơ thiết kế" };
  return { group: "Tổng quan", label: "Dashboard điều hành" };
}
