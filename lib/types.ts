export type RoleId =
  | "ceo"
  | "kinh_doanh"
  | "thiet_ke"
  | "nhap_lieu"
  | "ke_hoach"
  | "xuong"
  | "qc"
  | "kho"
  | "mua_hang"
  | "ke_toan"
  | "admin";

export type Tone = "success" | "warning" | "danger" | "neutral" | "info";

export type StageId = "thoi" | "chia-cuon" | "in" | "cat";

export type NavIconName =
  | "dashboard"
  | "bell"
  | "tasks"
  | "users"
  | "orders"
  | "quote"
  | "truck"
  | "wallet"
  | "design"
  | "approve"
  | "entry"
  | "buy"
  | "supplier"
  | "plan"
  | "lsx"
  | "material"
  | "progress"
  | "floor"
  | "blow"
  | "slit"
  | "print"
  | "cut"
  | "wh-nvl"
  | "wh-btp"
  | "wh-tp"
  | "move"
  | "lot"
  | "qc"
  | "defect"
  | "fix"
  | "trace"
  | "sku"
  | "resin"
  | "machine"
  | "spec"
  | "bom"
  | "staff"
  | "acl"
  | "approval"
  | "audit"
  | "config"
  | "report"
  | "docs"
  | "accounting"
  | "revenue"
  | "expense"
  | "debt"
  | "voucher"
  | "acc-report";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIconName;
};

export type NavGroup = {
  id: string;
  label: string;
  items: NavItem[];
};

export type Customer = {
  id: string;
  name: string;
  group: string;
  contact: string;
  phone: string;
  email: string;
  taxCode: string;
  address: string;
  city: string;
};

export type Product = {
  id: string;
  name: string;
  group: string;
  material: string;
  size: string;
  thickness: string;
  color: string;
  pack: string;
  print: boolean;
  status: string;
};

export type OrderItem = {
  id: string;
  productId: string;
  qtyKg: number;
  /** Đơn giá demo (đ/kg); khi nối dữ liệu thật lấy từ báo giá / hợp đồng. */
  unitPrice: number;
  note?: string;
};

export type Order = {
  id: string;
  customerId: string;
  /** Mặt hàng chính (dòng đầu tiên) — giữ để tương thích các màn danh sách/báo cáo. */
  productId: string;
  /** Tổng sản lượng các dòng hàng (kg). */
  qtyKg: number;
  items: OrderItem[];
  poDate: string;
  contractNo: string;
  deliveryAddress: string;
  paymentTerms: string;
  deliveryMethod: string;
  priority: "Thường" | "Gấp" | "Hỏa tốc";
  vatRate: number;
  shippingFee: number;
  depositPaid: number;
  note: string;
  due: string;
  dueTone: Tone;
  status: string;
  statusTone: Tone;
  stage: string;
  sales: string;
};

export type WorkOrder = {
  id: string;
  po: string;
  itemId?: string;
  productId: string;
  stage: StageId;
  machine: string;
  planKg: number;
  actualKg: number;
  status: string;
  statusTone: Tone;
  shift: string;
};

export type Machine = {
  id: string;
  name: string;
  stage: StageId;
  status: string;
};

export type Lot = {
  id: string;
  sku: string;
  warehouse: "nvl" | "btp" | "tp";
  qty: number;
  unit: string;
  status: string;
  statusTone: Tone;
  po?: string;
  itemId?: string;
};

export type QcRecord = {
  id: string;
  po: string;
  lot: string;
  stage: string;
  result: string;
  resultTone: Tone;
  inspector: string;
  itemId?: string;
};

export type DeliveryRecord = {
  id: string;
  po: string;
  itemId?: string;
  productId: string;
  lot: string;
  qtyKg: number;
  date: string;
  receiver: string;
  vehicle: string;
  note?: string;
};

export type Notice = {
  id: string;
  title: string;
  dept: string;
  tone: Tone;
  time: string;
};

export type TaskItem = {
  id: string;
  title: string;
  owner: string;
  due: string;
  tone: Tone;
  href: string;
};

export type SharedDocument = {
  id: string;
  name: string;
  group: string;
  owner: string;
  updated: string;
  permission: string;
  size: string;
  status: string;
  statusTone: Tone;
};
